import express from "express";
import {
  getCatalog,
  searchJamendo,
  syncJamendo,
} from "../controllers/catalogController.js";
import { userJwtMiddleware } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.get("/", getCatalog);
router.get("/jamendo/search", searchJamendo);
router.post("/sync/jamendo", userJwtMiddleware, syncJamendo);

export default router;
