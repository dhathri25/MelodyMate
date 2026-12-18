import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import SongCard from "../components/SongCard";
import { catalogApi } from "../api/services";
import { getErrorMessage, normalizeTrackData } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useSidebar } from "../context/SidebarContext";
import { useFetch } from "../context/FetchContext";

const CATEGORY_TABS = [
  { key: "all", label: "All Music" },
  { key: "movies", label: "Movie Songs" },
  { key: "telugu", label: "Telugu", langCode: "te", radioLang: "telugu" },
  { key: "tamil", label: "Tamil", langCode: "ta", radioLang: "tamil" },
  { key: "hindi", label: "Hindi", langCode: "hi", radioLang: "hindi" },
  {
    key: "malayalam",
    label: "Malayalam",
    langCode: "ml",
    radioLang: "malayalam",
  },
  { key: "kannada", label: "Kannada" },
  { key: "english", label: "English", langCode: "en", radioLang: "english" },
  { key: "instrumental", label: "Instrumental", jamendoTag: "instrumental" },
  {
    key: "devotional",
    label: "Devotional",
    jamendoSearch: "bhajan",
    radioTag: "devotional",
  },
  { key: "folk", label: "Folk", jamendoTag: "folk" },
];

const INDIAN_MOVIE_LANGUAGES = [
  { key: "all", label: "All Languages" },
  { key: "Telugu", label: "Telugu" },
  { key: "Tamil", label: "Tamil" },
  { key: "Hindi", label: "Hindi" },
  { key: "Malayalam", label: "Malayalam" },
  { key: "Kannada", label: "Kannada" },
];

const MOVIE_ERAS = [
  { key: "all", label: "All Years" },
  { key: "2021-2026", label: "2021–2026" },
  { key: "2011-2020", label: "2011–2020" },
  { key: "2000-2010", label: "2000–2010" },
  { key: "classic", label: "Classics" },
];

const SOURCE_VIEWS = [
  { key: "all", label: "All Sources", sourceType: "all", sort: "popular" },
  { key: "songs", label: "Songs Only", sourceType: "songs", sort: "popular" },
  {
    key: "youtube",
    label: "Movie Songs (YouTube)",
    sourceType: "youtube",
    sort: "popular",
  },
  { key: "radio", label: "Live Radio", sourceType: "radio", sort: "popular" },
  {
    key: "popular",
    label: "Popular Independent",
    sourceType: "jamendo",
    sort: "popular",
  },
  {
    key: "recent",
    label: "Recently Released",
    sourceType: "jamendo",
    sort: "recent",
  },
  {
    key: "uploaded",
    label: "Uploaded Songs",
    sourceType: "gridfs",
    sort: "latest",
  },
];

