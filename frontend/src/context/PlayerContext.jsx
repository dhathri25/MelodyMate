import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { getStreamUrl } from "../api/client";

export const PlayerContext = createContext(null);

export const PlayerProvider = ({ children }) => {
  const audioRef = useRef(null);
  if (!audioRef.current) {
    audioRef.current = new Audio();
  }

  const [currentSong, setCurrentSong] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [trackList, setTrackList] = useState([]);
  const [queue, setQueue] = useState([]);
  const [pendingPlaylistSongs, setPendingPlaylistSongs] = useState([]);

  const startPlayback = useCallback((songData) => {
    if (!songData?.songSrc) return;
    const audio = audioRef.current;
    audio.pause();
    audio.src = getStreamUrl(songData.songSrc);
    audio.load();
    setCurrentSong(songData);
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch((err) => {
        console.error("Audio playback failed:", err);
        setIsPlaying(false);
      });
  }, []);

  const playSong = useCallback(
    (songData, listOfSongs) => {
      if (Array.isArray(listOfSongs) && listOfSongs.length > 0) {
        setTrackList(listOfSongs);
      }
      startPlayback(songData);
    },
    [startPlayback]
  );

  const togglePlayPause = useCallback(() => {
    if (!currentSong?.songSrc) return;
    const audio = audioRef.current;
    if (audio.paused) {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch((err) => console.error("Audio playback failed:", err));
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
    setQueue((prev) => [...prev, songData]);
  }, []);

  const addPendingPlaylistSong = useCallback((songData) => {
    setPendingPlaylistSongs([songData]);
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

    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);

    return () => {
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
      audio.pause();
    };
  }, []);

  return (
    <PlayerContext.Provider
      value={{
        audio: audioRef.current,
        currentSong,
        isPlaying,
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
