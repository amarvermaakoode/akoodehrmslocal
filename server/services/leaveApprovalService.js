import logger from "../utils/logger.js";
import dayjs from "dayjs";

import Employee from "../models/Employee.js";
import Attendance from "../models/attendance.js";
import { ATTENDANCE_TYPES } from "../config/constants.js";
import { calculateSandwichDays, getDatesBetween } from "./sandwichRuleService.js";
import { applyAutoLeaveDeduction, isPayrollLocked } from "../utils/leaveUtils.js";
const ATTENDANCE_STATUS = {
    PRESENT: "PRESENT", LATE: "LATE", WFH: "WFH", HALF_DAY: "HALF_DAY",
    APPROVED_LEAVE: "APPROVED_LEAVE", ABSENT: "ABSENT", LOP: "LOP",
};
const normalizeAttendanceStatus = (raw) => {
    if (!raw) return "UNKNOWN";
    const s = String(raw).toUpperCase().trim();
    if (s === "PRESENT" || s === "ON TIME" || s === "ONTIME") return ATTENDANCE_STATUS.PRESENT;
    if (s === "LATE") return ATTENDANCE_STATUS.LATE;
    if (s === "WFH") return ATTENDANCE_STATUS.WFH;
    if (s === "HALF_DAY" || s === "HALF DAY") return ATTENDANCE_STATUS.HALF_DAY;
    if (s === "APPROVED_LEAVE" || s === "ON LEAVE" || s === "LEAVE") return ATTENDANCE_STATUS.APPROVED_LEAVE;
    if (s === "LOP" || s === "ABSENT (LOP)") return ATTENDANCE_STATUS.LOP;
    if (s === "ABSENT") return ATTENDANCE_STATUS.ABSENT;
    return "UNKNOWN";
};
/**
 * LEAVE APPROVAL SERVICE
 *
 * Shared logic for processing leave approvals and rollbacks.
 * Used by both HR (updateLeave) and Manager (updateLeaveByManager) handlers.
 *
 * Integrates the Sandwich Rule: non-working days (holidays + weekly offs)
 * sandwiched between leave days are also counted as leave.
 */

/**
 * reverseAutoDeductions -- Restores balance consumed by auto-deduction
 * so processLeaveApproval can apply the correct leave-type deduction.
 */
const reverseAutoDeductions = async (employeeId, startDate, endDate) => {
    const allDates = getDatesBetween(startDate, endDate);

    // Fetch employee once to check joiningDate for the violation guard below
    const _empForGuard = await Employee.findById(employeeId).select("joiningDate employeeId");
    const _joiningStr = _empForGuard?.joiningDate
        ? (_empForGuard.joiningDate instanceof Date
            ? _empForGuard.joiningDate.toISOString().split("T")[0]
            : String(_empForGuard.joiningDate).split("T")[0])
        : null;

    for (const dateStr of allDates) {
        // BEFORE_JOINING guard
        if (_joiningStr && dateStr < _joiningStr) {
            logger.warn(
                `[PreJoiningAttendanceViolation] reverseAutoDeductions skipping date ${dateStr} ` +
                `BEFORE joiningDate ${_joiningStr} for employee ${_empForGuard.employeeId || employeeId}.`
            );
            continue;
        }

        const attendance = await Attendance.findOne({
            employee: employeeId,
            date: dateStr,
            isAutoDeducted: true
        });

        if (attendance && attendance.leaveType) {
            const balanceKey = attendance.leaveType === "CL" ? "casualLeaveBalance" :
                               attendance.leaveType === "SL" ? "sickLeaveBalance" :
                               "earnedLeaveBalance";

            const restoreAmount = normalizeAttendanceStatus(attendance.resolvedStatus || attendance.status) === ATTENDANCE_STATUS.HALF_DAY ? 0.5 : 1.0;

            // Restore the auto-deducted balance
            if (attendance.isPaid) {
                await Employee.findByIdAndUpdate(
                    employeeId,
                    { $inc: { [balanceKey]: restoreAmount } }
                );
                logger.info(`[LeaveApproval] Reversed auto-deduction: +${restoreAmount} to ${balanceKey} for date ${dateStr}`);
            }

            // Clear auto-deduction flags so processLeaveApproval can re-process
            attendance.isAutoDeducted = false;
            attendance.autoLeaveProcessed = false;
            attendance.pendingLeaveId = null;
            await attendance.save();
        }
    }
};

