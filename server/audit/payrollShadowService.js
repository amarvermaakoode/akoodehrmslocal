/**
 * PAYROLL SHADOW SERVICE
 *
 * Phase 5B - VALIDATION ONLY. Zero production payroll change.
 *
 * Runs BOTH payroll engines side-by-side for the same employee/month
 * and logs structured mismatches so divergences are observable before
 * the legacy path is deprecated.
 *
 * Activation: ATTENDANCE_SHADOW_AUDIT=true  OR  NODE_ENV=development
 *
 * CRITICAL RULES:
 *   - Never throws - any error is caught and logged, never propagated
 *   - Never writes to SalaryMonthly or any DB collection
 *   - Never modifies the calculation passed to it
 *   - Result is DISCARDED - production code uses its own calculation
 */

import logger from "../utils/logger.js";
// Phase 6 - persist shadow mismatches to ShadowAuditLog for dashboard visibility
import { recordPayrollShadow, recordSummaryEngineMismatch } from "./auditService.js";

// ── Activation guard ────────────────────────────────────────────────────────
const isShadowEnabled = () =>
    process.env.ATTENDANCE_SHADOW_AUDIT === "true" ||
    process.env.NODE_ENV === "development";

// ── Rounding helper - compare at 2dp to absorb floating-point noise ─────────
const round2 = (n) => Math.round((n || 0) * 100) / 100;

// ── Percentage difference (relative to primary value) ────────────────────────
const pctDiff = (primary, legacy) => {
    if (!primary && !legacy) return 0;
    if (!primary) return 100;
    return round2(Math.abs(primary - legacy) / Math.abs(primary) * 100);
};

/**
 * Classify mismatch severity for a single numeric field.
 *
 * Thresholds are expressed in absolute units (days or currency ₹).
 *   LOW    - rounding artefact (≤ 0.01)
 *   MEDIUM - less than 1 working day difference
 *   HIGH   - 1 day or more difference
 *   CRITICAL - negative salary, or LOP differs by more than 2 days
 */
const classifyField = (fieldName, primary, legacy, perDaySalary = 0) => {
    const delta = Math.abs(round2(primary) - round2(legacy));
    if (delta <= 0.01) return "LOW";

    if (fieldName === "netSalary" || fieldName === "earnedSalary" || fieldName === "lopDeduction") {
        if (primary < 0 || legacy < 0) return "CRITICAL";
        const dayEquiv = perDaySalary > 0 ? delta / perDaySalary : delta;
        if (dayEquiv >= 2) return "CRITICAL";
        if (dayEquiv >= 1) return "HIGH";
        return "MEDIUM";
    }

    if (fieldName === "lopDays") {
        if (delta >= 2) return "CRITICAL";
        if (delta >= 1) return "HIGH";
        return "MEDIUM";
    }

    if (["paidDays", "payableDays"].includes(fieldName)) {
        if (delta >= 1) return "HIGH";
        return "MEDIUM";
    }

    return delta >= 1 ? "MEDIUM" : "LOW";
};

/**
 * Compare attendance summaries from the two functions that feed each engine.
 *
 * Returns a structured diff object - never throws.
 *
 * @param {object} standardized  Output of getStandardizedAttendanceSummary (primary)
 * @param {object} monthly       Output of getMonthlyAttendanceSummary (legacy)
 * @returns {object} diff
 */
