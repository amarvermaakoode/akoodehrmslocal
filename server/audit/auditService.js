/**
 * CENTRAL AUDIT SERVICE - Phase 6
 *
 * Single entry point for all shadow-validation persistence.
 * Called by payrollShadowService, leaveBalanceShadowAudit, and attendanceShadowAudit.
 *
 * SAFETY RULES (same as all shadow modules):
 *   - Never throws - all errors are caught and logged to stderr only
 *   - Never modifies any passed object
 *   - Never writes to production payroll/attendance collections
 *   - All writes are fire-and-forget (callers do not await)
 */

import logger from "../utils/logger.js";
import ShadowAuditLog from "./ShadowAuditLog.js";

// Severity ranking for comparison
const SEVERITY_RANK = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 };

// Throttle: skip persisting LOW-severity logs unless env says to keep all
const shouldPersist = (severity) => {
  if (process.env.AUDIT_PERSIST_LOW === "true") return true;
  return SEVERITY_RANK[severity] >= SEVERITY_RANK.MEDIUM;
};

/**
 * Persist a structured shadow mismatch to ShadowAuditLog.
 * Fire-and-forget - returns a Promise but callers .catch(() => {}) it.
 *
 * @param {string}  auditType   One of the ShadowAuditLog.auditType enum values
 * @param {string}  severity    LOW | MEDIUM | HIGH | CRITICAL
 * @param {Object}  fields      { employeeId, employeeCode, date, month, year, callsite, payload }
 */
export const persistAuditLog = async (auditType, severity, fields) => {
  try {
    if (!shouldPersist(severity)) return;

    await ShadowAuditLog.create({
      auditType,
      severity,
      employeeId: fields.employeeId || null,
      employeeCode: fields.employeeCode || null,
      date: fields.date || null,
      month: fields.month || null,
      year: fields.year || null,
      callsite: fields.callsite || null,
      payload: fields.payload || {},
    });
  } catch (err) {
    // Never propagate - audit persistence failure must never affect production
    logger.error(`[AuditService] Persist failed: ${err?.message}`);
  }
};

/**
 * Record a PAYROLL_SHADOW mismatch.
 */
export const recordPayrollShadow = async (employeeId, month, year, diffResult) => {
  if (!diffResult?.hasMismatch) return;
  await persistAuditLog("PAYROLL_SHADOW", diffResult.overallSeverity, {
    employeeId,
    month,
    year,
    callsite: "payrollShadowService:shadowComparePayroll",
    payload: {
      overallSeverity: diffResult.overallSeverity,
      fields: diffResult.fields,
      primaryEngine: "calculateMonthlyPayroll",
      legacyEngine: "calculateMonthlySalary",
    },
  });
};

/**
 * Record a SUMMARY_ENGINE mismatch.
 */
export const recordSummaryEngineMismatch = async (employeeId, month, year, diffResult) => {
  if (!diffResult?.hasDiff) return;
  const severity = Object.values(diffResult.fields || {})
    .reduce((max, f) => SEVERITY_RANK[f.severity] > SEVERITY_RANK[max] ? f.severity : max, "LOW");
  await persistAuditLog("SUMMARY_ENGINE", severity, {
    employeeId,
    month,
    year,
    callsite: "payrollShadowService:shadowComparePayroll",
    payload: {
      fields: diffResult.fields,
      rootCauses: diffResult.rootCauses,
      primaryFn: "getStandardizedAttendanceSummary",
      legacyFn: "getMonthlyAttendanceSummary",
    },
  });
};

/**
 * Record a LEAVE_BALANCE_DRIFT event.
 */
export const recordLeaveBalanceDrift = async (employeeId, employeeCode, severity, drift, meta) => {
  await persistAuditLog("LEAVE_BALANCE_DRIFT", severity, {
    employeeId,
    employeeCode,
    date: meta?.date,
    callsite: meta?.callsite,
    payload: {
      casual: drift.casual,
      sick: drift.sick,
      earned: drift.earned,
      action: meta?.action,
    },
  });
};

/**
 * Record a LEAVE_DEDUCTION_RISK event.
 */
export const recordLeaveDeductionRisk = async (employeeId, employeeCode, severity, detail, meta) => {
  await persistAuditLog("LEAVE_DEDUCTION_RISK", severity, {
    employeeId,
    employeeCode,
    date: meta?.date,
    callsite: meta?.callsite,
    payload: {
      balanceField: detail.balanceField,
      category: detail.category,
      deductAmount: detail.deductAmount,
      stored: detail.stored,
      computed: detail.computed,
      afterStored: detail.afterStored,
      afterComputed: detail.afterComputed,
      risks: detail.risks,
      leaveType: meta?.leaveType,
    },
  });
};

/**
 * Record an AUTO_DEDUCTION resolution inconsistency.
 */
export const recordAutoDeductionInconsistency = async (employeeId, employeeCode, dateStr, issues, original, recheck, callsite) => {
  await persistAuditLog("AUTO_DEDUCTION", "HIGH", {
    employeeId,
    employeeCode,
    date: dateStr,
    callsite,
    payload: { issues, original, recheck },
  });
};

