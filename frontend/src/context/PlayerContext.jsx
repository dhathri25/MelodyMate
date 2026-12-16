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

  const playbackRequestIdRef = useRef(0);
  const isMountedRef = useRef(true);

  const [currentSong, setCurrentSong] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [playbackError, setPlaybackError] = useState("");
  const [trackList, setTrackList] = useState([]);
  const [queue, setQueue] = useState([]);
  const [pendingPlaylistSongs, setPendingPlaylistSongs] = useState([]);

  const currentSongRef = useRef(currentSong);
  currentSongRef.current = currentSong;

  const startPlayback = useCallback((rawSongData) => {
    const songData = normalizeTrackData(rawSongData);
    if (!songData.songSrc) return;

    const audio = audioRef.current;
    const requestId = ++playbackRequestIdRef.current;
    const resolvedSrc = getStreamUrl(songData.songSrc);
    if (!resolvedSrc) return;

    // Stop any existing track or live radio stream cleanly before loading the next source
    audio.pause();
    audio.removeAttribute("src");
    audio.load();

    setPlaybackError("");
    setIsPlaying(false);
    setIsBuffering(true);
    setCurrentSong(songData);

    audio.src = resolvedSrc;
    audio.load();

    if (songData.isLive && songData.externalId) {
      catalogApi.pingRadioClick(songData.externalId);
    }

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
  }, []);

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

  const togglePlayPause = useCallback(() => {
    if (!currentSong?.songSrc) return;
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
  }, [currentSong]);

  const playNext = useCallback(() => {
    if (queue.length > 0) {
      const [nextQueued, ...rest] = queue;
      setQueue(rest);
      startPlayback(nextQueued);
      return;
    }

    if (trackList.length === 0 || !currentSong || currentSong.isLive) return;
    const currentIndex = trackList.findIndex(
      (item) => item.songSrc === currentSong.songSrc
    );
    const nextIndex =
      currentIndex === -1 ? 0 : (currentIndex + 1) % trackList.length;
    startPlayback(trackList[nextIndex]);
  }, [queue, trackList, currentSong, startPlayback]);

  const playPrevious = useCallback(() => {
    if (!currentSong || currentSong.isLive) return;
    const audio = audioRef.current;
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    if (trackList.length === 0) return;
    const currentIndex = trackList.findIndex(
      (item) => item.songSrc === currentSong.songSrc
    );
    const prevIndex =
      currentIndex <= 0 ? trackList.length - 1 : currentIndex - 1;
    startPlayback(trackList[prevIndex]);
  }, [trackList, currentSong, startPlayback]);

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

  useEffect(() => {
    isMountedRef.current = true;
    const audio = audioRef.current;

    const handleEnded = () => {
      if (!currentSongRef.current?.isLive) {
        playNextRef.current();
      } else {
        setIsPlaying(false);
        setIsBuffering(false);
      }
    };
    const handlePlay = () => setIsPlaying(true);
    const handlePlaying = () => {
      setIsPlaying(true);
      setIsBuffering(false);
    };
    const handleCanPlay = () => setIsBuffering(false);
    const handleWaiting = () => setIsBuffering(true);
    const handlePause = () => {
      setIsPlaying(false);
      setIsBuffering(false);
    };
    const handleError = () => {
      // Ignore intentional empty-src resets during track switching
      if (!audio.getAttribute("src")) return;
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
        isPlaying,
        isBuffering,
        playbackError,
        queue,
        pendingPlaylistSongs,
        playSong,
        togglePlayPause,
        playNext,
        playPrevious,
        addToQueue,
        addPendingPlaylistSong,
        clearPendingPlaylistSong,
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
