import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";
import {
  addEmployee,
  addEarnedLeave,
  fetchEmployeeByDepId,
  getDashboardSummary,
  getEmployees,
  getEmployee,
  getEmployeeByUserId,
  getEmployeesByManager,
  getLeaveSummary,
  getManagers,
  updateEmployee,
  getProfile,
  getNextEmployeeId,
  uploadDocument,
  deactivateEmployee,
  terminateEmployee,
  restoreEmployee,
  removeEmployeeFromTeam,
  updateEmployeeStatus,
  approveEmployee,
  rejectEmployee,
  verifyContactInfo,
  verifyDocument,
  resetPassword,
  assignReportingManager,
} from "../controllers/employeeController.js";
import { photoUpload, documentUpload, upload } from "../lib/fileUpload.js";

const router = express.Router();

const exitUpload = upload.fields([
  { name: "resignationLetter", maxCount: 1 },
  { name: "clearanceForm", maxCount: 1 },
  { name: "settlementDocuments", maxCount: 1 },
  { name: "warningLetters", maxCount: 1 },
  { name: "terminationLetter", maxCount: 1 },
  { name: "investigationDocuments", maxCount: 1 }
]);

// Specific routes
router.get("/", authMiddleware, getEmployees);
router.get("/profile", authMiddleware, getProfile); // THIS MUST BE BEFORE /:id
router.get("/managers", authMiddleware, getManagers);
router.get("/manager/:managerId", authMiddleware, authorizeRoles("manager", "employee"), getEmployeesByManager);
router.get("/next-id", authMiddleware, getNextEmployeeId); // New route
router.post("/add", authMiddleware, photoUpload, addEmployee);
router.get("/dashboard-summary/:employeeId", authMiddleware, getDashboardSummary);
router.get("/user/:userId", authMiddleware, authorizeRoles("hr", "manager", "employee"), getEmployeeByUserId);

router.get("/department/:id", authMiddleware, fetchEmployeeByDepId);

// Parameter routes (catch-all)
router.post("/:id/upload-document", authMiddleware, documentUpload, uploadDocument);
router.get("/:id", authMiddleware, getEmployee);
router.put("/:id", authMiddleware, updateEmployee);

// STEP 4: Enhanced Leave System Routes
router.get("/:id/leave-summary", authMiddleware, getLeaveSummary);

// Lifecycle Routes
router.patch("/:id/deactivate", authMiddleware, exitUpload, deactivateEmployee);
router.patch("/:id/terminate", authMiddleware, exitUpload, terminateEmployee);
router.patch("/:id/restore", authMiddleware, restoreEmployee);
router.patch("/:id/status", authMiddleware, updateEmployeeStatus);
router.patch("/:id/approve", authMiddleware, approveEmployee);
router.patch("/:id/reject", authMiddleware, rejectEmployee);
router.patch("/:id/verify-contact", authMiddleware, verifyContactInfo);
router.patch("/:id/verify-document", authMiddleware, verifyDocument);
router.patch("/:id/remove-from-team", authMiddleware, removeEmployeeFromTeam);
router.patch("/:id/reset-password", authMiddleware, resetPassword);
router.patch("/:id/reporting-manager", authMiddleware, assignReportingManager);

// router.delete("/:id", authMiddleware, deleteDepartment);

export default router;


