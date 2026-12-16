import crypto from "crypto";
import { Readable } from "stream";
import mongoose from "mongoose";
import Song from "../models/Song.js";
import UploadSession from "../models/UploadSession.js";
import { getGridFSBucket } from "../config/db.js";
import {
  isAllowedAudioFile,
  MAX_AUDIO_SIZE_BYTES,
  MAX_CHUNK_SIZE_BYTES,
} from "../middlewares/uploadMiddleware.js";

const DEFAULT_STREAM_CHUNK_BYTES = 1024 * 1024; // 1 MiB per open-ended Range response
const MAX_STREAM_CHUNK_BYTES = 2 * 1024 * 1024; // Stay safely under Vercel's 4.5 MB response cap

const ensureGridFSIndexes = async () => {
  const db = mongoose.connection.db;
  await Promise.all([
    db.collection("uploads.files").createIndex({ filename: 1, uploadDate: 1 }),
    db
      .collection("uploads.chunks")
      .createIndex({ files_id: 1, n: 1 }, { unique: true }),
  ]);
};

const uploadBufferToGridFS = (buffer, filename, file) =>
  new Promise((resolve, reject) => {
    const bucket = getGridFSBucket();
    const readStream = Readable.from(buffer);
    const uploadStream = bucket.openUploadStream(filename, {
      contentType: file.mimetype || "audio/mpeg",
      metadata: { originalName: file.originalname },
    });

    readStream.on("error", reject);
    uploadStream.on("error", reject);
    uploadStream.on("finish", () => resolve(uploadStream.id));

    readStream.pipe(uploadStream);
  });

