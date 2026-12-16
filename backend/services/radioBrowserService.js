import Song from "../models/Song.js";

const RADIO_BROWSER_MIRRORS = [
  "https://de1.api.radio-browser.info",
  "https://nl1.api.radio-browser.info",
  "https://at1.api.radio-browser.info",
];
const USER_AGENT = "MelodyMate/1.0 (https://github.com/dhathri25/MelodyMate)";
const DEFAULT_RADIO_SYNC_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours
const LIVE_RADIO_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_RADIO_CACHE_ENTRIES = 40;

const radioSearchCache = new Map();

export const RADIO_SYNC_BUCKETS = [
  { key: "telugu", label: "Telugu Radio", language: "telugu", limit: 20 },
  { key: "tamil", label: "Tamil Radio", language: "tamil", limit: 20 },
  { key: "hindi", label: "Hindi Radio", language: "hindi", limit: 20 },
  { key: "malayalam", label: "Malayalam Radio", language: "malayalam", limit: 20 },
  { key: "english", label: "English Radio", language: "english", limit: 15 },
  {
    key: "devotional",
    label: "Devotional Radio",
    tag: "devotional",
    category: "Devotional",
    genre: "Devotional",
    limit: 15,
  },
  {
    key: "bhajan",
    label: "Bhajan Radio",
    tag: "bhajan",
    category: "Devotional",
    genre: "Devotional",
    limit: 10,
  },
  {
    key: "carnatic",
    label: "Carnatic Radio",
    tag: "carnatic",
    category: "Classical",
    genre: "Classical",
    limit: 10,
  },
  {
    key: "classical_indian",
    label: "Indian Classical Radio",
    tag: "indian classical",
    category: "Classical",
    genre: "Classical",
    limit: 10,
  },
];

const LANGUAGE_NORMALIZE_MAP = {
  telugu: "Telugu",
  tamil: "Tamil",
  hindi: "Hindi",
  malayalam: "Malayalam",
  english: "English",
};

const BLOCKED_STREAM_EXTENSIONS = [".pls", ".m3u", ".asx", ".ram"];

const fetchFromRadioMirror = async (
  endpointPath,
  fetchImpl = globalThis.fetch
) => {
  let lastError = null;

  for (const mirror of RADIO_BROWSER_MIRRORS) {
    try {
      const response = await fetchImpl(`${mirror}${endpointPath}`, {
        headers: {
          Accept: "application/json",
          "User-Agent": USER_AGENT,
        },
      });
      if (!response.ok) {
        lastError = new Error(`Radio Browser returned HTTP ${response.status}`);
        continue;
      }
      const data = await response.json();
      if (Array.isArray(data)) {
        return data;
      }
      lastError = new Error("Unexpected Radio Browser response format");
    } catch (error) {
      lastError = error;
    }
  }

  const wrapped = new Error(
    lastError?.message || "Unable to reach Radio Browser API"
  );
  wrapped.statusCode = 502;
  throw wrapped;
};

export const isValidRadioStreamUrl = (url = "") => {
  const trimmed = String(url || "").trim();
  // Require HTTPS so streams play cleanly across both local dev and HTTPS Vercel frontend
  if (!/^https:\/\//i.test(trimmed)) return false;

  const lowerWithoutQuery = trimmed.split("?")[0].toLowerCase();
  if (BLOCKED_STREAM_EXTENSIONS.some((ext) => lowerWithoutQuery.endsWith(ext))) {
    return false;
  }

  try {
    const parsed = new URL(trimmed);
    return Boolean(parsed.hostname);
  } catch {
    return false;
  }
};

const resolveStationLanguage = (station, hint = {}) => {
  const rawLangs = String(station?.language || "")
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);

  if (hint.language) {
    const preferred = LANGUAGE_NORMALIZE_MAP[hint.language.toLowerCase()];
    if (preferred && (rawLangs.length === 0 || rawLangs.includes(hint.language.toLowerCase()))) {
      return preferred;
    }
  }

  for (const langCode of rawLangs) {
    if (LANGUAGE_NORMALIZE_MAP[langCode]) {
      return LANGUAGE_NORMALIZE_MAP[langCode];
    }
  }

  return "";
};

