import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { songsApi } from "../api/services";
import { getErrorMessage } from "../api/client";
import { useSidebar } from "../context/SidebarContext";
import { useAuth } from "../context/AuthContext";
import { useFetch } from "../context/FetchContext";

const UploadSong = () => {
  const navigate = useNavigate();
  const { setShowMenu } = useSidebar();
  const { isAuthenticated } = useAuth();
  const { triggerSongRefresh } = useFetch();

  const [file, setFile] = useState(null);
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [album, setAlbum] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setShowMenu(false);
  }, [setShowMenu]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setError("Please log in to upload a song.");
      return;
    }
    if (!file) {
      setError("Please select an audio file.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      const formData = new FormData();
      formData.append("file", file);
      formData.append("title", title.trim());
      formData.append("artist", artist.trim());
      formData.append("album", album.trim());
      formData.append("description", description.trim());

      await songsApi.upload(formData);
      triggerSongRefresh();
      alert("Song uploaded successfully");
      navigate("/explore");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to upload song"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen py-10 pb-28 text-white px-5 bg-slate-800 space-y-5 lg:p-20">
      <h1 className="text-3xl font-bold text-center lg:text-4xl">Upload Song</h1>

      <form
        onSubmit={handleSubmit}
        encType="multipart/form-data"
        className="flex flex-col max-w-2xl w-full mx-auto text-base lg:text-lg space-y-5"
      >
        {error && (
          <div className="bg-red-500/20 border border-red-400 text-red-200 px-4 py-2 rounded-md text-sm">
            {error}
          </div>
        )}

        <div className="flex flex-col space-y-2">
          <label className="px-1" htmlFor="title">
            Title
          </label>
          <input
            id="title"
            name="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Enter the song title"
            className="px-4 text-sm bg-slate-100 border-b-blue-200 border-b-2 rounded-md text-gray-900 h-10 outline-none"
            required
          />
        </div>

        <div className="flex flex-col space-y-2">
          <label className="px-1" htmlFor="description">
            Description
          </label>
          <input
            id="description"
            name="description"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Enter a short description"
            className="px-4 text-sm bg-slate-100 border-b-blue-200 border-b-2 rounded-md text-gray-900 h-10 outline-none"
            required
          />
        </div>

        <div className="flex flex-col space-y-2">
          <label className="px-1" htmlFor="artist">
            Artist
          </label>
          <input
            id="artist"
            name="artist"
            type="text"
            value={artist}
            onChange={(e) => setArtist(e.target.value)}
            placeholder="Enter the artist name"
            className="px-4 text-sm bg-slate-100 border-b-blue-200 border-b-2 rounded-md text-gray-900 h-10 outline-none"
            required
          />
        </div>

        <div className="flex flex-col space-y-2">
          <label className="px-1" htmlFor="album">
            Album
          </label>
          <input
            id="album"
            name="album"
            type="text"
            value={album}
            onChange={(e) => setAlbum(e.target.value)}
            placeholder="Enter the album name"
            className="px-4 text-sm bg-slate-100 border-b-blue-200 border-b-2 rounded-md text-gray-900 h-10 outline-none"
            required
          />
        </div>

        <div className="flex flex-col space-y-2">
          <label className="px-1" htmlFor="audioFile">
            Audio File
          </label>
          <input
            id="audioFile"
            name="file"
            type="file"
            accept="audio/*"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="text-sm text-gray-200"
            required
          />
        </div>

        <button
          className="bg-[#ffd700] text-[#7d0000] font-semibold text-sm py-2.5 px-6 rounded-xl w-40 disabled:opacity-50"
          type="submit"
          disabled={loading || !isAuthenticated}
        >
          {loading ? "Uploading..." : "Upload Song"}
        </button>
      </form>
    </div>
  );
};

export default UploadSong;
