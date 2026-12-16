import Song from "../models/Song.js";

const JAMENDO_TRACKS_ENDPOINT = "https://api.jamendo.com/v3.0/tracks/";
const DEFAULT_SYNC_COOLDOWN_MS = 12 * 60 * 60 * 1000; // 12 hours
const LIVE_SEARCH_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_SEARCH_CACHE_ENTRIES = 50;

const searchResponseCache = new Map();

export const JAMENDO_SYNC_BUCKETS = [
  {
    key: "popular",
    label: "Popular Independent",
    order: "popularity_week_desc",
    category: "Independent",
    limit: 25,
  },
  {
    key: "recent",
    label: "Recently Released",
    order: "releasedate_desc",
    category: "Independent",
    limit: 25,
  },
  {
    key: "pop",
    label: "Pop",
    tags: "pop",
    order: "popularity_week_desc",
    genre: "Pop",
    category: "Pop",
    limit: 15,
  },
  {
    key: "rock",
    label: "Rock",
    tags: "rock",
    order: "popularity_week_desc",
    genre: "Rock",
    category: "Rock",
    limit: 15,
  },
  {
    key: "hiphop",
    label: "Hip-hop",
    tags: "hiphop",
    order: "popularity_week_desc",
    genre: "Hip-hop",
    category: "Hip-hop",
    limit: 15,
  },
  {
    key: "electronic",
    label: "EDM",
    tags: "electronic",
    order: "popularity_week_desc",
    genre: "EDM",
    category: "EDM",
    limit: 15,
  },
  {
    key: "classical",
    label: "Classical",
    tags: "classical",
    order: "popularity_week_desc",
    genre: "Classical",
    category: "Classical",
    limit: 15,
  },
  {
    key: "instrumental",
    label: "Instrumental",
    tags: "instrumental",
    order: "popularity_week_desc",
    genre: "Instrumental",
    category: "Instrumental",
    limit: 15,
  },
  {
    key: "lofi",
    label: "Lo-fi",
    tags: "chillout",
    order: "popularity_week_desc",
    genre: "Lo-fi",
    category: "Lo-fi",
    limit: 15,
  },
  {
    key: "folk",
    label: "Folk",
    tags: "folk",
    order: "popularity_week_desc",
    genre: "Folk",
    category: "Folk",
    limit: 15,
  },
  {
    key: "indian",
    label: "Indian Indie",
    tags: "indian",
    order: "popularity_total_desc",
    genre: "Independent",
    category: "Independent",
    limit: 15,
  },
];

const LANGUAGE_CODE_MAP = {
  en: "English",
  eng: "English",
  hi: "Hindi",
  hin: "Hindi",
  te: "Telugu",
  tel: "Telugu",
  ta: "Tamil",
  tam: "Tamil",
  ml: "Malayalam",
  mal: "Malayalam",
};

const GENRE_KEYWORD_MAP = [
  { match: ["hiphop", "hip-hop", "rap"], label: "Hip-hop" },
  { match: ["electronic", "edm", "dance", "techno", "house", "trance", "dubstep"], label: "EDM" },
  { match: ["rock", "metal", "punk", "grunge", "indierock"], label: "Rock" },
  { match: ["pop", "synthpop", "electropop", "indiepop"], label: "Pop" },
  { match: ["classical", "orchestral", "symphony", "piano", "baroque"], label: "Classical" },
  { match: ["folk", "world", "indian", "acoustic"], label: "Folk" },
  { match: ["lofi", "lo-fi", "chillout", "ambient", "downtempo"], label: "Lo-fi" },
  { match: ["instrumental", "soundtrack", "cinematic"], label: "Instrumental" },
];

export const isJamendoConfigured = () =>
  Boolean(process.env.JAMENDO_CLIENT_ID && process.env.JAMENDO_CLIENT_ID.trim());

const getJamendoClientId = () => {
  const clientId = process.env.JAMENDO_CLIENT_ID?.trim();
  if (!clientId) {
    const error = new Error(
      "JAMENDO_CLIENT_ID is not configured on the server"
    );
    error.statusCode = 503;
    throw error;
  }
  return clientId;
};

export const parseLicenseLabel = (licenseUrl = "") => {
  if (!licenseUrl) return "Creative Commons";
  const ccMatch = licenseUrl.match(
    /creativecommons\.org\/(?:licenses|publicdomain)\/([^/]+)(?:\/([^/]+))?/i
  );
  if (!ccMatch) return "Creative Commons";

  const code = ccMatch[1].toUpperCase();
  const version = ccMatch[2] ? ` ${ccMatch[2]}` : "";
  if (code === "ZERO") return `CC0${version}`;
  return `CC ${code}${version}`;
};

