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
    key: "telugu",
    label: "Telugu",
    lang: "te",
    order: "popularity_total_desc",
    limit: 35,
  },
  {
    key: "tamil",
    label: "Tamil",
    lang: "ta",
    order: "popularity_total_desc",
    limit: 15,
  },
  {
    key: "hindi",
    label: "Hindi",
    lang: "hi",
    order: "popularity_total_desc",
    limit: 35,
  },
  {
    key: "malayalam",
    label: "Malayalam",
    lang: "ml",
    order: "popularity_total_desc",
    limit: 10,
  },
  {
    key: "bhajan",
    label: "Devotional / Bhajan",
    search: "bhajan",
    order: "popularity_total_desc",
    genre: "Devotional",
    category: "Devotional",
    limit: 25,
  },
  {
    key: "carnatic",
    label: "Carnatic Classical",
    search: "carnatic",
    order: "popularity_total_desc",
    genre: "Classical",
    category: "Classical",
    limit: 20,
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
    limit: 25,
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
    limit: 25,
  },
  {
    key: "indian",
    label: "Indian Indie",
    tags: "indian",
    order: "popularity_total_desc",
    limit: 20,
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

const DEVOTIONAL_KEYWORDS = [
  "bhajan",
  "kirtan",
  "sankirtana",
  "mantra",
  "devotional",
  "bhakti",
  "aarti",
  "arti",
  "krishna",
  "govinda",
  "radha",
  "shiva",
  "rama",
  "hanuman",
  "stotra",
  "chalisa",
  "gayatri",
  "devi",
  "murugan",
  "venkateswara",
];

const CARNATIC_KEYWORDS = [
  "carnatic",
  "raga",
  "kriti",
  "keertana",
  "kirtana",
  "thyagaraja",
  "tyagaraja",
  "veena",
  "mridangam",
  "hindolam",
  "bhairavi",
  "virutham",
];

const MALAYALAM_VERIFICATION_REGEX =
  /[\u0D00-\u0D7F]|malayalam|kerala|mollywood|kochi|thrissur|thiruvananthapuram|onam/i;

const GENRE_KEYWORD_MAP = [
  { match: DEVOTIONAL_KEYWORDS, label: "Devotional" },
  { match: CARNATIC_KEYWORDS, label: "Classical" },
  { match: ["hiphop", "hip-hop", "rap"], label: "Hip-hop" },
  {
    match: ["electronic", "edm", "dance", "techno", "house", "trance", "dubstep"],
    label: "EDM",
  },
  { match: ["rock", "metal", "punk", "grunge", "indierock"], label: "Rock" },
  { match: ["pop", "synthpop", "electropop", "indiepop"], label: "Pop" },
  { match: ["classical", "orchestral", "symphony", "piano", "baroque"], label: "Classical" },
  { match: ["folk", "world", "acoustic"], label: "Folk" },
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

const combineTrackText = (track, tags = []) =>
  [
    track?.name,
    track?.artist_name,
    track?.album_name,
    ...tags,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

const isTrackEligibleForBucket = (track, tags, hint = {}) => {
  const combined = combineTrackText(track, tags);

  // Jamendo's lang=ml occasionally contains misclassified non-Malayalam uploads (e.g. Malawi)
  if (hint.lang === "ml") {
    const rawLang = String(track?.musicinfo?.lang || "").trim().toLowerCase();
    return rawLang === "ml" && MALAYALAM_VERIFICATION_REGEX.test(combined);
  }

  if (hint.key === "bhajan") {
    return DEVOTIONAL_KEYWORDS.some((kw) => combined.includes(kw));
  }

  if (hint.key === "carnatic") {
    return CARNATIC_KEYWORDS.some((kw) => combined.includes(kw));
  }

  return true;
};

const resolveGenreAndCategory = (track, tags = [], vocalFlag = "", hint = {}) => {
  const combined = combineTrackText(track, tags);

  if (DEVOTIONAL_KEYWORDS.some((kw) => combined.includes(kw))) {
    return { genre: "Devotional", category: "Devotional" };
  }

  if (CARNATIC_KEYWORDS.some((kw) => combined.includes(kw))) {
    return { genre: "Classical", category: "Classical" };
  }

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

const resolveLanguage = (track, tags = []) => {
  const rawLang = track?.musicinfo?.lang;
  if (typeof rawLang === "string") {
    const code = rawLang.trim().toLowerCase();
    const mapped = LANGUAGE_CODE_MAP[code];
    if (mapped === "Malayalam") {
      return MALAYALAM_VERIFICATION_REGEX.test(combineTrackText(track, tags))
        ? "Malayalam"
        : "";
    }
    if (mapped) return mapped;
  }
  return "";
};

const buildTags = (track, hint = {}, derivedGenre = "") => {
  const musicTags = track?.musicinfo?.tags || {};
  const extraTags = [];
  if (hint.key === "carnatic" || CARNATIC_KEYWORDS.some((kw) => combineTrackText(track).includes(kw))) {
    extraTags.push("carnatic");
  }
  if (derivedGenre === "Devotional") {
    extraTags.push("devotional");
  }

  const combined = [
    ...(Array.isArray(musicTags.genres) ? musicTags.genres : []),
    ...(Array.isArray(musicTags.instruments) ? musicTags.instruments : []),
    ...(Array.isArray(musicTags.vartags) ? musicTags.vartags : []),
    ...(hint.tags ? String(hint.tags).split("+") : []),
    ...extraTags,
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
 * Validates direct audio URL, license presence, and regional/category metadata integrity.
 */
export const normalizeJamendoTrack = (track, hint = {}, syncedAt = new Date()) => {
  if (!track || !track.id || !track.name) return null;

  const streamUrl = typeof track.audio === "string" ? track.audio.trim() : "";
  if (!/^https?:\/\//i.test(streamUrl)) {
    return null;
  }

  const licenseUrl =
    typeof track.license_ccurl === "string" ? track.license_ccurl.trim() : "";
  if (!licenseUrl) {
    return null;
  }

  const initialTags = buildTags(track, hint);
  if (!isTrackEligibleForBucket(track, initialTags, hint)) {
    return null;
  }

  const license = parseLicenseLabel(licenseUrl);
  const artist = track.artist_name?.trim() || "Unknown Artist";
  const { genre, category } = resolveGenreAndCategory(
    track,
    initialTags,
    track.musicinfo?.vocalinstrumental,
    hint
  );
  const tags = buildTags(track, hint, genre);
  const language = resolveLanguage(track, tags);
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
    isLive: false,
    externalId: String(track.id),
    externalReference: track.shareurl?.trim() || "",
    streamUrl,
    song: streamUrl,
    artworkUrl: (track.album_image || track.image || "").trim(),
    language,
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
    lang = "",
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
  if (lang && lang.trim()) {
    params.set("lang", lang.trim().toLowerCase());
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

const mergeDuplicateNormalizedTrack = (existing, incoming) => {
  existing.popularityScore = Math.max(
    existing.popularityScore,
    incoming.popularityScore
  );
  existing.tags = [...new Set([...existing.tags, ...incoming.tags])];
  if (!existing.language && incoming.language) {
    existing.language = incoming.language;
  }
  if (existing.genre === "Independent" && incoming.genre !== "Independent") {
    existing.genre = incoming.genre;
    existing.category = incoming.category;
  }
  return existing;
};

/**
 * Sync curated Jamendo genre and regional language buckets into MongoDB with cooldown protection.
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
        search: bucket.search || "",
        tags: bucket.tags || "",
        lang: bucket.lang || "",
        order: bucket.order,
        limit: bucket.limit,
      },
      fetchImpl
    );

    rawTracks.forEach((rawTrack, index) => {
      const rankScore =
        bucket.order === "popularity_week_desc"
          ? Math.max(100 - index, 1)
          : bucket.lang
            ? Math.max(60 - index, 1)
            : 0;
      const normalized = normalizeJamendoTrack(
        rawTrack,
        {
          key: bucket.key,
          lang: bucket.lang,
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
        mergeDuplicateNormalizedTrack(existing, normalized);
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
  { q = "", tags = "", lang = "", order = "popularity_week_desc", limit = 20 } = {},
  fetchImpl = globalThis.fetch
) => {
  const cacheKey = JSON.stringify({
    q: q.trim().toLowerCase(),
    tags: tags.trim().toLowerCase(),
    lang: lang.trim().toLowerCase(),
    order,
    limit,
  });

  const cached = searchResponseCache.get(cacheKey);
  if (cached && Date.now() - cached.createdAt < LIVE_SEARCH_CACHE_TTL_MS) {
    return { tracks: cached.tracks, cached: true };
  }

  const rawTracks = await fetchJamendoTracks(
    { search: q, tags, lang, order, limit },
    fetchImpl
  );

  const syncedAt = new Date();
  const normalizedTracks = rawTracks
    .map((track, index) =>
      normalizeJamendoTrack(
        track,
        {
          tags,
          lang,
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
