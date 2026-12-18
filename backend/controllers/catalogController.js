import Song from "../models/Song.js";
import {
  isJamendoConfigured,
  searchJamendoTracks,
  syncJamendoCatalog,
} from "../services/jamendoService.js";
import {
  pingRadioStationClick,
  searchRadioStations,
  syncRadioCatalog,
} from "../services/radioBrowserService.js";
import {
  getCuratedYouTubeRegistrySummary,
  isYouTubeConfigured,
  searchYouTubeVideos,
  syncYouTubeCatalog,
  verifyYouTubeVideoStatus,
} from "../services/youtubeService.js";
import { YOUTUBE_MOVIE_LANGUAGES } from "../config/curatedYouTubeRegistry.js";

const escapeRegex = (value = "") =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const DEVOTIONAL_TAGS = [
  "devotional",
  "bhajan",
  "bhakti",
  "kirtan",
  "mantra",
  "carnatic",
];

const CATEGORY_FILTER_BUILDERS = {
  telugu: () => ({ language: /^telugu$/i }),
  tamil: () => ({ language: /^tamil$/i }),
  hindi: () => ({ language: /^hindi$/i }),
  malayalam: () => ({ language: /^malayalam$/i }),
  kannada: () => ({ language: /^kannada$/i }),
  english: () => ({ language: /^english$/i }),
  instrumental: () => ({
    $or: [
      { genre: /^instrumental$/i },
      { category: /^instrumental$/i },
      { tags: "instrumental" },
    ],
  }),
  devotional: () => ({
    $or: [
      { genre: /^devotional$/i },
      { category: /^devotional$/i },
      { tags: { $in: DEVOTIONAL_TAGS } },
    ],
  }),
  folk: () => ({
    $or: [{ genre: /^folk$/i }, { category: /^folk$/i }, { tags: "folk" }],
  }),
  movies: () => ({
    $or: [
      { sourceType: "youtube" },
      { category: /^movie\s*songs$/i },
      { genre: /^movie\s*songs$/i },
    ],
  }),
};

const buildSourceCondition = (sourceType) => {
  if (!sourceType || sourceType === "all") return null;
  if (sourceType === "gridfs") {
    return {
      $or: [{ sourceType: "gridfs" }, { sourceType: { $exists: false } }],
    };
  }
  if (sourceType === "songs") {
    return { sourceType: { $ne: "radio" } };
  }
  return { sourceType };
};

const buildCatalogFilter = ({
  filter,
  sourceType,
  language,
  genre,
  category,
  era,
  q,
}) => {
  const conditions = [
    {
      $or: [{ sourceType: { $ne: "youtube" } }, { embeddable: { $ne: false } }],
    },
  ];

  const sourceCondition = buildSourceCondition(sourceType);
  if (sourceCondition) conditions.push(sourceCondition);

  const normalizedFilter = String(filter || "").trim().toLowerCase();
  if (normalizedFilter && CATEGORY_FILTER_BUILDERS[normalizedFilter]) {
    conditions.push(CATEGORY_FILTER_BUILDERS[normalizedFilter]());
  }

  if (language && language !== "all") {
    conditions.push({
      language: new RegExp(`^${escapeRegex(language.trim())}$`, "i"),
    });
  }

  const activeGenre = genre && genre !== "all" ? genre.trim() : "";
  if (activeGenre) {
    const genreRegex = new RegExp(`^${escapeRegex(activeGenre)}$`, "i");
    conditions.push({
      $or: [
        { genre: genreRegex },
        { category: genreRegex },
        { tags: activeGenre.toLowerCase() },
      ],
    });
  }

  if (category && category !== "all") {
    conditions.push({
      category: new RegExp(`^${escapeRegex(category.trim())}$`, "i"),
    });
  }

  if (era && era !== "all") {
    conditions.push({
      era: new RegExp(`^${escapeRegex(era.trim())}$`, "i"),
    });
  }

  if (q && q.trim()) {
    const searchRegex = new RegExp(escapeRegex(q.trim()), "i");
    conditions.push({
      $or: [
        { title: searchRegex },
        { artist: searchRegex },
        { album: searchRegex },
        { movieTitle: searchRegex },
        { channelTitle: searchRegex },
        { language: searchRegex },
        { genre: searchRegex },
        { tags: searchRegex },
      ],
    });
  }

  if (conditions.length === 1) return conditions[0];
  return { $and: conditions };
};

