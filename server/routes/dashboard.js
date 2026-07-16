import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import { getDashboardStats } from "../controllers/dashboardController.js";

const router = express.Router();

// GET /api/dashboard/stats - Get dashboard statistics
router.get("/stats", authMiddleware, getDashboardStats);

export default router;


