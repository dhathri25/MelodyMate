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

const formatDuration = (secs) => {
  if (!Number.isFinite(Number(secs)) || Number(secs) <= 0) return "";
  const total = Math.floor(Number(secs));
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${rem < 10 ? "0" : ""}${rem}`;
};

const SOURCE_BADGE_MAP = {
  youtube: {
    label: "YouTube",
    classes: "bg-red-600/20 text-red-300 border border-red-500/40",
  },
  jamendo: {
    label: "Jamendo CC",
    classes: "bg-amber-500/20 text-amber-300 border border-amber-500/30",
  },
  radio: {
    label: "LIVE RADIO",
    classes: "bg-rose-500/20 text-rose-300 border border-rose-500/40",
  },
  gridfs: {
    label: "Uploaded",
    classes: "bg-teal-500/20 text-teal-300 border border-teal-500/30",
  },
};

const SongCard = ({
  title,
  artistName,
  album = "",
  songSrc,
  artworkUrl = "",
  sourceType = "gridfs",
  isLive = false,
  externalId = "",
  youtubeVideoId = "",
  channelTitle = "",
  movieTitle = "",
  era = "",
  genre = "",
  language = "",
  duration = 0,
  license = "",
  licenseUrl = "",
  attribution = "",
  externalReference = "",
  codec = "",
  country = "",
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
  const [artFailed, setArtFailed] = useState(false);

  const normalizedSource = sourceType || "gridfs";
  const isRadio = Boolean(isLive || normalizedSource === "radio");
  const isGridFs = normalizedSource === "gridfs";
  const isOwner = Boolean(
    isGridFs && currentUserId && String(currentUserId) === String(userId)
  );
  const isCurrent = currentSong?.songSrc === songSrc;

  const badge = SOURCE_BADGE_MAP[normalizedSource] || SOURCE_BADGE_MAP.gridfs;

  const trackPayload = {
    _id: songId,
    externalId,
    youtubeVideoId,
    channelTitle,
    movieTitle,
    era,
    title,
    artistName,
    album,
    songSrc,
    artworkUrl,
    sourceType: normalizedSource,
    isLive: isRadio,
    genre,
    language,
    duration: isRadio ? 0 : duration,
    license,
    licenseUrl,
    attribution,
    externalReference,
    codec,
    country,
  };

  const handlePlay = () => {
    playSong(trackPayload, allSongs);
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
    if (isRadio) return;
    addPendingPlaylistSong(trackPayload);
    setShowOptions(false);
    navigate("/playlists");
  };

  const handlePlayNext = () => {
    if (isRadio) return;
    addToQueue(trackPayload);
    setShowOptions(false);
  };

  const displayArt = !artFailed && artworkUrl ? artworkUrl : musicbg;
  const formattedDuration = isRadio ? "" : formatDuration(duration);
  const hasActions = !isRadio || isOwner;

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
          src={displayArt}
          onError={() => setArtFailed(true)}
          alt={title}
          className="w-14 h-14 rounded object-cover flex-shrink-0 bg-gray-900"
        />
        <div className="text-sm lg:text-base min-w-0 space-y-0.5">
          <div className="font-semibold truncate flex items-center gap-2">
            <span className="truncate">
              {title} {isCurrent && isPlaying ? "• Playing" : ""}
            </span>
            <span
              className={`text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded flex-shrink-0 ${badge.classes}`}
            >
              {badge.label}
            </span>
          </div>
          <div className="text-gray-400 text-xs lg:text-sm truncate">
            {artistName}
            {!isRadio && album ? ` · ${album}` : ""}
            {formattedDuration ? ` · ${formattedDuration}` : ""}
            {isRadio && codec ? ` · ${codec}` : ""}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-400">
            {language && (
              <span className="px-1.5 py-0.2 rounded bg-sky-900/60 text-sky-200 border border-sky-700/40">
                {language}
              </span>
            )}
            {genre && genre !== "Live Radio" && (
              <span className="px-1.5 py-0.2 rounded bg-gray-700/80 text-gray-200">
                {genre}
              </span>
            )}
            {normalizedSource === "youtube" && (
              <span
                onClick={(e) => e.stopPropagation()}
                className="text-red-300/90 truncate"
              >
                {externalReference || songSrc ? (
                  <a
                    href={externalReference || songSrc}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:underline"
                  >
                    {attribution || channelTitle || "YouTube Official Label"}
                  </a>
                ) : (
                  attribution || channelTitle || "YouTube Official Label"
                )}
              </span>
            )}
            {normalizedSource === "youtube" && era && (
              <span className="px-1.5 py-0.2 rounded bg-gray-700/80 text-gray-300">
                {era}
              </span>
            )}
            {normalizedSource === "jamendo" && (
              <span
                onClick={(e) => e.stopPropagation()}
                className="text-amber-200/80 truncate"
              >
                {licenseUrl || externalReference ? (
                  <a
                    href={licenseUrl || externalReference}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:underline"
                  >
                    {license || "Creative Commons"} · Attribution
                  </a>
                ) : (
                  attribution || license || "Creative Commons"
                )}
              </span>
            )}
            {isRadio && (
              <span className="text-rose-200/80 truncate">
                Live Broadcast · Radio Browser
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Desktop Options */}
      {hasActions && (
        <div className="hidden lg:flex items-center space-x-4 pl-4">
          {!isRadio && (
            <>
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
            </>
          )}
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
      )}

      {/* Mobile Options */}
      {hasActions && (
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
              {!isRadio && (
                <>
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
                </>
              )}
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
      )}
    </div>
  );
};

export default SongCard;
