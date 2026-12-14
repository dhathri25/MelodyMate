import React, { useState } from "react";
import { CgRemoveR } from "react-icons/cg";
import musicbg from "../assets/musicbg.jpg";
import { playlistsApi } from "../api/services";
import { getErrorMessage } from "../api/client";
import { useFetch } from "../context/FetchContext";
import { usePlayer } from "../context/PlayerContext";

const PlaylistSong = ({
  title,
  artistName,
  songSrc,
  playlistId,
  playlistSongs,
}) => {
  const { triggerPlaylistRefresh } = useFetch();
  const { currentSong, isPlaying, playSong } = usePlayer();
  const [removing, setRemoving] = useState(false);

  const isCurrent = currentSong?.songSrc === songSrc;

  const handlePlay = () => {
    playSong({ title, artistName, songSrc }, playlistSongs);
  };

  const handleRemove = async () => {
    if (!window.confirm(`Remove "${title}" from this playlist?`)) return;
    try {
      setRemoving(true);
      await playlistsApi.removeSong(playlistId, { title, songSrc });
      triggerPlaylistRefresh();
    } catch (error) {
      alert(getErrorMessage(error, "Failed to remove song from playlist"));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div
      className={`flex relative bg-gray-800 text-white justify-between items-center border-b border-gray-700 p-3 rounded-lg lg:w-[70vw] mx-auto ${
        isCurrent ? "ring-1 ring-[#ffd700]" : ""
      }`}
    >
      <div
        onClick={handlePlay}
        className="flex items-center space-x-4 cursor-pointer flex-1 min-w-0"
      >
        <img
          src={musicbg}
          alt={title}
          className="w-14 h-14 rounded object-cover flex-shrink-0"
        />
        <div className="text-sm lg:text-base min-w-0">
          <div className="font-semibold truncate">
            {title} {isCurrent && isPlaying ? "• Playing" : ""}
          </div>
          <div className="text-gray-400 text-xs lg:text-sm truncate">
            {artistName}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={handleRemove}
        disabled={removing}
        title="Remove from playlist"
        className="p-2 text-red-400 hover:text-red-300 disabled:opacity-50 transition-colors"
      >
        <CgRemoveR size={24} />
      </button>
    </div>
  );
};

export default PlaylistSong;
