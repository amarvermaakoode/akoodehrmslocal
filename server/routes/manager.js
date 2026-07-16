import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import { getTodayStatus } from "../controllers/managerController.js";

const router = express.Router();

router.get("/today-status", authMiddleware, getTodayStatus);

export default router;


