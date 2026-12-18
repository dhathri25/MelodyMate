import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { MdDeleteForever } from "react-icons/md";
import PlaylistSong from "../components/PlaylistSong";
import { playlistsApi } from "../api/services";
import { getErrorMessage } from "../api/client";
import { useFetch } from "../context/FetchContext";

const Playlist = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { fetchPlaylist } = useFetch();

  const [playlist, setPlaylist] = useState(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;
    const loadPlaylist = async () => {
      try {
        setLoading(true);
        setError("");
        const data = await playlistsApi.getById(id);
        if (isMounted) setPlaylist(data);
      } catch (err) {
        if (isMounted) {
          setError(getErrorMessage(err, "Failed to load playlist"));
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadPlaylist();
    return () => {
      isMounted = false;
    };
  }, [id, fetchPlaylist]);

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this playlist?")) {
      return;
    }
    try {
      setDeleting(true);
      await playlistsApi.remove(id);
      alert("Playlist deleted successfully");
      navigate("/playlists");
    } catch (err) {
      alert(getErrorMessage(err, "Failed to delete playlist"));
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-slate-800 text-gray-300 p-8 min-h-screen text-center">
        Loading playlist...
      </div>
    );
  }

  if (error || !playlist) {
    return (
      <div className="bg-slate-800 text-red-400 p-8 min-h-screen text-center">
        {error || "Playlist not found."}
      </div>
    );
  }

  const songs = playlist.songs || [];

  return (
    <div className="bg-slate-800 text-white p-5 pb-28 min-h-screen space-y-5 flex flex-col lg:items-center">
      <div className="lg:mt-10 flex justify-between items-center px-1 w-full lg:w-[70vw]">
        <div>
          <h2 className="text-xl lg:text-4xl font-bold">
            {playlist.playlistName}
          </h2>
          <p className="text-sm lg:text-lg text-gray-300">
            Songs - {songs.length}
          </p>
        </div>
        <button
          type="button"
          onClick={handleDelete}
          disabled={deleting}
          title="Delete playlist"
          className="text-red-400 hover:text-red-300 disabled:opacity-50 p-2"
        >
          <MdDeleteForever size={28} />
        </button>
      </div>

      <div className="space-y-2 w-full">
        {songs.length === 0 ? (
          <div className="text-center text-gray-400 py-10">
            No songs in this playlist yet.
          </div>
        ) : (
          songs.map((song, index) => (
            <PlaylistSong
              key={`${song.songSrc}-${index}`}
              title={song.title}
              artistName={song.artistName}
              songSrc={song.songSrc}
              artworkUrl={song.artworkUrl}
              sourceType={song.sourceType}
              youtubeVideoId={song.youtubeVideoId}
              duration={song.duration}
              license={song.license}
              licenseUrl={song.licenseUrl}
              attribution={song.attribution}
              playlistId={id}
              playlistSongs={songs}
            />
          ))
        )}
      </div>
    </div>
  );
};

export default Playlist;
