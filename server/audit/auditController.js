/**
 * AUDIT CONTROLLER - Phase 6
 *
 * All /api/audit endpoints. HR + Superadmin only.
 * Read-only except for the resolve endpoints.
 */

import logger from "../utils/logger.js";
import {
  getAuditSummary,
  getAuditLogs,
  getPayrollShadowDetail,
  getLeaveBalanceDriftHistory,
  resolveAuditEntry,
  bulkResolveAuditEntries,
} from "./auditService.js";
import Employee from "../models/Employee.js";
import Attendance from "../models/attendance.js";
const normalizeAttendanceStatus = (raw) => {
    if (!raw) return "UNKNOWN";
    const s = String(raw).toUpperCase().trim();
    if (s === "PRESENT" || s === "ON TIME" || s === "ONTIME") return "PRESENT";
    if (s === "LATE") return "LATE";
    if (s === "WFH") return "WFH";
    if (s === "HALF_DAY" || s === "HALF DAY") return "HALF_DAY";
    if (s === "APPROVED_LEAVE" || s === "ON LEAVE" || s === "LEAVE") return "APPROVED_LEAVE";
    if (s === "LOP" || s === "ABSENT (LOP)") return "LOP";
    if (s === "ABSENT") return "ABSENT";
    if (s === "HOLIDAY") return "HOLIDAY";
    if (s === "WEEK_OFF" || s === "WEEKEND_OFF") return "WEEK_OFF";
    return "UNKNOWN";
};

// ── KPI SUMMARY ───────────────────────────────────────────────────────────────

/**
 * GET /api/audit/summary
 * Returns mismatch counts grouped by type and severity.
 * Query: ?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
 */
