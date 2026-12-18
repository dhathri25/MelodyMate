import mongoose from "mongoose";

export const SONG_SOURCE_TYPES = [
  "gridfs",
  "jamendo",
  "audius",
  "wikimedia",
  "youtube",
  "radio",
];

const isGridFsSource = function () {
  return (this.sourceType || "gridfs") === "gridfs";
};

const songSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
    },
    description: {
      type: String,
      required: [isGridFsSource, "Description is required"],
      trim: true,
      default: "",
    },
    artist: {
      type: String,
      required: [true, "Artist is required"],
      trim: true,
    },
    album: {
      type: String,
      required: [isGridFsSource, "Album is required"],
      trim: true,
      default: "Single",
    },
    uploadedBy: {
      type: String,
      required: [isGridFsSource, "Uploader is required"],
    },
    song: {
      type: String,
      required: [isGridFsSource, "Song source is required"],
    },
    file: {
      type: mongoose.Schema.Types.ObjectId,
      required: [isGridFsSource, "GridFS file ID is required"],
    },
    sourceType: {
      type: String,
      enum: SONG_SOURCE_TYPES,
      default: "gridfs",
      index: true,
    },
    externalId: {
      type: String,
      trim: true,
    },
    youtubeVideoId: {
      type: String,
      trim: true,
      default: "",
    },
    channelTitle: {
      type: String,
      trim: true,
      default: "",
    },
    channelId: {
      type: String,
      trim: true,
      default: "",
    },
    playlistId: {
      type: String,
      trim: true,
      default: "",
    },
    embeddable: {
      type: Boolean,
      default: true,
    },
    movieTitle: {
      type: String,
      trim: true,
      default: "",
    },
    era: {
      type: String,
      trim: true,
      default: "",
      index: true,
    },
    externalReference: {
      type: String,
      trim: true,
      default: "",
    },
    streamUrl: {
      type: String,
      trim: true,
      default: "",
    },
    artworkUrl: {
      type: String,
      trim: true,
      default: "",
    },
    language: {
      type: String,
      trim: true,
      default: "",
      index: true,
    },
    genre: {
      type: String,
      trim: true,
      default: "",
      index: true,
    },
    category: {
      type: String,
      trim: true,
      default: "Uploaded",
      index: true,
    },
    tags: {
      type: [String],
      default: [],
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
    downloadAllowed: {
      type: Boolean,
      default: false,
    },
    releaseDate: {
      type: Date,
      index: true,
    },
    popularityScore: {
      type: Number,
      default: 0,
      index: true,
    },
    isLive: {
      type: Boolean,
      default: false,
      index: true,
    },
    country: {
      type: String,
      trim: true,
      default: "",
    },
    codec: {
      type: String,
      trim: true,
      default: "",
    },
    bitrate: {
      type: Number,
      min: 0,
      default: 0,
    },
    lastSyncedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    collection: "songs",
  }
);

songSchema.index(
  { sourceType: 1, externalId: 1 },
  {
    unique: true,
    partialFilterExpression: { externalId: { $type: "string" } },
  }
);
songSchema.index({ sourceType: 1, genre: 1, popularityScore: -1 });
songSchema.index({ sourceType: 1, language: 1, popularityScore: -1 });

export default mongoose.model("Song", songSchema);
