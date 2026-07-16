import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import { getSalaryHistory } from "../controllers/salaryController.js";

const router = express.Router();

// GET /api/salary/:id
router.get("/:id", authMiddleware, getSalaryHistory);

export default router;