/**
 * Process leave approval -- balance deduction + attendance creation.
 *
 * @param {Object} leave - The leave document (after status update)
 * @param {ObjectId} employeeId - Employee's _id (from leave.employeeId or leave.employeeId._id)
 * @param {String} requestType - "LEAVE", "WFH", or "HALF_DAY"
 * @returns {Object} { totalDeductionDays, leaveDays, sandwichDays, lwpDays }
 */
export const processLeaveApproval = async (leave, employeeId) => {
    try {
        logger.info(`[LeaveApproval] Entered processLeaveApproval`);
        logger.info(`[LeaveApproval] Processing Leave ID: ${leave._id}`);

        // --- Payroll Lock Guard ---
        const start = dayjs(leave.startDate);
        const end = dayjs(leave.endDate);
        let currMonth = start.startOf('month');
        while (currMonth.isBefore(end) || currMonth.isSame(end, 'month')) {
            const isLocked = await isPayrollLocked(employeeId, currMonth.month() + 1, currMonth.year());
            if (isLocked) {
                throw new Error(`Payroll is finalized for ${currMonth.format("MMMM YYYY")}. Modifications locked.`);
            }
            currMonth = currMonth.add(1, 'month');
        }

        if (leave.isDeducted) {
            logger.info(`[LeaveApproval] SKIPPED (Already Deducted) for LeaveID: ${leave._id}`);
            return { totalDeductionDays: 0, leaveDays: 0, sandwichDays: 0, lwpDays: 0 };
        }

        // If retroactive approval (leave date already passed), reverse auto-deductions first
        if (leave.pendingPastDate) {
            await reverseAutoDeductions(employeeId, leave.startDate, leave.endDate);
            logger.info(`[LeaveApproval] Reversed auto-deductions for retroactive approval of LeaveID: ${leave._id}`);
        }
        // --- Validation: Must be Final Approval (HR or Super Admin) ---
        const isApprovedByHR = leave.hrStatus === "approved" && leave.isFinalized === true;
        const isApprovedByAdmin = leave.adminStatus === "approved" && leave.isFinalized === true && leave.approvalType === "ADMIN_ONLY";

        if (!isApprovedByHR && !isApprovedByAdmin) {
            logger.info(`[LeaveApproval] SKIPPED (Not Fully Finalized) for LeaveID: ${leave._id}`);
            return { totalDeductionDays: 0, leaveDays: 0, sandwichDays: 0, lwpDays: 0 };
        }

        if (leave.requestType === "WFH") {
            leave.isDeducted = true;
            if (typeof leave.save === 'function') {
                await leave.save();
            }
            logger.info(`[LeaveApproval] WFH request approved. Skipping attendance creation.`);
            return { totalDeductionDays: 0, leaveDays: 0, sandwichDays: 0, lwpDays: 0 };
        }

        const employee = await Employee.findById(employeeId);
        if (!employee) {
            logger.error(`[LeaveApproval] Employee not found for ID: ${employeeId}`);
            throw new Error(`Employee not found for ID: ${employeeId}`);
        }

        // Determine attendance status and factor
        let attendanceStatus = "LEAVE";
        let deductionFactor = 1.0;

        switch (leave.requestType) {
            case "LEAVE":
                attendanceStatus = "LEAVE";
                deductionFactor = 1.0;
                break;
            case "WFH":
                attendanceStatus = "WFH";
                deductionFactor = 0.0;
                break;
            case "HALF_DAY":
                attendanceStatus = "HALF_DAY";
                deductionFactor = 0.5;
                break;
            default:
                attendanceStatus = "LEAVE";
                deductionFactor = 1.0;
        }

        let dateClassification;
        let totalDeductionDays;
        let leaveDays;
        let sandwichDays = 0;

        if (leave.requestType === "LEAVE") {
            const sandwichResult = await calculateSandwichDays(leave.startDate, leave.endDate);
            dateClassification = sandwichResult.dateClassification;
            totalDeductionDays = sandwichResult.totalDeductionDays;
            leaveDays = sandwichResult.leaveDays;
            sandwichDays = sandwichResult.sandwichDays;
        } else {
            const allDates = getDatesBetween(leave.startDate, leave.endDate);
            dateClassification = allDates.map(d => ({ date: d, type: "LEAVE" }));
            totalDeductionDays = allDates.length * deductionFactor;
            leaveDays = allDates.length * deductionFactor;
        }

        // --- Balance Deduction ---
        let lwpDays = 0;

        if (leave.requestType === "WFH" || deductionFactor === 0) {
            totalDeductionDays = 0;
            logger.info(`[LeaveApproval] WFH/0-factor Request - skipping deduction.`);
        } else {
            // Precise Category Normalization as requested
            const rawCategory = (leave.leaveCategory || leave.leaveType || "").toUpperCase().trim();
            let balanceField;
            let expectedCategoryKey;

            if (rawCategory.includes("SICK")) {
                balanceField = "sickLeaveBalance";
                expectedCategoryKey = "sick";
            } else if (rawCategory.includes("CASUAL")) {
                balanceField = "casualLeaveBalance";
                expectedCategoryKey = "casual";
            } else if (rawCategory.includes("ANNUAL") || rawCategory.includes("EL") || rawCategory.includes("EARNED")) {
                balanceField = "earnedLeaveBalance";
                expectedCategoryKey = "earned";
            } else {
                logger.warn(`[LeaveApproval] Missing/unknown leave category: "${rawCategory}" for request type ${leave.requestType}. Falling back to casualLeaveBalance.`);
                balanceField = "casualLeaveBalance";
                expectedCategoryKey = "casual";
            }

            const { getEmployeeLeaveBalanceSummary, syncStoredLeaveBalances } = await import("./leaveBalanceSummaryService.js");
            const leaveSummary = await getEmployeeLeaveBalanceSummary(employeeId, new Date(leave.startDate));
            const beforeBalance = leaveSummary[expectedCategoryKey]?.remaining || 0;
            logger.info(`[LeaveApproval] Before deduction live balance: ${beforeBalance} for field ${balanceField}`);

            if (beforeBalance >= totalDeductionDays) {
                // Perform atomic update with $inc as requested
                const updatedEmployee = await Employee.findByIdAndUpdate(
                    employeeId,
                    { $inc: { [balanceField]: -totalDeductionDays } },
                    { new: true }
                );

                if (updatedEmployee) {
                    logger.info(`[LeaveApproval] After update updated balance: ${updatedEmployee[balanceField]} for field ${balanceField}`);
                    employee[balanceField] = updatedEmployee[balanceField]; // Keep local object in sync
                }
            } else {
                // Handle LWP case
                const remaining = totalDeductionDays - beforeBalance;
                await Employee.findByIdAndUpdate(employeeId, { [balanceField]: 0 });
                employee[balanceField] = 0;
                lwpDays = remaining;
                logger.warn(`[LeaveApproval] Insufficient balance. Remaining ${remaining} marked as LWP.`);
            }
        }

        // --- Attendance Records ---
        // NOTE: Balance was already atomically deducted above via $inc on Employee.
        // We only create attendance records here -- NO additional balance deduction per date.
        const deductibleDates = dateClassification.filter(d => d.type === "LEAVE" || d.type === "SANDWICH");
        let lwpDaysProcessed = 0;

        logger.info(`[LeaveApproval] Creating attendance records for ${deductibleDates.length} date(s). Category: ${(leave.leaveCategory || leave.leaveType || "?").toUpperCase()}`);

        for (const { date, type } of deductibleDates) {
            const attendance = await Attendance.findOne({ employee: employeeId, date });
            let attendanceType;
            let isLwpDay = false;

            if (totalDeductionDays > 0 && lwpDays > 0 && lwpDaysProcessed < lwpDays) {
                attendanceType = ATTENDANCE_TYPES.ABSENT;
                lwpDaysProcessed += deductionFactor;
                isLwpDay = true;
            } else {
                const WFH_TYPE = ATTENDANCE_TYPES.WFH || "WFH";
                const LEAVE_TYPE = ATTENDANCE_TYPES.LEAVE || "Leave";
                attendanceType = (leave.requestType === "WFH") ? WFH_TYPE : LEAVE_TYPE;
            }

            const finalStatus = (type === "SANDWICH") ? "LEAVE" : attendanceStatus;
            const attendanceData = {
                employee: employeeId,
                date,
                status: finalStatus,
                attendanceType: attendanceType,
                halfDaySession: leave.requestType === "HALF_DAY" ? leave.halfDaySession : undefined,
                checkIn: "--",
                checkOut: "--",
                workingHours: "--",
                pendingLeaveId: null, // Clear pendingLeaveId when approved
            };

            if (attendance) {
                if (!attendance.isManualEdit) {
                    Object.assign(attendance, attendanceData);
                    await attendance.save();
                    logger.info(`[LeaveApproval] Updated attendance record for date: ${date}`);
                }
            } else {
                await Attendance.create(attendanceData);
                logger.info(`[LeaveApproval] Created attendance record for date: ${date}`);
            }
        }

        // --- Finalize Leave Document ---
        leave.isDeducted = true;
        if (typeof leave.save === 'function') {
            await leave.save();
        }

        const { syncStoredLeaveBalances } = await import("./leaveBalanceSummaryService.js");
        await syncStoredLeaveBalances(employeeId, new Date(leave.startDate));

        logger.info(`[LeaveApproval] FINISHED: Deduction for ${employee.name} completed.`);
        return { totalDeductionDays, leaveDays, sandwichDays, lwpDays };
    } catch (error) {
        logger.error(`[LeaveApproval] FATAL ERROR:`, error);
        throw error;
    }
};