const resolveGenreAndCategory = (tags = [], vocalFlag = "", hint = {}) => {
  if (hint.genre || hint.category) {
    return {
      genre: hint.genre || hint.category,
      category: hint.category || hint.genre,
    };
  }

  for (const tag of tags) {
    const lower = tag.toLowerCase();
    for (const rule of GENRE_KEYWORD_MAP) {
      if (rule.match.some((kw) => lower.includes(kw))) {
        return { genre: rule.label, category: rule.label };
      }
    }
  }

  if (String(vocalFlag).toLowerCase() === "instrumental") {
    return { genre: "Instrumental", category: "Instrumental" };
  }

  return { genre: "Independent", category: "Independent" };
};

const resolveLanguage = (track) => {
  const rawLang = track?.musicinfo?.lang;
  if (typeof rawLang === "string") {
    const mapped = LANGUAGE_CODE_MAP[rawLang.trim().toLowerCase()];
    if (mapped) return mapped;
  }
  return "";
};

const buildTags = (track, hint = {}) => {
  const musicTags = track?.musicinfo?.tags || {};
  const combined = [
    ...(Array.isArray(musicTags.genres) ? musicTags.genres : []),
    ...(Array.isArray(musicTags.instruments) ? musicTags.instruments : []),
    ...(Array.isArray(musicTags.vartags) ? musicTags.vartags : []),
    ...(hint.tags ? String(hint.tags).split("+") : []),
  ];

  return [
    ...new Set(
      combined
        .map((item) => String(item || "").trim().toLowerCase())
        .filter(Boolean)
    ),
  ];
};

/**
 * Normalize a Jamendo v3.0 track response object into MelodyMate's unified Song shape.
 * Returns null if the track lacks a valid external audio stream URL or license info.
 */
export const normalizeJamendoTrack = (track, hint = {}, syncedAt = new Date()) => {
  if (!track || !track.id || !track.name) return null;

  const streamUrl = typeof track.audio === "string" ? track.audio.trim() : "";
  if (!/^https?:\/\//i.test(streamUrl)) {
    return null;
  }

  const licenseUrl =
    typeof track.license_ccurl === "string" ? track.license_ccurl.trim() : "";
  const license = parseLicenseLabel(licenseUrl);
  const artist = track.artist_name?.trim() || "Unknown Artist";
  const tags = buildTags(track, hint);
  const { genre, category } = resolveGenreAndCategory(
    tags,
    track.musicinfo?.vocalinstrumental,
    hint
  );
  const parsedDate = track.releasedate ? new Date(track.releasedate) : null;
  const releaseDate =
    parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : undefined;

  return {
    title: track.name.trim(),
    artist,
    album: track.album_name?.trim() || "Single",
    description: tags.length
      ? `Jamendo independent track (${tags.slice(0, 5).join(", ")})`
      : "Jamendo independent Creative Commons track",
    sourceType: "jamendo",
    externalId: String(track.id),
    externalReference: track.shareurl?.trim() || "",
    streamUrl,
    song: streamUrl,
    artworkUrl: (track.album_image || track.image || "").trim(),
    language: resolveLanguage(track),
    genre,
    category,
    tags,
    duration: Number.isFinite(Number(track.duration))
      ? Math.max(0, Math.round(Number(track.duration)))
      : 0,
    license,
    licenseUrl,
    attribution: `${artist} · ${license} via Jamendo`,
    downloadAllowed: Boolean(track.audiodownload_allowed),
    releaseDate,
    popularityScore: Number.isFinite(hint.popularityScore)
      ? hint.popularityScore
      : 0,
    lastSyncedAt: syncedAt,
  };
};

/**
 * Query Jamendo v3.0 /tracks endpoint without exposing the client_id in logs or errors.
 */
export const fetchJamendoTracks = async (
  {
    search = "",
    tags = "",
    order = "popularity_week_desc",
    limit = 20,
    offset = 0,
  } = {},
  fetchImpl = globalThis.fetch
) => {
  const clientId = getJamendoClientId();
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  const params = new URLSearchParams({
    client_id: clientId,
    format: "json",
    include: "musicinfo+licenses",
    audioformat: "mp32",
    limit: String(safeLimit),
    offset: String(safeOffset),
    order: order || "popularity_week_desc",
  });

  if (search && search.trim()) {
    params.set("search", search.trim());
  }
  if (tags && tags.trim()) {
    params.set("fuzzytags", tags.trim());
  }

  let response;
  try {
    response = await fetchImpl(`${JAMENDO_TRACKS_ENDPOINT}?${params.toString()}`, {
      headers: { Accept: "application/json" },
    });
  } catch {
    const error = new Error("Unable to reach Jamendo API");
    error.statusCode = 502;
    throw error;
  }

  if (!response.ok) {
    const error = new Error(`Jamendo API returned HTTP ${response.status}`);
    error.statusCode = response.status === 429 ? 429 : 502;
    throw error;
  }

  const payload = await response.json();
  if (payload?.headers?.status && payload.headers.status !== "success") {
    const msg =
      payload.headers.error_message || "Jamendo API rejected the request";
    const error = new Error(msg);
    error.statusCode = 502;
    throw error;
  }

  return Array.isArray(payload?.results) ? payload.results : [];
};

