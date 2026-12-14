import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { SlOptionsVertical } from "react-icons/sl";
import {
  MdDeleteOutline,
  MdOutlinePlaylistAdd,
  MdQueuePlayNext,
} from "react-icons/md";
import musicbg from "../assets/musicbg.jpg";
import { songsApi } from "../api/services";
import { getErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useFetch } from "../context/FetchContext";
import { usePlayer } from "../context/PlayerContext";

const SongCard = ({
  title,
  artistName,
  songSrc,
  userId,
  songId,
  file,
  allSongs,
}) => {
  const navigate = useNavigate();
  const { userId: currentUserId } = useAuth();
  const { triggerSongRefresh } = useFetch();
  const {
    currentSong,
    isPlaying,
    playSong,
    addToQueue,
    addPendingPlaylistSong,
  } = usePlayer();

  const [showOptions, setShowOptions] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isOwner = Boolean(currentUserId && String(currentUserId) === String(userId));
  const isCurrent = currentSong?.songSrc === songSrc;

  const handlePlay = () => {
    playSong({ title, artistName, songSrc, _id: songId }, allSongs);
  };

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this song?")) return;
    try {
      setDeleting(true);
      await songsApi.remove(songId, file);
      triggerSongRefresh();
    } catch (error) {
      alert(getErrorMessage(error, "Failed to delete song"));
    } finally {
      setDeleting(false);
      setShowOptions(false);
    }
  };

  const handleAddToPlaylist = () => {
    addPendingPlaylistSong({ title, artistName, songSrc });
    setShowOptions(false);
    navigate("/playlists");
  };

  const handlePlayNext = () => {
    addToQueue({ title, artistName, songSrc, _id: songId });
    setShowOptions(false);
  };

  return (
    <div
      className={`flex relative bg-gray-800 text-white justify-between items-center border-b border-gray-700 p-3 rounded-lg lg:w-[70vw] mx-auto transition-colors hover:bg-gray-750 ${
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

      {/* Desktop Options */}
      <div className="hidden lg:flex items-center space-x-4 pl-4">
        <button
          type="button"
          onClick={handlePlayNext}
          title="Play next"
          className="text-gray-300 hover:text-[#ffd700] transition-colors"
        >
          <MdQueuePlayNext size={24} />
        </button>
        <button
          type="button"
          onClick={handleAddToPlaylist}
          title="Add to playlist"
          className="text-gray-300 hover:text-[#ffd700] transition-colors"
        >
          <MdOutlinePlaylistAdd size={28} />
        </button>
        {isOwner && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            title="Delete song"
            className="text-red-400 hover:text-red-300 disabled:opacity-50 transition-colors"
          >
            <MdDeleteOutline size={24} />
          </button>
        )}
      </div>

      {/* Mobile Options */}
      <div className="relative lg:hidden">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowOptions((prev) => !prev);
          }}
          aria-label="Song options"
          className="p-2 text-gray-300 hover:text-white"
        >
          <SlOptionsVertical size={16} />
        </button>

        {showOptions && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute right-0 top-10 z-20 w-44 bg-gray-900 border border-gray-700 rounded-lg shadow-xl py-1"
          >
            <button
              type="button"
              onClick={handleAddToPlaylist}
              className="w-full text-left px-4 py-2 text-sm hover:bg-gray-800"
            >
              Add to playlist
            </button>
            <button
              type="button"
              onClick={handlePlayNext}
              className="w-full text-left px-4 py-2 text-sm hover:bg-gray-800"
            >
              Play next
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="w-full text-left px-4 py-2 text-sm text-red-400 hover:bg-gray-800"
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default SongCard;