const Songs = () => {
  const { isAuthenticated } = useAuth();
  const { setShowMenu } = useSidebar();
  const { fetchSong } = useFetch();

  const [activeCategory, setActiveCategory] = useState("all");
  const [activeSourceView, setActiveSourceView] = useState("all");
  const [movieLanguage, setMovieLanguage] = useState("all");
  const [movieEra, setMovieEra] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [songs, setSongs] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    total: 0,
    totalPages: 1,
  });
  const [meta, setMeta] = useState({
    jamendoConfigured: false,
    youtubeConfigured: false,
    gridfsCount: 0,
    jamendoCount: 0,
    radioCount: 0,
    youtubeCount: 0,
    youtubeByLanguage: {},
  });

  const [liveSearching, setLiveSearching] = useState("");
  const [syncingProvider, setSyncingProvider] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  const currentCategory =
    CATEGORY_TABS.find((c) => c.key === activeCategory) || CATEGORY_TABS[0];
  const currentSource =
    SOURCE_VIEWS.find((s) => s.key === activeSourceView) || SOURCE_VIEWS[0];

  const isMovieSongsTab = activeCategory === "movies";
  const isYouTubeView = isMovieSongsTab || activeSourceView === "youtube";
  const isUploadedTab = activeSourceView === "uploaded";

  useEffect(() => {
    setShowMenu(false);
    let isMounted = true;

    const loadCatalog = async () => {
      try {
        setLoading(true);
        setError("");
        const params = {
          page,
          limit: 20,
          filter: currentCategory.key,
          sourceType: isMovieSongsTab ? "youtube" : currentSource.sourceType,
          sort: isMovieSongsTab ? "popular" : currentSource.sort,
          q: appliedQuery,
        };

        if (
          isYouTubeView &&
          (activeCategory === "movies" || activeCategory === "all") &&
          movieLanguage !== "all"
        ) {
          params.language = movieLanguage;
        }
        if (isYouTubeView && movieEra !== "all") {
          params.era = movieEra;
        }

        const data = await catalogApi.getAll(params);
        if (!isMounted) return;
        setSongs(data.songs || []);
        setPagination(data.pagination || { page: 1, total: 0, totalPages: 1 });
        if (data.meta) setMeta(data.meta);
      } catch (err) {
        if (isMounted) {
          setError(getErrorMessage(err, "Failed to load music catalogue"));
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadCatalog();
    return () => {
      isMounted = false;
    };
  }, [
    fetchSong,
    setShowMenu,
    page,
    currentCategory.key,
    currentSource.sourceType,
    currentSource.sort,
    isMovieSongsTab,
    isYouTubeView,
    movieLanguage,
    movieEra,
    appliedQuery,
    refreshTick,
  ]);

  const normalizedPlaylist = useMemo(
    () => songs.map((song) => normalizeTrackData(song)),
    [songs]
  );

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setAppliedQuery(searchInput.trim());
    setActionMessage("");
    setActionError("");
  };

  const handleLiveYouTubeSearch = async () => {
    const query = searchInput.trim();
    if (!query) {
      setActionError(
        "Enter any song, movie, singer, or composer name to search YouTube."
      );
      return;
    }

    const lang =
      isMovieSongsTab && movieLanguage !== "all"
        ? movieLanguage
        : ["telugu", "tamil", "hindi", "malayalam", "kannada"].includes(
              currentCategory.key
            )
          ? currentCategory.label
          : "all";

    try {
      setLiveSearching("youtube");
      setActionError("");
      setActionMessage("");
      const data = await catalogApi.searchYouTube({
        q: query,
        language: lang,
        limit: 20,
      });
      const fetched = data.songs || [];
      setSongs(fetched);
      setPagination({ page: 1, total: fetched.length, totalPages: 1 });
      setActionMessage(
        fetched.length > 0
          ? `Found ${fetched.length} official YouTube song${
              fetched.length === 1 ? "" : "s"
            } and saved them to your catalogue.`
          : "No embeddable YouTube music videos matched that search."
      );
    } catch (err) {
      setActionError(getErrorMessage(err, "YouTube search failed"));
    } finally {
      setLiveSearching("");
    }
  };

  const handleLiveJamendoSearch = async () => {
    const query = searchInput.trim() || currentCategory.jamendoSearch || "";
    const lang = currentCategory.langCode || "";
    const tags = currentCategory.jamendoTag || "";
    if (!query && !lang && !tags) {
      setActionError(
        "Enter a song/artist keyword or pick a language/category first."
      );
      return;
    }

    try {
      setLiveSearching("jamendo");
      setActionError("");
      setActionMessage("");
      const data = await catalogApi.searchJamendo({
        q: query,
        lang,
        tags,
        order:
          activeSourceView === "recent"
            ? "releasedate_desc"
            : "popularity_week_desc",
        limit: 20,
      });
      const fetched = data.songs || [];
      setSongs(fetched);
      setPagination({ page: 1, total: fetched.length, totalPages: 1 });
      setActionMessage(
        fetched.length > 0
          ? `Found ${fetched.length} Jamendo CC track${
              fetched.length === 1 ? "" : "s"
            }${data.cached ? " (cached)" : " and saved metadata locally"}.`
          : "No Jamendo tracks matched that query."
      );
    } catch (err) {
      setActionError(getErrorMessage(err, "Jamendo live search failed"));
    } finally {
      setLiveSearching("");
    }
  };

  const handleLiveRadioSearch = async () => {
    const query = searchInput.trim();
    const language = currentCategory.radioLang || "";
    const tag = currentCategory.radioTag || "";
    if (!query && !language && !tag) {
      setActionError(
        "Enter a station name or select a language/Devotional category first."
      );
      return;
    }

    try {
      setLiveSearching("radio");
      setActionError("");
      setActionMessage("");
      const data = await catalogApi.searchRadio({
        q: query,
        language,
        tag,
        limit: 20,
      });
      const fetched = data.songs || [];
      setSongs(fetched);
      setPagination({ page: 1, total: fetched.length, totalPages: 1 });
      setActionMessage(
        fetched.length > 0
          ? `Found ${fetched.length} live radio station${
              fetched.length === 1 ? "" : "s"
            }${data.cached ? " (cached)" : " via Radio Browser"}.`
          : "No playable HTTPS radio stations matched that filter."
      );
    } catch (err) {
      setActionError(getErrorMessage(err, "Radio Browser search failed"));
    } finally {
      setLiveSearching("");
    }
  };

  const handleSyncProvider = async (provider, targetLanguage = "all") => {
    try {
      setSyncingProvider(provider);
      setActionError("");
      setActionMessage("");
      let data;
      if (provider === "youtube") {
        data = await catalogApi.syncYouTube({
          language: targetLanguage,
          force: true,
        });
      } else if (provider === "radio") {
        data = await catalogApi.syncRadio(meta.radioCount === 0);
      } else {
        data = await catalogApi.syncJamendo(true);
      }
      setActionMessage(data.message || "Catalogue synced");
      setPage(1);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setActionError(getErrorMessage(err, `Failed to sync ${provider}`));
    } finally {
      setSyncingProvider("");
    }
  };

  return (
    <div
      onClick={() => setShowMenu(false)}
      className="bg-gray-900 p-4 sm:p-5 pb-36 space-y-5 min-h-screen text-white"
    >
      <div className="lg:w-[70vw] mx-auto space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Explore Music &amp; Radio</h1>
            <p className="text-xs text-gray-400 mt-0.5">
              Movie Songs ({meta.youtubeCount || 0}) · Jamendo CC (
              {meta.jamendoCount || 0}) · Live Radio ({meta.radioCount || 0}) ·
              Uploaded ({meta.gridfsCount || 0})
            </p>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search song, movie, artist, language..."
              className="px-3.5 py-2 rounded-lg bg-gray-800 border border-gray-700 text-sm text-white placeholder-gray-400 outline-none focus:border-[#ffd700] w-full sm:w-64"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-sm hover:border-[#ffd700] transition-colors"
            >
              Filter
            </button>
            <button
              type="button"
              onClick={handleLiveYouTubeSearch}
              disabled={Boolean(liveSearching) || !meta.youtubeConfigured}
              className="px-3 py-2 rounded-lg bg-red-600 text-white font-semibold text-sm hover:bg-red-500 disabled:opacity-50 transition-colors"
            >
              {liveSearching === "youtube" ? "Searching..." : "Search YouTube"}
            </button>
            <button
              type="button"
              onClick={handleLiveJamendoSearch}
              disabled={Boolean(liveSearching) || isMovieSongsTab}
              className="px-3 py-2 rounded-lg bg-[#ffd700] text-gray-900 font-semibold text-sm hover:bg-yellow-400 disabled:opacity-50 transition-colors"
            >
              {liveSearching === "jamendo" ? "Searching..." : "Search Jamendo"}
            </button>
            <button
              type="button"
              onClick={handleLiveRadioSearch}
              disabled={Boolean(liveSearching) || isMovieSongsTab}
              className="px-3 py-2 rounded-lg bg-rose-600 text-white font-semibold text-sm hover:bg-rose-500 disabled:opacity-50 transition-colors"
            >
              {liveSearching === "radio" ? "Searching..." : "Search Radio"}
            </button>
          </form>
        </div>

        {/* Discovery & Sync Status Banner */}
        <div className="bg-gray-800/70 border border-gray-700 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-gray-300">
          <p>
            Stream official{" "}
            <strong>Indian Movie Songs</strong> (Telugu, Tamil, Hindi, Malayalam,
            Kannada via YouTube official labels),{" "}
            <strong>Jamendo Creative Commons</strong> tracks, and{" "}
            <strong>Live Regional Radio</strong>.
          </p>
          {isAuthenticated && (
            <div className="flex flex-wrap gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={() => handleSyncProvider("youtube", "all")}
                disabled={Boolean(syncingProvider) || !meta.youtubeConfigured}
                className="px-3 py-1.5 rounded bg-red-600 hover:bg-red-500 text-white font-medium whitespace-nowrap disabled:opacity-50"
              >
                {syncingProvider === "youtube"
                  ? "Syncing Movie Songs..."
                  : "Sync Movie Songs"}
              </button>
              <button
                type="button"
                onClick={() => handleSyncProvider("jamendo")}
                disabled={Boolean(syncingProvider)}
                className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-medium whitespace-nowrap disabled:opacity-50"
              >
                {syncingProvider === "jamendo"
                  ? "Syncing Jamendo..."
                  : "Sync Regional Jamendo"}
              </button>
              <button
                type="button"
                onClick={() => handleSyncProvider("radio")}
                disabled={Boolean(syncingProvider)}
                className="px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-medium whitespace-nowrap disabled:opacity-50"
              >
                {syncingProvider === "radio"
                  ? "Syncing Radio..."
                  : "Sync Live Radio"}
              </button>
            </div>
          )}
        </div>

        {/* Unified Language & Category Filters */}
        <div className="flex flex-wrap gap-2" aria-label="Music categories">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveCategory(tab.key);
                setPage(1);
                setActionMessage("");
                setActionError("");
              }}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                activeCategory === tab.key
                  ? "bg-[#ffd700] text-gray-900"
                  : "bg-gray-800 text-gray-300 hover:bg-gray-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Indian Movie Songs Section Header + 5 Language Filters + Era Filter */}
        {isYouTubeView ? (
          <section
            aria-label="Indian Movie Songs by language"
            className="bg-gray-800/70 border border-red-900/50 rounded-xl p-4 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#ffd700] flex items-center gap-2">
                  <span>Indian Movie Songs</span>
                  <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-red-600/20 text-red-300 border border-red-500/40">
                    Official YouTube Labels
                  </span>
                </h2>
                <p className="text-xs text-gray-400">
                  Verified playlists from Lahari Music, Aditya Music, T-Series,
                  Sony Music South, Saregama Tamil, Think Music, YRF, Zee Music,
                  Muzik247, Satyam Audios, Manorama, Anand Audio &amp; PRK Audio.
                </p>
              </div>
              {isAuthenticated && movieLanguage !== "all" && (
                <button
                  type="button"
                  onClick={() => handleSyncProvider("youtube", movieLanguage)}
                  disabled={Boolean(syncingProvider) || !meta.youtubeConfigured}
                  className="px-3 py-1.5 rounded bg-red-600 hover:bg-red-500 text-white text-xs font-medium whitespace-nowrap disabled:opacity-50 self-start"
                >
                  {syncingProvider === "youtube"
                    ? `Syncing ${movieLanguage}...`
                    : `Sync ${movieLanguage} Movies`}
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2" aria-label="Movie languages">
              {INDIAN_MOVIE_LANGUAGES.map((lang) => {
                const count =
                  lang.key === "all"
                    ? meta.youtubeCount || 0
                    : meta.youtubeByLanguage?.[lang.key] || 0;
                return (
                  <button
                    key={lang.key}
                    type="button"
                    onClick={() => {
                      setMovieLanguage(lang.key);
                      setPage(1);
                    }}
                    className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                      movieLanguage === lang.key
                        ? "bg-red-600 border-red-400 text-white"
                        : "bg-gray-900/70 border-gray-700 text-gray-300 hover:border-gray-500"
                    }`}
                  >
                    {lang.label} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2" aria-label="Release era">
              <span className="text-[11px] text-gray-400">Era:</span>
              {MOVIE_ERAS.map((eraItem) => (
                <button
                  key={eraItem.key}
                  type="button"
                  onClick={() => {
                    setMovieEra(eraItem.key);
                    setPage(1);
                  }}
                  className={`px-2.5 py-0.5 rounded text-[11px] border transition-colors ${
                    movieEra === eraItem.key
                      ? "bg-[#ffd700]/20 border-[#ffd700] text-[#ffd700]"
                      : "bg-gray-900/50 border-gray-700 text-gray-400 hover:border-gray-500"
                  }`}
                >
                  {eraItem.label}
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {/* Provider / Sort Sub-Filters */}
        {!isMovieSongsTab && (
          <div className="flex flex-wrap gap-2" aria-label="Source filters">
            {SOURCE_VIEWS.map((view) => (
              <button
                key={view.key}
                type="button"
                onClick={() => {
                  setActiveSourceView(view.key);
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                  activeSourceView === view.key
                    ? "bg-teal-500/20 border-teal-400 text-teal-200"
                    : "bg-gray-800/60 border-gray-700 text-gray-300 hover:border-gray-500"
                }`}
              >
                {view.label}
              </button>
            ))}
          </div>
        )}

        {actionMessage && (
          <div className="bg-teal-900/40 border border-teal-700 text-teal-200 px-4 py-2 rounded text-sm">
            {actionMessage}
          </div>
        )}
        {actionError && (
          <div className="bg-red-900/40 border border-red-700 text-red-200 px-4 py-2 rounded text-sm">
            {actionError}
          </div>
        )}
      </div>

      {loading ? (
        <div className="text-center text-gray-400 py-12">
          Loading music catalogue...
        </div>
      ) : error ? (
        <div className="text-center text-red-400 py-12">{error}</div>
      ) : songs.length === 0 ? (
        <div className="lg:w-[70vw] mx-auto text-center text-gray-400 py-12 bg-gray-800/40 rounded-lg border border-gray-800 px-4 space-y-2">
          {isUploadedTab ? (
            <>
              <p>No family songs have been uploaded to this database yet.</p>
              <p className="text-xs text-gray-400">
                <Link
                  to="/upload"
                  className="text-[#ffd700] hover:underline font-medium"
                >
                  Upload an audio file
                </Link>{" "}
                (up to 50 MB) to add it to your personal GridFS library.
              </p>
            </>
          ) : isYouTubeView ? (
            <>
              <p>
                {meta.youtubeCount === 0
                  ? "No Indian Movie Songs have been synced to this local database yet."
                  : "No movie songs matched this language, era, or search filter."}
              </p>
              <p className="text-xs text-gray-500">
                {isAuthenticated
                  ? "Click Sync Movie Songs above to import verified official playlists for Telugu, Tamil, Hindi, Malayalam, and Kannada."
                  : "Log in to sync official Indian movie-song playlists into the catalogue."}
              </p>
            </>
          ) : (
            <>
              <p>
                {appliedQuery ||
                activeCategory !== "all" ||
                activeSourceView !== "all"
                  ? "No cached tracks or radio stations match this filter yet."
                  : "No music in the catalogue yet."}
              </p>
              <p className="text-xs text-gray-500">
                Try clicking <strong>Search Jamendo</strong>,{" "}
                <strong>Search Radio</strong>, or log in and run a catalogue sync
                above.
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="space-y-2">
            {songs.map((song) => (
              <SongCard
                key={song._id || `${song.sourceType}-${song.externalId}`}
                title={song.title}
                artistName={song.artist}
                album={song.album}
                songSrc={song.streamUrl || song.song}
                artworkUrl={song.artworkUrl}
                sourceType={song.sourceType || "gridfs"}
                isLive={Boolean(song.isLive || song.sourceType === "radio")}
                externalId={song.externalId}
                youtubeVideoId={song.youtubeVideoId}
                channelTitle={song.channelTitle}
                movieTitle={song.movieTitle}
                era={song.era}
                genre={song.genre}
                language={song.language}
                duration={song.duration}
                license={song.license}
                licenseUrl={song.licenseUrl}
                attribution={song.attribution}
                externalReference={song.externalReference}
                codec={song.codec}
                country={song.country}
                userId={song.uploadedBy}
                songId={song._id}
                file={song.file}
                allSongs={normalizedPlaylist}
              />
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="lg:w-[70vw] mx-auto flex items-center justify-between pt-4 text-sm text-gray-300">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                className="px-3 py-1.5 rounded bg-gray-800 border border-gray-700 disabled:opacity-40 hover:border-[#ffd700]"
              >
                Previous
              </button>
              <span>
                Page {pagination.page} of {pagination.totalPages} (
                {pagination.total} items)
              </span>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() =>
                  setPage((p) => Math.min(p + 1, pagination.totalPages))
                }
                className="px-3 py-1.5 rounded bg-gray-800 border border-gray-700 disabled:opacity-40 hover:border-[#ffd700]"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Songs;
