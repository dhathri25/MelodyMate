import express from "express";
import {
  abortChunkUpload,
  addSong,
  completeChunkUpload,
  deleteSong,
  initChunkUpload,
  uploadSongChunk,
} from "../controllers/songController.js";
import { uploadAudio, uploadChunk } from "../middlewares/uploadMiddleware.js";

const router = express.Router();

router.post("/upload", uploadAudio.single("file"), addSong);
router.post("/upload/init", initChunkUpload);
router.post("/upload/chunk/:uploadId", uploadChunk.single("chunk"), uploadSongChunk);
router.post("/upload/complete/:uploadId", completeChunkUpload);
router.delete("/upload/abort/:uploadId", abortChunkUpload);
router.delete("/delete/:id", deleteSong);

export default router;
