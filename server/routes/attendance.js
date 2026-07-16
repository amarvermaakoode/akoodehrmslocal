import express from "express";
import {
  getAttendance,
  getTodayAttendance,
  getCheckInNetworkStatus,
  checkIn,
  checkOut,
  updateAttendance,
  previewAttendanceEdit,
  updateLateReason,
  getAttendanceSummary,
  getAttendanceSummaryAPI,
  getEmployeeAttendance,
  getOrganizationAttendanceSummary,
  getAttendanceDetails,
  getAttendanceDetailsSummary,
  getLateReasons,
  reResolveAbsences
} from "../controllers/attendanceController.js";
import verifyUser from "../middleware/authMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";
const router = express.Router();

// â"€â"€ Specific named routes FIRST (before /:employeeId to avoid param conflicts) â"€â"€
router.get("/summary", verifyUser, authorizeRoles("hr", "manager", "employee"), getOrganizationAttendanceSummary);
router.get("/details/summary", verifyUser, authorizeRoles("hr", "manager", "employee"), getAttendanceDetailsSummary);
router.get("/late-reasons", verifyUser, authorizeRoles("hr", "manager", "employee"), getLateReasons);
router.get("/details", verifyUser, authorizeRoles("hr", "manager", "employee"), getAttendanceDetails);
router.get("/daily", verifyUser, getAttendance);
router.get("/today", verifyUser, getTodayAttendance);
router.get("/checkin/network-status", verifyUser, getCheckInNetworkStatus);
router.post("/checkin", verifyUser, checkIn);
router.post("/checkout", verifyUser, checkOut);
router.get("/summary/organization", verifyUser, authorizeRoles("hr", "manager"), getOrganizationAttendanceSummary);
router.get("/summary/:employeeId", verifyUser, getAttendanceSummaryAPI);
router.put("/late-reason/:id", verifyUser, updateLateReason);

// â"€â"€ General routes â"€â"€
// Batch re-resolution: re-runs CL→SL→EL→LOP chain against past LOP records
// where stored balance was stale at resolution time.  HR can target one employee;
// superadmin can run org-wide.
router.post("/re-resolve-absences", verifyUser, authorizeRoles("superadmin", "hr"), reResolveAbsences);

router.get("/", verifyUser, getAttendance);                      // Admin/HR/Manager: list for a date
router.get("/:employeeId", verifyUser, getEmployeeAttendance);                    // Auth required; ownership enforced in controller
router.post("/:id/preview-edit", verifyUser, authorizeRoles("hr", "manager", "superadmin"), previewAttendanceEdit); // Read-only impact preview
router.put("/:id", verifyUser, authorizeRoles("hr", "manager", "superadmin"), updateAttendance);   // Apply edit (requires confirmed:true)

export default router;


