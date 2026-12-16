import express from "express";
import {
  getCatalog,
  recordRadioClick,
  searchJamendo,
  searchRadio,
  syncJamendo,
  syncRadio,
} from "../controllers/catalogController.js";
import { userJwtMiddleware } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.get("/", getCatalog);
router.get("/jamendo/search", searchJamendo);
router.post("/sync/jamendo", userJwtMiddleware, syncJamendo);
router.get("/radio/search", searchRadio);
router.post("/sync/radio", userJwtMiddleware, syncRadio);
router.post("/radio/click/:stationUuid", recordRadioClick);

export default router;