const resolveStationCategoryAndGenre = (station, tags = [], hint = {}) => {
  const combined = `${station?.name || ""} ${tags.join(" ")}`.toLowerCase();

  if (
    hint.category === "Devotional" ||
    /devotional|bhakti|bhajan|sai|ttd|tirumala|tirupati|spiritual|kirtan|gospel|christian|quran/.test(
      combined
    )
  ) {
    return { genre: "Devotional", category: "Devotional" };
  }

  if (
    hint.category === "Classical" ||
    /carnatic|hindustani|raagam|classical/.test(combined)
  ) {
    return { genre: "Classical", category: "Classical" };
  }

  if (/folk/.test(combined)) {
    return { genre: "Folk", category: "Folk" };
  }

  if (/instrumental/.test(combined)) {
    return { genre: "Instrumental", category: "Instrumental" };
  }

  return {
    genre: hint.genre || "Live Radio",
    category: hint.category || "Live Radio",
  };
};

/**
 * Normalize a Radio Browser station into MelodyMate's unified Song shape (`sourceType: "radio"`, `isLive: true`).
 */
export const normalizeRadioStation = (
  station,
  hint = {},
  syncedAt = new Date()
) => {
  if (!station || !station.stationuuid || !station.name) return null;
  if (station.lastcheckok === 0) return null;

  const streamUrl = (station.url_resolved || station.url || "").trim();
  if (!isValidRadioStreamUrl(streamUrl)) {
    return null;
  }

  const rawTags = String(station.tags || "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  if (hint.tag && !rawTags.includes(hint.tag.toLowerCase())) {
    rawTags.push(hint.tag.toLowerCase());
  }

  const tags = [...new Set(rawTags)];
  const language = resolveStationLanguage(station, hint);
  const { genre, category } = resolveStationCategoryAndGenre(
    station,
    tags,
    hint
  );
  const stationName = station.name.trim();
  const artworkUrl =
    station.favicon && /^https:\/\//i.test(station.favicon.trim())
      ? station.favicon.trim()
      : "";

  return {
    title: stationName,
    artist: station.country?.trim()
      ? `${station.country.trim()} · Live FM`
      : "Live Internet Radio",
    album: language ? `${language} Radio` : "Live Radio",
    description: tags.length
      ? `Live radio station (${tags.slice(0, 5).join(", ")})`
      : "Live internet radio broadcast via Radio Browser",
    sourceType: "radio",
    isLive: true,
    externalId: String(station.stationuuid),
    externalReference: station.homepage?.trim() || "",
    streamUrl,
    song: streamUrl,
    artworkUrl,
    language,
    genre,
    category,
    tags,
    duration: 0,
    license: "Live Broadcast",
    licenseUrl: "https://www.radio-browser.info/",
    attribution: `${stationName} · Live stream via Radio Browser`,
    downloadAllowed: false,
    country: station.country?.trim() || "",
    codec: station.codec?.trim() || "",
    bitrate: Number.isFinite(Number(station.bitrate))
      ? Math.max(0, Number(station.bitrate))
      : 0,
    popularityScore: Number.isFinite(Number(station.votes))
      ? Math.max(0, Number(station.votes))
      : 0,
    lastSyncedAt: syncedAt,
  };
};

/**
 * Query Radio Browser stations by language, tag, or name search.
 */
export const fetchRadioStations = async (
  { q = "", language = "", tag = "", limit = 20 } = {},
  fetchImpl = globalThis.fetch
) => {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
  const queryParams = new URLSearchParams({
    limit: String(safeLimit),
    order: "clickcount",
    reverse: "true",
    hidebroken: "true",
  });

  if (q && q.trim()) {
    queryParams.set("name", q.trim());
    if (language && language.trim()) {
      queryParams.set("language", language.trim().toLowerCase());
    }
    if (tag && tag.trim()) {
      queryParams.set("tag", tag.trim().toLowerCase());
    }
    return fetchFromRadioMirror(
      `/json/stations/search?${queryParams.toString()}`,
      fetchImpl
    );
  }

  if (language && language.trim()) {
    const encoded = encodeURIComponent(language.trim().toLowerCase());
    return fetchFromRadioMirror(
      `/json/stations/bylanguage/${encoded}?${queryParams.toString()}`,
      fetchImpl
    );
  }

  if (tag && tag.trim()) {
    const encoded = encodeURIComponent(tag.trim().toLowerCase());
    return fetchFromRadioMirror(
      `/json/stations/bytag/${encoded}?${queryParams.toString()}`,
      fetchImpl
    );
  }

  return fetchFromRadioMirror(
    `/json/stations/topvote?${queryParams.toString()}`,
    fetchImpl
  );
};

