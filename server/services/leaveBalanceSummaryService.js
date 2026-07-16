import Employee from "../models/Employee.js";
import Leave from "../models/Leave.js";
import LeavePolicy from "../models/LeavePolicy.js";
import Attendance from "../models/attendance.js";
import { calculateQuarterlyCL, calculateAccruedEL } from "../utils/leaveUtils.js";
import { calculateSandwichDays, getDatesBetween } from "./sandwichRuleService.js";
import { evaluateOfficeNetwork } from "../utils/networkValidation.js";
import logger from "../utils/logger.js";
import { APPROVED_LEAVE_STATUSES } from "../config/constants.js";

const getDateString = (value) => {
    const date = new Date(value);
    return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
        .toISOString()
        .split("T")[0];
};

const normalizeLeaveCategory = (value) => {
    const raw = (value || "").toUpperCase().trim();
    if (raw === "CL" || raw.includes("CASUAL")) return "casual";
    if (raw === "SL" || raw.includes("SICK")) return "sick";
    if (raw === "EL" || raw.includes("ANNUAL") || raw.includes("EARNED")) return "earned";
    return null;
};

const getDeductionAmountFromAttendance = (attendance) => {
    const statusText = (attendance.status || "").toUpperCase();
    return statusText.includes("HALF") ? 0.5 : 1;
};

const addUsedLeave = (used, category, amount) => {
    if (!category || !amount) return;
    used[category] += amount;
};

/**
 * Calculates a unified leave balance summary for an employee.
 * This is the SINGLE SOURCE OF TRUTH for dashboard leave cards.
 * 
 * @param {string} employeeId - The employee's ID
 * @param {Date} targetDate - The date to calculate eligibility for (default: now)
 * @returns {Object} Leave balance summary
 */
