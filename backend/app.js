import "./config/compat.js";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import { connectDB } from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import songRoutes from "./routes/songRoutes.js";
import playlistRoutes from "./routes/playlistRoutes.js";
import catalogRoutes from "./routes/catalogRoutes.js";
import { getSongs, streamSong } from "./controllers/songController.js";
import { userJwtMiddleware } from "./middlewares/authMiddleware.js";
import { errorHandler, notFound } from "./middlewares/errorMiddleware.js";

dotenv.config();

const app = express();

const CAPACITOR_ORIGINS = [
  "https://localhost",
  "http://localhost",
  "capacitor://localhost",
];

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",")
      .map((origin) => origin.trim().replace(/\/+$/, ""))
      .filter(Boolean)
  : [];

const corsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser clients (curl, server health checks) or open CORS when CORS_ORIGIN is unset
    if (!origin || allowedOrigins.length === 0) {
      return callback(null, true);
    }
    const normalizedOrigin = origin.replace(/\/+$/, "");
    if (
      allowedOrigins.includes(normalizedOrigin) ||
      CAPACITOR_ORIGINS.includes(normalizedOrigin)
    ) {
      return callback(null, true);
    }
    const error = new Error("Not allowed by CORS");
    error.statusCode = 403;
    return callback(error);
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"],
  allowedHeaders: ["Content-Type", "Authorization", "x-auth-token", "Range"],
  exposedHeaders: ["Content-Range", "Accept-Ranges", "Content-Length"],
  credentials: true,
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (req, res) => {
  res.status(200).json({ status: "success", message: "MelodyMate Backend API" });
});

app.get("/api/v1/health", (req, res) => {
  res.status(200).json({ status: "success", message: "MelodyMate API is running" });
});

// Ensure MongoDB connection is established (essential for serverless cold starts)
app.use("/api/v1", async (req, res, next) => {
  try {
    await connectDB();
    return next();
  } catch (error) {
    return next(error);
  }
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/song", userJwtMiddleware, songRoutes);
app.use("/api/v1/playlist", userJwtMiddleware, playlistRoutes);
app.use("/api/v1/catalog", catalogRoutes);
app.get("/api/v1/stream/:filename", streamSong);
app.get("/api/v1/songs", getSongs);

app.use(notFound);
app.use(errorHandler);

export default app;