/**
 * Record an ATTENDANCE_TYPE corruption event.
 */
export const recordAttendanceTypeCorruption = async (employeeId, date, rawValue, callsite) => {
  await persistAuditLog("ATTENDANCE_TYPE", "MEDIUM", {
    employeeId,
    date,
    callsite,
    payload: { rawValue },
  });
};

// ── Query helpers (used by auditController) ───────────────────────────────────

/**
 * Aggregate mismatch counts grouped by auditType + severity.
 * Returns summary suitable for dashboard KPI cards.
 */
export const getAuditSummary = async ({ startDate, endDate } = {}) => {
  const match = { resolved: false };
  if (startDate || endDate) {
    match.createdAt = {};
    if (startDate) match.createdAt.$gte = new Date(startDate);
    if (endDate)   match.createdAt.$lte = new Date(endDate);
  }

  const results = await ShadowAuditLog.aggregate([
    { $match: match },
    {
      $group: {
        _id: { auditType: "$auditType", severity: "$severity" },
        count: { $sum: 1 },
        latest: { $max: "$createdAt" },
      },
    },
    { $sort: { "_id.auditType": 1, "_id.severity": 1 } },
  ]);

  const criticalCount = await ShadowAuditLog.countDocuments({ ...match, severity: "CRITICAL" });
  const highCount     = await ShadowAuditLog.countDocuments({ ...match, severity: "HIGH" });
  const totalCount    = await ShadowAuditLog.countDocuments(match);

  return { results, criticalCount, highCount, totalCount };
};

/**
 * Paginated list of audit log entries with optional filters.
 */
export const getAuditLogs = async ({
  auditType,
  severity,
  employeeId,
  month,
  year,
  resolved,
  page = 1,
  limit = 50,
} = {}) => {
  const filter = {};
  if (auditType)    filter.auditType = auditType;
  if (severity)     filter.severity  = severity;
  if (employeeId)   filter.employeeId = employeeId;
  if (month)        filter.month = Number(month);
  if (year)         filter.year  = Number(year);
  if (resolved !== undefined) filter.resolved = resolved === "true" || resolved === true;

  const skip = (Number(page) - 1) * Number(limit);

  const [entries, total] = await Promise.all([
    ShadowAuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .populate("employeeId", "name employeeId department")
      .populate("resolvedBy", "name email"),
    ShadowAuditLog.countDocuments(filter),
  ]);

  return { entries, total, page: Number(page), limit: Number(limit) };
};

/**
 * Get payroll shadow comparison detail for a specific employee/month/year.
 * Returns the most recent PAYROLL_SHADOW + SUMMARY_ENGINE entries.
 */
export const getPayrollShadowDetail = async (employeeId, month, year) => {
  const entries = await ShadowAuditLog.find({
    employeeId,
    month: Number(month),
    year: Number(year),
    auditType: { $in: ["PAYROLL_SHADOW", "SUMMARY_ENGINE"] },
  })
    .sort({ createdAt: -1 })
    .limit(10)
    .populate("employeeId", "name employeeId");

  return entries;
};

/**
 * Get leave balance drift history for one employee.
 */
export const getLeaveBalanceDriftHistory = async (employeeId, limit = 30) => {
  return ShadowAuditLog.find({
    employeeId,
    auditType: { $in: ["LEAVE_BALANCE_DRIFT", "LEAVE_DEDUCTION_RISK", "AUTO_DEDUCTION"] },
  })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate("employeeId", "name employeeId");
};

/**
 * Mark a single audit log entry as resolved.
 */
export const resolveAuditEntry = async (auditLogId, resolvedBy, note) => {
  return ShadowAuditLog.findByIdAndUpdate(
    auditLogId,
    {
      resolved: true,
      resolvedBy,
      resolvedAt: new Date(),
      resolvedNote: note || "",
    },
    { new: true }
  );
};

/**
 * Bulk resolve all entries matching a filter (e.g. all LOW for a given month).
 */
export const bulkResolveAuditEntries = async (filter, resolvedBy) => {
  return ShadowAuditLog.updateMany(
    { ...filter, resolved: false },
    { $set: { resolved: true, resolvedBy, resolvedAt: new Date() } }
  );
};

/**
 * runAuditLogRetentionCleanup - Deletes audit logs older than a configurable number of days.
 * Configured via process.env.AUDIT_LOG_RETENTION_DAYS (default 180 days).
 */
export const runAuditLogRetentionCleanup = async () => {
  try {
    const retentionDays = Number(process.env.AUDIT_LOG_RETENTION_DAYS) || 180;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    logger.info(`[AuditService] Starting audit log retention cleanup (deleting logs older than ${retentionDays} days, cutoff: ${cutoffDate.toISOString().split("T")[0]})...`);

    const result = await ShadowAuditLog.deleteMany({
      createdAt: { $lt: cutoffDate },
    });

    logger.info(`[AuditService] Retention cleanup completed. Deleted ${result.deletedCount} old audit log entries.`);
  } catch (err) {
    logger.error(`[AuditService] Retention cleanup error: ${err.message}`);
  }
};
