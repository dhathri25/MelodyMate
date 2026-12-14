import React, { useEffect, useMemo, useState } from "react";
import SongCard from "../components/SongCard";
import { songsApi } from "../api/services";
import { getErrorMessage } from "../api/client";
import { useSidebar } from "../context/SidebarContext";
import { useFetch } from "../context/FetchContext";

const Songs = () => {
  const { setShowMenu } = useSidebar();
  const { fetchSong } = useFetch();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [songs, setSongs] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    setShowMenu(false);
    let isMounted = true;

    const loadSongs = async () => {
      try {
        setLoading(true);
        setError("");
        const data = await songsApi.getAll();
        if (isMounted) setSongs(data);
      } catch (err) {
        if (isMounted) setError(getErrorMessage(err, "Failed to load songs"));
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadSongs();
    return () => {
      isMounted = false;
    };
  }, [fetchSong, setShowMenu]);

  const filteredSongs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return songs;
    return songs.filter(
      (song) =>
        song.title?.toLowerCase().includes(query) ||
        song.artist?.toLowerCase().includes(query) ||
        song.album?.toLowerCase().includes(query)
    );
  }, [songs, searchQuery]);

  const normalizedPlaylist = useMemo(
    () =>
      filteredSongs.map((s) => ({
        _id: s._id,
        title: s.title,
        artistName: s.artist,
        songSrc: s.song,
      })),
    [filteredSongs]
  );

  return (
    <div
      onClick={() => setShowMenu(false)}
      className="bg-gray-900 p-5 pb-28 space-y-4 min-h-screen text-white"
    >
      <div className="lg:w-[70vw] mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <h1 className="text-2xl font-bold">Explore Songs</h1>
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by title, artist, or album..."
          className="px-4 py-2 rounded-lg bg-gray-800 border border-gray-700 text-sm text-white placeholder-gray-400 outline-none focus:border-[#ffd700] sm:w-72"
        />
      </div>

      {loading ? (
        <div className="text-center text-gray-400 py-12">Loading songs...</div>
      ) : error ? (
        <div className="text-center text-red-400 py-12">{error}</div>
      ) : filteredSongs.length === 0 ? (
        <div className="text-center text-gray-400 py-12">
          {songs.length === 0
            ? "No songs uploaded yet."
            : "No songs match your search."}
        </div>
      ) : (
        <div className="space-y-2">
          {filteredSongs.map((song) => (
            <SongCard
              key={song._id}
              title={song.title}
              artistName={song.artist}
              songSrc={song.song}
              userId={song.uploadedBy}
              songId={song._id}
              file={song.file}
              allSongs={normalizedPlaylist}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default Songs;