export const getAuditSummaryHandler = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const data = await getAuditSummary({ startDate, endDate });
    res.json({ success: true, data });
  } catch (err) {
    logger.error("[AuditController] getAuditSummary error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── PAGINATED LOG LIST ────────────────────────────────────────────────────────

/**
 * GET /api/audit/logs
 * Paginated mismatch log with optional filters.
 * Query: ?auditType=PAYROLL_SHADOW&severity=CRITICAL&employeeId=...
 *        &month=5&year=2026&resolved=false&page=1&limit=50
 */
export const getAuditLogsHandler = async (req, res) => {
  try {
    const { auditType, severity, employeeId, month, year, resolved, page, limit } = req.query;
    const data = await getAuditLogs({ auditType, severity, employeeId, month, year, resolved, page, limit });
    res.json({ success: true, ...data });
  } catch (err) {
    logger.error("[AuditController] getAuditLogs error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── PAYROLL SHADOW MONITOR ────────────────────────────────────────────────────

/**
 * GET /api/audit/payroll-shadow
 * List all PAYROLL_SHADOW + SUMMARY_ENGINE entries for a given month/year.
 * Query: ?month=5&year=2026&severity=HIGH&page=1&limit=50
 */
export const getPayrollShadowLogsHandler = async (req, res) => {
  try {
    const { month, year, severity, employeeId, page, limit } = req.query;
    const data = await getAuditLogs({
      auditType: req.query.auditType || undefined,
      severity,
      employeeId,
      month,
      year,
      resolved: "false",
      page: page || 1,
      limit: limit || 50,
    });

    // Filter to payroll-related types if no explicit auditType
    if (!req.query.auditType) {
      data.entries = data.entries.filter(e =>
        ["PAYROLL_SHADOW", "SUMMARY_ENGINE"].includes(e.auditType)
      );
    }

    res.json({ success: true, ...data });
  } catch (err) {
    logger.error("[AuditController] getPayrollShadowLogs error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * GET /api/audit/payroll-shadow/:employeeId/:month/:year
 * Full payroll shadow detail for one employee/period.
 */
export const getPayrollShadowDetailHandler = async (req, res) => {
  try {
    const { employeeId, month, year } = req.params;
    const entries = await getPayrollShadowDetail(employeeId, month, year);
    res.json({ success: true, data: entries });
  } catch (err) {
    logger.error("[AuditController] getPayrollShadowDetail error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── ATTENDANCE RESOLUTION INSPECTOR ──────────────────────────────────────────

/**
 * GET /api/audit/attendance-inspect/:employeeId/:date
 * Return full resolution breakdown for one employee on one date.
 * Shows: raw DB status, resolvedStatus, normalizedStatus, attendanceType,
 *        isPaid, lopApplied, leaveType, isAutoDeducted, isManualEdit.
 */
export const inspectAttendanceRecord = async (req, res) => {
  try {
    const { employeeId, date } = req.params;

    const [employee, record] = await Promise.all([
      Employee.findById(employeeId).select("name employeeId joiningDate casualLeaveBalance sickLeaveBalance earnedLeaveBalance"),
      Attendance.findOne({ employee: employeeId, date }),
    ]);

    if (!employee) return res.status(404).json({ success: false, message: "Employee not found" });

    const inspection = {
      employee: {
        _id: employee._id,
        name: employee.name,
        employeeId: employee.employeeId,
        joiningDate: employee.joiningDate,
        storedBalances: {
          CL: employee.casualLeaveBalance,
          SL: employee.sickLeaveBalance,
          EL: employee.earnedLeaveBalance,
        },
      },
      date,
      record: record
        ? {
            _id: record._id,
            rawStatus: record.rawStatus || null,
            status: record.status,
            resolvedStatus: record.resolvedStatus || null,
            normalizedStatus: normalizeAttendanceStatus(record.resolvedStatus || record.status),
            attendanceType: record.attendanceType,
            locationType: record.locationType,
            checkIn: record.checkIn,
            checkOut: record.checkOut,
            workingHours: record.workingHours,
            isPaid: record.isPaid,
            lopApplied: record.lopApplied,
            leaveType: record.leaveType,
            autoLeaveProcessed: record.autoLeaveProcessed,
            isAutoDeducted: record.isAutoDeducted,
            isManualEdit: record.isManualEdit,
            editReason: record.editReason,
            source: record.source,
            halfDaySession: record.halfDaySession,
          }
        : null,
      warnings: [],
    };

    if (record) {
      // Detect status vs resolvedStatus conflict
      if (record.resolvedStatus && record.status !== record.resolvedStatus) {
        const nsStatus   = normalizeAttendanceStatus(record.status);
        const nsResolved = normalizeAttendanceStatus(record.resolvedStatus);
        if (nsStatus !== nsResolved) {
          inspection.warnings.push({
            code: "STATUS_RESOLVED_CONFLICT",
            message: `status="${record.status}" normalizes to ${nsStatus}, but resolvedStatus="${record.resolvedStatus}" normalizes to ${nsResolved}`,
          });
        }
      }

      // Detect isPaid inconsistency
      const ns = normalizeAttendanceStatus(record.resolvedStatus || record.status);
      if (ns === "LOP" && record.isPaid === true) {
        inspection.warnings.push({ code: "LOP_BUT_IS_PAID", message: "resolvedStatus is LOP but isPaid=true" });
      }
      if (ns === "ABSENT" && record.isAutoDeducted && record.leaveType && record.isPaid === false) {
        inspection.warnings.push({ code: "AUTO_DEDUCTED_UNPAID", message: "isAutoDeducted=true with leaveType set but isPaid=false - possible double-deduction residue" });
      }

      // Detect corrupt attendanceType
      const validLocationTypes = ["Office", "Outside", "WFH", "Holiday", "Weekend", "Unknown"];
      if (record.attendanceType && !validLocationTypes.includes(record.attendanceType)) {
        inspection.warnings.push({
          code: "CORRUPT_ATTENDANCE_TYPE",
          message: `attendanceType="${record.attendanceType}" is a status string leaked into location metadata field`,
        });
      }
    } else {
      inspection.warnings.push({ code: "NO_RECORD", message: "No attendance record exists for this date" });
    }

    res.json({ success: true, data: inspection });
  } catch (err) {
    logger.error("[AuditController] inspectAttendanceRecord error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── LEAVE BALANCE DRIFT MONITOR ───────────────────────────────────────────────

/**
 * GET /api/audit/leave-drift
 * List LEAVE_BALANCE_DRIFT entries with optional employee/date filter.
 */
export const getLeaveDriftLogsHandler = async (req, res) => {
  try {
    const { employeeId, severity, resolved, page, limit } = req.query;
    const data = await getAuditLogs({
      auditType: "LEAVE_BALANCE_DRIFT",
      severity,
      employeeId,
      resolved,
      page: page || 1,
      limit: limit || 50,
    });
    res.json({ success: true, ...data });
  } catch (err) {
    logger.error("[AuditController] getLeaveDriftLogs error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * GET /api/audit/leave-drift/:employeeId
 * Full leave balance drift history for one employee.
 */
export const getEmployeeLeaveDriftHandler = async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { limit } = req.query;
    const entries = await getLeaveBalanceDriftHistory(employeeId, limit ? Number(limit) : 30);

    // Also pull current live balances
    const employee = await Employee.findById(employeeId)
      .select("name employeeId casualLeaveBalance sickLeaveBalance earnedLeaveBalance");

    res.json({
      success: true,
      data: {
        employee: employee
          ? {
              name: employee.name,
              employeeId: employee.employeeId,
              storedBalances: {
                CL: employee.casualLeaveBalance,
                SL: employee.sickLeaveBalance,
                EL: employee.earnedLeaveBalance,
              },
            }
          : null,
        driftHistory: entries,
      },
    });
  } catch (err) {
    logger.error("[AuditController] getEmployeeLeaveDrift error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── DEDUCTION RISK MONITOR ────────────────────────────────────────────────────

/**
 * GET /api/audit/deduction-risk
 * List LEAVE_DEDUCTION_RISK and AUTO_DEDUCTION entries.
 */
export const getDeductionRiskLogsHandler = async (req, res) => {
  try {
    const { employeeId, severity, resolved, page, limit } = req.query;
    const data = await getAuditLogs({
      auditType: req.query.auditType || undefined,
      severity,
      employeeId,
      resolved,
      page: page || 1,
      limit: limit || 50,
    });

    if (!req.query.auditType) {
      data.entries = data.entries.filter(e =>
        ["LEAVE_DEDUCTION_RISK", "AUTO_DEDUCTION"].includes(e.auditType)
      );
    }

    res.json({ success: true, ...data });
  } catch (err) {
    logger.error("[AuditController] getDeductionRiskLogs error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── RESOLVE ACTIONS ───────────────────────────────────────────────────────────

/**
 * PATCH /api/audit/:id/resolve
 * Mark one audit log entry as resolved.
 * Body: { note? }
 */
export const resolveAuditEntryHandler = async (req, res) => {
  try {
    const { id } = req.params;
    const { note } = req.body;
    const resolvedBy = req.user._id;

    const entry = await resolveAuditEntry(id, resolvedBy, note);
    if (!entry) return res.status(404).json({ success: false, message: "Audit log entry not found" });

    res.json({ success: true, data: entry });
  } catch (err) {
    logger.error("[AuditController] resolveAuditEntry error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * PATCH /api/audit/bulk-resolve
 * Bulk-resolve entries matching a filter.
 * Body: { auditType?, severity?, month?, year? }
 */
export const bulkResolveHandler = async (req, res) => {
  try {
    const { auditType, severity, month, year } = req.body;
    const filter = {};
    if (auditType) filter.auditType = auditType;
    if (severity)  filter.severity  = severity;
    if (month)     filter.month     = Number(month);
    if (year)      filter.year      = Number(year);

    if (Object.keys(filter).length === 0) {
      return res.status(400).json({ success: false, message: "At least one filter required for bulk resolve" });
    }

    const result = await bulkResolveAuditEntries(filter, req.user._id);
    res.json({ success: true, modifiedCount: result.modifiedCount });
  } catch (err) {
    logger.error("[AuditController] bulkResolve error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};
