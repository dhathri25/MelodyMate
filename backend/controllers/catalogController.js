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
  q,
}) => {
  const conditions = [];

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

  if (q && q.trim()) {
    const searchRegex = new RegExp(escapeRegex(q.trim()), "i");
    conditions.push({
      $or: [
        { title: searchRegex },
        { artist: searchRegex },
        { album: searchRegex },
        { language: searchRegex },
        { genre: searchRegex },
        { tags: searchRegex },
      ],
    });
  }

  if (conditions.length === 0) return {};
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
    latestJamendo,
    latestRadio,
    distinctGenres,
    distinctLanguages,
  ] = await Promise.all([
    Song.countDocuments({
      $or: [{ sourceType: "gridfs" }, { sourceType: { $exists: false } }],
    }),
    Song.countDocuments({ sourceType: "jamendo" }),
    Song.countDocuments({ sourceType: "radio" }),
    Song.findOne({ sourceType: "jamendo" })
      .sort({ lastSyncedAt: -1 })
      .select("lastSyncedAt")
      .lean(),
    Song.findOne({ sourceType: "radio" })
      .sort({ lastSyncedAt: -1 })
      .select("lastSyncedAt")
      .lean(),
    Song.distinct("genre"),
    Song.distinct("language"),
  ]);

  return {
    facets: {
      genres: distinctGenres.filter(Boolean).sort(),
      languages: distinctLanguages.filter(Boolean).sort(),
    },
    meta: {
      jamendoConfigured: isJamendoConfigured(),
      gridfsCount,
      jamendoCount,
      radioCount,
      lastJamendoSyncAt: latestJamendo?.lastSyncedAt || null,
      lastRadioSyncAt: latestRadio?.lastSyncedAt || null,
      movieSongsStatus: "planned",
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
    const requestedFilter = String(req.query.filter || "").trim().toLowerCase();

    const metaResult = await fetchCatalogMeta();

    // Movie Songs is reserved for Phase 2D YouTube integration; never serve fake tracks
    if (requestedFilter === "movies") {
      return res.status(200).json({
        status: "success",
        songs: [],
        pagination: { page: 1, limit, total: 0, totalPages: 1 },
        ...metaResult,
      });
    }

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
