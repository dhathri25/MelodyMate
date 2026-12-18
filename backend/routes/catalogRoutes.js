import express from "express";
import {
  getCatalog,
  getYouTubePlaylists,
  recordRadioClick,
  searchJamendo,
  searchRadio,
  searchYouTube,
  syncJamendo,
  syncRadio,
  syncYouTube,
  verifyYouTubeVideo,
} from "../controllers/catalogController.js";
import { userJwtMiddleware } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.get("/", getCatalog);
router.get("/jamendo/search", searchJamendo);
router.post("/sync/jamendo", userJwtMiddleware, syncJamendo);
router.get("/radio/search", searchRadio);
router.post("/sync/radio", userJwtMiddleware, syncRadio);
router.post("/radio/click/:stationUuid", recordRadioClick);
router.get("/youtube/playlists", getYouTubePlaylists);
router.get("/youtube/search", searchYouTube);
router.get("/youtube/verify/:videoId", verifyYouTubeVideo);
router.post("/sync/youtube", userJwtMiddleware, syncYouTube);

export default router;
