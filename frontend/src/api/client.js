import axios from "axios";

const resolveApiBaseUrl = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL.replace(/\/+$/, "");
  }
  if (
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1")
  ) {
    return "http://localhost:1337";
  }
  // Use same-origin /api/v1 in production (single Vercel project)
  return "";
};

export const API_BASE_URL = resolveApiBaseUrl();

export const getStreamUrl = (filename) =>
  `${API_BASE_URL}/api/v1/stream/${encodeURIComponent(filename)}`;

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
