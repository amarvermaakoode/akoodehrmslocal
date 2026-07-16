import express from "express";
import {
  getPerformance,
  getSystemMetrics,
  savePerformanceReview,
  submitForHRReview,
  hrEditReview,
  hrPublishReview,
  hrReturnReview,
  getHRReviewQueue,
  getAllPerformanceForEmployee,
  getTeamPerformance,
  getMyPerformance,
  getMyPerformanceHistory,
  addReportingManagerReview
} from "../controllers/performanceController.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// 1. Static Routes (must be before parameterized routes)
router.get("/team/all", authMiddleware, getTeamPerformance);
router.get("/me/view", authMiddleware, getMyPerformance);
router.get("/me/history", authMiddleware, getMyPerformanceHistory);
router.get("/hr/queue", authMiddleware, getHRReviewQueue);

// 2. Parameterized Routes
router.get("/:employeeId", authMiddleware, getPerformance);
router.get("/:employeeId/metrics", authMiddleware, getSystemMetrics);
router.get("/:employeeId/all", authMiddleware, getAllPerformanceForEmployee);

// Manager: create/update draft
router.post("/:employeeId", authMiddleware, savePerformanceReview);

// Manager: submit draft to HR
router.post("/:employeeId/submit", authMiddleware, submitForHRReview);

// HR: edit submitted review
router.put("/:employeeId/hr-edit", authMiddleware, hrEditReview);

// HR: publish submitted review (makes it visible to employee)
router.post("/:employeeId/publish", authMiddleware, hrPublishReview);

// HR: return submitted review to manager for corrections
router.post("/:employeeId/return", authMiddleware, hrReturnReview);

// Reporting Manager secondary review
router.post("/:employeeId/rm-review", authMiddleware, addReportingManagerReview);

export default router;