export const upsertRadioStations = async (stations) => {
  if (!stations.length) {
    return { insertedCount: 0, updatedCount: 0 };
  }

  const operations = stations.map((station) => ({
    updateOne: {
      filter: { sourceType: "radio", externalId: station.externalId },
      update: { $set: station },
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
 * Sync regional and category radio stations into MongoDB while preventing duplicates.
 */
export const syncRadioCatalog = async ({
  force = false,
  cooldownMs = DEFAULT_RADIO_SYNC_COOLDOWN_MS,
  buckets = RADIO_SYNC_BUCKETS,
  fetchImpl = globalThis.fetch,
} = {}) => {
  if (!force) {
    const latestDoc = await Song.findOne({ sourceType: "radio" })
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
  const byStationUuid = new Map();
  const seenStreamUrls = new Set();

  for (const bucket of buckets) {
    const rawStations = await fetchRadioStations(
      {
        language: bucket.language || "",
        tag: bucket.tag || "",
        limit: bucket.limit,
      },
      fetchImpl
    );

    for (const rawStation of rawStations) {
      const normalized = normalizeRadioStation(
        rawStation,
        {
          language: bucket.language,
          tag: bucket.tag,
          category: bucket.category,
          genre: bucket.genre,
        },
        syncedAt
      );
      if (!normalized) continue;

      const existing = byStationUuid.get(normalized.externalId);
      if (existing) {
        existing.tags = [...new Set([...existing.tags, ...normalized.tags])];
        continue;
      }

      const streamKey = normalized.streamUrl.toLowerCase();
      if (seenStreamUrls.has(streamKey)) continue;

      seenStreamUrls.add(streamKey);
      byStationUuid.set(normalized.externalId, normalized);
    }
  }

  const stations = Array.from(byStationUuid.values());
  const { insertedCount, updatedCount } = await upsertRadioStations(stations);

  return {
    skippedCooldown: false,
    lastSyncedAt: syncedAt,
    syncedCount: stations.length,
    insertedCount,
    updatedCount,
  };
};

/**
 * Search Radio Browser live with short caching and upsert valid stations into MongoDB.
 */
export const searchRadioStations = async (
  { q = "", language = "", tag = "", limit = 20 } = {},
  fetchImpl = globalThis.fetch
) => {
  const cacheKey = JSON.stringify({
    q: q.trim().toLowerCase(),
    language: language.trim().toLowerCase(),
    tag: tag.trim().toLowerCase(),
    limit,
  });

  const cached = radioSearchCache.get(cacheKey);
  if (cached && Date.now() - cached.createdAt < LIVE_RADIO_CACHE_TTL_MS) {
    return { stations: cached.stations, cached: true };
  }

  const rawStations = await fetchRadioStations(
    { q, language, tag, limit },
    fetchImpl
  );

  const syncedAt = new Date();
  const seenStreams = new Set();
  const normalizedStations = [];

  for (const rawStation of rawStations) {
    const normalized = normalizeRadioStation(
      rawStation,
      { language, tag },
      syncedAt
    );
    if (!normalized) continue;
    const key = normalized.streamUrl.toLowerCase();
    if (seenStreams.has(key)) continue;
    seenStreams.add(key);
    normalizedStations.push(normalized);
  }

  if (normalizedStations.length > 0) {
    await upsertRadioStations(normalizedStations);
  }

  if (radioSearchCache.size >= MAX_RADIO_CACHE_ENTRIES) {
    const oldestKey = radioSearchCache.keys().next().value;
    radioSearchCache.delete(oldestKey);
  }
  radioSearchCache.set(cacheKey, {
    createdAt: Date.now(),
    stations: normalizedStations,
  });

  return { stations: normalizedStations, cached: false };
};

/**
 * Ping Radio Browser click endpoint when a station begins playing (non-blocking etiquette).
 */
export const pingRadioStationClick = async (
  stationUuid,
  fetchImpl = globalThis.fetch
) => {
  if (!stationUuid || !String(stationUuid).trim()) return false;
  const encoded = encodeURIComponent(String(stationUuid).trim());
  for (const mirror of RADIO_BROWSER_MIRRORS) {
    try {
      const response = await fetchImpl(`${mirror}/json/url/${encoded}`, {
        headers: {
          Accept: "application/json",
          "User-Agent": USER_AGENT,
        },
      });
      if (response.ok) return true;
    } catch {
      // Try next mirror
    }
  }
  return false;
};
