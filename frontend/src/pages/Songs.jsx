import React, { useEffect, useMemo, useState } from "react";
import SongCard from "../components/SongCard";
import { catalogApi } from "../api/services";
import { getErrorMessage, normalizeTrackData } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useSidebar } from "../context/SidebarContext";
import { useFetch } from "../context/FetchContext";

const SOURCE_TABS = [
  { key: "all", label: "All Music", sourceType: "all", sort: "latest" },
  {
    key: "popular",
    label: "Popular Independent (Jamendo)",
    sourceType: "jamendo",
    sort: "popular",
  },
  {
    key: "recent",
    label: "Recently Released (Jamendo)",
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

const GENRE_FILTERS = [
  "all",
  "Pop",
  "Rock",
  "Hip-hop",
  "EDM",
  "Classical",
  "Instrumental",
  "Folk",
  "Lo-fi",
  "Independent",
];

const GENRE_TO_JAMENDO_TAG = {
  Pop: "pop",
  Rock: "rock",
  "Hip-hop": "hiphop",
  EDM: "electronic",
  Classical: "classical",
  Instrumental: "instrumental",
  Folk: "folk",
  "Lo-fi": "chillout",
  Independent: "indian",
};

const Songs = () => {
  const { isAuthenticated } = useAuth();
  const { setShowMenu } = useSidebar();
  const { fetchSong } = useFetch();

  const [activeTab, setActiveTab] = useState("all");
  const [selectedGenre, setSelectedGenre] = useState("all");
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
    lastJamendoSyncAt: null,
  });

  const [liveSearching, setLiveSearching] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  const currentTabConfig =
    SOURCE_TABS.find((tab) => tab.key === activeTab) || SOURCE_TABS[0];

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
          sourceType: currentTabConfig.sourceType,
          sort: currentTabConfig.sort,
          genre: selectedGenre,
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
    currentTabConfig.sourceType,
    currentTabConfig.sort,
    selectedGenre,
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
    const query = searchInput.trim();
    const tag = GENRE_TO_JAMENDO_TAG[selectedGenre] || "";
    if (!query && !tag) {
      setActionError("Enter a song/artist keyword or pick a genre first.");
      return;
    }

    try {
      setLiveSearching(true);
      setActionError("");
      setActionMessage("");
      const data = await catalogApi.searchJamendo({
        q: query,
        tags: tag,
        order:
          activeTab === "recent" ? "releasedate_desc" : "popularity_week_desc",
        limit: 20,
      });
      const fetched = data.songs || [];
      setSongs(fetched);
      setPagination({ page: 1, total: fetched.length, totalPages: 1 });
      setActionMessage(
        fetched.length > 0
          ? `Found ${fetched.length} Jamendo Creative Commons track${
              fetched.length === 1 ? "" : "s"
            }${data.cached ? " (cached)" : " and saved metadata locally"}.`
          : "No Jamendo tracks matched that query."
      );
    } catch (err) {
      setActionError(getErrorMessage(err, "Jamendo live search failed"));
    } finally {
      setLiveSearching(false);
    }
  };

  const handleSyncJamendo = async (force = false) => {
    try {
      setSyncing(true);
      setActionError("");
      setActionMessage("");
      const data = await catalogApi.syncJamendo(force);
      setActionMessage(data.message || "Jamendo catalogue synced");
      setPage(1);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setActionError(getErrorMessage(err, "Failed to sync Jamendo catalogue"));
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div
      onClick={() => setShowMenu(false)}
      className="bg-gray-900 p-5 pb-28 space-y-5 min-h-screen text-white"
    >
      <div className="lg:w-[70vw] mx-auto space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Explore Music</h1>
            <p className="text-xs text-gray-400 mt-0.5">
              Uploaded family songs ({meta.gridfsCount || 0}) · Jamendo
              Creative Commons ({meta.jamendoCount || 0})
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
              placeholder="Search title, artist, album, or tag..."
              className="px-4 py-2 rounded-lg bg-gray-800 border border-gray-700 text-sm text-white placeholder-gray-400 outline-none focus:border-[#ffd700] sm:w-64"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-lg bg-gray-800 border border-gray-700 text-sm hover:border-[#ffd700] transition-colors"
            >
              Filter
            </button>
            <button
              type="button"
              onClick={handleLiveJamendoSearch}
              disabled={liveSearching}
              className="px-3.5 py-2 rounded-lg bg-[#ffd700] text-gray-900 font-semibold text-sm hover:bg-yellow-400 disabled:opacity-50 transition-colors"
            >
              {liveSearching ? "Searching..." : "Search Jamendo"}
            </button>
          </form>
        </div>

        <div className="bg-gray-800/70 border border-gray-700 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-gray-300">
          <p>
            <strong>Phase 1 (Jamendo):</strong> Streams full-length independent
            Creative Commons music directly from Jamendo&apos;s CDN (Pop, Rock,
            Hip-hop, EDM, Classical, Instrumental, Folk, Lo-fi, and limited
            Indian indie). Commercial Telugu/Hindi/Tamil/Malayalam film songs
            will be added via authorised YouTube embeds &amp; Radio in later
            phases.
          </p>
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => handleSyncJamendo(meta.jamendoCount === 0)}
              disabled={syncing}
              className="px-3 py-1.5 rounded bg-teal-600 hover:bg-teal-500 text-white font-medium whitespace-nowrap disabled:opacity-50"
            >
              {syncing ? "Syncing..." : "Sync Jamendo Catalogue"}
            </button>
          )}
        </div>

        {/* Source & Discovery Tabs */}
        <div className="flex flex-wrap gap-2">
          {SOURCE_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab(tab.key);
                setPage(1);
                setActionMessage("");
              }}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === tab.key
                  ? "bg-[#ffd700] text-gray-900"
                  : "bg-gray-800 text-gray-300 hover:bg-gray-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Genre Filters */}
        <div className="flex flex-wrap gap-2">
          {GENRE_FILTERS.map((genre) => (
            <button
              key={genre}
              type="button"
              onClick={() => {
                setSelectedGenre(genre);
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                selectedGenre === genre
                  ? "bg-amber-500/20 border-[#ffd700] text-[#ffd700]"
                  : "bg-gray-800/60 border-gray-700 text-gray-300 hover:border-gray-500"
              }`}
            >
              {genre === "all" ? "All Genres" : genre}
            </button>
          ))}
        </div>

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
          <p>
            {appliedQuery || selectedGenre !== "all" || activeTab !== "all"
              ? "No cached tracks match your current filter."
              : "No songs in the catalogue yet."}
          </p>
          <p className="text-xs text-gray-500">
            {meta.jamendoConfigured
              ? "Use Search Jamendo above or Sync Jamendo Catalogue (when logged in) to load free tracks."
              : "Add JAMENDO_CLIENT_ID to backend/.env and log in to sync Jamendo tracks, or upload a song."}
          </p>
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
                genre={song.genre}
                language={song.language}
                duration={song.duration}
                license={song.license}
                licenseUrl={song.licenseUrl}
                attribution={song.attribution}
                externalReference={song.externalReference}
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
                {pagination.total} tracks)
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
