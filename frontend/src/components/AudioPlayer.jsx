import React, { useEffect, useState } from "react";
import { CiPlay1, CiPause1 } from "react-icons/ci";
import { FiSkipBack, FiSkipForward } from "react-icons/fi";
import stereo from "../assets/stereo.jpg";
import { usePlayer } from "../context/PlayerContext";

const formatTime = (secs) => {
  if (!Number.isFinite(secs) || secs < 0) return "00:00";
  const minutes = Math.floor(secs / 60);
  const seconds = Math.floor(secs % 60);
  return `${minutes < 10 ? "0" : ""}${minutes}:${seconds < 10 ? "0" : ""}${seconds}`;
};

const AudioPlayer = () => {
  const {
    audio,
    currentSong,
    isPlaying,
    isBuffering,
    playbackError,
    togglePlayPause,
    playNext,
    playPrevious,
  } = usePlayer();

  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [artFailed, setArtFailed] = useState(false);

  const isLiveRadio = Boolean(
    currentSong?.isLive || currentSong?.sourceType === "radio"
  );

  useEffect(() => {
    setArtFailed(false);
    setCurrentTime(0);
    setDuration(!isLiveRadio && currentSong?.duration ? currentSong.duration : 0);
  }, [currentSong, isLiveRadio]);

  useEffect(() => {
    const handleLoadedMetadata = () => {
      if (isLiveRadio) {
        setDuration(0);
        return;
      }
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    };
    const handleTimeUpdate = () => {
      if (!isLiveRadio) {
        setCurrentTime(audio.currentTime || 0);
      }
    };

    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("timeupdate", handleTimeUpdate);

    return () => {
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("timeupdate", handleTimeUpdate);
    };
  }, [audio, isLiveRadio]);

  const handleSeek = (e) => {
    if (!currentSong || isLiveRadio) return;
    const nextTime = Number(e.target.value);
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const artworkSrc =
    !artFailed && currentSong?.artworkUrl ? currentSong.artworkUrl : stereo;

  const radioSubtitle = [
    currentSong?.language,
    currentSong?.category && currentSong.category !== "Live Radio"
      ? currentSong.category
      : "",
    currentSong?.artistName,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="fixed z-40 flex flex-col md:flex-row md:justify-between md:items-center bottom-0 right-0 left-0 bg-gray-900 border-t border-gray-800 text-white px-4 lg:px-8 py-2.5 shadow-2xl gap-2 md:gap-4">
      <div className="flex items-center justify-between md:justify-start md:w-1/3 gap-3 min-w-0">
        <div className="flex items-center space-x-3 min-w-0">
          <img
            src={artworkSrc}
            onError={() => setArtFailed(true)}
            alt="Album artwork"
            className="rounded-lg w-12 h-12 object-cover flex-shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="text-sm lg:text-base font-medium truncate">
                {currentSong?.title || "No song selected"}
              </h3>
              {isLiveRadio && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold uppercase tracking-wider flex-shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  LIVE
                </span>
              )}
            </div>
            <p className="text-xs lg:text-sm text-gray-400 truncate">
              {currentSong
                ? isLiveRadio
                  ? radioSubtitle || "Live Radio Stream"
                  : currentSong.artistName
                : "Select a track or radio station"}
            </p>
            {currentSong?.sourceType === "jamendo" && (
              <p className="text-[11px] text-amber-300/90 truncate">
                {currentSong.licenseUrl || currentSong.externalReference ? (
                  <a
                    href={currentSong.licenseUrl || currentSong.externalReference}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:underline"
                  >
                    {currentSong.attribution || "Creative Commons via Jamendo"}
                  </a>
                ) : (
                  currentSong.attribution || "Creative Commons via Jamendo"
                )}
              </p>
            )}
            {playbackError && (
              <p className="text-[11px] text-red-400 truncate">
                {playbackError}
              </p>
            )}
          </div>
        </div>

        {/* Compact mobile controls */}
        <div className="flex md:hidden items-center space-x-3 flex-shrink-0">
          {!isLiveRadio && (
            <button
              type="button"
              onClick={playPrevious}
              disabled={!currentSong}
              aria-label="Previous song"
              className="p-1 hover:text-[#ffd700] disabled:opacity-40"
            >
              <FiSkipBack size={18} />
            </button>
          )}
          <button
            type="button"
            onClick={togglePlayPause}
            disabled={!currentSong}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="p-2 rounded-full bg-white text-gray-900 hover:bg-[#ffd700] disabled:opacity-40"
          >
            {isPlaying ? <CiPause1 size={20} /> : <CiPlay1 size={20} />}
          </button>
          {!isLiveRadio && (
            <button
              type="button"
              onClick={playNext}
              disabled={!currentSong}
              aria-label="Next song"
              className="p-1 hover:text-[#ffd700] disabled:opacity-40"
            >
              <FiSkipForward size={18} />
            </button>
          )}
        </div>
      </div>

      {/* Desktop Controls + Seek / Live Status */}
      <div className="flex flex-col items-center flex-1 max-w-xl">
        <div className="hidden md:flex items-center space-x-5">
          <button
            type="button"
            onClick={playPrevious}
            disabled={!currentSong || isLiveRadio}
            aria-label="Previous song"
            className="p-1.5 hover:text-[#ffd700] disabled:opacity-30 transition-colors"
          >
            <FiSkipBack size={20} />
          </button>
          <button
            type="button"
            onClick={togglePlayPause}
            disabled={!currentSong}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="p-2 rounded-full bg-white text-gray-900 hover:bg-[#ffd700] disabled:opacity-40 transition-colors"
          >
            {isPlaying ? <CiPause1 size={22} /> : <CiPlay1 size={22} />}
          </button>
          <button
            type="button"
            onClick={playNext}
            disabled={!currentSong || isLiveRadio}
            aria-label="Next song"
            className="p-1.5 hover:text-[#ffd700] disabled:opacity-30 transition-colors"
          >
            <FiSkipForward size={20} />
          </button>
        </div>

        {isLiveRadio ? (
          <div className="flex items-center justify-center gap-2 text-xs text-rose-300 mt-0.5">
            <span>
              {isBuffering
                ? "Buffering live stream..."
                : isPlaying
                  ? "Streaming live radio · Seeking unavailable"
                  : "Live radio paused"}
            </span>
          </div>
        ) : (
          <div className="flex items-center space-x-2 w-full mt-0.5">
            <span className="text-[11px] md:text-xs text-gray-400 w-10 text-right">
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 0}
              step="0.1"
              value={Math.min(currentTime, duration || 0)}
              onChange={handleSeek}
              disabled={!currentSong || !duration}
              aria-label="Seek audio position"
              className="w-full accent-[#ffd700] cursor-pointer h-1.5"
            />
            <span className="text-[11px] md:text-xs text-gray-400 w-10">
              {formatTime(duration)}
            </span>
          </div>
        )}
      </div>

      <div className="hidden md:flex md:w-1/3 justify-end text-xs text-gray-400">
        {isBuffering && !isLiveRadio && <span>Buffering...</span>}
      </div>
    </div>
  );
};

export default AudioPlayer;