const resolveCatalogSort = (sort = "latest") => {
  if (sort === "popular") {
    return { popularityScore: -1, createdAt: -1 };
  }
  if (sort === "recent") {
    return { releaseDate: -1, createdAt: -1 };
  }
  return { createdAt: -1 };
};

const fetchCatalogMeta = async () => {
  const [
    gridfsCount,
    jamendoCount,
    radioCount,
    youtubeCount,
    latestJamendo,
    latestRadio,
    latestYouTube,
    youtubeLangAgg,
    distinctGenres,
    distinctLanguages,
  ] = await Promise.all([
    Song.countDocuments({
      $or: [{ sourceType: "gridfs" }, { sourceType: { $exists: false } }],
    }),
    Song.countDocuments({ sourceType: "jamendo" }),
    Song.countDocuments({ sourceType: "radio" }),
    Song.countDocuments({
      sourceType: "youtube",
      embeddable: { $ne: false },
    }),
    Song.findOne({ sourceType: "jamendo" })
      .sort({ lastSyncedAt: -1 })
      .select("lastSyncedAt")
      .lean(),
    Song.findOne({ sourceType: "radio" })
      .sort({ lastSyncedAt: -1 })
      .select("lastSyncedAt")
      .lean(),
    Song.findOne({ sourceType: "youtube" })
      .sort({ lastSyncedAt: -1 })
      .select("lastSyncedAt")
      .lean(),
    Song.aggregate([
      { $match: { sourceType: "youtube", embeddable: { $ne: false } } },
      { $group: { _id: "$language", count: { $sum: 1 } } },
    ]),
    Song.distinct("genre"),
    Song.distinct("language"),
  ]);

  const youtubeByLanguage = {};
  YOUTUBE_MOVIE_LANGUAGES.forEach((lang) => {
    youtubeByLanguage[lang] = 0;
  });
  youtubeLangAgg.forEach((entry) => {
    if (entry?._id) {
      youtubeByLanguage[entry._id] = entry.count;
    }
  });

  const youtubeConfigured = isYouTubeConfigured();

  return {
    facets: {
      genres: distinctGenres.filter(Boolean).sort(),
      languages: distinctLanguages.filter(Boolean).sort(),
    },
    meta: {
      jamendoConfigured: isJamendoConfigured(),
      youtubeConfigured,
      gridfsCount,
      jamendoCount,
      radioCount,
      youtubeCount,
      youtubeByLanguage,
      lastJamendoSyncAt: latestJamendo?.lastSyncedAt || null,
      lastRadioSyncAt: latestRadio?.lastSyncedAt || null,
      lastYouTubeSyncAt: latestYouTube?.lastSyncedAt || null,
      movieSongsStatus: youtubeConfigured ? "active" : "unconfigured",
    },
  };
};

