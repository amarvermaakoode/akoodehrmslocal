import express from "express";
import {
  submitWorkReportHandler,
  getMyReports,
  getTeamReports,
  getAllReports,
  checkPendingReportHandler,
  getEmployeeReportSummary,
  getReportsByEmployee,
  getTeamEmployeeSummary,
  getTeamReportsByEmployee,
} from "../controllers/workReportController.js";
import verifyUser from "../middleware/authMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";

const router = express.Router();

// Employee: check pending report
router.get("/pending", verifyUser, authorizeRoles("employee", "manager", "hr"), checkPendingReportHandler);

// Employee: submit work report during checkout
router.post("/submit", verifyUser, authorizeRoles("employee", "manager", "hr"), submitWorkReportHandler);

// Employee: own report history
router.get("/my-reports", verifyUser, authorizeRoles("employee", "manager", "hr"), getMyReports);

// Manager / reporting manager: team reports (flat list)
router.get("/team", verifyUser, authorizeRoles("manager", "employee"), getTeamReports);

// Manager / reporting manager: employee-centric listing (one row per team member with report counts)
router.get("/team-employees", verifyUser, authorizeRoles("manager", "employee"), getTeamEmployeeSummary);

// Manager / reporting manager: all reports for a specific team member
router.get("/team-employee/:employeeId", verifyUser, authorizeRoles("manager", "employee"), getTeamReportsByEmployee);

// HR / superadmin: employee-centric listing (one row per employee with report counts)
router.get("/employees", verifyUser, authorizeRoles("hr", "superadmin"), getEmployeeReportSummary);

// HR / superadmin: all reports for a specific employee
router.get("/employee/:employeeId", verifyUser, authorizeRoles("hr", "superadmin"), getReportsByEmployee);

// HR / superadmin: all reports with filters (legacy / full data)
router.get("/all", verifyUser, authorizeRoles("hr", "superadmin"), getAllReports);

export default router;
