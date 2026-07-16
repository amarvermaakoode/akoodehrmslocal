/**
 * Attendance Impact Service
 *
 * Computes the impact summary of a proposed attendance edit BEFORE it is
 * applied. Used by:
 *  - GET /api/attendance/:id/preview-edit  (read-only preview shown to HR)
 *  - updateAttendance controller           (re-computed at apply time to keep
 *                                            audit log honest)
 *
 * Computes:
 *  - status delta (old vs new)
 *  - leave-balance refund or consumption (CL / SL / EL)
 *  - LOP delta (days)
 *  - payroll impact (₹ amount)
 *  - whether payroll for the month is locked
 *
 * Pure function: takes a snapshot of the existing record + the proposed payload
 * and returns the deltas. Does NOT modify any document.
 */

import dayjs from "dayjs";
import Attendance from "../models/attendance.js";
import Employee from "../models/Employee.js";
import SalaryStructure from "../models/SalaryStructure.js";
import { isPayrollLocked } from "../utils/leaveUtils.js";
import { normalizeAttendanceStatus, ATTENDANCE_STATUS } from "./attendanceSummaryService.js";

const PAID_WORKING_STATUSES = new Set([
  ATTENDANCE_STATUS.PRESENT,
  ATTENDANCE_STATUS.LATE,
  ATTENDANCE_STATUS.WFH,
]);

const isAbsentStatus = (token) =>
  token === ATTENDANCE_STATUS.ABSENT
  || token === ATTENDANCE_STATUS.LOP;

const getPerDaySalary = async (employee, dateStr) => {
  const [year, month] = dateStr.split("-").map(Number);
  const daysInMonth = dayjs(dateStr).daysInMonth();

  let monthGross = employee.salary || 0;
  const structure = await SalaryStructure.findOne({ employeeId: employee._id });
  if (structure && structure.grossSalary) {
    monthGross = structure.grossSalary;
  }
  return daysInMonth > 0 ? monthGross / daysInMonth : 0;
};

/**
 * Predict which leave-balance bucket would be deducted for a new ABSENT day,
 * following the same CL → SL → EL → LOP priority as applyAutoLeaveDeduction.
 */
const predictDeduction = (employee, amount) => {
  if ((employee.casualLeaveBalance || 0) >= amount) return { type: "CL", amount };
  if ((employee.sickLeaveBalance || 0) >= amount) return { type: "SL", amount };
  if ((employee.earnedLeaveBalance || 0) >= amount) return { type: "EL", amount };
  return { type: null, amount: 0 }; // would become LOP
};

/**
 * @param {Object} args
 * @param {Object} args.record       Existing attendance record (Mongoose doc OR plain object). Must include employee ref.
 * @param {Object} args.employee     Employee doc (must include the three balance fields).
 * @param {Object} args.payload      Proposed new values: { status, checkIn, checkOut }
 * @param {String} args.dateStr      YYYY-MM-DD
 * @returns {Object} preview summary
 */
