import React, { createContext, useContext, useState } from "react";

export const FetchContext = createContext(null);

export const FetchProvider = ({ children }) => {
  const [fetchSong, setFetchSong] = useState(false);
  const [fetchPlaylist, setFetchPlaylist] = useState(false);

  const triggerSongRefresh = () => setFetchSong((prev) => !prev);
  const triggerPlaylistRefresh = () => setFetchPlaylist((prev) => !prev);

  return (
    <FetchContext.Provider
      value={{
        fetchSong,
        setFetchSong,
        fetchPlaylist,
        setFetchPlaylist,
        triggerSongRefresh,
        triggerPlaylistRefresh,
      }}
    >
      {children}
    </FetchContext.Provider>
  );
};

export const useFetch = () => useContext(FetchContext);