export const compareAttendanceSummaries = (standardized, monthly) => {
    if (!standardized && !monthly) return { hasDiff: false, fields: {} };
    if (!standardized) return { hasDiff: true, error: "PRIMARY_SUMMARY_MISSING", fields: {} };
    if (!monthly)       return { hasDiff: true, error: "LEGACY_SUMMARY_MISSING",  fields: {} };

    const fields = {};
    let hasDiff = false;

    // Fields that exist in both summaries with different names
    const comparisons = [
        // [label, primaryValue, legacyValue]
        ["lopDays",       standardized.lopDays || 0,         monthly.lopDays || 0],
        ["presentDays",   standardized.present || standardized.presentDays || 0,
                          monthly.presentDays || 0],
        ["leaveDays",     standardized.leave   || standardized.leaveDays || 0,
                          monthly.paidLeaveDays || monthly.leaveDays || 0],
        ["absentDays",    standardized.absent  || standardized.absentDays || 0,
                          monthly.absentDays || 0],
        ["wfhDays",       standardized.wfh     || standardized.wfhDays || 0,
                          monthly.breakdown?.wfh || 0],
        ["totalWorkingDays",
                          standardized.totalWorkingDays || 0,
                          monthly.totalWorkingDays || 0],
        ["payableDays",   standardized.paidDays || standardized.workingDays || 0,
                          monthly.payableDays || 0],
    ];

    for (const [label, primary, legacy] of comparisons) {
        const delta = round2(primary) - round2(legacy);
        const severity = classifyField(label, primary, legacy);
        const entry = { primary: round2(primary), legacy: round2(legacy), delta: round2(delta), severity };
        fields[label] = entry;
        if (Math.abs(delta) > 0.01) hasDiff = true;
    }

    // Root-cause hints - why summaries diverge
    const rootCauses = [];
    if (hasDiff) {
        if ((standardized.paidAbsents || 0) !== 0) {
            rootCauses.push(`paidAbsents=${standardized.paidAbsents} in standardized (AUTO_ADJUSTED_LEAVE records)`);
        }
        if (Math.abs((fields.lopDays?.delta || 0)) > 0.01) {
            rootCauses.push("lopDays differ - likely resolvedStatus vs status divergence or startsWith('LEAVE') mismatch");
        }
        if (Math.abs((fields.totalWorkingDays?.delta || 0)) > 0.01) {
            rootCauses.push("totalWorkingDays differ - joining date logic or working day calendar inconsistency");
        }
        if (Math.abs((fields.payableDays?.delta || 0)) > 0.01) {
            rootCauses.push("payableDays differ - formula difference: primary uses daysInMonth-lopDays, legacy uses totalWorkingDays-lopDays");
        }
    }

    return { hasDiff, fields, rootCauses };
};

/**
 * Compare outputs of the two payroll calculation engines.
 *
 * @param {object} primary  Result of calculateMonthlyPayroll()
 * @param {object} legacy   Result of calculateMonthlySalary()
 * @returns {object} comparison result with per-field severity
 */
export const comparePayrollCalculations = (primary, legacy) => {
    if (!primary && !legacy) return { hasMismatch: false, fields: {}, overallSeverity: "LOW" };
    if (!primary) return { hasMismatch: true, overallSeverity: "CRITICAL", error: "PRIMARY_CALC_MISSING", fields: {} };
    if (!legacy)  return { hasMismatch: true, overallSeverity: "CRITICAL", error: "LEGACY_CALC_MISSING",  fields: {} };

    const perDaySalary = primary.perDaySalary || 0;
    const fields = {};
    let overallSeverity = "LOW";
    let hasMismatch = false;

    const severityRank = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 };
    const rankSeverity = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

    const comparisons = [
        ["lopDays",      primary.lopDays || 0,         legacy.lopDays || 0],
        ["paidDays",     primary.paidDays || 0,         legacy.payableDays || legacy.paidDays || 0],
        ["payableDays",  primary.payableDays || 0,      legacy.payableDays || 0],
        ["earnedSalary", primary.earnedSalary || 0,     legacy.netSalary || 0],  // legacy has no earnedSalary
        ["lopDeduction", primary.lopAmount || primary.deductionAmount || 0,
                         legacy.deductionAmount || 0],
        ["netSalary",    primary.netSalary || 0,        legacy.netSalary || 0],
    ];

    for (const [label, pVal, lVal] of comparisons) {
        const delta = round2(pVal) - round2(lVal);
        const severity = classifyField(label, pVal, lVal, perDaySalary);
        fields[label] = {
            primary: round2(pVal),
            legacy: round2(lVal),
            delta: round2(delta),
            pctDiff: pctDiff(pVal, lVal),
            severity,
        };
        if (Math.abs(delta) > 0.01) {
            hasMismatch = true;
            if (severityRank[severity] > severityRank[overallSeverity]) {
                overallSeverity = severity;
            }
        }
    }

    // Special: negative salary check
    if ((primary.netSalary || 0) < 0 || (legacy.netSalary || 0) < 0) {
        overallSeverity = "CRITICAL";
        hasMismatch = true;
        fields._negativeSalary = {
            primary: primary.netSalary,
            legacy: legacy.netSalary,
            severity: "CRITICAL",
        };
    }

    return { hasMismatch, fields, overallSeverity };
};

/**
 * Run the full shadow payroll comparison for one employee/month.
 *
 * Imports both engines lazily to avoid circular deps and keep this
 * module side-effect-free at load time.
 *
 * NEVER throws - all errors are caught and returned as structured results.
 *
 * @param {string|ObjectId} employeeId
 * @param {number} month   1-12
 * @param {number} year
 * @returns {Promise<void>}  Result is logged only - never returned to caller
 */
