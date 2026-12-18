import Song from "../models/Song.js";
import {
  CURATED_YOUTUBE_PLAYLISTS,
  YOUTUBE_MOVIE_LANGUAGES,
} from "../config/curatedYouTubeRegistry.js";

const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";
const DEFAULT_SYNC_COOLDOWN_MS = 12 * 60 * 60 * 1000; // 12 hours
const API_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_CACHE_ENTRIES = 60;
const MIN_SONG_DURATION_SECONDS = 75;
const MAX_SONG_DURATION_SECONDS = 1200; // 20 minutes max to avoid full-movie/jukebox uploads

const EXCLUDED_TITLE_REGEX =
  /\b(teaser|trailer|promo|glimpse|dialogue|dialogues|pooja|ceremony|making\s+of|behind\s+the\s+scenes|interview|press\s+meet|#shorts|shorts|whatsapp\s+status|status\s+video|special\s+blessing|motion\s+poster|first\s+look|reaction|review)\b/i;

const EXPLICIT_LANGUAGE_HINTS = [
  { regex: /[\[(|\-–]\s*telugu\b|\btelugu\s+(full\s+)?(video\s+)?song/i, language: "Telugu" },
  { regex: /[\[(|\-–]\s*tamil\b|\btamil\s+(full\s+)?(video\s+)?song/i, language: "Tamil" },
  { regex: /[\[(|\-–]\s*hindi\b|\bhindi\s+(full\s+)?(video\s+)?song/i, language: "Hindi" },
  { regex: /[\[(|\-–]\s*malayalam\b|\bmalayalam\s+(full\s+)?(video\s+)?song/i, language: "Malayalam" },
  { regex: /[\[(|\-–]\s*kannada\b|\bkannada\s+(full\s+)?(video\s+)?song/i, language: "Kannada" },
];

const responseCache = new Map();

export const isYouTubeConfigured = () =>
  Boolean(process.env.YOUTUBE_API_KEY && process.env.YOUTUBE_API_KEY.trim());

const getYouTubeApiKey = () => {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  if (!key) {
    const error = new Error(
      "YouTube API key is not configured on the server. Set YOUTUBE_API_KEY in backend/.env."
    );
    error.statusCode = 503;
    throw error;
  }
  return key;
};

const getPreferredRegionCode = () =>
  (process.env.YOUTUBE_REGION_CODE || "IN").trim().toUpperCase();

export const parseIsoDurationToSeconds = (iso = "") => {
  if (!iso || typeof iso !== "string") return 0;
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!match) return 0;
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);
  return hours * 3600 + minutes * 60 + seconds;
};

export const resolveEraFromDate = (dateValue) => {
  if (!dateValue) return "2021-2026";
  const year = new Date(dateValue).getUTCFullYear();
  if (!Number.isFinite(year)) return "2021-2026";
  if (year >= 2021) return "2021-2026";
  if (year >= 2011) return "2011-2020";
  if (year >= 2000) return "2000-2010";
  return "classic";
};

const resolveLanguageTag = (title = "", fallbackLanguage = "Hindi") => {
  for (const hint of EXPLICIT_LANGUAGE_HINTS) {
    if (hint.regex.test(title)) {
      return hint.language;
    }
  }
  return fallbackLanguage;
};

const extractSongAndMovieMeta = (rawTitle = "", playlistEntry = {}) => {
  const cleaned = String(rawTitle).replace(/\s+/g, " ").trim();
  const segments = cleaned
    .split(/\s+\|\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  const primaryTitle = segments[0] || cleaned;
  let movieTitle = playlistEntry.movieTitleHint || "";
  if (!movieTitle && segments.length >= 2) {
    const candidate = segments[1].replace(/\b(4K|HD|Full\s+Video|Lyrical)\b/gi, "").trim();
    if (candidate && candidate.length <= 60) {
      movieTitle = candidate;
    }
  }

  return {
    title: primaryTitle,
    movieTitle,
  };
};

const isVideoEligibleForRegion = (regionRestriction, regionCode) => {
  if (!regionRestriction || typeof regionRestriction !== "object") return true;
  const blocked = Array.isArray(regionRestriction.blocked)
    ? regionRestriction.blocked.map((c) => String(c).toUpperCase())
    : [];
  if (blocked.includes(regionCode)) return false;

  const allowed = Array.isArray(regionRestriction.allowed)
    ? regionRestriction.allowed.map((c) => String(c).toUpperCase())
    : null;
  if (allowed && allowed.length > 0 && !allowed.includes(regionCode)) {
    return false;
  }
  return true;
};

const pickBestThumbnail = (thumbnails = {}, videoId = "") => {
  return (
    thumbnails.high?.url ||
    thumbnails.medium?.url ||
    thumbnails.standard?.url ||
    thumbnails.default?.url ||
    (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : "")
  );
};

const setCachedEntry = (cacheKey, data) => {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    responseCache.delete(oldestKey);
  }
  responseCache.set(cacheKey, { createdAt: Date.now(), data });
};

const callYouTubeApi = async (
  resource,
  paramsObj,
  fetchImpl = globalThis.fetch
) => {
  const apiKey = getYouTubeApiKey();
  const params = new URLSearchParams({ ...paramsObj, key: apiKey });
  const cacheKey = `${resource}:${new URLSearchParams(paramsObj).toString()}`;

  const cached = responseCache.get(cacheKey);
  if (cached && Date.now() - cached.createdAt < API_CACHE_TTL_MS) {
    return cached.data;
  }

  let response;
  try {
    response = await fetchImpl(`${YOUTUBE_API_BASE}/${resource}?${params.toString()}`, {
      headers: { Accept: "application/json" },
    });
  } catch {
    const error = new Error("Unable to reach YouTube Data API");
    error.statusCode = 502;
    throw error;
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const reason = payload?.error?.errors?.[0]?.reason || "";
    const apiMsg =
      payload?.error?.message || `YouTube API returned HTTP ${response.status}`;

    const error = new Error(
      reason === "quotaExceeded"
        ? "Daily YouTube API quota reached. Cached catalogue remains available."
        : apiMsg
    );
    error.statusCode =
      reason === "quotaExceeded" ? 429 : response.status === 404 ? 404 : 502;
    error.reason = reason;
    throw error;
  }

  setCachedEntry(cacheKey, payload);
  return payload;
};

/**
 * Normalize a verified YouTube video resource into the unified MelodyMate Song shape.
 */
export const normalizeYouTubeVideo = (
  videoItem,
  playlistEntry = {},
  syncedAt = new Date(),
  rankBoost = 0
) => {
  const videoId = String(videoItem?.id || "").trim();
  const snippet = videoItem?.snippet;
  const status = videoItem?.status;
  const contentDetails = videoItem?.contentDetails;
  const statistics = videoItem?.statistics;

  if (!videoId || !snippet || !status) return null;
  if (status.privacyStatus !== "public") return null;
  if (status.embeddable !== true) return null;

  const regionCode = getPreferredRegionCode();
  if (!isVideoEligibleForRegion(contentDetails?.regionRestriction, regionCode)) {
    return null;
  }

  const rawTitle = String(snippet.title || "").trim();
  if (
    !rawTitle ||
    rawTitle === "Deleted video" ||
    rawTitle === "Private video" ||
    EXCLUDED_TITLE_REGEX.test(rawTitle)
  ) {
    return null;
  }

  const duration = parseIsoDurationToSeconds(contentDetails?.duration || "");
  if (
    duration > 0 &&
    (duration < MIN_SONG_DURATION_SECONDS || duration > MAX_SONG_DURATION_SECONDS)
  ) {
    return null;
  }

  const { title, movieTitle } = extractSongAndMovieMeta(rawTitle, playlistEntry);
  const language = resolveLanguageTag(
    rawTitle,
    playlistEntry.language || "Hindi"
  );
  const channelTitle =
    String(snippet.channelTitle || playlistEntry.channelTitle || "").trim();
  const publishedAt = snippet.publishedAt
    ? new Date(snippet.publishedAt)
    : undefined;
  const era = resolveEraFromDate(publishedAt);
  const viewCount = Number(statistics?.viewCount || 0);
  const viewScore =
    viewCount > 0 ? Math.round(Math.log10(viewCount + 1) * 20) : 0;

  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;

  return {
    title,
    description: String(snippet.description || "").slice(0, 300).trim(),
    artist: channelTitle || "Official Label",
    album: movieTitle || playlistEntry.title || "Movie Songs",
    song: watchUrl,
    streamUrl: watchUrl,
    externalReference: watchUrl,
    artworkUrl: pickBestThumbnail(snippet.thumbnails, videoId),
    sourceType: "youtube",
    externalId: videoId,
    youtubeVideoId: videoId,
    channelTitle,
    channelId: String(snippet.channelId || playlistEntry.channelId || "").trim(),
    playlistId: String(playlistEntry.playlistId || "").trim(),
    embeddable: true,
    movieTitle,
    era,
    language,
    genre: "Movie Songs",
    category: "Movie Songs",
    tags: [
      "youtube",
      "movie-songs",
      language.toLowerCase(),
      era,
    ],
    duration,
    license: "YouTube Standard / Official Label",
    licenseUrl: "https://www.youtube.com/t/terms",
    attribution: channelTitle
      ? `Official Label: ${channelTitle}`
      : "YouTube Official Channel",
    downloadAllowed: false,
    releaseDate: publishedAt,
    popularityScore: Math.max(viewScore + rankBoost, 1),
    isLive: false,
    lastSyncedAt: syncedAt,
  };
};

/**
 * Fetch video IDs from a curated playlist via `playlistItems.list` (1 unit per 50 items, paginated)
 * and hydrate eligibility/metadata via `videos.list` (1 unit per 50 items).
 */
export const fetchCuratedPlaylistVideos = async (
  playlistEntry,
  { fetchImpl = globalThis.fetch, syncedAt = new Date(), maxPages = 3 } = {}
) => {
  const targetMaxItems = Math.min(Math.max(playlistEntry.maxItems || 50, 1), 150);
  const pageLimit = Math.min(Math.max(maxPages, 1), 5);

  const videoIds = [];
  const seen = new Set();
  let pageToken = "";
  let pagesFetched = 0;

  while (videoIds.length < targetMaxItems && pagesFetched < pageLimit) {
    const remaining = targetMaxItems - videoIds.length;
    const perPage = Math.min(remaining, 50);
    const params = {
      part: "contentDetails,status",
      playlistId: playlistEntry.playlistId,
      maxResults: String(perPage),
    };
    if (pageToken) {
      params.pageToken = pageToken;
    }

    const itemsPayload = await callYouTubeApi(
      "playlistItems",
      params,
      fetchImpl
    );
    pagesFetched += 1;

    const items = Array.isArray(itemsPayload?.items) ? itemsPayload.items : [];
    for (const item of items) {
      const vid = item?.contentDetails?.videoId?.trim();
      const privacy = item?.status?.privacyStatus;
      if (!vid || seen.has(vid)) continue;
      if (privacy && privacy !== "public") continue;
      seen.add(vid);
      videoIds.push(vid);
    }

    pageToken = itemsPayload?.nextPageToken || "";
    if (!pageToken || items.length === 0) break;
  }

  if (videoIds.length === 0) {
    return { tracks: [], unavailableIds: [], pagesFetched };
  }

  const tracks = [];
  const unavailableIds = [];

  for (let offset = 0; offset < videoIds.length; offset += 50) {
    const batch = videoIds.slice(offset, offset + 50);
    const videosPayload = await callYouTubeApi(
      "videos",
      {
        part: "snippet,contentDetails,status,statistics",
        id: batch.join(","),
        maxResults: String(batch.length),
      },
      fetchImpl
    );

    const videoItems = Array.isArray(videosPayload?.items)
      ? videosPayload.items
      : [];
    const returnedMap = new Map(videoItems.map((v) => [v.id, v]));

    batch.forEach((vid, index) => {
      const rawVideo = returnedMap.get(vid);
      if (!rawVideo) {
        unavailableIds.push(vid);
        return;
      }
      const rankBoost = Math.max(30 - (offset + index), 0);
      const normalized = normalizeYouTubeVideo(
        rawVideo,
        playlistEntry,
        syncedAt,
        rankBoost
      );
      if (normalized) {
        tracks.push(normalized);
      } else {
        unavailableIds.push(vid);
      }
    });
  }

  return { tracks, unavailableIds, pagesFetched };
};

export const upsertYouTubeTracks = async (normalizedTracks) => {
  if (!normalizedTracks.length) {
    return { insertedCount: 0, updatedCount: 0 };
  }

  const operations = normalizedTracks.map((track) => ({
    updateOne: {
      filter: { sourceType: "youtube", externalId: track.externalId },
      update: { $set: track },
      upsert: true,
    },
  }));

  const result = await Song.bulkWrite(operations, { ordered: false });
  return {
    insertedCount: result.upsertedCount || 0,
    updatedCount: result.modifiedCount || 0,
  };
};

const runWithConcurrency = async (items, worker, concurrency = 4) => {
  const results = [];
  let cursor = 0;

  const runWorker = async () => {
    while (cursor < items.length) {
      const currentIndex = cursor++;
      results[currentIndex] = await worker(items[currentIndex], currentIndex);
    }
  };

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => runWorker()
  );
  await Promise.all(workers);
  return results;
};

/**
 * Sync verified official Indian movie-song playlists into MongoDB with cooldown and quota protection.
 */
export const syncYouTubeCatalog = async ({
  language = "all",
  force = false,
  cooldownMs = DEFAULT_SYNC_COOLDOWN_MS,
  playlists = CURATED_YOUTUBE_PLAYLISTS,
  fetchImpl = globalThis.fetch,
} = {}) => {
  getYouTubeApiKey();

  const normalizedLang = String(language || "all").trim();
  const isAllLanguages =
    !normalizedLang || normalizedLang.toLowerCase() === "all";

  const targetPlaylists = isAllLanguages
    ? playlists
    : playlists.filter(
        (p) => p.language.toLowerCase() === normalizedLang.toLowerCase()
      );

  if (targetPlaylists.length === 0) {
    const error = new Error(
      `Unsupported movie language "${language}". Supported: ${YOUTUBE_MOVIE_LANGUAGES.join(", ")}`
    );
    error.statusCode = 400;
    throw error;
  }

  if (!force) {
    const cooldownFilter = isAllLanguages
      ? { sourceType: "youtube" }
      : {
          sourceType: "youtube",
          language: new RegExp(`^${normalizedLang}$`, "i"),
        };
    const latestDoc = await Song.findOne(cooldownFilter)
      .sort({ lastSyncedAt: -1 })
      .select("lastSyncedAt")
      .lean();

    if (
      latestDoc?.lastSyncedAt &&
      Date.now() - new Date(latestDoc.lastSyncedAt).getTime() < cooldownMs
    ) {
      return {
        skippedCooldown: true,
        language: isAllLanguages ? "all" : normalizedLang,
        lastSyncedAt: latestDoc.lastSyncedAt,
        syncedCount: 0,
        insertedCount: 0,
        updatedCount: 0,
        playlistErrors: [],
      };
    }
  }

  const syncedAt = new Date();
  const dedupedByVideoId = new Map();
  const unavailableSet = new Set();
  const playlistErrors = [];
  let quotaUnitsEstimated = 0;

  await runWithConcurrency(
    targetPlaylists,
    async (playlistEntry) => {
      try {
        quotaUnitsEstimated += 2;
        const { tracks, unavailableIds } = await fetchCuratedPlaylistVideos(
          playlistEntry,
          { fetchImpl, syncedAt }
        );
        for (const vid of unavailableIds) {
          unavailableSet.add(vid);
        }
        for (const track of tracks) {
          const existing = dedupedByVideoId.get(track.externalId);
          if (!existing || track.popularityScore > existing.popularityScore) {
            dedupedByVideoId.set(track.externalId, track);
          }
        }
      } catch (err) {
        if (err?.statusCode === 429 || err?.statusCode === 503) {
          throw err;
        }
        playlistErrors.push({
          playlistId: playlistEntry.playlistId,
          language: playlistEntry.language,
          message: err?.message || "Playlist sync failed",
        });
      }
    },
    4
  );

  // If a previously valid video became unavailable/private/non-embeddable, hide it cleanly
  const validTracks = Array.from(dedupedByVideoId.values());
  const unavailableToHide = Array.from(unavailableSet).filter(
    (vid) => !dedupedByVideoId.has(vid)
  );
  if (unavailableToHide.length > 0) {
    await Song.updateMany(
      { sourceType: "youtube", externalId: { $in: unavailableToHide } },
      { $set: { embeddable: false, lastSyncedAt: syncedAt } }
    );
  }

  const { insertedCount, updatedCount } = await upsertYouTubeTracks(validTracks);

  const byLanguage = {};
  for (const track of validTracks) {
    byLanguage[track.language] = (byLanguage[track.language] || 0) + 1;
  }

  return {
    skippedCooldown: false,
    language: isAllLanguages ? "all" : normalizedLang,
    lastSyncedAt: syncedAt,
    syncedCount: validTracks.length,
    insertedCount,
    updatedCount,
    byLanguage,
    playlistsProcessed: targetPlaylists.length - playlistErrors.length,
    playlistErrors,
    quotaUnitsEstimated,
  };
};

/**
 * Mark a specific video unavailable/unembeddable after live player failure verification with YouTube API.
 */
export const verifyYouTubeVideoStatus = async (
  videoId,
  fetchImpl = globalThis.fetch
) => {
  const cleanId = String(videoId || "").trim();
  if (!/^[a-zA-Z0-9_-]{11}$/.test(cleanId)) {
    const error = new Error("Invalid YouTube video ID");
    error.statusCode = 400;
    throw error;
  }

  if (!isYouTubeConfigured()) {
    return { videoId: cleanId, embeddable: true, checked: false };
  }

  const payload = await callYouTubeApi(
    "videos",
    {
      part: "status,contentDetails",
      id: cleanId,
    },
    fetchImpl
  );

  const item = Array.isArray(payload?.items) ? payload.items[0] : null;
  const regionCode = getPreferredRegionCode();
  const isAvailable = Boolean(
    item &&
      item.status?.privacyStatus === "public" &&
      item.status?.embeddable === true &&
      isVideoEligibleForRegion(item.contentDetails?.regionRestriction, regionCode)
  );

  if (!isAvailable) {
    await Song.updateMany(
      { sourceType: "youtube", externalId: cleanId },
      { $set: { embeddable: false, lastSyncedAt: new Date() } }
    );
  }

  return { videoId: cleanId, embeddable: isAvailable, checked: true };
};

export const getCuratedYouTubeRegistrySummary = (language = "all") => {
  const norm = String(language || "all").trim().toLowerCase();
  const filtered =
    norm === "all"
      ? CURATED_YOUTUBE_PLAYLISTS
      : CURATED_YOUTUBE_PLAYLISTS.filter(
          (item) => item.language.toLowerCase() === norm
        );

  return filtered.map((item) => ({
    playlistId: item.playlistId,
    title: item.title,
    language: item.language,
    channelTitle: item.channelTitle,
    channelHandle: item.channelHandle,
    channelId: item.channelId,
  }));
};

/**
 * On-demand live YouTube search (categoryId=10 Music, videoEmbeddable=true).
 * Results are cached in MongoDB so repeat searches consume 0 YouTube API quota.
 */
export const searchYouTubeVideos = async (
  { q = "", language = "all", limit = 20 } = {},
  fetchImpl = globalThis.fetch
) => {
  const cleanQuery = String(q || "").trim();
  if (!cleanQuery) {
    const error = new Error("Provide a song, movie, or artist name to search");
    error.statusCode = 400;
    throw error;
  }

  const normalizedLang = String(language || "all").trim();
  const isSpecificLang =
    normalizedLang && normalizedLang.toLowerCase() !== "all";
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 25);

  const searchQuery = isSpecificLang
    ? `${cleanQuery} ${normalizedLang} song`
    : `${cleanQuery} song`;

  const searchPayload = await callYouTubeApi(
    "search",
    {
      part: "id",
      type: "video",
      videoCategoryId: "10", // Music
      videoEmbeddable: "true",
      maxResults: String(safeLimit),
      q: searchQuery,
      regionCode: getPreferredRegionCode(),
    },
    fetchImpl
  );

  const searchItems = Array.isArray(searchPayload?.items)
    ? searchPayload.items
    : [];
  const videoIds = [
    ...new Set(
      searchItems
        .map((item) => item?.id?.videoId?.trim())
        .filter((id) => id && /^[a-zA-Z0-9_-]{11}$/.test(id))
    ),
  ];

  if (videoIds.length === 0) {
    return { tracks: [], cached: false };
  }

  const videosPayload = await callYouTubeApi(
    "videos",
    {
      part: "snippet,contentDetails,status,statistics",
      id: videoIds.join(","),
      maxResults: String(videoIds.length),
    },
    fetchImpl
  );

  const videoItems = Array.isArray(videosPayload?.items)
    ? videosPayload.items
    : [];
  const returnedMap = new Map(videoItems.map((v) => [v.id, v]));
  const syncedAt = new Date();
  const fallbackLanguage = isSpecificLang ? normalizedLang : "Hindi";

  const tracks = [];
  videoIds.forEach((vid, index) => {
    const rawVideo = returnedMap.get(vid);
    if (!rawVideo) return;
    const normalized = normalizeYouTubeVideo(
      rawVideo,
      { language: fallbackLanguage, playlistId: "" },
      syncedAt,
      Math.max(25 - index, 0)
    );
    if (normalized) {
      tracks.push(normalized);
    }
  });

  if (tracks.length > 0) {
    await upsertYouTubeTracks(tracks);
  }

  return { tracks, cached: false };
};