/**
 * Upsert normalized Jamendo tracks into MongoDB without creating duplicates.
 */
export const upsertJamendoTracks = async (normalizedTracks) => {
  if (!normalizedTracks.length) {
    return { insertedCount: 0, updatedCount: 0 };
  }

  const operations = normalizedTracks.map((track) => ({
    updateOne: {
      filter: { sourceType: "jamendo", externalId: track.externalId },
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

/**
 * Sync curated Jamendo buckets into MongoDB while honoring a cooldown window.
 */
export const syncJamendoCatalog = async ({
  force = false,
  cooldownMs = DEFAULT_SYNC_COOLDOWN_MS,
  buckets = JAMENDO_SYNC_BUCKETS,
  fetchImpl = globalThis.fetch,
} = {}) => {
  getJamendoClientId();

  if (!force) {
    const latestDoc = await Song.findOne({ sourceType: "jamendo" })
      .sort({ lastSyncedAt: -1 })
      .select("lastSyncedAt")
      .lean();

    if (
      latestDoc?.lastSyncedAt &&
      Date.now() - new Date(latestDoc.lastSyncedAt).getTime() < cooldownMs
    ) {
      return {
        skippedCooldown: true,
        lastSyncedAt: latestDoc.lastSyncedAt,
        syncedCount: 0,
        insertedCount: 0,
        updatedCount: 0,
      };
    }
  }

  const syncedAt = new Date();
  const dedupedByExternalId = new Map();

  for (const bucket of buckets) {
    const rawTracks = await fetchJamendoTracks(
      {
        tags: bucket.tags || "",
        order: bucket.order,
        limit: bucket.limit,
      },
      fetchImpl
    );

    rawTracks.forEach((rawTrack, index) => {
      const rankScore =
        bucket.order === "popularity_week_desc"
          ? Math.max(100 - index, 1)
          : 0;
      const normalized = normalizeJamendoTrack(
        rawTrack,
        {
          genre: bucket.genre,
          category: bucket.category,
          tags: bucket.tags,
          popularityScore: rankScore,
        },
        syncedAt
      );
      if (!normalized) return;

      const existing = dedupedByExternalId.get(normalized.externalId);
      if (!existing) {
        dedupedByExternalId.set(normalized.externalId, normalized);
      } else {
        existing.popularityScore = Math.max(
          existing.popularityScore,
          normalized.popularityScore
        );
        existing.tags = [...new Set([...existing.tags, ...normalized.tags])];
      }
    });
  }

  const tracks = Array.from(dedupedByExternalId.values());
  const { insertedCount, updatedCount } = await upsertJamendoTracks(tracks);

  return {
    skippedCooldown: false,
    lastSyncedAt: syncedAt,
    syncedCount: tracks.length,
    insertedCount,
    updatedCount,
  };
};

/**
 * Search Jamendo live with short in-memory caching and upsert results into MongoDB.
 */
export const searchJamendoTracks = async (
  { q = "", tags = "", order = "popularity_week_desc", limit = 20 } = {},
  fetchImpl = globalThis.fetch
) => {
  const cacheKey = JSON.stringify({
    q: q.trim().toLowerCase(),
    tags: tags.trim().toLowerCase(),
    order,
    limit,
  });

  const cached = searchResponseCache.get(cacheKey);
  if (cached && Date.now() - cached.createdAt < LIVE_SEARCH_CACHE_TTL_MS) {
    return { tracks: cached.tracks, cached: true };
  }

  const rawTracks = await fetchJamendoTracks(
    { search: q, tags, order, limit },
    fetchImpl
  );

  const syncedAt = new Date();
  const normalizedTracks = rawTracks
    .map((track, index) =>
      normalizeJamendoTrack(
        track,
        {
          tags,
          popularityScore:
            order === "popularity_week_desc" ? Math.max(50 - index, 1) : 0,
        },
        syncedAt
      )
    )
    .filter(Boolean);

  if (normalizedTracks.length > 0) {
    await upsertJamendoTracks(normalizedTracks);
  }

  if (searchResponseCache.size >= MAX_SEARCH_CACHE_ENTRIES) {
    const oldestKey = searchResponseCache.keys().next().value;
    searchResponseCache.delete(oldestKey);
  }
  searchResponseCache.set(cacheKey, {
    createdAt: Date.now(),
    tracks: normalizedTracks,
  });

  return { tracks: normalizedTracks, cached: false };
};