// @desc    Add a new song (single-request upload for local dev or files under Vercel payload limit)
// @route   POST /api/v1/song/upload
// @access  Private
export const addSong = async (req, res, next) => {
  try {
    const title = req.body.title?.trim();
    const artist = req.body.artist?.trim();
    const album = req.body.album?.trim();
    const description = req.body.description?.trim();

    if (!title || !artist || !album || !description) {
      return res
        .status(400)
        .json({ status: "error", message: "Please fill in all fields" });
    }

    if (!req.file || !req.file.buffer) {
      return res
        .status(400)
        .json({ status: "error", message: "Audio file is required" });
    }

    const generatedFilename = crypto.randomBytes(16).toString("hex");
    const fileId = await uploadBufferToGridFS(
      req.file.buffer,
      generatedFilename,
      req.file
    );

    const song = await Song.create({
      title,
      artist,
      album,
      description,
      uploadedBy: req.userId,
      song: generatedFilename,
      file: fileId,
    });

    return res.status(201).json({
      status: "success",
      message: "Song added successfully",
      song,
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Initialize a chunked upload session for large audio files (up to 50 MB on Vercel)
// @route   POST /api/v1/song/upload/init
// @access  Private
export const initChunkUpload = async (req, res, next) => {
  try {
    const title = req.body.title?.trim();
    const artist = req.body.artist?.trim();
    const album = req.body.album?.trim();
    const description = req.body.description?.trim();
    const originalName = req.body.originalName?.trim();
    const mimeType = req.body.mimeType?.trim() || "audio/mpeg";
    const fileSize = Number(req.body.fileSize);
    const chunkSize = Number(req.body.chunkSize);
    const totalChunks = Number(req.body.totalChunks);

    if (!title || !artist || !album || !description || !originalName) {
      return res
        .status(400)
        .json({ status: "error", message: "Please fill in all fields" });
    }

    if (!isAllowedAudioFile(originalName, mimeType)) {
      return res
        .status(400)
        .json({ status: "error", message: "Only audio files are allowed" });
    }

    if (
      !Number.isInteger(fileSize) ||
      fileSize <= 0 ||
      fileSize > MAX_AUDIO_SIZE_BYTES
    ) {
      return res.status(400).json({
        status: "error",
        message: "Audio file must be between 1 byte and 50MB",
      });
    }

    if (
      !Number.isInteger(chunkSize) ||
      chunkSize <= 0 ||
      chunkSize > MAX_CHUNK_SIZE_BYTES
    ) {
      return res
        .status(400)
        .json({ status: "error", message: "Invalid upload chunk size" });
    }

    const expectedTotalChunks = Math.ceil(fileSize / chunkSize);
    if (!Number.isInteger(totalChunks) || totalChunks !== expectedTotalChunks) {
      return res
        .status(400)
        .json({ status: "error", message: "Invalid total chunk count" });
    }

    await ensureGridFSIndexes();

    const session = await UploadSession.create({
      fileId: new mongoose.Types.ObjectId(),
      filename: crypto.randomBytes(16).toString("hex"),
      title,
      artist,
      album,
      description,
      originalName,
      mimeType,
      fileSize,
      chunkSize,
      totalChunks,
      uploadedBy: req.userId,
    });

    return res.status(201).json({
      status: "success",
      uploadId: session._id,
      fileId: session.fileId,
      filename: session.filename,
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Upload a single audio chunk directly into GridFS chunks collection
// @route   POST /api/v1/song/upload/chunk/:uploadId
// @access  Private
export const uploadSongChunk = async (req, res, next) => {
  try {
    const { uploadId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(uploadId)) {
      return res
        .status(400)
        .json({ status: "error", message: "Invalid upload ID" });
    }

    const session = await UploadSession.findById(uploadId);
    if (!session) {
      return res
        .status(404)
        .json({ status: "error", message: "Upload session not found" });
    }

    if (String(session.uploadedBy) !== String(req.userId)) {
      return res
        .status(403)
        .json({ status: "error", message: "Not authorized for this upload" });
    }

    const chunkIndex = Number(req.body.chunkIndex);
    if (
      !Number.isInteger(chunkIndex) ||
      chunkIndex < 0 ||
      chunkIndex >= session.totalChunks
    ) {
      return res
        .status(400)
        .json({ status: "error", message: "Invalid chunk index" });
    }

    if (!req.file || !req.file.buffer) {
      return res
        .status(400)
        .json({ status: "error", message: "Chunk binary data is required" });
    }

    const isLastChunk = chunkIndex === session.totalChunks - 1;
    const expectedLength = isLastChunk
      ? session.fileSize - chunkIndex * session.chunkSize
      : session.chunkSize;

    if (req.file.buffer.length !== expectedLength) {
      return res.status(400).json({
        status: "error",
        message: "Chunk size does not match expected byte length",
      });
    }

    const chunksCollection = mongoose.connection.db.collection("uploads.chunks");
    await chunksCollection.updateOne(
      { files_id: session.fileId, n: chunkIndex },
      {
        $set: {
          files_id: session.fileId,
          n: chunkIndex,
          data: new mongoose.mongo.Binary(req.file.buffer),
        },
      },
      { upsert: true }
    );

    return res.status(200).json({
      status: "success",
      chunkIndex,
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Finalize a chunked upload by writing GridFS file metadata and Song record
// @route   POST /api/v1/song/upload/complete/:uploadId
// @access  Private
export const completeChunkUpload = async (req, res, next) => {
  try {
    const { uploadId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(uploadId)) {
      return res
        .status(400)
        .json({ status: "error", message: "Invalid upload ID" });
    }

    const session = await UploadSession.findById(uploadId);
    if (!session) {
      return res
        .status(404)
        .json({ status: "error", message: "Upload session not found" });
    }

    if (String(session.uploadedBy) !== String(req.userId)) {
      return res
        .status(403)
        .json({ status: "error", message: "Not authorized for this upload" });
    }

    const db = mongoose.connection.db;
    const chunksCount = await db
      .collection("uploads.chunks")
      .countDocuments({ files_id: session.fileId });

    if (chunksCount !== session.totalChunks) {
      return res.status(400).json({
        status: "error",
        message: `Incomplete upload: received ${chunksCount} of ${session.totalChunks} chunks`,
      });
    }

    await db.collection("uploads.files").insertOne({
      _id: session.fileId,
      length: session.fileSize,
      chunkSize: session.chunkSize,
      uploadDate: new Date(),
      filename: session.filename,
      contentType: session.mimeType || "audio/mpeg",
      metadata: { originalName: session.originalName },
    });

    const song = await Song.create({
      title: session.title,
      artist: session.artist,
      album: session.album,
      description: session.description,
      uploadedBy: session.uploadedBy,
      song: session.filename,
      file: session.fileId,
    });

    await UploadSession.deleteOne({ _id: session._id });

    return res.status(201).json({
      status: "success",
      message: "Song added successfully",
      song,
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Abort a failed/cancelled chunked upload and remove partial GridFS chunks
// @route   DELETE /api/v1/song/upload/abort/:uploadId
// @access  Private
export const abortChunkUpload = async (req, res, next) => {
  try {
    const { uploadId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(uploadId)) {
      return res
        .status(400)
        .json({ status: "error", message: "Invalid upload ID" });
    }

    const session = await UploadSession.findById(uploadId);
    if (!session) {
      return res.status(200).json({ status: "success", message: "Session already cleared" });
    }

    if (String(session.uploadedBy) !== String(req.userId)) {
      return res
        .status(403)
        .json({ status: "error", message: "Not authorized for this upload" });
    }

    await mongoose.connection.db
      .collection("uploads.chunks")
      .deleteMany({ files_id: session.fileId });
    await UploadSession.deleteOne({ _id: session._id });

    return res.status(200).json({ status: "success", message: "Upload aborted" });
  } catch (error) {
    return next(error);
  }
};

// @desc    Delete a song
// @route   DELETE /api/v1/song/delete/:id
// @access  Private
export const deleteSong = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res
        .status(400)
        .json({ status: "error", message: "Invalid song ID" });
    }

    const song = await Song.findById(id);
    if (!song) {
      return res
        .status(404)
        .json({ status: "error", message: "Song not found" });
    }

    if (String(song.uploadedBy) !== String(req.userId)) {
      return res
        .status(403)
        .json({ status: "error", message: "Not authorized to delete this song" });
    }

    const bucket = getGridFSBucket();
    const fileId = song.file || req.query.file;

    if (fileId && mongoose.Types.ObjectId.isValid(fileId)) {
      try {
        await bucket.delete(new mongoose.Types.ObjectId(fileId));
      } catch (err) {
        if (!String(err.message).includes("FileNotFound")) {
          throw err;
        }
      }
    }

    await Song.deleteOne({ _id: song._id });

    return res.status(200).json({
      status: "success",
      message: "Song deleted successfully",
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Get all uploaded GridFS songs
// @route   GET /api/v1/songs
// @access  Public
export const getSongs = async (req, res, next) => {
  try {
    const songs = await Song.find({
      $or: [{ sourceType: "gridfs" }, { sourceType: { $exists: false } }],
    })
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json({ status: "success", songs });
  } catch (error) {
    return next(error);
  }
};

// @desc    Stream a song with serverless-safe chunked HTTP Range support
// @route   GET /api/v1/stream/:filename
// @access  Public
export const streamSong = async (req, res, next) => {
  try {
    const { filename } = req.params;
    if (!filename) {
      return res
        .status(400)
        .json({ status: "error", message: "No file name provided" });
    }

    const bucket = getGridFSBucket();
    const files = await bucket.find({ filename }).limit(1).toArray();

    if (!files.length) {
      return res
        .status(404)
        .json({ status: "error", message: "Audio file not found" });
    }

    const fileDoc = files[0];
    const fileSize = fileDoc.length;
    const contentType = fileDoc.contentType || "audio/mpeg";
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const requestedEnd = parts[1]
        ? parseInt(parts[1], 10)
        : Math.min(start + DEFAULT_STREAM_CHUNK_BYTES - 1, fileSize - 1);

      if (
        Number.isNaN(start) ||
        Number.isNaN(requestedEnd) ||
        start < 0 ||
        start >= fileSize ||
        requestedEnd < start
      ) {
        res.set("Content-Range", `bytes */${fileSize}`);
        return res.status(416).end();
      }

      const end = Math.min(
        requestedEnd,
        start + MAX_STREAM_CHUNK_BYTES - 1,
        fileSize - 1
      );
      const chunkSize = end - start + 1;

      res.writeHead(206, {
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        "Accept-Ranges": "bytes",
        "Content-Length": chunkSize,
        "Content-Type": contentType,
      });

      if (req.method === "HEAD") {
        return res.end();
      }

      const downloadStream = bucket.openDownloadStreamByName(filename, {
        start,
        end: end + 1,
      });
      downloadStream.on("error", next);
      return downloadStream.pipe(res);
    }

    res.writeHead(200, {
      "Content-Length": fileSize,
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
    });

    if (req.method === "HEAD") {
      return res.end();
    }

    const downloadStream = bucket.openDownloadStreamByName(filename);
    downloadStream.on("error", next);
    return downloadStream.pipe(res);
  } catch (error) {
    return next(error);
  }
};
