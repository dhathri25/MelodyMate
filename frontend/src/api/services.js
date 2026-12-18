import apiClient from "./client";

const SINGLE_REQUEST_UPLOAD_LIMIT = 3.5 * 1024 * 1024; // Stay safely under Vercel's 4.5 MB limit
const UPLOAD_CHUNK_SIZE = 2 * 1024 * 1024; // 2 MiB per chunk
const MAX_UPLOAD_SIZE = 50 * 1024 * 1024; // Preserve 50 MB upload support

export const authApi = {
  login: async (credentials) => {
    const { data } = await apiClient.post("/auth/login", credentials);
    return data;
  },
  register: async (payload) => {
    const { data } = await apiClient.post("/auth/register", payload);
    return data;
  },
  forgotPassword: async (email) => {
    const { data } = await apiClient.post("/auth/forgot-password", { email });
    return data;
  },
  resetPassword: async ({ token, password, confirmPassword }) => {
    const { data } = await apiClient.post("/auth/reset-password", {
      token,
      password,
      confirmPassword,
    });
    return data;
  },
};

export const songsApi = {
  getAll: async () => {
    const { data } = await apiClient.get("/songs");
    return data.songs || [];
  },
  upload: async (formData) => {
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new Error("Audio file is required");
    }
    if (file.size > MAX_UPLOAD_SIZE) {
      throw new Error("Audio file exceeds the 50MB size limit");
    }

    // Small files upload in a single request
    if (file.size <= SINGLE_REQUEST_UPLOAD_LIMIT) {
      const { data } = await apiClient.post("/song/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data;
    }

    // Larger files (up to 50MB) upload in 2 MiB chunks directly to GridFS
    const totalChunks = Math.ceil(file.size / UPLOAD_CHUNK_SIZE);
    const { data: initData } = await apiClient.post("/song/upload/init", {
      title: formData.get("title"),
      artist: formData.get("artist"),
      album: formData.get("album"),
      description: formData.get("description"),
      originalName: file.name,
      mimeType: file.type || "audio/mpeg",
      fileSize: file.size,
      chunkSize: UPLOAD_CHUNK_SIZE,
      totalChunks,
    });

    const { uploadId } = initData;

    try {
      for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex += 1) {
        const start = chunkIndex * UPLOAD_CHUNK_SIZE;
        const end = Math.min(start + UPLOAD_CHUNK_SIZE, file.size);
        const chunkBlob = file.slice(start, end);

        const chunkForm = new FormData();
        chunkForm.append("chunk", chunkBlob, file.name);
        chunkForm.append("chunkIndex", String(chunkIndex));

        await apiClient.post(`/song/upload/chunk/${uploadId}`, chunkForm, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      }

      const { data: completeData } = await apiClient.post(
        `/song/upload/complete/${uploadId}`
      );
      return completeData;
    } catch (error) {
      await apiClient.delete(`/song/upload/abort/${uploadId}`).catch(() => {});
      throw error;
    }
  },
  remove: async (songId, fileId) => {
    const query = fileId ? `?file=${encodeURIComponent(fileId)}` : "";
    const { data } = await apiClient.delete(`/song/delete/${songId}${query}`);
    return data;
  },
};

export const catalogApi = {
  getAll: async (params = {}) => {
    const { data } = await apiClient.get("/catalog", { params });
    return data;
  },
  searchJamendo: async (params = {}) => {
    const { data } = await apiClient.get("/catalog/jamendo/search", { params });
    return data;
  },
  syncJamendo: async (force = false) => {
    const { data } = await apiClient.post("/catalog/sync/jamendo", { force });
    return data;
  },
  searchRadio: async (params = {}) => {
    const { data } = await apiClient.get("/catalog/radio/search", { params });
    return data;
  },
  syncRadio: async (force = false) => {
    const { data } = await apiClient.post("/catalog/sync/radio", { force });
    return data;
  },
  pingRadioClick: async (stationUuid) => {
    if (!stationUuid) return;
    await apiClient
      .post(`/catalog/radio/click/${encodeURIComponent(stationUuid)}`)
      .catch(() => {});
  },
  syncYouTube: async ({ language = "all", force = false } = {}) => {
    const { data } = await apiClient.post("/catalog/sync/youtube", {
      language,
      force,
    });
    return data;
  },
  searchYouTube: async (params = {}) => {
    const { data } = await apiClient.get("/catalog/youtube/search", { params });
    return data;
  },
  getYouTubePlaylists: async (language = "all") => {
    const { data } = await apiClient.get("/catalog/youtube/playlists", {
      params: { language },
    });
    return data;
  },
  verifyYouTubeVideo: async (videoId) => {
    const { data } = await apiClient.get(
      `/catalog/youtube/verify/${encodeURIComponent(videoId)}`
    );
    return data;
  },
};

export const playlistsApi = {
  getAll: async () => {
    const { data } = await apiClient.get("/playlist");
    return data.playlists || [];
  },
  getById: async (id) => {
    const { data } = await apiClient.get(`/playlist/${id}`);
    return data.playlist;
  },
  create: async (playlistName) => {
    const { data } = await apiClient.post("/playlist/create", { playlistName });
    return data;
  },
  remove: async (id) => {
    const { data } = await apiClient.delete(`/playlist/delete/${id}`);
    return data;
  },
  addSong: async (playlistId, song) => {
    const { data } = await apiClient.post(`/playlist/add/${playlistId}`, song);
    return data;
  },
  removeSong: async (playlistId, { title, songSrc }) => {
    const params = new URLSearchParams();
    if (title) params.set("song", title);
    if (songSrc) params.set("songSrc", songSrc);
    const { data } = await apiClient.delete(
      `/playlist/remove/${playlistId}?${params.toString()}`
    );
    return data;
  },
};
