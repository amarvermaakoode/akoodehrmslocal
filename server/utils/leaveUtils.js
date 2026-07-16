/**
 * @file leaveUtils.js
 * @description Utility functions for Continuous Earned Leave (EL) Accrual System.
 */

import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import logger from "./logger.js";
import mongoose from "mongoose";

dayjs.extend(utc);
dayjs.extend(timezone);

import Leave from "../models/Leave.js";
import LeavePolicy from "../models/LeavePolicy.js";
import LeaveBalance from "../models/LeaveBalance.js";
import Attendance from "../models/attendance.js";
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
 * Determines the working day value for a given attendance status.
 * @param {string} status - Attendance status (e.g., "Present", "Late", "Half Day").
 * @returns {number} - 1 for full working days, 0.5 for half days, 0 otherwise.
 */
export const getELWorkingDays = (status) => {
  if (!status) return 0;
  const ns = normalizeAttendanceStatus(status);
  if (ns === ATTENDANCE_STATUS.PRESENT || ns === ATTENDANCE_STATUS.LATE || ns === ATTENDANCE_STATUS.WFH) return 1;
  if (ns === ATTENDANCE_STATUS.HALF_DAY) return 0.5;
  return 0;
};

/**
 * Processes an attendance record to update an employee's monthly working days count.
 * @param {Object} employee - Employee document.
 * @param {Object} attendanceRecord - Attendance record being processed.
 * @returns {Object} - Updated count and the amount of progress applied.
 */
export const updateMonthlyWorkingDays = (employee, attendanceRecord) => {
  const currentCount = employee.monthlyWorkingDays || 0;
  const contribution = getELWorkingDays(attendanceRecord.status);

  return {
    monthlyWorkingDays: currentCount + contribution,
    appliedContribution: contribution
  };
};

/**
 * Reverts the working day contribution previously applied by an attendance record.
 * @param {Object} employee - Employee document.
 * @param {Object} attendanceRecord - Attendance record whose contribution is being reverted.
 * @returns {number} - Updated monthlyWorkingDays.
 */
export const revertMonthlyWorkingDays = (employee, attendanceRecord) => {
  const currentCount = employee.monthlyWorkingDays || 0;
  const prevContribution = attendanceRecord.elWorkingDaysApplied || 0; // Legacy field name preserved for compatibility

  return Math.max(0, currentCount - prevContribution);
};

export const calculateQuarterlyCL = (joinDate, currentDate, annualQuota = 10) => {
  if (!joinDate) return 0;
  
  const join = dayjs(joinDate).tz("Asia/Kolkata").startOf('day');
  const current = dayjs(currentDate).tz("Asia/Kolkata").endOf('day');
  
  const targetYear = current.year();
  const joinYear = join.year();

  if (joinYear > targetYear) return 0;

  const quarterValue = annualQuota / 4;
  
  // If joined in a previous year, they are eligible for all quarters that have started in targetYear
  if (joinYear < targetYear) {
    const currentMonth = current.month(); // 0-11
    const quartersPassed = Math.floor(currentMonth / 3) + 1;
    return quartersPassed * quarterValue;
  } 
  
  // If joined in the current year, they are eligible for quarters from join quarter to current quarter
  const joinMonth = join.month();
  const currentMonth = current.month();
  
  const joinQuarter = Math.floor(joinMonth / 3) + 1;
  const currentQuarter = Math.floor(currentMonth / 3) + 1;
  
  if (joinQuarter > currentQuarter) return 0;
  
  const quartersEligible = (currentQuarter - joinQuarter) + 1;
  return quartersEligible * quarterValue;
};

export const calculateAccruedEL = (joiningDate, targetDate = new Date()) => {
  if (!joiningDate) return 0;
  
  const join = dayjs(joiningDate).tz("Asia/Kolkata").startOf('day');
  const target = dayjs(targetDate).tz("Asia/Kolkata").endOf('day');
  
  if (join.isAfter(target)) return 0;
  
  let accrued = 0;
  
  // Start from the joining month and iterate month by month
  // the first possible credit is the 1st of the month AFTER joining
  let currentMonth = join.startOf('month').add(1, 'month');
  
  while (currentMonth.isBefore(target) || currentMonth.isSame(target, 'month')) {
    const firstDayOfCurrentMonth = currentMonth.startOf('month');
    const firstDayOfLastMonth = firstDayOfCurrentMonth.subtract(1, 'month');
    
    let isEligible = false;
    if (join.isBefore(firstDayOfLastMonth)) {
      isEligible = true;
    } else if (join.isBefore(firstDayOfCurrentMonth)) {
      isEligible = join.date() <= 10;
    }
    
    if (isEligible) {
      accrued += 1;
    }
    
    currentMonth = currentMonth.add(1, 'month');
  }
  
  return accrued;
};




/**
 * Deducts leave balance from an employee for an unplanned absence.
 * Logic order: Casual Leave (CL) -> Sick Leave (SL) -> Earned Leave (EL) -> LOP
 * 
 * [ENTERPRISE]: Now uses Centralized Resolution Engine and MongoDB Transactions.
 * 
 * @param {Object} employee - Mongoose Employee document
 * @param {string} dateStr - Date of absence (YYYY-MM-DD)
 * @param {Object} attendanceRecord - (Optional) Mongoose Attendance document
 * @param {Object} session - (Optional) Mongoose ClientSession for transactions
 * @returns {Object} - Result with new status and updated flags
 */