/**
 * Process leave rollback -- restore balance + reset attendance.
 *
 * @param {Object} leave - The leave document
 * @param {ObjectId} employeeId - Employee's _id
 */
export const processLeaveRollback = async (leave, employeeId) => {
    // --- Payroll Lock Guard ---
    const start = dayjs(leave.startDate);
    const end = dayjs(leave.endDate);
    let currMonth = start.startOf('month');
    while (currMonth.isBefore(end) || currMonth.isSame(end, 'month')) {
        const isLocked = await isPayrollLocked(employeeId, currMonth.month() + 1, currMonth.year());
        if (isLocked) {
            throw new Error(`Payroll is finalized for ${currMonth.format("MMMM YYYY")}. Modifications locked.`);
        }
        currMonth = currMonth.add(1, 'month');
    }

    // Calculate the same dates that were used during approval
    let dateClassification;

    if (leave.requestType === "LEAVE") {
        const sandwichResult = await calculateSandwichDays(leave.startDate, leave.endDate);
        dateClassification = sandwichResult.dateClassification;
    } else {
        const allDates = getDatesBetween(leave.startDate, leave.endDate);
        dateClassification = allDates.map(d => ({ date: d, type: "LEAVE" }));
    }

    // Only process deductible dates (LEAVE + SANDWICH)
    const deductibleDates = dateClassification.filter(
        d => d.type === "LEAVE" || d.type === "SANDWICH"
    );

    const amountPerDay = leave.requestType === "HALF_DAY" ? 0.5 : 1.0;
    let totalRestored = 0;

    // Fetch employee once for BEFORE_JOINING guard
    const _empRollback = await Employee.findById(employeeId).select("joiningDate employeeId");
    const _joiningStrRollback = _empRollback?.joiningDate
        ? (_empRollback.joiningDate instanceof Date
            ? _empRollback.joiningDate.toISOString().split("T")[0]
            : String(_empRollback.joiningDate).split("T")[0])
        : null;

    for (const { date } of deductibleDates) {
        // BEFORE_JOINING guard -- never restore or process pre-joining dates
        if (_joiningStrRollback && date < _joiningStrRollback) {
            logger.warn(
                `[PreJoiningAttendanceViolation] processLeaveRollback skipping date ${date} ` +
                `BEFORE joiningDate ${_joiningStrRollback} for employee ${_empRollback.employeeId || employeeId}.`
            );
            continue;
        }

        const attendance = await Attendance.findOne({
            employee: employeeId,
            date,
        });

        // Restore leave balance only if it was consumed (not LWP)
        // Phase 5C: use normalizer instead of raw attendanceType === ATTENDANCE_TYPES.LEAVE
        if (attendance) {
            const _ns = normalizeAttendanceStatus(attendance.resolvedStatus || attendance.status);
            if (_ns === ATTENDANCE_STATUS.APPROVED_LEAVE || _ns === ATTENDANCE_STATUS.HALF_DAY) {
                totalRestored += amountPerDay;
            }
        }

        // Reset attendance
        if (attendance && !attendance.isManualEdit) {
            const _ns = normalizeAttendanceStatus(attendance.resolvedStatus || attendance.status);
            const isLeaveStatus = _ns === ATTENDANCE_STATUS.APPROVED_LEAVE ||
                                  _ns === ATTENDANCE_STATUS.HALF_DAY ||
                                  _ns === ATTENDANCE_STATUS.WFH;
            if (isLeaveStatus) {
                const actualTodayStr = new Date().toISOString().split("T")[0];
                if (date <= actualTodayStr) {
                    attendance.status = "ABSENT";
                    attendance.resolvedStatus = "ABSENT";
                    await attendance.save();
                } else {
                    // Future dates -- delete the attendance record
                    await Attendance.findByIdAndDelete(attendance._id);
                }
            }
        }
    }

    // Sync with Employee Total Balance
    if (totalRestored > 0) {
        const employee = await Employee.findById(employeeId);
        if (employee) {
            const rawCategory = (leave.leaveCategory || leave.leaveType || "").toUpperCase().trim();
            let balanceField;

            if (rawCategory.includes("SICK")) {
                balanceField = "sickLeaveBalance";
            } else if (rawCategory.includes("CASUAL")) {
                balanceField = "casualLeaveBalance";
            } else if (rawCategory.includes("ANNUAL") || rawCategory.includes("EL") || rawCategory.includes("EARNED")) {
                balanceField = "earnedLeaveBalance";
            } else {
                balanceField = "earnedLeaveBalance"; // Fallback
            }

            employee[balanceField] += totalRestored;
            await employee.save();

            // After restoring balance, re-process past dates for auto-deduction
            for (const { date } of deductibleDates) {
                const actualTodayStr = new Date().toISOString().split("T")[0];
                if (date <= actualTodayStr) {
                    const attendance = await Attendance.findOne({ employee: employeeId, date });
                    if (attendance && normalizeAttendanceStatus(attendance.resolvedStatus || attendance.status) === ATTENDANCE_STATUS.ABSENT) {
                        await applyAutoLeaveDeduction(employee, date, attendance);
                        await attendance.save();
                    }
                }
            }
        }
    }

    const { syncStoredLeaveBalances } = await import("./leaveBalanceSummaryService.js");
    await syncStoredLeaveBalances(employeeId, new Date(leave.startDate));
};