export const getEmployeeLeaveBalanceSummary = async (employeeId, targetDate = new Date()) => {
    try {
        const employee = await Employee.findById(employeeId);
        if (!employee) throw new Error("Employee not found");

        const policy = await LeavePolicy.findOne();

        // Use policy defaults or fallback to constants
        const sickQuota = policy?.sickLeaveQuota || 7;
        const clQuota = policy?.casualLeaveQuota || 10;

        const target = new Date(targetDate);
        const entitlementYear = target.getFullYear();
        const periodStartStr = `${entitlementYear}-01-01`;
        const periodEndStr = getDateString(target);
        const periodStartDate = new Date(`${periodStartStr}T00:00:00.000Z`);
        const periodEndDate = new Date(`${periodEndStr}T23:59:59.999Z`);

        // Fetch approved leaves that overlap the entitlement year up to targetDate.
        const approvedLeaves = await Leave.find({
            employeeId: employeeId,
            requestType: { $in: ["LEAVE", "HALF_DAY"] },
            startDate: { $lte: periodEndDate },
            $or: [
                { status: { $in: APPROVED_LEAVE_STATUSES } },
                { isFinalized: true, hrStatus: "approved" },
                { isFinalized: true, adminStatus: "approved" }
            ]
        });

        const used = {
            casual: 0,
            sick: 0,
            earned: 0,
        };

        const approvedLeaveDates = new Set();

        // Fetch office check-ins to handle overrides correctly
        const officeCheckIns = await Attendance.find({
            employee: employeeId,
            date: { $lte: periodEndStr },
            checkIn: { $nin: [null, undefined, "--", ""] }
        });
        const officeCheckInDates = new Set();
        officeCheckIns.forEach(a => {
            const isOffice = a.locationType === "Office" ||
                             a.location === "Office" ||
                             (a.ipAddress && evaluateOfficeNetwork(a.ipAddress).isOfficeNetwork);
            if (isOffice) {
                officeCheckInDates.add(a.date);
            }
        });

        // HR / Super-Admin manual override: if an attendance record has isManualEdit=true
        // and a working status (Present/Late/WFH), the employee worked that day and the
        // approved leave should not be counted as "used" for balance purposes.
        const manualOverrideRecords = await Attendance.find({
            employee: employeeId,
            date: { $lte: periodEndStr },
            isManualEdit: true,
            status: { $in: ["PRESENT", "Present", "LATE", "Late", "WFH"] },
        });
        const manualOverrideDates = new Set(manualOverrideRecords.map(a => a.date));

        for (const leave of approvedLeaves) {
            const category = normalizeLeaveCategory(leave.leaveCategory || leave.leaveType);

            // Half-day requests sometimes arrive without a category. Existing approval
            // logic deducts those from casual leave, so the summary must match it.
            const resolvedCategory = category || (leave.requestType === "HALF_DAY" ? "casual" : null);
            if (!resolvedCategory) continue;

            const deductionFactor = leave.requestType === "HALF_DAY" ? 0.5 : 1.0;

            if (leave.requestType === "LEAVE") {
                const sandwichResult = await calculateSandwichDays(leave.startDate, leave.endDate);
                const durationList = sandwichResult.dateClassification.filter(({ date, type }) => (
                    (resolvedCategory === "earned" || date >= periodStartStr) &&
                    date <= periodEndStr &&
                    (type === "LEAVE" || type === "SANDWICH") &&
                    !officeCheckInDates.has(date) &&
                    !manualOverrideDates.has(date)
                ));
                durationList.forEach(({ date }) => approvedLeaveDates.add(date));
                const duration = durationList.length;
                addUsedLeave(used, resolvedCategory, duration);
            } else {
                const allDates = getDatesBetween(leave.startDate, leave.endDate);
                const durationList = allDates.filter(date => (
                    (resolvedCategory === "earned" || date >= periodStartStr) &&
                    date <= periodEndStr &&
                    !officeCheckInDates.has(date) &&
                    !manualOverrideDates.has(date)
                ));
                durationList.forEach(date => approvedLeaveDates.add(date));
                const duration = durationList.length * deductionFactor;
                addUsedLeave(used, resolvedCategory, duration);
            }
        }

        // Auto-adjusted absences: count records where leave was auto-deducted.
        const LEGACY_AUTO_STATUSES = [
            "Leave (Auto CL)", "Leave (Auto SL)", "Leave (Auto EL)",
            "AUTO_ADJUSTED_LEAVE", "Auto Leave",
        ];

        const autoDeductions = await Attendance.find({
            employee: employeeId,
            $or: [
                { status: { $in: LEGACY_AUTO_STATUSES } },
                { isAutoDeducted: true, isPaid: true },
                { autoLeaveProcessed: true, isPaid: true },
            ],
            date: { $lte: periodEndStr },
        });

        const seenIds = new Set();
        const uniqueAutoDeductions = autoDeductions.filter(a => {
            const id = a._id.toString();
            if (seenIds.has(id)) return false;
            seenIds.add(id);
            return true;
        });

        for (const attendance of uniqueAutoDeductions) {
            if (approvedLeaveDates.has(attendance.date)) {
                continue;
            }
            const statusUpper = (attendance.status || "").toUpperCase();
            if (["PRESENT", "LATE", "WFH", "WEEK_OFF", "WEEKEND_OFF", "HOLIDAY"].includes(statusUpper)) {
                continue;
            }
            let category = normalizeLeaveCategory(attendance.leaveType);

            if (!category && attendance.status) {
                const statusUpper = attendance.status.toUpperCase();
                if (statusUpper.includes("AUTO SL")) category = "sick";
                else if (statusUpper.includes("AUTO CL")) category = "casual";
                else if (statusUpper.includes("AUTO EL")) category = "earned";
            }

            const resolvedCategory = category || "casual";
            if (resolvedCategory !== "earned" && attendance.date < periodStartStr) continue;
            addUsedLeave(used, resolvedCategory, getDeductionAmountFromAttendance(attendance));
        }

        // 1. Casual Leave (CL) - Calculate entitlement UP TO NOW
        const totalCL = calculateQuarterlyCL(employee.joiningDate || employee.createdAt, targetDate, clQuota);
        const actualCL = employee.casualLeaveBalance ?? 0;
        const expectedCL = Math.max(0, totalCL - used.casual);
        const clDelta = Math.abs(actualCL - expectedCL);
        const clDiscrepancy = clDelta > 0.01;

        // 2. Sick Leave (SL)
        const totalSL = sickQuota;
        const actualSL = employee.sickLeaveBalance ?? 0;
        const expectedSL = Math.max(0, totalSL - used.sick);
        const slDelta = Math.abs(actualSL - expectedSL);
        const slDiscrepancy = slDelta > 0.01;

        // 3. Earned Leave (EL)
        const totalEL = calculateAccruedEL(employee.joiningDate || employee.createdAt, targetDate);
        const actualEL = employee.earnedLeaveBalance ?? 0;
        const expectedEL = Math.max(0, totalEL - used.earned);
        const elDelta = Math.abs(actualEL - expectedEL);
        const elDiscrepancy = elDelta > 0.01;


        return {
            casual: {
                total: totalCL,
                used: used.casual,
                remaining: expectedCL,
                storedRemaining: actualCL,
                discrepancy: clDiscrepancy
            },
            sick: {
                total: totalSL,
                used: used.sick,
                remaining: expectedSL,
                storedRemaining: actualSL,
                discrepancy: slDiscrepancy
            },
            earned: {
                total: totalEL,
                used: used.earned,
                remaining: expectedEL,
                storedRemaining: actualEL,
                discrepancy: elDiscrepancy
            },
            total: expectedCL + expectedSL + expectedEL
        };
    } catch (error) {
        logger.error("Error calculating leave balance summary:", error);
        throw error;
    }
};