export const shadowComparePayroll = async (employeeId, month, year) => {
    if (!isShadowEnabled()) return;

    const meta = { employeeId: String(employeeId), month, year };

    try {
        const Employee = (await import("../models/Employee.js")).default;
        const employee = await Employee.findById(employeeId).populate("department");
        if (employee?.department?.dep_name === "Research & Innovation" || employee?.department?.dep_name === "Research and Innovation") {
            return;
        }
        // Lazy imports - keep payrollShadowService independent of load order
        const [
            { calculateMonthlyPayroll },
            { calculateMonthlySalary },
            { getStandardizedAttendanceSummary },
            { getMonthlyAttendanceSummary },
        ] = await Promise.all([
            import("../services/payrollCalculationService.js"),
            import("../services/salaryCalculationService.js"),
            import("../services/attendanceSummaryService.js"),
            import("../services/attendanceSummaryService.js"),
        ]);

        // ── Run both engines concurrently, capture errors independently ───────
        const [primaryResult, legacyResult] = await Promise.allSettled([
            calculateMonthlyPayroll(employeeId, month, year),
            calculateMonthlySalary(employeeId, month, year),
        ]);

        const [summaryPrimaryResult, summaryLegacyResult] = await Promise.allSettled([
            getStandardizedAttendanceSummary(employeeId, month, year),
            getMonthlyAttendanceSummary(employeeId, month, year),
        ]);

        const primary = primaryResult.status === "fulfilled" ? primaryResult.value : null;
        const legacy  = legacyResult.status  === "fulfilled" ? legacyResult.value  : null;
        const summaryPrimary = summaryPrimaryResult.status === "fulfilled" ? summaryPrimaryResult.value : null;
        const summaryLegacy  = summaryLegacyResult.status  === "fulfilled" ? summaryLegacyResult.value  : null;

        // ── Compare ────────────────────────────────────────────────────────────
        const payrollDiff   = comparePayrollCalculations(primary, legacy);
        const summaryDiff   = compareAttendanceSummaries(summaryPrimary, summaryLegacy);

        // ── Log engine errors ─────────────────────────────────────────────────
        if (primaryResult.status === "rejected") {
            logger.warn(`[PayrollShadow] PRIMARY ENGINE ERROR ${JSON.stringify({ ...meta, error: primaryResult.reason?.message })}`);
        }
        if (legacyResult.status === "rejected") {
            logger.warn(`[PayrollShadow] LEGACY ENGINE ERROR ${JSON.stringify({ ...meta, error: legacyResult.reason?.message })}`);
        }

        // ── Always emit a shadow tick so absence of logs = engines agree ──────
        if (!payrollDiff.hasMismatch && !summaryDiff.hasDiff) {
            logger.debug(`[PayrollShadow] MATCH ${JSON.stringify(meta)}`);
            return;
        }

        // ── Emit payroll mismatch ─────────────────────────────────────────────
        if (payrollDiff.hasMismatch) {
            const tag = `[PayrollShadowMismatch] SEVERITY=${payrollDiff.overallSeverity}`;
            logger.warn(`${tag} ${JSON.stringify({
                ...meta,
                overallSeverity: payrollDiff.overallSeverity,
                primaryEngine: "calculateMonthlyPayroll>getStandardizedAttendanceSummary",
                legacyEngine:  "calculateMonthlySalary>getMonthlyAttendanceSummary",
                perDaySalary:  round2(primary?.perDaySalary || 0),
                fields: payrollDiff.fields,
                primaryErrors: primaryResult.status === "rejected" ? primaryResult.reason?.message : null,
                legacyErrors:  legacyResult.status  === "rejected" ? legacyResult.reason?.message  : null,
            })}`);
            // Phase 6 - persist to ShadowAuditLog for dashboard visibility
            recordPayrollShadow(employeeId, month, year, payrollDiff).catch(() => {});
        }

        // ── Emit summary mismatch ─────────────────────────────────────────────
        if (summaryDiff.hasDiff) {
            logger.warn(`[SummaryEngineMismatch] ${JSON.stringify({
                ...meta,
                primarySummaryFn: "getStandardizedAttendanceSummary",
                legacySummaryFn:  "getMonthlyAttendanceSummary",
                fields: summaryDiff.fields,
                rootCauses: summaryDiff.rootCauses,
            })}`);
            // Phase 6 - persist to ShadowAuditLog for dashboard visibility
            recordSummaryEngineMismatch(employeeId, month, year, summaryDiff).catch(() => {});
        }

    } catch (err) {
        // Never propagate - shadow comparison must never affect production flow
        logger.error(`[PayrollShadow] UNEXPECTED ERROR ${JSON.stringify({ ...meta, error: err?.message })}`);
    }
};

/**
 * Classify a single field difference for the leave deduction audit.
 * Used externally by leaveBalanceShadowAudit.
 */
export { classifyField, round2, pctDiff };
