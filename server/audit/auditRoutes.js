import express from "express";
import verifyUser from "../middleware/authMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";
import rateLimit from "express-rate-limit";
import {
  getAuditSummaryHandler,
  getAuditLogsHandler,
  getPayrollShadowLogsHandler,
  getPayrollShadowDetailHandler,
  inspectAttendanceRecord,
  getLeaveDriftLogsHandler,
  getEmployeeLeaveDriftHandler,
  getDeductionRiskLogsHandler,
  resolveAuditEntryHandler,
  bulkResolveHandler,
} from "./auditController.js";

const router = express.Router();

// Apply rate limiting specifically to audit APIs (Goal 4)
const auditRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // Limit each IP to 50 requests per window
  message: { success: false, message: "Too many audit requests from this IP. Please try again after 15 minutes." },
  standardHeaders: true,
  legacyHeaders: false,
});

router.use(auditRateLimiter);

// All audit routes require authentication + superadmin role (Goal 12)
const guard = [verifyUser, authorizeRoles("superadmin")];

// KPI summary card data
router.get("/summary",                          ...guard, getAuditSummaryHandler);

// Full paginated log list (generic)
router.get("/logs",                             ...guard, getAuditLogsHandler);

// Payroll shadow monitor
router.get("/payroll-shadow",                   ...guard, getPayrollShadowLogsHandler);
router.get("/payroll-shadow/:employeeId/:month/:year", ...guard, getPayrollShadowDetailHandler);

// Attendance resolution inspector
router.get("/attendance-inspect/:employeeId/:date", ...guard, inspectAttendanceRecord);

// Leave balance drift monitor
router.get("/leave-drift",                      ...guard, getLeaveDriftLogsHandler);
router.get("/leave-drift/:employeeId",          ...guard, getEmployeeLeaveDriftHandler);

// Deduction risk monitor
router.get("/deduction-risk",                   ...guard, getDeductionRiskLogsHandler);

// Resolve actions (write - still HR+superadmin only)
router.patch("/:id/resolve",                    ...guard, resolveAuditEntryHandler);
router.patch("/bulk-resolve",                   ...guard, bulkResolveHandler);

export default router;
