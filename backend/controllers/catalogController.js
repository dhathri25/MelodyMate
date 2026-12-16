import Song from "../models/Song.js";
import {
  isJamendoConfigured,
  searchJamendoTracks,
  syncJamendoCatalog,
} from "../services/jamendoService.js";

const escapeRegex = (value = "") =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const buildCatalogFilter = ({ sourceType, language, genre, category, q }) => {
  const conditions = [];

  if (sourceType && sourceType !== "all") {
    if (sourceType === "gridfs") {
      conditions.push({
        $or: [{ sourceType: "gridfs" }, { sourceType: { $exists: false } }],
      });
    } else {
      conditions.push({ sourceType });
    }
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

// @desc    Get unified, paginated music catalogue from MongoDB cache
// @route   GET /api/v1/catalog
// @access  Public
export const getCatalog = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 24, 1), 60);
    const skip = (page - 1) * limit;

    const filter = buildCatalogFilter(req.query);
    const sort = resolveCatalogSort(req.query.sort);

    const [
      songs,
      total,
      gridfsCount,
      jamendoCount,
      latestJamendo,
      distinctGenres,
      distinctLanguages,
    ] = await Promise.all([
      Song.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      Song.countDocuments(filter),
      Song.countDocuments({
        $or: [{ sourceType: "gridfs" }, { sourceType: { $exists: false } }],
      }),
      Song.countDocuments({ sourceType: "jamendo" }),
      Song.findOne({ sourceType: "jamendo" })
        .sort({ lastSyncedAt: -1 })
        .select("lastSyncedAt")
        .lean(),
      Song.distinct("genre"),
      Song.distinct("language"),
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
      facets: {
        genres: distinctGenres.filter(Boolean).sort(),
        languages: distinctLanguages.filter(Boolean).sort(),
      },
      meta: {
        jamendoConfigured: isJamendoConfigured(),
        gridfsCount,
        jamendoCount,
        lastJamendoSyncAt: latestJamendo?.lastSyncedAt || null,
      },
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
    const order = req.query.order?.trim() || "popularity_week_desc";
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);

    if (!q && !tags) {
      return res.status(400).json({
        status: "error",
        message: "Provide a search query or genre tag",
      });
    }

    const { tracks, cached } = await searchJamendoTracks({
      q,
      tags,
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

// @desc    Sync curated Jamendo discovery catalogue into MongoDB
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
