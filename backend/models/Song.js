import mongoose from "mongoose";

const songSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
    },
    artist: {
      type: String,
      required: [true, "Artist is required"],
      trim: true,
    },
    album: {
      type: String,
      required: [true, "Album is required"],
      trim: true,
    },
    uploadedBy: {
      type: String,
      required: true,
    },
    song: {
      type: String,
      required: true,
    },
    file: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: "songs",
  }
);

export default mongoose.model("Song", songSchema);