/**
 * Sync stored Employee balance fields to match the computed canonical values.
 *
 * This is the "cache write-back" for the safe cache strategy:
 *   Computed summary is always the source of truth.
 *   Stored fields are a cache that may lag behind.
 *   This function brings the cache in line with the computed state.
 *
 * Safe to call after:
 *   - Phase 7 re-resolution batch
 *   - Monthly leave cron jobs
 *   - Any bulk attendance correction
 *
 * NEVER call from: controllers, leave approval, payroll calculation.
 * Those paths must always read from getEmployeeLeaveBalanceSummary().
 *
 * @param {string} employeeId  - Employee._id (ObjectId string)
 * @param {Date}   targetDate  - Compute balances as of this date (default: now)
 * @returns {{ synced: boolean, changes: object }}
 */
export const syncStoredLeaveBalances = async (employeeId, targetDate = new Date()) => {
    try {
        const now = new Date();
        const target = new Date(targetDate);
        let finalTargetDate = targetDate;
        if (target.getFullYear() === now.getFullYear() && target.getMonth() === now.getMonth()) {
            finalTargetDate = new Date(target.getFullYear(), target.getMonth() + 1, 0, 23, 59, 59, 999);
        }

        const summary = await getEmployeeLeaveBalanceSummary(employeeId, finalTargetDate);
        const employee = await Employee.findById(employeeId);
        if (!employee) return { synced: false, changes: {} };

        const changes = {};

        if (Math.abs((employee.casualLeaveBalance ?? 0) - summary.casual.remaining) > 0.01) {
            changes.casualLeaveBalance = { from: employee.casualLeaveBalance, to: summary.casual.remaining };
            employee.casualLeaveBalance = summary.casual.remaining;
        }
        if (Math.abs((employee.sickLeaveBalance ?? 0) - summary.sick.remaining) > 0.01) {
            changes.sickLeaveBalance = { from: employee.sickLeaveBalance, to: summary.sick.remaining };
            employee.sickLeaveBalance = summary.sick.remaining;
        }
        if (Math.abs((employee.earnedLeaveBalance ?? 0) - summary.earned.remaining) > 0.01) {
            changes.earnedLeaveBalance = { from: employee.earnedLeaveBalance, to: summary.earned.remaining };
            employee.earnedLeaveBalance = summary.earned.remaining;
        }

        if (Object.keys(changes).length > 0) {
            await employee.save();
        }

        return { synced: true, changes };
    } catch (error) {
        logger.error(`[LeaveBalanceCacheSync] ERROR for employee ${employeeId}:`, error);
        return { synced: false, changes: {} };
    }
};