export const computeAttendanceEditImpact = async ({ record, employee, payload, dateStr }) => {
  const oldStatus = record?.status || "ABSENT";
  const newStatus = payload.status;
  const oldToken = normalizeAttendanceStatus(oldStatus);
  const newToken = normalizeAttendanceStatus(newStatus);

  const oldIsPaid = record?.isPaid ?? false;
  const oldIsAutoDeducted = !!record?.isAutoDeducted;
  const oldLeaveType = record?.leaveType || null;
  const oldLopApplied = Number(record?.lopApplied) || 0;
  const oldDeductedAmount = oldIsAutoDeducted
    ? (String(oldStatus).toUpperCase().includes("HALF") ? 0.5 : 1.0)
    : 0;

  // ---- Balance refund (if the old record had an auto-deduction we're undoing) ----
  let refund = { type: null, amount: 0 };
  const movingAwayFromAbsence = isAbsentStatus(oldToken) && !isAbsentStatus(newToken);
  if (oldIsAutoDeducted && oldLeaveType && movingAwayFromAbsence) {
    refund = { type: oldLeaveType, amount: oldDeductedAmount };
  }

  // ---- Balance consumption (if we're newly creating an absence) ----
  let newDeduction = { type: null, amount: 0 };
  let newLopApplied = 0;
  let newIsPaid = true;
  const becomingAbsent = !isAbsentStatus(oldToken) && isAbsentStatus(newToken);
  const stayingAbsent = isAbsentStatus(oldToken) && isAbsentStatus(newToken);

  if (becomingAbsent || (stayingAbsent && !oldIsAutoDeducted)) {
    // Compute deduction against a hypothetical balance that already had any refund applied.
    const hypothetical = {
      casualLeaveBalance: (employee.casualLeaveBalance || 0) + (refund.type === "CL" ? refund.amount : 0),
      sickLeaveBalance:   (employee.sickLeaveBalance   || 0) + (refund.type === "SL" ? refund.amount : 0),
      earnedLeaveBalance: (employee.earnedLeaveBalance || 0) + (refund.type === "EL" ? refund.amount : 0),
    };
    const amount = newStatus && String(newStatus).toUpperCase().includes("HALF") ? 0.5 : 1.0;
    newDeduction = predictDeduction(hypothetical, amount);
    if (!newDeduction.type) {
      newLopApplied = amount;
      newIsPaid = false;
    }
  } else if (PAID_WORKING_STATUSES.has(newToken)) {
    newLopApplied = 0;
    newIsPaid = true;
  } else if (stayingAbsent && oldIsAutoDeducted) {
    // No-op: status text changed within absence types but auto-deduction already done.
    newLopApplied = oldLopApplied;
    newIsPaid = oldIsPaid;
  } else if (newToken === ATTENDANCE_STATUS.APPROVED_LEAVE) {
    // Manual override to "On Leave" — we do NOT auto-consume balance here; that's
    // for the leave-request system. Treat as paid-no-LOP at this layer.
    newLopApplied = 0;
    newIsPaid = true;
  }

  // ---- Net deltas ----
  const lopDelta = newLopApplied - oldLopApplied;

  const balanceDelta = { CL: 0, SL: 0, EL: 0 };
  if (refund.type) balanceDelta[refund.type] += refund.amount;
  if (newDeduction.type) balanceDelta[newDeduction.type] -= newDeduction.amount;

  // ---- Payroll impact ----
  const perDay = await getPerDaySalary(employee, dateStr);
  const payrollImpactAmount = -1 * lopDelta * perDay; // LOP decrease → salary increases

  const [year, month] = dateStr.split("-").map(Number);
  const payrollLocked = await isPayrollLocked(employee._id, month, year);

  // ---- Resulting balances (display only) ----
  const resultingBalances = {
    CL: Math.max(0, (employee.casualLeaveBalance || 0) + balanceDelta.CL),
    SL: Math.max(0, (employee.sickLeaveBalance   || 0) + balanceDelta.SL),
    EL: Math.max(0, (employee.earnedLeaveBalance || 0) + balanceDelta.EL),
  };

  return {
    date: dateStr,
    employee: {
      _id: employee._id,
      employeeId: employee.employeeId,
      name: employee.name,
    },
    attendance: {
      before: {
        status: oldStatus,
        checkIn: record?.checkIn || "--",
        checkOut: record?.checkOut || "--",
        isPaid: oldIsPaid,
        leaveType: oldLeaveType,
        isAutoDeducted: oldIsAutoDeducted,
        lopApplied: oldLopApplied,
      },
      after: {
        status: newStatus,
        checkIn: payload.checkIn || "--",
        checkOut: payload.checkOut || "--",
        isPaid: newIsPaid,
        leaveType: newDeduction.type || null,
        isAutoDeducted: !!newDeduction.type,
        lopApplied: newLopApplied,
      },
    },
    leaveBalance: {
      refund,                  // { type: 'CL'|'SL'|'EL'|null, amount }
      newDeduction,            // { type: 'CL'|'SL'|'EL'|null, amount }
      delta: balanceDelta,     // { CL, SL, EL } signed
      resultingBalances,       // { CL, SL, EL } after edit
      currentBalances: {
        CL: employee.casualLeaveBalance || 0,
        SL: employee.sickLeaveBalance || 0,
        EL: employee.earnedLeaveBalance || 0,
      },
    },
    payroll: {
      perDaySalary: parseFloat(perDay.toFixed(2)),
      lopDelta,
      impactAmount: parseFloat(payrollImpactAmount.toFixed(2)), // positive = employee earns more
      locked: payrollLocked,
      // Stage 2 will set this true after wiring PayrollAdjustment queue.
      adjustmentWillBeQueued: payrollLocked && lopDelta !== 0,
    },
    warnings: buildWarnings({ payrollLocked, lopDelta, newLopApplied, oldLopApplied, newToken }),
  };
};

const buildWarnings = ({ payrollLocked, lopDelta, newLopApplied, oldLopApplied, newToken }) => {
  const out = [];
  if (payrollLocked && lopDelta !== 0) {
    out.push({
      severity: "high",
      code: "PAYROLL_LOCKED",
      message: "Payroll for this month is already finalised. A payroll correction will be queued for next month's payslip; the already-paid amount will NOT change retroactively.",
    });
  }
  if (newLopApplied > 0 && oldLopApplied === 0) {
    out.push({
      severity: "medium",
      code: "INTRODUCING_LOP",
      message: "This edit will introduce an unpaid (LOP) day. Employee will lose pay for this day.",
    });
  }
  if (newLopApplied === 0 && oldLopApplied > 0) {
    out.push({
      severity: "info",
      code: "CLEARING_LOP",
      message: "This edit will clear an existing LOP day. Employee will be refunded pay for this day.",
    });
  }
  if (newToken === ATTENDANCE_STATUS.WFH) {
    out.push({
      severity: "info",
      code: "WFH_MANUAL_OVERRIDE",
      message: "Marking this day WFH as a manual override (no check-in required). Day will count as a full paid working day; no leave balance will be consumed.",
    });
  }
  return out;
};

export default { computeAttendanceEditImpact };
