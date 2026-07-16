import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";
import {
  verifyToken,
  generateOtpForVerification,
  validateOtpForVerification,
  adminPreviewIdCard,
  adminGenerateNewToken,
  adminRevokeToken
} from "../controllers/idCardController.js";

const router = express.Router();

// Public Routes (For Verification Portal)
router.get("/verify/:token", verifyToken);
router.post("/otp/generate", generateOtpForVerification);
router.post("/otp/verify", validateOtpForVerification);

// Admin Routes (For HRMS Dashboard)
router.get("/admin/preview/:employeeId", authMiddleware, authorizeRoles("superadmin", "admin", "hr"), adminPreviewIdCard);
router.post("/admin/generate/:employeeId", authMiddleware, authorizeRoles("superadmin", "admin", "hr"), adminGenerateNewToken);
router.post("/admin/revoke/:employeeId", authMiddleware, authorizeRoles("superadmin", "admin", "hr"), adminRevokeToken);

export default router;