// @desc    Get unified, paginated music & radio catalogue from MongoDB cache
// @route   GET /api/v1/catalog
// @access  Public
export const getCatalog = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 24, 1), 60);
    const skip = (page - 1) * limit;

    const metaResult = await fetchCatalogMeta();
    const filter = buildCatalogFilter(req.query);
    const sort = resolveCatalogSort(req.query.sort);

    const [songs, total] = await Promise.all([
      Song.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      Song.countDocuments(filter),
    ]);

    return res.status(200).json({
      status: "success",
      songs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(Math.ceil(total / limit), 1),
      },
      ...metaResult,
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Live search Jamendo catalogue, deduplicate, and cache in MongoDB
// @route   GET /api/v1/catalog/jamendo/search
// @access  Public
export const searchJamendo = async (req, res, next) => {
  try {
    const q = req.query.q?.trim() || "";
    const tags = req.query.tags?.trim() || "";
    const lang = req.query.lang?.trim() || "";
    const order = req.query.order?.trim() || "popularity_week_desc";
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);

    if (!q && !tags && !lang) {
      return res.status(400).json({
        status: "error",
        message: "Provide a search query, language, or genre tag",
      });
    }

    const { tracks, cached } = await searchJamendoTracks({
      q,
      tags,
      lang,
      order,
      limit,
    });

    return res.status(200).json({
      status: "success",
      songs: tracks,
      cached,
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Sync curated Jamendo discovery & regional language catalogue into MongoDB
// @route   POST /api/v1/catalog/sync/jamendo
// @access  Private
export const syncJamendo = async (req, res, next) => {
  try {
    const force = Boolean(req.body?.force);
    const result = await syncJamendoCatalog({ force });

    return res.status(200).json({
      status: "success",
      message: result.skippedCooldown
        ? "Jamendo catalogue was already synced recently"
        : `Synced ${result.syncedCount} Jamendo tracks`,
      ...result,
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Live search Radio Browser stations and cache valid HTTPS streams in MongoDB
// @route   GET /api/v1/catalog/radio/search
// @access  Public
export const searchRadio = async (req, res, next) => {
  try {
    const q = req.query.q?.trim() || "";
    const language = req.query.language?.trim() || "";
    const tag = req.query.tag?.trim() || "";
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);

    if (!q && !language && !tag) {
      return res.status(400).json({
        status: "error",
        message: "Provide a station name, language, or tag",
      });
    }

    const { stations, cached } = await searchRadioStations({
      q,
      language,
      tag,
      limit,
    });

    return res.status(200).json({
      status: "success",
      songs: stations,
      cached,
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Sync regional and devotional/classical Radio Browser stations into MongoDB
// @route   POST /api/v1/catalog/sync/radio
// @access  Private
export const syncRadio = async (req, res, next) => {
  try {
    const force = Boolean(req.body?.force);
    const result = await syncRadioCatalog({ force });

    return res.status(200).json({
      status: "success",
      message: result.skippedCooldown
        ? "Radio stations were already synced recently"
        : `Synced ${result.syncedCount} live radio stations`,
      ...result,
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Report radio station playback click to Radio Browser
// @route   POST /api/v1/catalog/radio/click/:stationUuid
// @access  Public
export const recordRadioClick = async (req, res) => {
  const ok = await pingRadioStationClick(req.params.stationUuid);
  return res.status(200).json({ status: "success", recorded: ok });
};

// @desc    Sync curated official YouTube Indian movie-song playlists into MongoDB
// @route   POST /api/v1/catalog/sync/youtube
// @access  Private
export const syncYouTube = async (req, res, next) => {
  try {
    const language = req.body?.language?.trim() || "all";
    const force = Boolean(req.body?.force);
    const result = await syncYouTubeCatalog({ language, force });

    return res.status(200).json({
      status: "success",
      message: result.skippedCooldown
        ? `Indian Movie Songs (${result.language}) were already synced recently`
        : `Synced ${result.syncedCount} official Indian movie songs`,
      ...result,
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    List verified curated YouTube official label playlists
// @route   GET /api/v1/catalog/youtube/playlists
// @access  Public
export const getYouTubePlaylists = async (req, res) => {
  const language = req.query.language?.trim() || "all";
  const playlists = getCuratedYouTubeRegistrySummary(language);
  return res.status(200).json({
    status: "success",
    youtubeConfigured: isYouTubeConfigured(),
    languages: YOUTUBE_MOVIE_LANGUAGES,
    playlists,
  });
};

// @desc    Live search YouTube official music videos and cache in MongoDB
// @route   GET /api/v1/catalog/youtube/search
// @access  Public
export const searchYouTube = async (req, res, next) => {
  try {
    const q = req.query.q?.trim() || "";
    const language = req.query.language?.trim() || "all";
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 25);

    if (!q) {
      return res.status(400).json({
        status: "error",
        message: "Provide a song, movie, or artist name to search YouTube",
      });
    }

    const { tracks, cached } = await searchYouTubeVideos({
      q,
      language,
      limit,
    });

    return res.status(200).json({
      status: "success",
      songs: tracks,
      cached,
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Verify whether a cached YouTube video is still embeddable/available
// @route   GET /api/v1/catalog/youtube/verify/:videoId
// @access  Public
export const verifyYouTubeVideo = async (req, res, next) => {
  try {
    const result = await verifyYouTubeVideoStatus(req.params.videoId);
    return res.status(200).json({ status: "success", ...result });
  } catch (error) {
    return next(error);
  }
};
