import path from "path";
import multer from "multer";

export const MAX_AUDIO_SIZE_BYTES = 50 * 1024 * 1024;
export const MAX_CHUNK_SIZE_BYTES = 4 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([
  ".mp3",
  ".wav",
  ".ogg",
  ".m4a",
  ".aac",
  ".flac",
  ".webm",
]);

export const isAllowedAudioFile = (originalname = "", mimetype = "") => {
  const ext = path.extname(originalname).toLowerCase();
  const isAudioMime = mimetype?.startsWith("audio/");
  return Boolean(isAudioMime || ALLOWED_EXTENSIONS.has(ext));
};

const fileFilter = (req, file, cb) => {
  if (isAllowedAudioFile(file.originalname, file.mimetype)) {
    return cb(null, true);
  }
  const error = new Error("Only audio files are allowed");
  error.statusCode = 400;
  return cb(error, false);
};

// Use memory storage so uploads never depend on a writable filesystem (required on Vercel)
const storage = multer.memoryStorage();

export const uploadAudio = multer({
  storage,
  limits: { fileSize: MAX_AUDIO_SIZE_BYTES },
  fileFilter,
});

export const uploadChunk = multer({
  storage,
  limits: { fileSize: MAX_CHUNK_SIZE_BYTES },
});
