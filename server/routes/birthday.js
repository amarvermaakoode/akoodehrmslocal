import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import { getTodayBirthdays } from "../controllers/birthdayController.js";

const router = express.Router();

// All authenticated users can see today's birthdays
router.get("/today", authMiddleware, getTodayBirthdays);

export default router;
