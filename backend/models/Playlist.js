import mongoose from "mongoose";

const playlistSongSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    artistName: {
      type: String,
      required: true,
      trim: true,
    },
    songSrc: {
      type: String,
      required: true,
      trim: true,
    },
    artworkUrl: {
      type: String,
      trim: true,
      default: "",
    },
    sourceType: {
      type: String,
      trim: true,
      default: "gridfs",
    },
    youtubeVideoId: {
      type: String,
      trim: true,
      default: "",
    },
    duration: {
      type: Number,
      min: 0,
      default: 0,
    },
    license: {
      type: String,
      trim: true,
      default: "",
    },
    licenseUrl: {
      type: String,
      trim: true,
      default: "",
    },
    attribution: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { _id: false }
);

const playlistSchema = new mongoose.Schema(
  {
    playlistName: {
      type: String,
      required: [true, "Playlist name is required"],
      trim: true,
    },
    createdBy: {
      type: String,
      required: true,
    },
    songs: {
      type: [playlistSongSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    collection: "playlists",
  }
);

export default mongoose.model("Playlist", playlistSchema);
