import axios from "axios";
import { extractYouTubeVideoId } from "../utils/youtube";

const resolveApiBaseUrl = () => {
  const configuredUrl = import.meta.env.VITE_API_URL?.trim();
  if (configuredUrl) {
    return configuredUrl.replace(/\/+$/, "");
  }

  if (
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1")
  ) {
    return "http://localhost:1337";
  }

  console.error(
    "VITE_API_URL is not configured. Set VITE_API_URL in your Vercel frontend environment variables to your backend URL."
  );
  return "";
};

export const API_BASE_URL = resolveApiBaseUrl();

export const getStreamUrl = (filenameOrUrl, sourceType = "") => {
  if (!filenameOrUrl || sourceType === "youtube") return "";
  if (/^https?:\/\//i.test(filenameOrUrl)) {
    return filenameOrUrl;
  }
  return `${API_BASE_URL}/api/v1/stream/${encodeURIComponent(filenameOrUrl)}`;
};

export const normalizeTrackData = (song = {}) => {
  const sourceType = song.sourceType || "gridfs";
  const songSrc = song.songSrc || song.streamUrl || song.song || "";
  const youtubeVideoId =
    sourceType === "youtube"
      ? song.youtubeVideoId ||
        extractYouTubeVideoId(songSrc) ||
        extractYouTubeVideoId(song.externalId)
      : "";

  return {
    _id: song._id || song.externalId || songSrc,
    externalId: song.externalId || youtubeVideoId || "",
    youtubeVideoId,
    channelTitle: song.channelTitle || "",
    movieTitle: song.movieTitle || "",
    era: song.era || "",
    embeddable: song.embeddable !== false,
    title: song.title || "Untitled",
    artistName: song.artistName || song.artist || "Unknown Artist",
    album: song.album || "",
    songSrc:
      songSrc ||
      (youtubeVideoId ? `https://www.youtube.com/watch?v=${youtubeVideoId}` : ""),
    artworkUrl: song.artworkUrl || "",
    sourceType,
    isLive: Boolean(song.isLive || sourceType === "radio"),
    language: song.language || "",
    genre: song.genre || "",
    category: song.category || "",
    duration: Number.isFinite(Number(song.duration)) ? Number(song.duration) : 0,
    license: song.license || "",
    licenseUrl: song.licenseUrl || "",
    attribution: song.attribution || "",
    externalReference: song.externalReference || "",
    codec: song.codec || "",
    country: song.country || "",
    uploadedBy: song.uploadedBy || "",
    file: song.file || "",
  };
};

export const getErrorMessage = (error, fallback = "Something went wrong") =>
  error?.response?.data?.message ||
  error?.response?.data?.error ||
  error?.message ||
  fallback;

const apiClient = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token) {
    config.headers["x-auth-token"] = token;
  }
  return config;
});

export default apiClient;
