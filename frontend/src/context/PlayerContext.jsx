import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { getStreamUrl, normalizeTrackData } from "../api/client";

export const PlayerContext = createContext(null);

export const PlayerProvider = ({ children }) => {
  const audioRef = useRef(null);
  if (!audioRef.current) {
    audioRef.current = new Audio();
  }

  const [currentSong, setCurrentSong] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackError, setPlaybackError] = useState("");
  const [trackList, setTrackList] = useState([]);
  const [queue, setQueue] = useState([]);
  const [pendingPlaylistSongs, setPendingPlaylistSongs] = useState([]);

  const startPlayback = useCallback((rawSongData) => {
    const songData = normalizeTrackData(rawSongData);
    if (!songData.songSrc) return;
    const audio = audioRef.current;
    audio.pause();
    setPlaybackError("");
    audio.src = getStreamUrl(songData.songSrc);
    audio.load();
    setCurrentSong(songData);
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch((err) => {
        console.error("Audio playback failed:", err);
        setPlaybackError("Unable to start audio playback for this track.");
        setIsPlaying(false);
      });
  }, []);

  const playSong = useCallback(
    (songData, listOfSongs) => {
      if (Array.isArray(listOfSongs) && listOfSongs.length > 0) {
        setTrackList(listOfSongs.map((item) => normalizeTrackData(item)));
      }
      startPlayback(songData);
    },
    [startPlayback]
  );

  const togglePlayPause = useCallback(() => {
    if (!currentSong?.songSrc) return;
    const audio = audioRef.current;
    if (audio.paused) {
      setPlaybackError("");
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch((err) => {
          console.error("Audio playback failed:", err);
          setPlaybackError("Unable to resume audio playback.");
        });
    } else {
      audio.pause();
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

    if (trackList.length === 0 || !currentSong) return;
    const currentIndex = trackList.findIndex(
      (item) => item.songSrc === currentSong.songSrc
    );
    const nextIndex =
      currentIndex === -1 ? 0 : (currentIndex + 1) % trackList.length;
    startPlayback(trackList[nextIndex]);
  }, [queue, trackList, currentSong, startPlayback]);

  const playPrevious = useCallback(() => {
    const audio = audioRef.current;
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    if (trackList.length === 0 || !currentSong) return;
    const currentIndex = trackList.findIndex(
      (item) => item.songSrc === currentSong.songSrc
    );
    const prevIndex =
      currentIndex <= 0 ? trackList.length - 1 : currentIndex - 1;
    startPlayback(trackList[prevIndex]);
  }, [trackList, currentSong, startPlayback]);

  const addToQueue = useCallback((songData) => {
    setQueue((prev) => [...prev, normalizeTrackData(songData)]);
  }, []);

  const addPendingPlaylistSong = useCallback((songData) => {
    setPendingPlaylistSongs([normalizeTrackData(songData)]);
  }, []);

  const clearPendingPlaylistSong = useCallback(() => {
    setPendingPlaylistSongs([]);
  }, []);

  const playNextRef = useRef(playNext);
  playNextRef.current = playNext;

  useEffect(() => {
    const audio = audioRef.current;
    const handleEnded = () => playNextRef.current();
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleError = () => {
      setIsPlaying(false);
      setPlaybackError("Audio stream failed to load.");
    };

    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("error", handleError);

    return () => {
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("error", handleError);
      audio.pause();
    };
  }, []);

  return (
    <PlayerContext.Provider
      value={{
        audio: audioRef.current,
        currentSong,
        isPlaying,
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

export const usePlayer = () => useContext(PlayerContext);
