import React, { useState } from "react";
import { Link } from "react-router-dom";
import { CgPlayListAdd } from "react-icons/cg";
import playlistImg from "../assets/playlist.jpg";
import { playlistsApi } from "../api/services";
import { getErrorMessage } from "../api/client";
import { useFetch } from "../context/FetchContext";
import { usePlayer } from "../context/PlayerContext";

const PlaylistCard = ({ playlistName, playlistId, noSongs }) => {
  const { triggerPlaylistRefresh } = useFetch();
  const { pendingPlaylistSongs, clearPendingPlaylistSong } = usePlayer();
  const [loading, setLoading] = useState(false);

  const handleAddSongToPlaylist = async () => {
    if (pendingPlaylistSongs.length === 0) {
      alert("Select a song from the Songs page first to add it here.");
      return;
    }

    try {
      setLoading(true);
      await playlistsApi.addSong(playlistId, pendingPlaylistSongs[0]);
      alert("Song added to playlist");
      clearPendingPlaylistSong();
      triggerPlaylistRefresh();
    } catch (error) {
      alert(getErrorMessage(error, "Failed to add song to playlist"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex border-b border-slate-700 pb-4 items-center justify-between">
      <Link
        to={`/playlist/${playlistId}`}
        className="flex items-center space-x-4 hover:text-[#ffd700] transition-colors"
      >
        <img
          src={playlistImg}
          alt={playlistName}
          className="w-16 h-16 rounded object-cover"
        />
        <div>
          <p className="text-lg font-semibold text-white">{playlistName}</p>
          <p className="text-sm text-gray-400">Songs - {noSongs}</p>
        </div>
      </Link>
      <button
        type="button"
        onClick={handleAddSongToPlaylist}
        disabled={loading}
        title={
          pendingPlaylistSongs.length > 0
            ? `Add "${pendingPlaylistSongs[0].title}" to this playlist`
            : "Add selected song to playlist"
        }
        className="p-2 text-teal-200 hover:text-[#ffd700] disabled:opacity-50 transition-colors"
      >
        <CgPlayListAdd size={32} />
      </button>
    </div>
  );
};

export default PlaylistCard;
