import mongoose from "mongoose";
import Playlist from "../models/Playlist.js";

const findAuthorizedPlaylist = async (id, userId) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid playlist ID");
    error.statusCode = 400;
    throw error;
  }

  const playlist = await Playlist.findById(id);
  if (!playlist) {
    const error = new Error("Playlist not found");
    error.statusCode = 404;
    throw error;
  }

  if (String(playlist.createdBy) !== String(userId)) {
    const error = new Error("Not authorized to access this playlist");
    error.statusCode = 403;
    throw error;
  }

  return playlist;
};

// @desc    Add new playlist
// @route   POST /api/v1/playlist/create
// @access  Private
export const addPlaylist = async (req, res, next) => {
  try {
    const playlistName = req.body.playlistName?.trim();
    if (!playlistName) {
      return res
        .status(400)
        .json({ status: "error", message: "Playlist name is required" });
    }

    const playlist = await Playlist.create({
      playlistName,
      createdBy: req.userId,
      songs: [],
    });

    return res.status(201).json({
      status: "success",
      message: "Playlist created successfully",
      playlist,
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Delete a playlist
// @route   DELETE /api/v1/playlist/delete/:id
// @access  Private
export const deletePlaylist = async (req, res, next) => {
  try {
    const playlist = await findAuthorizedPlaylist(req.params.id, req.userId);
    await Playlist.deleteOne({ _id: playlist._id });

    return res.status(200).json({
      status: "success",
      message: "Playlist deleted successfully",
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Add song to playlist
// @route   POST /api/v1/playlist/add/:id
// @access  Private
export const addSongToPlaylist = async (req, res, next) => {
  try {
    const playlist = await findAuthorizedPlaylist(req.params.id, req.userId);
    const incomingSong = Array.isArray(req.body) ? req.body[0] : req.body;

    if (
      !incomingSong ||
      !incomingSong.title ||
      !incomingSong.artistName ||
      !incomingSong.songSrc
    ) {
      return res
        .status(400)
        .json({ status: "error", message: "Valid song details are required" });
    }

    const alreadyExists = playlist.songs.some(
      (song) => song.songSrc === incomingSong.songSrc
    );
    if (alreadyExists) {
      return res.status(409).json({
        status: "error",
        message: "Song is already in this playlist",
      });
    }

    playlist.songs.push({
      title: incomingSong.title,
      artistName: incomingSong.artistName,
      songSrc: incomingSong.songSrc,
      artworkUrl: incomingSong.artworkUrl || "",
      sourceType: incomingSong.sourceType || "gridfs",
      youtubeVideoId: incomingSong.youtubeVideoId || "",
      duration: Number.isFinite(Number(incomingSong.duration))
        ? Math.max(Number(incomingSong.duration), 0)
        : 0,
      license: incomingSong.license || "",
      licenseUrl: incomingSong.licenseUrl || "",
      attribution: incomingSong.attribution || "",
    });
    await playlist.save();

    return res.status(200).json({
      status: "success",
      message: "Song added to playlist",
      playlist,
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Remove song from playlist
// @route   DELETE /api/v1/playlist/remove/:id
// @access  Private
export const removeSongFromPlaylist = async (req, res, next) => {
  try {
    const playlist = await findAuthorizedPlaylist(req.params.id, req.userId);
    const songTitle = req.query.song;
    const songSrc = req.query.songSrc;

    if (!songTitle && !songSrc) {
      return res
        .status(400)
        .json({ status: "error", message: "Song identifier is required" });
    }

    const originalCount = playlist.songs.length;
    playlist.songs = playlist.songs.filter((song) => {
      if (songSrc) return song.songSrc !== songSrc;
      return song.title !== songTitle;
    });

    if (playlist.songs.length === originalCount) {
      return res
        .status(404)
        .json({ status: "error", message: "Song not found in playlist" });
    }

    await playlist.save();

    return res.status(200).json({
      status: "success",
      message: "Song removed from playlist",
      playlist,
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Get all playlists for logged-in user
// @route   GET /api/v1/playlist
// @access  Private
export const getPlaylists = async (req, res, next) => {
  try {
    const playlists = await Playlist.find({ createdBy: req.userId })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ status: "success", playlists });
  } catch (error) {
    return next(error);
  }
};

// @desc    Get a single playlist
// @route   GET /api/v1/playlist/:id
// @access  Private
export const getPlaylist = async (req, res, next) => {
  try {
    const playlist = await findAuthorizedPlaylist(req.params.id, req.userId);
    return res.status(200).json({ status: "success", playlist });
  } catch (error) {
    return next(error);
  }
};
