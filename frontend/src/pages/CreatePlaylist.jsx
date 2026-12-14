import React, { useEffect, useState } from "react";
import { GrFormAdd } from "react-icons/gr";
import PlaylistCard from "../components/PlaylistCard";
import { playlistsApi } from "../api/services";
import { getErrorMessage } from "../api/client";
import { useSidebar } from "../context/SidebarContext";
import { useFetch } from "../context/FetchContext";
import { useAuth } from "../context/AuthContext";
import { usePlayer } from "../context/PlayerContext";

const CreatePlaylist = () => {
  const { fetchPlaylist, triggerPlaylistRefresh } = useFetch();
  const { setShowMenu } = useSidebar();
  const { isAuthenticated } = useAuth();
  const { pendingPlaylistSongs, clearPendingPlaylistSong } = usePlayer();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [playlistName, setPlaylistName] = useState("");
  const [playlists, setPlaylists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setShowMenu(false);
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    const loadPlaylists = async () => {
      try {
        setLoading(true);
        setError("");
        const data = await playlistsApi.getAll();
        if (isMounted) setPlaylists(data);
      } catch (err) {
        if (isMounted) {
          setError(getErrorMessage(err, "Failed to load playlists"));
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadPlaylists();
    return () => {
      isMounted = false;
    };
  }, [fetchPlaylist, isAuthenticated, setShowMenu]);

  const handleCreatePlaylist = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      alert("Please login to create a playlist");
      return;
    }
    const trimmedName = playlistName.trim();
    if (!trimmedName) {
      alert("Please enter a playlist name");
      return;
    }

    try {
      setSubmitting(true);
      await playlistsApi.create(trimmedName);
      setPlaylistName("");
      setIsModalOpen(false);
      triggerPlaylistRefresh();
    } catch (err) {
      alert(getErrorMessage(err, "Failed to create playlist"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-slate-800 text-teal-200 flex justify-start flex-col p-5 space-y-6 min-h-screen pb-32">
      <div className="lg:w-[70vw] w-full mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">All Playlists</h1>
        </div>

        {pendingPlaylistSongs.length > 0 && (
          <div className="bg-gray-900 border border-[#ffd700] rounded-lg px-4 py-3 flex items-center justify-between text-sm text-white">
            <span>
              Click the add icon on any playlist to add{" "}
              <strong>{pendingPlaylistSongs[0].title}</strong>.
            </span>
            <button
              type="button"
              onClick={clearPendingPlaylistSong}
              className="text-gray-400 hover:text-white ml-4"
            >
              Cancel
            </button>
          </div>
        )}

        {loading ? (
          <div className="text-gray-300">Loading playlists...</div>
        ) : error ? (
          <div className="text-red-400">{error}</div>
        ) : playlists.length > 0 ? (
          <div className="space-y-4">
            {playlists.map((playlist) => (
              <PlaylistCard
                key={playlist._id}
                playlistName={playlist.playlistName}
                playlistId={playlist._id}
                noSongs={playlist.songs?.length || 0}
              />
            ))}
          </div>
        ) : (
          <div className="flex justify-center items-center text-xl text-gray-400 py-12">
            No Playlists Found
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => setIsModalOpen(true)}
        className="bg-[#ffd700] fixed rounded-xl px-4 py-2 text-base font-semibold bottom-24 right-5 flex justify-center items-center space-x-1 shadow-xl hover:opacity-90"
      >
        <GrFormAdd size={20} />
        <span className="text-gray-900">Create Playlist</span>
      </button>

      {isModalOpen && (
        <div
          onClick={() => setIsModalOpen(false)}
          className="bg-gray-900/80 fixed inset-0 z-50 flex justify-center items-center px-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreatePlaylist}
            className="bg-white p-8 flex flex-col justify-center items-center space-y-5 rounded-xl relative w-full max-w-sm shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="absolute top-3 right-4 text-sm text-gray-600 hover:text-black"
            >
              Close
            </button>
            <h2 className="text-lg font-bold text-gray-900">New Playlist</h2>
            <input
              type="text"
              value={playlistName}
              onChange={(e) => setPlaylistName(e.target.value)}
              placeholder="Playlist Name"
              className="w-full h-10 px-2 outline-none border-b-gray-400 text-gray-900 border-b focus:border-purple-800"
              autoFocus
            />
            <button
              type="submit"
              disabled={submitting}
              className="bg-[#ffd700] px-6 py-2 rounded-xl shadow-md text-[#7d0000] text-sm font-semibold disabled:opacity-50"
            >
              {submitting ? "Creating..." : "Create"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export default CreatePlaylist;