export const applyAutoLeaveDeduction = async (employee, dateStr, attendanceRecord = null, session = null) => {
  // Payroll Lock Guard
  const [yearLock, monthLock] = dateStr.split("-").map(Number);
  const isLocked = await isPayrollLocked(employee._id, monthLock, yearLock);
  if (isLocked) {
    logger.warn(`[PayrollLockedGuard] applyAutoLeaveDeduction skipped for date ${dateStr} because payroll is locked.`);
    return {
      rawStatus: attendanceRecord?.status || "ABSENT",
      resolvedStatus: attendanceRecord?.resolvedStatus || "ABSENT",
      isPaid: attendanceRecord?.isPaid || false,
      lopApplied: attendanceRecord?.lopApplied || 0,
      leaveTypeUsed: attendanceRecord?.leaveType || null,
    };
  }

  // BEFORE_JOINING guard -- highest priority safety check.
  // Never run auto-deduction for dates before the employee's joining date.
  // Log a [PreJoiningAttendanceViolation] warning so audit logs capture the attempted violation.
  if (employee.joiningDate) {
    const joiningStr = employee.joiningDate instanceof Date
      ? employee.joiningDate.toISOString().split("T")[0]
      : String(employee.joiningDate).split("T")[0];
    if (dateStr < joiningStr) {
      logger.warn(
        `[PreJoiningAttendanceViolation] applyAutoLeaveDeduction called for date ${dateStr} ` +
        `BEFORE joiningDate ${joiningStr} for employee ${employee.employeeId || employee._id}. ` +
        `Skipping -- no balance consumed, no attendance record written.`
      );
      return {
        rawStatus: attendanceRecord?.status || "BEFORE_JOINING",
        resolvedStatus: "BEFORE_JOINING",
        isPaid: false,
        lopApplied: 0,
        leaveTypeUsed: null,
      };
    }
  }

  // If already processed, skip
  if (attendanceRecord?.autoLeaveProcessed) {
    return { resolvedStatus: attendanceRecord.status, isPaid: attendanceRecord.isPaid, lopApplied: attendanceRecord.lopApplied || 0 };
  }

  const isHalfDay = (attendanceRecord?.status || "").toUpperCase().includes("HALF");
  const deductionAmount = isHalfDay ? 0.5 : 1.0;

  // Use the canonical computed balance (entitlement − used) rather than the mutable
  // stored fields, which can be stale after leave rejections, quarterly CL credits,
  // or any path that updates the Leave/Attendance collections without syncing the
  // employee cache fields.  Fall back to stored fields if the summary call fails.
  let clBalance = employee.casualLeaveBalance || 0;
  let slBalance = employee.sickLeaveBalance   || 0;
  let elBalance = employee.earnedLeaveBalance || 0;
  try {
    const { getEmployeeLeaveBalanceSummary } = await import("../services/leaveBalanceSummaryService.js");
    const computed = await getEmployeeLeaveBalanceSummary(employee._id.toString());
    clBalance = computed.casual.remaining;
    slBalance = computed.sick.remaining;
    elBalance = computed.earned.remaining;
  } catch (balErr) {
    logger.warn(`[AutoDeduction] Computed balance fetch failed for ${employee.employeeId || employee._id}, falling back to stored fields. ${balErr.message}`);
  }

  // Priority: CL → SL → EL → LOP
  let leaveTypeUsed = null;
  if (clBalance >= deductionAmount) leaveTypeUsed = "CL";
  else if (slBalance >= deductionAmount) leaveTypeUsed = "SL";
  else if (elBalance >= deductionAmount) leaveTypeUsed = "EL";

  const isPaid = !!leaveTypeUsed;
  const resolvedStatus = isPaid ? "ABSENT" : "LOP";

  try {
    if (leaveTypeUsed) {
      const balanceKey = leaveTypeUsed === "CL" ? "casualLeaveBalance"
                       : leaveTypeUsed === "SL" ? "sickLeaveBalance"
                       : "earnedLeaveBalance";
      // Write computed_balance − deduction to the stored field so it matches
      // what getEmployeeLeaveBalanceSummary will return after this record is saved.
      const canonicalBalance = leaveTypeUsed === "CL" ? clBalance
                             : leaveTypeUsed === "SL" ? slBalance
                             : elBalance;
      employee[balanceKey] = canonicalBalance - deductionAmount;
      logger.info(`[DEDUCTION] Emp: ${employee.employeeId}, Type: ${leaveTypeUsed}, Amount: ${deductionAmount}, New Balance: ${employee[balanceKey]}`);
      await employee.save({ session });
    }

    const finalUpdate = {
      status: resolvedStatus,
      isPaid,
      leaveType: leaveTypeUsed,
      lopApplied: isPaid ? 0 : deductionAmount,
      autoLeaveProcessed: true,
      isAutoDeducted: !!leaveTypeUsed,
    };

    if (attendanceRecord) {
      Object.assign(attendanceRecord, finalUpdate);
    }

    return finalUpdate;
  } catch (error) {
    logger.error(`Error in applyAutoLeaveDeduction for ${employee.employeeId} on ${dateStr}:`, error);
    throw error;
  }
};

/**
 * Checks if payroll is locked (finalized) for a given employee and period.
 * Supports date string/object or explicit month and year values.
 */
export const isPayrollLocked = async (employeeId, dateOrMonth, year = null) => {
  try {
    let monthVal, yearVal;
    if (year !== null) {
      monthVal = parseInt(dateOrMonth);
      yearVal = parseInt(year);
    } else {
      const d = dayjs(dateOrMonth);
      monthVal = d.month() + 1;
      yearVal = d.year();
    }

    const SalaryMonthly = (await import("../models/SalaryMonthly.js")).default;
    const existingPayroll = await SalaryMonthly.findOne({
      employeeId: new mongoose.Types.ObjectId(employeeId),
      month: monthVal,
      year: yearVal
    });
    return !!existingPayroll?.isFinalized;
  } catch (error) {
    logger.error(`Error checking payroll lock for ${employeeId}:`, error);
    return false; // Default to unlocked if query fails
  }
};

