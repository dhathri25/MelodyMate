import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { getStreamUrl, normalizeTrackData } from "../api/client";
import { catalogApi } from "../api/services";

export const PlayerContext = createContext(null);

export const PlayerProvider = ({ children }) => {
  const audioRef = useRef(null);
  if (!audioRef.current) {
    audioRef.current = new Audio();
  }

  const ytControllerRef = useRef(null);
  const playbackRequestIdRef = useRef(0);
  const isMountedRef = useRef(true);

  const [currentSong, setCurrentSong] = useState(null);
  const [playSequenceId, setPlaySequenceId] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [playbackError, setPlaybackError] = useState("");
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [trackList, setTrackList] = useState([]);
  const [queue, setQueue] = useState([]);
  const [pendingPlaylistSongs, setPendingPlaylistSongs] = useState([]);

  const currentSongRef = useRef(currentSong);
  currentSongRef.current = currentSong;
  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;

  const stopHtml5Audio = useCallback(() => {
    const audio = audioRef.current;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }, []);

  const stopYouTubePlayer = useCallback(() => {
    if (ytControllerRef.current?.stop) {
      try {
        ytControllerRef.current.stop();
      } catch {
        // Ignore teardown errors during rapid source switching
      }
    }
  }, []);

  const registerYouTubeController = useCallback((controller) => {
    ytControllerRef.current = controller;
    return () => {
      if (ytControllerRef.current === controller) {
        ytControllerRef.current = null;
      }
    };
  }, []);

  const startPlayback = useCallback(
    (rawSongData) => {
      const songData = normalizeTrackData(rawSongData);
      if (!songData.songSrc && !songData.youtubeVideoId) return;

      const requestId = ++playbackRequestIdRef.current;
      setPlaybackError("");
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(
        !songData.isLive && songData.duration ? songData.duration : 0
      );

      if (songData.sourceType === "youtube") {
        stopHtml5Audio();

        if (!songData.youtubeVideoId) {
          setCurrentSong(songData);
          setIsBuffering(false);
          setPlaybackError("This YouTube video link is invalid or unavailable.");
          return;
        }

        setIsBuffering(true);
        setCurrentSong(songData);
        setPlaySequenceId((prev) => prev + 1);
        return;
      }

      // Ensure YouTube player is stopped before starting HTML5 audio or radio
      stopYouTubePlayer();

      const resolvedSrc = getStreamUrl(songData.songSrc, songData.sourceType);
      if (!resolvedSrc) {
        setIsBuffering(false);
        setPlaybackError("Audio stream URL is unavailable for this track.");
        return;
      }

      stopHtml5Audio();
      setIsBuffering(true);
      setCurrentSong(songData);
      setPlaySequenceId((prev) => prev + 1);

      if (songData.isLive && songData.externalId) {
        catalogApi.pingRadioClick(songData.externalId);
      }

      const audio = audioRef.current;
      audio.src = resolvedSrc;
      audio.load();

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            if (
              !isMountedRef.current ||
              playbackRequestIdRef.current !== requestId
            ) {
              return;
            }
            setIsPlaying(true);
            setIsBuffering(false);
          })
          .catch((err) => {
            if (
              !isMountedRef.current ||
              playbackRequestIdRef.current !== requestId ||
              err?.name === "AbortError"
            ) {
              return;
            }
            setIsBuffering(false);
            setIsPlaying(false);
            setPlaybackError(
              songData.isLive
                ? "Live radio stream could not be started or is offline."
                : "Unable to start audio playback for this track."
            );
          });
      }
    },
    [stopHtml5Audio, stopYouTubePlayer]
  );

  const playSong = useCallback(
    (songData, listOfSongs) => {
      if (Array.isArray(listOfSongs) && listOfSongs.length > 0) {
        setTrackList(
          listOfSongs
            .map((item) => normalizeTrackData(item))
            .filter((item) => !item.isLive)
        );
      }
      startPlayback(songData);
    },
    [startPlayback]
  );

  const stopPlayback = useCallback(() => {
    playbackRequestIdRef.current += 1;
    stopHtml5Audio();
    stopYouTubePlayer();
    setCurrentSong(null);
    setIsPlaying(false);
    setIsBuffering(false);
    setPlaybackError("");
    setCurrentTime(0);
    setDuration(0);
  }, [stopHtml5Audio, stopYouTubePlayer]);

  const togglePlayPause = useCallback(() => {
    if (!currentSong) return;

    if (currentSong.sourceType === "youtube") {
      const yt = ytControllerRef.current;
      if (!yt) return;
      setPlaybackError("");
      if (isPlaying) {
        yt.pause();
      } else {
        setIsBuffering(true);
        yt.play();
      }
      return;
    }

    if (!currentSong.songSrc) return;
    const audio = audioRef.current;
    const requestId = ++playbackRequestIdRef.current;

    if (audio.paused) {
      setPlaybackError("");
      setIsBuffering(true);
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            if (
              !isMountedRef.current ||
              playbackRequestIdRef.current !== requestId
            ) {
              return;
            }
            setIsPlaying(true);
            setIsBuffering(false);
          })
          .catch((err) => {
            if (
              !isMountedRef.current ||
              playbackRequestIdRef.current !== requestId ||
              err?.name === "AbortError"
            ) {
              return;
            }
            setIsBuffering(false);
            setIsPlaying(false);
            setPlaybackError(
              currentSong.isLive
                ? "Live radio stream failed to resume."
                : "Unable to resume audio playback."
            );
          });
      }
    } else {
      audio.pause();
      setIsBuffering(false);
      setIsPlaying(false);
    }
  }, [currentSong, isPlaying]);

  const seekTo = useCallback(
    (nextSeconds) => {
      if (!currentSong || currentSong.isLive) return;
      const safeTime = Math.max(Number(nextSeconds) || 0, 0);

      if (currentSong.sourceType === "youtube") {
        ytControllerRef.current?.seekTo(safeTime);
        setCurrentTime(safeTime);
        return;
      }

      audioRef.current.currentTime = safeTime;
      setCurrentTime(safeTime);
    },
    [currentSong]
  );

  const playNext = useCallback(() => {
    if (queue.length > 0) {
      const [nextQueued, ...rest] = queue;
      setQueue(rest);
      startPlayback(nextQueued);
      return;
    }

    if (trackList.length === 0 || !currentSong || currentSong.isLive) return;
    const currentIndex = trackList.findIndex(
      (item) =>
        item.songSrc === currentSong.songSrc ||
        (currentSong.youtubeVideoId &&
          item.youtubeVideoId === currentSong.youtubeVideoId)
    );
    const nextIndex =
      currentIndex === -1 ? 0 : (currentIndex + 1) % trackList.length;
    startPlayback(trackList[nextIndex]);
  }, [queue, trackList, currentSong, startPlayback]);

  const playPrevious = useCallback(() => {
    if (!currentSong || currentSong.isLive) return;
    if (currentTimeRef.current > 3) {
      seekTo(0);
      return;
    }
    if (trackList.length === 0) return;
    const currentIndex = trackList.findIndex(
      (item) =>
        item.songSrc === currentSong.songSrc ||
        (currentSong.youtubeVideoId &&
          item.youtubeVideoId === currentSong.youtubeVideoId)
    );
    const prevIndex =
      currentIndex <= 0 ? trackList.length - 1 : currentIndex - 1;
    startPlayback(trackList[prevIndex]);
  }, [trackList, currentSong, seekTo, startPlayback]);

  const addToQueue = useCallback((songData) => {
    const normalized = normalizeTrackData(songData);
    if (normalized.isLive) return;
    setQueue((prev) => [...prev, normalized]);
  }, []);

  const addPendingPlaylistSong = useCallback((songData) => {
    const normalized = normalizeTrackData(songData);
    if (normalized.isLive) return;
    setPendingPlaylistSongs([normalized]);
  }, []);

  const clearPendingPlaylistSong = useCallback(() => {
    setPendingPlaylistSongs([]);
  }, []);

  const playNextRef = useRef(playNext);
  playNextRef.current = playNext;

  const reportYouTubeState = useCallback((patch = {}) => {
    if (!isMountedRef.current) return;
    if (currentSongRef.current?.sourceType !== "youtube") return;

    if (typeof patch.isPlaying === "boolean") setIsPlaying(patch.isPlaying);
    if (typeof patch.isBuffering === "boolean") setIsBuffering(patch.isBuffering);
    if (typeof patch.error === "string") setPlaybackError(patch.error);
    if (Number.isFinite(patch.currentTime)) setCurrentTime(patch.currentTime);
    if (Number.isFinite(patch.duration) && patch.duration > 0) {
      setDuration(patch.duration);
    }
  }, []);

  const handleYouTubeEnded = useCallback(() => {
    if (currentSongRef.current?.sourceType !== "youtube") return;
    playNextRef.current();
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    const audio = audioRef.current;

    const handleEnded = () => {
      if (currentSongRef.current?.sourceType === "youtube") return;
      if (!currentSongRef.current?.isLive) {
        playNextRef.current();
      } else {
        setIsPlaying(false);
        setIsBuffering(false);
      }
    };
    const handlePlay = () => {
      if (currentSongRef.current?.sourceType !== "youtube") setIsPlaying(true);
    };
    const handlePlaying = () => {
      if (currentSongRef.current?.sourceType === "youtube") return;
      setIsPlaying(true);
      setIsBuffering(false);
    };
    const handleCanPlay = () => {
      if (currentSongRef.current?.sourceType !== "youtube") setIsBuffering(false);
    };
    const handleWaiting = () => {
      if (currentSongRef.current?.sourceType !== "youtube") setIsBuffering(true);
    };
    const handlePause = () => {
      if (currentSongRef.current?.sourceType !== "youtube") {
        setIsPlaying(false);
        setIsBuffering(false);
      }
    };
    const handleLoadedMetadata = () => {
      if (currentSongRef.current?.sourceType === "youtube") return;
      if (currentSongRef.current?.isLive) {
        setDuration(0);
        return;
      }
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    };
    const handleTimeUpdate = () => {
      if (
        currentSongRef.current?.sourceType === "youtube" ||
        currentSongRef.current?.isLive
      ) {
        return;
      }
      setCurrentTime(audio.currentTime || 0);
    };
    const handleError = () => {
      if (
        currentSongRef.current?.sourceType === "youtube" ||
        !audio.getAttribute("src")
      ) {
        return;
      }
      setIsPlaying(false);
      setIsBuffering(false);
      setPlaybackError(
        currentSongRef.current?.isLive
          ? "Live radio stream is temporarily unavailable."
          : "Audio stream failed to load."
      );
    };

    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("playing", handlePlaying);
    audio.addEventListener("canplay", handleCanPlay);
    audio.addEventListener("waiting", handleWaiting);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("error", handleError);

    return () => {
      isMountedRef.current = false;
      playbackRequestIdRef.current += 1;
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("playing", handlePlaying);
      audio.removeEventListener("canplay", handleCanPlay);
      audio.removeEventListener("waiting", handleWaiting);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("error", handleError);
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    };
  }, []);

  return (
    <PlayerContext.Provider
      value={{
        audio: audioRef.current,
        currentSong,
        playSequenceId,
        isPlaying,
        isBuffering,
        playbackError,
        currentTime,
        duration,
        queue,
        trackList,
        pendingPlaylistSongs,
        playSong,
        stopPlayback,
        togglePlayPause,
        seekTo,
        playNext,
        playPrevious,
        addToQueue,
        addPendingPlaylistSong,
        clearPendingPlaylistSong,
        registerYouTubeController,
        reportYouTubeState,
        handleYouTubeEnded,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
};

export const usePlayer = () => {
  const context = useContext(PlayerContext);
  if (!context) {
    throw new Error("usePlayer must be used within a PlayerProvider");
  }
  return context;
};
