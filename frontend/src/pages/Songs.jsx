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
  { key: "telugu", label: "Telugu", langCode: "te", radioLang: "telugu" },
  { key: "tamil", label: "Tamil", langCode: "ta", radioLang: "tamil" },
  { key: "hindi", label: "Hindi", langCode: "hi", radioLang: "hindi" },
  {
    key: "malayalam",
    label: "Malayalam",
    langCode: "ml",
    radioLang: "malayalam",
  },
  { key: "english", label: "English", langCode: "en", radioLang: "english" },
  { key: "instrumental", label: "Instrumental", jamendoTag: "instrumental" },
  {
    key: "devotional",
    label: "Devotional",
    jamendoSearch: "bhajan",
    radioTag: "devotional",
  },
  { key: "folk", label: "Folk", jamendoTag: "folk" },
  { key: "movies", label: "Movie Songs" },
];

const SOURCE_VIEWS = [
  { key: "all", label: "All Sources", sourceType: "all", sort: "popular" },
  { key: "songs", label: "Songs Only", sourceType: "songs", sort: "popular" },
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
    gridfsCount: 0,
    jamendoCount: 0,
    radioCount: 0,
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

  useEffect(() => {
    setShowMenu(false);
    let isMounted = true;

    const loadCatalog = async () => {
      try {
        setLoading(true);
        setError("");
        const data = await catalogApi.getAll({
          page,
          limit: 20,
          filter: currentCategory.key,
          sourceType: currentSource.sourceType,
          sort: currentSource.sort,
          q: appliedQuery,
        });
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

  const handleLiveJamendoSearch = async () => {
    const query = searchInput.trim() || currentCategory.jamendoSearch || "";
    const lang = currentCategory.langCode || "";
    const tags = currentCategory.jamendoTag || "";
    if (!query && !lang && !tags) {
      setActionError("Enter a song/artist keyword or pick a language/category first.");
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
      setActionError("Enter a station name or select a language/Devotional category first.");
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

  const handleSyncProvider = async (provider) => {
    try {
      setSyncingProvider(provider);
      setActionError("");
      setActionMessage("");
      const data =
        provider === "radio"
          ? await catalogApi.syncRadio(meta.radioCount === 0)
          : await catalogApi.syncJamendo(true);
      setActionMessage(data.message || "Catalogue synced");
      setPage(1);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setActionError(getErrorMessage(err, `Failed to sync ${provider}`));
    } finally {
      setSyncingProvider("");
    }
  };

  const isMovieSongsTab = activeCategory === "movies";
  const isUploadedTab = activeSourceView === "uploaded";

  return (
    <div
      onClick={() => setShowMenu(false)}
      className="bg-gray-900 p-4 sm:p-5 pb-32 space-y-5 min-h-screen text-white"
    >
      <div className="lg:w-[70vw] mx-auto space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Explore Music &amp; Radio</h1>
            <p className="text-xs text-gray-400 mt-0.5">
              Jamendo CC ({meta.jamendoCount || 0}) · Live Radio (
              {meta.radioCount || 0}) · Uploaded ({meta.gridfsCount || 0})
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
              placeholder="Search title, artist, language, station..."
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

        {/* Regional + Sync Status Banner */}
        <div className="bg-gray-800/70 border border-gray-700 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-gray-300">
          <p>
            Browse free <strong>Jamendo Creative Commons</strong> tracks
            (English, Hindi, Telugu, Tamil, Devotional, Carnatic, Instrumental,
            Folk) alongside <strong>Live Regional Radio</strong> (Telugu, Tamil,
            Hindi, Malayalam, Devotional &amp; Classical).
          </p>
          {isAuthenticated && (
            <div className="flex flex-wrap gap-2 flex-shrink-0">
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

        {/* 10 Unified Language & Category Filters */}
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

      {isMovieSongsTab ? (
        <div className="lg:w-[70vw] mx-auto bg-gray-800/60 border border-gray-700 rounded-lg p-6 text-center space-y-2">
          <h2 className="text-lg font-semibold text-[#ffd700]">
            Movie Songs — Planned Integration (Phase 2D)
          </h2>
          <p className="text-sm text-gray-300 max-w-2xl mx-auto">
            Official Telugu, Tamil, Hindi, and Malayalam movie songs will be
            added in a dedicated YouTube embedded-player phase to respect
            copyright and YouTube playback terms. In the meantime, switch to{" "}
            <strong>Telugu</strong>, <strong>Tamil</strong>,{" "}
            <strong>Hindi</strong>, or <strong>Malayalam</strong> above and
            choose <strong>Live Radio</strong> to listen to regional FM film
            music stations.
          </p>
        </div>
      ) : loading ? (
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
          ) : (
            <>
              <p>
                {appliedQuery || activeCategory !== "all" || activeSourceView !== "all"
                  ? "No cached tracks or radio stations match this filter yet."
                  : "No music in the catalogue yet."}
              </p>
              <p className="text-xs text-gray-500">
                Try clicking <strong>Search Jamendo</strong>,{" "}
                <strong>Search Radio</strong>, or log in and run{" "}
                <strong>Sync Regional Jamendo</strong> /{" "}
                <strong>Sync Live Radio</strong>.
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
