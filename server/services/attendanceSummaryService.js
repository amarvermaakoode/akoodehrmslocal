import logger from "../utils/logger.js";
import Attendance from "../models/attendance.js";
import LeavePolicy from "../models/LeavePolicy.js";
import HolidayCalendar from "../models/HolidayCalendar.js";
import Employee from "../models/Employee.js";
import Leave from "../models/Leave.js";
import mongoose from "mongoose";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import { evaluateOfficeNetwork } from "../utils/networkValidation.js";

import { getTodayIST } from "../utils/attendanceHelpers.js";
import { APPROVED_LEAVE_STATUSES } from "../config/constants.js";

dayjs.extend(utc);
dayjs.extend(timezone);

// Canonical display statuses
export const ATTENDANCE_STATUS = {
  PRESENT:        "PRESENT",
  LATE:           "LATE",
  WFH:            "WFH",
  HALF_DAY:       "HALF_DAY",
  APPROVED_LEAVE: "LEAVE",
  LEAVE:          "LEAVE",
  ABSENT:         "ABSENT",
  LOP:            "LOP",
  HOLIDAY:        "HOLIDAY",
  WEEK_OFF:       "WEEK_OFF",
  NOT_CHECKED_IN: "NOT_CHECKED_IN",
  UPCOMING:       "FUTURE",
  FUTURE:         "FUTURE",
  PROCESSING:     "PROCESSING",
  BEFORE_JOINING: "BEFORE_JOINING",
  AUTO_ADJUSTED:  "ABSENT",
  UNKNOWN:        "UNKNOWN",
};

// Normalize statuses to match canonical values
export const normalizeAttendanceStatus = (raw) => {
  if (!raw) return ATTENDANCE_STATUS.UNKNOWN;
  const s = String(raw).toUpperCase().trim();
  if (s === "PRESENT" || s === "ON TIME" || s === "ONTIME" || s === "ON_TIME") return ATTENDANCE_STATUS.PRESENT;
  if (s === "LATE") return ATTENDANCE_STATUS.LATE;
  if (s === "WFH") return ATTENDANCE_STATUS.WFH;
  if (s === "HALF_DAY" || s === "HALF DAY" || s === "HALFDAY") return ATTENDANCE_STATUS.HALF_DAY;
  if (s === "ON LEAVE" || s === "LEAVE" || s === "APPROVED_LEAVE" || s === "ON_LEAVE") return ATTENDANCE_STATUS.APPROVED_LEAVE;
  if (s.startsWith("LEAVE (AUTO") || s === "AUTO LEAVE" || s === "AUTO_ADJUSTED_LEAVE" || s === "AUTO_ADJUSTED") return ATTENDANCE_STATUS.AUTO_ADJUSTED;
  if (s === "ABSENT") return ATTENDANCE_STATUS.ABSENT;
  if (s === "LOP" || s === "ABSENT (LOP)" || s === "LOSS_OF_PAY") return ATTENDANCE_STATUS.LOP;
  if (s === "HOLIDAY") return ATTENDANCE_STATUS.HOLIDAY;
  if (s === "WEEK_OFF" || s === "WEEKEND_OFF" || s === "WEEK OFF") return ATTENDANCE_STATUS.WEEK_OFF;
  if (s === "NOT_CHECKED_IN" || s === "PENDING" || s === "PENDING RECONCILIATION" || s === "PENDING_RECONCILIATION") return ATTENDANCE_STATUS.NOT_CHECKED_IN;
  if (s === "BEFORE_JOINING") return ATTENDANCE_STATUS.BEFORE_JOINING;
  if (s === "PROCESSING") return ATTENDANCE_STATUS.PROCESSING;
  return ATTENDANCE_STATUS.UNKNOWN;
};

/**
 * Resolves the status, payroll fields, and location metadata for a single employee on a single date.
 */
const parseTimeToMinutes = (timeStr) => {
  if (!timeStr || timeStr === '--') return null;

  const [time, modifier] = timeStr.split(' ');
  if (!time || !modifier) return null;

  let [hours, minutes] = time.split(':').map(Number);

  if (modifier === 'PM' && hours !== 12) hours += 12;
  if (modifier === 'AM' && hours === 12) hours = 0;

  return hours * 60 + minutes;
};

const getDisplayCheckOut = (record) => {
  if (!record) return "--";
  if (record.checkOutEffective && record.checkOutEffective !== "--") {
    return record.checkOutEffective;
  }
  return record.checkOut || "--";
};

/**
 * Resolves the status, payroll fields, and location metadata for a single employee on a single date.
 */
export const resolveDailyStatus = (arg1, arg2, arg3, arg4) => {
  let employee, dateStr, record, leaveRequests, holiday, isWeekOff, isSalesAndMarketing, nowIST;

  if (arg1 && typeof arg1 === "object" && !arg1.employeeId && arg1.employee) {
    // Destructured style
    employee = arg1.employee;
    dateStr = arg1.dateStr;
    record = arg1.record;
    leaveRequests = arg1.leave;
    holiday = arg1.holiday;
    isWeekOff = arg1.isWeekOff;
    isSalesAndMarketing = arg1.isSalesAndMarketing;
    nowIST = arg1.nowIST;
  } else {
    // Positional style: resolveDailyStatus(employee, date, attendanceRecord, leaveRequests)
    employee = arg1;
    dateStr = arg2;
    record = arg3;
    leaveRequests = arg4;
  }

  if (!nowIST) {
    nowIST = dayjs().tz("Asia/Kolkata");
  }
  const todayStr = nowIST.format("YYYY-MM-DD");
  const isUpcoming = dateStr > todayStr;
  const isToday = dateStr === todayStr;

  if (isSalesAndMarketing === undefined && employee) {
    const _depName = (employee.department?.dep_name || "").trim().toLowerCase();
    isSalesAndMarketing = _depName === "sales" || _depName === "marketing" || _depName === "sales and marketing";
  }

  if (isWeekOff === undefined) {
    const d = dayjs(dateStr);
    const dayOfWeek = d.day(); // 0 is Sunday, etc.
    isWeekOff = (dayOfWeek === 0 || dayOfWeek === 6);
  }

  // Find matching leave in leaveRequests array (if array is provided)
  let leave = null;
  if (leaveRequests) {
    if (Array.isArray(leaveRequests)) {
      const matches = leaveRequests.filter(l => {
        const start = l.startDate instanceof Date ? l.startDate.toISOString().split("T")[0] : String(l.startDate).split("T")[0];
        const end = l.endDate instanceof Date ? l.endDate.toISOString().split("T")[0] : String(l.endDate).split("T")[0];
        return dateStr >= start && dateStr <= end;
      });
      if (matches.length > 0) {
        // Prioritize LEAVE or HALF_DAY requests over WFH requests (Rule 5)
        const priorityLeave = matches.find(m => m.requestType === "LEAVE" || m.requestType === "HALF_DAY");
        leave = priorityLeave || matches[0];
      }
    } else {
      leave = leaveRequests;
    }
  }

  // [ATT_DIAG] Resolver context
  const _empCode = employee?.employeeId || employee?._id || '?';

  const shiftEndMinutes = isSalesAndMarketing ? (23 * 60 + 59) : (19 * 60 + 30);
  const currentMinutes = nowIST.hour() * 60 + nowIST.minute();
  const pastShiftEnd = isToday ? (currentMinutes >= shiftEndMinutes) : (!isUpcoming);

  // 1. BEFORE JOINING
  if (employee && employee.joiningDate) {
    const joiningStr = employee.joiningDate instanceof Date
      ? employee.joiningDate.toISOString().split("T")[0]
      : String(employee.joiningDate).split("T")[0];
    if (dateStr < joiningStr) {
      return {
        date: dateStr,
        finalStatus: "BEFORE_JOINING",
        status: "BEFORE_JOINING",
        label: "",
        isPaid: false,
        lopApplied: 0,
        leaveDaysApplied: 0,
        leaveType: null,
        checkIn: "--",
        checkOut: "--",
        workingHours: "--",
        location: "--",
        locationType: null,
        isVirtual: true
      };
    }
  }

  // 1b. AFTER RESIGNATION / LAST WORKING DATE
  if (employee && employee.lastWorkingDate) {
    const lastWorkingStr = employee.lastWorkingDate instanceof Date
      ? employee.lastWorkingDate.toISOString().split("T")[0]
      : String(employee.lastWorkingDate).split("T")[0];
    if (dateStr > lastWorkingStr) {
      return {
        date: dateStr,
        finalStatus: "BEFORE_JOINING",
        status: "BEFORE_JOINING",
        label: "",
        isPaid: false,
        lopApplied: 0,
        leaveDaysApplied: 0,
        leaveType: null,
        checkIn: "--",
        checkOut: "--",
        workingHours: "--",
        location: "--",
        locationType: null,
        isVirtual: true
      };
    }
  }

  // 2. FUTURE DATE (Upcoming)
  if (isUpcoming) {
    return {
      date: dateStr,
      finalStatus: "FUTURE",
      status: "FUTURE",
      label: "—",
      isPaid: false,
      lopApplied: 0,
      leaveDaysApplied: 0,
      leaveType: null,
      checkIn: "--",
      checkOut: "--",
      workingHours: "--",
      location: "--",
      locationType: null,
      isVirtual: true
    };
  }

  // 3. HOLIDAY
  if (holiday) {
    return {
      date: dateStr,
      finalStatus: "HOLIDAY",
      status: "HOLIDAY",
      label: "Holiday",
      isPaid: true,
      lopApplied: 0,
      leaveDaysApplied: 0,
      leaveType: null,
      checkIn: record?.checkIn || "--",
      checkOut: getDisplayCheckOut(record),
      workingHours: record?.workingHours || "--",
      location: record?.location || record?.locationType || "--",
      locationType: record?.locationType || null,
      isVirtual: !record
    };
  }

  // 4. WEEK_OFF
  if (isWeekOff) {
    return {
      date: dateStr,
      finalStatus: "WEEK_OFF",
      status: "WEEK_OFF",
      label: "Week Off",
      isPaid: true,
      lopApplied: 0,
      leaveDaysApplied: 0,
      leaveType: null,
      checkIn: record?.checkIn || "--",
      checkOut: getDisplayCheckOut(record),
      workingHours: record?.workingHours || "--",
      location: record?.location || record?.locationType || "--",
      locationType: record?.locationType || null,
      isVirtual: !record
    };
  }

  // 5. OFFICE CHECK-IN (Overrides WFH when physically in office — Option B)
  const hasCheckIn = record && record.checkIn && record.checkIn !== "--";
  const isOfficeCheckIn = hasCheckIn && (
    record.locationType === "Office" || 
    record.location === "Office" || 
    // FIX: Skip IP re-evaluation when locationType was set to WFH at check-in time
    // Prevents dev-mode/proxy IP matches from overriding WFH records
    (record.locationType !== "WFH" && record.ipAddress && evaluateOfficeNetwork(record.ipAddress).isOfficeNetwork)
  );


  if (hasCheckIn && isOfficeCheckIn) {
    const checkInMinutes = parseTimeToMinutes(record.checkIn);
    const isLate = checkInMinutes && checkInMinutes > (isSalesAndMarketing ? (15 * 60) : (10 * 60 + 45));
    const finalStatus = isLate ? "LATE" : "PRESENT";
    return {
      date: dateStr,
      finalStatus,
      status: finalStatus,
      label: isLate ? "Late" : "Present",
      isPaid: true,
      lopApplied: 0,
      leaveDaysApplied: 0,
      leaveType: null,
      checkIn: record.checkIn,
      checkOut: getDisplayCheckOut(record),
      workingHours: record.workingHours || "--",
      location: "Office",
      locationType: "Office",
      isVirtual: false
    };
  }

  // 5b. HR / SUPER-ADMIN MANUAL OVERRIDE — beats approved leave.
  // When HR explicitly marks a day as Present/Late/WFH via the edit flow, that
  // decision is authoritative regardless of any approved leave request for the
  // same date. The leave record is left intact; only the display (and payroll)
  // reflects the override.
  if (record && record.isManualEdit) {
    const manualToken = normalizeAttendanceStatus(record.status);
    if (manualToken === "PRESENT" || manualToken === "LATE" || manualToken === "WFH") {
      const manualLabel = manualToken === "WFH" ? "WFH"
                        : manualToken === "LATE"  ? "Late"
                        : "Present";
      return {
        date: dateStr,
        finalStatus: manualToken,
        status: manualToken,
        label: manualLabel,
        isPaid: true,
        lopApplied: 0,
        leaveDaysApplied: 0,
        leaveType: null,
        checkIn: record.checkIn || "--",
        checkOut: getDisplayCheckOut(record),
        workingHours: record.workingHours || "--",
        location: record.location || record.locationType || "--",
        locationType: record.locationType || null,
        isVirtual: false,
      };
    }
  }

  // 6. APPROVED LEAVE / APPROVED HALF_DAY (Priority 4 - Only if no office check-in)
  if (leave && (leave.requestType === "LEAVE" || leave.requestType === "HALF_DAY")) {
    if (leave.requestType === "LEAVE") {
      // Rule 7: Approved Leave + Outside Check-In
      // If there is an outside check-in, allow check-in details to show, but remain LEAVE
      return {
        date: dateStr,
        finalStatus: "LEAVE",
        status: "LEAVE",
        label: "On Leave",
        isPaid: !leave.isUnpaid,
        lopApplied: leave.isUnpaid ? 1.0 : 0,
        leaveDaysApplied: leave.isUnpaid ? 0 : 1.0,
        leaveType: leave.leaveCategory || leave.leaveType || "Leave",
        checkIn: record?.checkIn || "--",
        checkOut: getDisplayCheckOut(record),
        workingHours: record?.workingHours || "--",
        location: record?.location || record?.locationType || "--",
        locationType: record?.locationType || null,
        isVirtual: !hasCheckIn
      };
    } else {
      // HALF_DAY leave request
      if (hasCheckIn) {
        // Worked half-day, other half is approved leave.
        return {
          date: dateStr,
          finalStatus: "HALF_DAY",
          status: leave.isUnpaid ? "HALF_DAY_LOP" : "HALF_DAY_PAID",
          label: "Half Day",
          isPaid: !leave.isUnpaid,
          lopApplied: leave.isUnpaid ? 0.5 : 0,
          leaveDaysApplied: leave.isUnpaid ? 0 : 0.5,
          leaveType: leave.leaveCategory || leave.leaveType || "Half Day",
          checkIn: record.checkIn,
          checkOut: getDisplayCheckOut(record),
          workingHours: record.workingHours || "--",
          location: record.location || record.locationType || "--",
          locationType: record.locationType || null,
          isVirtual: false
        };
      } else {
        // Approved half-day leave, but NO check-in for the working part (HALF_DAY_ABSENT)
        // Resolves to 0.5 LOP (working part) + 0.5 leave (paid or unpaid).
        const leaveLop = leave.isUnpaid ? 0.5 : 0;
        const unplannedLop = 0.5;
        return {
          date: dateStr,
          finalStatus: "HALF_DAY",
          status: "HALF_DAY_ABSENT",
          label: "Half Day",
          isPaid: false,
          lopApplied: leaveLop + unplannedLop,
          leaveDaysApplied: leave.isUnpaid ? 0 : 0.5,
          leaveType: leave.leaveCategory || leave.leaveType || "Half Day",
          checkIn: "--",
          checkOut: "--",
          workingHours: "--",
          location: "--",
          locationType: null,
          isVirtual: true
        };
      }
    }
  }

  // 7. VALID WFH CHECK-IN (Priority 5 - Approved WFH + check-in from outside network)
  const isWfhApproved = leave && leave.requestType === "WFH";
  if (isWfhApproved && hasCheckIn) {
    // Valid remote attendance!
    return {
      date: dateStr,
      finalStatus: "WFH",
      status: "WFH",
      label: "WFH",
      isPaid: true,
      lopApplied: 0,
      leaveDaysApplied: 0,
      leaveType: null,
      checkIn: record.checkIn,
      checkOut: getDisplayCheckOut(record),
      workingHours: record.workingHours || "--",
      location: record.location || record.locationType || "WFH",
      locationType: record.locationType || "WFH",
      isVirtual: false
    };
  }

  // Note: Approved WFH + No Check-In (Rule 3) falls through here and is processed below as an unplanned absence!

  // 8. OTHER OUTSIDE CHECK-IN (No approved leave or WFH, e.g. checked in from outside without request)
  if (hasCheckIn) {
    const statusToken = normalizeAttendanceStatus(record.status);
    let finalStatus = "PRESENT";
    let label = "Present";
    let isPaid = record.isPaid ?? true;
    let lopApplied = record.lopApplied || 0;
    let leaveDaysApplied = 0;

    if (statusToken === "LATE") {
      finalStatus = "LATE";
      label = "Late";
    } else if (statusToken === "WFH") {
      finalStatus = "WFH";
      label = "WFH";
    } else if (statusToken === "HALF_DAY") {
      finalStatus = "HALF_DAY";
      label = "Half Day";
      isPaid = record.isPaid ?? false;
      lopApplied = record.lopApplied ?? 0.5;
    } else if (statusToken === "PRESENT") {
      finalStatus = "PRESENT";
      label = "Present";
    } else if (statusToken === "ABSENT") {
      finalStatus = "ABSENT";
      label = "Absent";
      isPaid = record.isPaid ?? true;
      lopApplied = record.lopApplied || 0;
    } else if (statusToken === "LOP") {
      finalStatus = "LOP";
      label = "LOP (Unpaid)";
      isPaid = false;
      lopApplied = record.lopApplied || 1.0;
    } else if (statusToken === "LEAVE" || statusToken === "APPROVED_LEAVE") {
      finalStatus = "LEAVE";
      label = "On Leave";
      isPaid = record.isPaid ?? true;
      lopApplied = record.lopApplied || 0;
      leaveDaysApplied = isPaid ? 1.0 : 0;
    } else {
      // Fallback to calculation
      const checkInMinutes = parseTimeToMinutes(record.checkIn);
      const isLate = checkInMinutes && checkInMinutes > (isSalesAndMarketing ? (15 * 60) : (10 * 60 + 45));
      finalStatus = isLate ? "LATE" : "PRESENT";
      label = isLate ? "Late" : "Present";
    }

    return {
      date: dateStr,
      finalStatus,
      status: finalStatus,
      label,
      isPaid,
      lopApplied,
      leaveDaysApplied,
      leaveType: record.leaveType || null,
      checkIn: record.checkIn,
      checkOut: getDisplayCheckOut(record),
      workingHours: record.workingHours || "--",
      location: record.location || record.locationType || "Outside",
      locationType: record.locationType || null,
      isVirtual: false
    };
  }

  // 9. UNPLANNED ABSENCE (No check-in or fell through from WFH/half-day no check-in)
  if (record) {
    const statusToken = normalizeAttendanceStatus(record.status);
    let finalStatus = "LOP";
    let label = "LOP (Unpaid)";
    let isPaid = record.isPaid ?? false;
    let lopApplied = record.lopApplied || 1.0;
    let leaveDaysApplied = 0;

    // HR/Super-Admin manual override: a manually-edited WFH/PRESENT/LATE status without
    // check-in is authoritative — render it as the chosen status (full paid day, no LOP).
    // Reason: HR's edit is the resolution of record; the absence of check-in time is the
    // very condition HR is overruling.
    if (record.isManualEdit && (statusToken === "WFH" || statusToken === "PRESENT" || statusToken === "LATE")) {
      return {
        date: dateStr,
        finalStatus: statusToken,
        status: statusToken,
        label: statusToken === "WFH" ? "WFH" : (statusToken === "LATE" ? "Late" : "Present"),
        isPaid: true,
        lopApplied: 0,
        leaveDaysApplied: 0,
        leaveType: null,
        checkIn: record.checkIn || "--",
        checkOut: getDisplayCheckOut(record),
        workingHours: record.workingHours || "--",
        location: record.location || record.locationType || (statusToken === "WFH" ? "WFH" : "Office"),
        locationType: record.locationType || (statusToken === "WFH" ? "WFH" : "Office"),
        isVirtual: false
      };
    }

    if (statusToken === "ABSENT") {
      if (record.isPaid && (record.leaveType || record.isAutoDeducted)) {
        finalStatus = "ABSENT";
        label = "Absent";
        isPaid = true;
        lopApplied = 0;
      } else {
        finalStatus = "LOP";
        label = "LOP (Unpaid)";
        isPaid = false;
        lopApplied = record.lopApplied || 1.0;
      }
    } else if (statusToken === "LOP") {
      finalStatus = "LOP";
      label = "LOP (Unpaid)";
      isPaid = false;
      lopApplied = record.lopApplied || 1.0;
    } else if (statusToken === "HALF_DAY") {
      finalStatus = "HALF_DAY";
      label = "Half Day";
      isPaid = record.isPaid ?? false;
      lopApplied = record.lopApplied || 1.0; 
    } else if (statusToken === "NOT_CHECKED_IN") {
      finalStatus = "NOT_CHECKED_IN";
      label = "—";
      isPaid = record.isPaid ?? true;
      lopApplied = record.lopApplied || 0;
    } else {
      // Fallback
      isPaid = record.isPaid ?? (record.status === "AUTO_ADJUSTED" || record.isAutoDeducted || record.status === "Auto Leave" || String(record.status).toUpperCase().includes("AUTO"));
      finalStatus = isPaid ? "ABSENT" : "LOP";
      label = isPaid ? "Absent" : "LOP (Unpaid)";
      lopApplied = record.lopApplied || (isPaid ? 0 : 1.0);
    }

    return {
      date: dateStr,
      finalStatus,
      status: finalStatus,
      label,
      isPaid,
      lopApplied,
      leaveDaysApplied,
      leaveType: record.leaveType || null,
      checkIn: "--",
      checkOut: "--",
      workingHours: "--",
      location: "--",
      locationType: null,
      isVirtual: false
    };
  }

  // If no record exists
  if (isToday && !pastShiftEnd) {
    return {
      date: dateStr,
      finalStatus: "FUTURE",
      status: "FUTURE",
      label: "—",
      isPaid: false,
      lopApplied: 0,
      leaveDaysApplied: 0,
      leaveType: null,
      checkIn: "--",
      checkOut: "--",
      workingHours: "--",
      location: "--",
      locationType: null,
      isVirtual: true
    };
  }

  // Past day or today after shift end
  return {
    date: dateStr,
    finalStatus: "NOT_CHECKED_IN",
    status: "NOT_CHECKED_IN",
    label: "—",
    isPaid: true,
    lopApplied: 0,
    leaveDaysApplied: 0,
    leaveType: null,
    checkIn: "--",
    checkOut: "--",
    workingHours: "--",
    location: "--",
    locationType: null,
    isVirtual: true
  };
};

/**
 * Calculates a monthly attendance summary and history detail.
 * Single source of truth for all dashboards and payroll.
 */
export const calculateEmployeeMonthlySummary = async (employeeId, month, year) => {
  try {
    const employee = await Employee.findById(employeeId).populate("department");
    if (!employee) throw new Error("Employee not found");

    const startOfMonth = dayjs(`${year}-${String(month).padStart(2, '0')}-01`).startOf('month');
    const endOfMonth = startOfMonth.endOf('month');
    const todayStr = getTodayIST();
    const nowIST = dayjs().tz("Asia/Kolkata");

    const joiningDate = employee.joiningDate ? dayjs(employee.joiningDate) : startOfMonth;
    const effectiveStartDate = joiningDate.isAfter(startOfMonth) ? joiningDate : startOfMonth;
    const effectiveStartDateStr = effectiveStartDate.format("YYYY-MM-DD");
    const endOfMonthStr = endOfMonth.format("YYYY-MM-DD");

    const monthStr = `${year}-${String(month).padStart(2, "0")}`;

    // Fetch DB attendance records for the month
    const attendanceRecords = await Attendance.find({
      employee: new mongoose.Types.ObjectId(employeeId),
      date: { $regex: new RegExp(`^${monthStr}`) }
    }).sort({ date: 1 });

    const recordMap = {};
    attendanceRecords.forEach(r => recordMap[r.date] = r);

    // Fetch approved leaves overlapping the month
    const approvedLeaves = await Leave.find({
      employeeId,
      startDate: { $lte: endOfMonthStr },
      endDate: { $gte: effectiveStartDateStr },
      $or: [
        { status: { $in: APPROVED_LEAVE_STATUSES } },
        { isFinalized: true, hrStatus: "approved" },
        { isFinalized: true, adminStatus: "approved" }
      ]
    });

    const leaveMap = {};
    approvedLeaves.forEach(l => {
      let curr = dayjs(l.startDate);
      const end = dayjs(l.endDate);
      while (curr.isBefore(end) || curr.isSame(end, 'day')) {
        const dStr = curr.format("YYYY-MM-DD");
        if (dStr >= effectiveStartDateStr && dStr <= endOfMonthStr) {
          leaveMap[dStr] = l;
        }
        curr = curr.add(1, 'day');
      }
    });

    // Fetch holidays
    const holidays = await HolidayCalendar.find({
      date: { $gte: startOfMonth.toDate(), $lte: endOfMonth.toDate() }
    });
    const holidayDates = holidays.map(h => dayjs(h.date).format("YYYY-MM-DD"));
    const holidayMap = {};
    holidays.forEach(h => {
      holidayMap[dayjs(h.date).format("YYYY-MM-DD")] = h;
    });

    // Week-off policy
    const policy = await LeavePolicy.findOne();
    const weeklyOffs = policy?.weeklyOffDays || ["SATURDAY", "SUNDAY"];
    const dayMap = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

    // Fetch leave balance summary
    const { getEmployeeLeaveBalanceSummary } = await import("./leaveBalanceSummaryService.js");
    const leaveSummary = await getEmployeeLeaveBalanceSummary(employeeId, new Date(year, month, 0));

    // Daily records array and summary counts
    const calendar = [];
    let presentDays = 0;
    let lateDays = 0;
    let absentDays = 0;
    let leaveDays = 0;
    let wfhDays = 0;
    let lopDays = 0;
    let halfDays = 0;
    let holidayDaysCount = 0;
    let weekOffDaysCount = 0;

    let totalWorkingDays = 0; // standard working days (excludes weekends and holidays)
    let workingDaysCountUpToToday = 0; // standard working days up to today
    const daysInMonth = endOfMonth.date();

    const _depNameCalc = (employee.department?.dep_name || "").trim().toLowerCase();
    const isSalesAndMarketing = _depNameCalc === "sales" || _depNameCalc === "marketing" || _depNameCalc === "sales and marketing";

    for (let d = 1; d <= daysInMonth; d++) {
      const date = startOfMonth.date(d);
      const dateStr = date.format("YYYY-MM-DD");
      const dayName = dayMap[date.day()];
      const isWeekOff = weeklyOffs.includes(dayName);
      const holiday = holidayMap[dateStr];

      // Resolve daily status
      const resolved = resolveDailyStatus({
        employee,
        dateStr,
        record: recordMap[dateStr],
        leave: leaveMap[dateStr],
        holiday,
        isWeekOff,
        isSalesAndMarketing,
        nowIST
      });

      calendar.push({
        date: dateStr,
        finalStatus: resolved.finalStatus,
        label: resolved.label,
        isPaid: resolved.isPaid,
        checkIn: resolved.checkIn,
        checkOut: resolved.checkOut,
        leaveType: resolved.leaveType,
        workingHours: resolved.workingHours,
        location: resolved.location,
        locationType: resolved.locationType,
        isVirtual: resolved.isVirtual
      });

      // Skip calculations if inactive (before joining or FUTURE)
      if (resolved.finalStatus === "BEFORE_JOINING" || resolved.finalStatus === "FUTURE") {
        continue;
      }

      // Skip weekend/holiday counts for standard working days count
      if (resolved.finalStatus === "HOLIDAY") {
        holidayDaysCount++;
        continue;
      }
      if (resolved.finalStatus === "WEEK_OFF") {
        weekOffDaysCount++;
        continue;
      }

      // Standard working day count (exclude weekends and holidays)
      totalWorkingDays++;
      if (dateStr <= todayStr) {
        workingDaysCountUpToToday++;
      }

      // Increment stats based on finalStatus
      if (resolved.finalStatus === "PRESENT") {
        presentDays += 1.0;
      } else if (resolved.finalStatus === "LATE") {
        presentDays += 1.0;
        lateDays += 1.0;
      } else if (resolved.finalStatus === "WFH") {
        presentDays += 1.0;
        wfhDays += 1.0;
      } else if (resolved.finalStatus === "HALF_DAY") {
        halfDays += 1.0;
        if (resolved.status === "HALF_DAY_PAID" || resolved.status === "HALF_DAY_LOP") {
          presentDays += 0.5;
        }
        leaveDays += resolved.leaveDaysApplied || 0;
        lopDays += resolved.lopApplied || 0;
      } else if (resolved.finalStatus === "LEAVE") {
        leaveDays += resolved.leaveDaysApplied || 0;
        lopDays += resolved.lopApplied || 0;
      } else if (resolved.finalStatus === "ABSENT") {
        absentDays += 1.0;
      } else if (resolved.finalStatus === "LOP") {
        lopDays += resolved.lopApplied || 1.0;
      }
    }

    // workedDays = present + leaves
    const workedDays = presentDays + leaveDays;

    // payableDays = total days in month - inactive days before joining - LOP days
    let inactiveDaysBeforeJoining = 0;
    if (employee.joiningDate) {
      const joining = dayjs(employee.joiningDate);
      if (joining.isAfter(startOfMonth) && joining.isBefore(endOfMonth)) {
        inactiveDaysBeforeJoining = joining.date() - 1;
      } else if (joining.isAfter(endOfMonth)) {
        inactiveDaysBeforeJoining = daysInMonth;
      }
    }
    const paidDays = Math.max(0, daysInMonth - inactiveDaysBeforeJoining - lopDays);

    return {
      presentDays,
      lateDays,
      absentDays,
      leaveDays,
      wfhDays,
      lopDays,
      halfDays,
      workingDays: workingDaysCountUpToToday,
      payableDays: paidDays,
      attendanceProgress: totalWorkingDays > 0 ? parseFloat((workingDaysCountUpToToday / totalWorkingDays).toFixed(2)) : 0,
      leaveBalances: {
        sick: leaveSummary.sick.remaining,
        casual: leaveSummary.casual.remaining,
        earned: leaveSummary.earned.remaining,
        total: leaveSummary.total,
        remaining: leaveSummary.total
      },
      calendar,

      // Compatibility fields:
      employee: {
        _id: employee._id,
        name: employee.userId?.name || employee.name,
        employeeId: employee.employeeId,
        department: employee.department?.dep_name || "--",
        joiningDate: employee.joiningDate,
        sickLeaveBalance: leaveSummary.sick.remaining,
        casualLeaveBalance: leaveSummary.casual.remaining,
        earnedLeaveBalance: leaveSummary.earned.remaining,
      },
      summary: {
        present: presentDays,
        late: lateDays,
        wfh: wfhDays,
        leave: leaveDays,
        absent: absentDays,
        lopDays: lopDays,
        halfDay: halfDays,
        workingDays: workingDaysCountUpToToday,
        totalWorkingDays: totalWorkingDays,
        monthTotalWorkingDays: totalWorkingDays,
        workedDays,
        paidDays,
        presentDays,
        wfhDays,
        leaveDays,
        absentDays,
        unpaidLeaveDays: lopDays,
        weekOffDays: weekOffDaysCount,
        holidayDays: holidayDaysCount,
        progress: totalWorkingDays > 0 ? parseFloat((workingDaysCountUpToToday / totalWorkingDays).toFixed(2)) : 0,
        totalLeaveBalance: leaveSummary.total,
        remainingBalance: leaveSummary.total,
        breakdown: {
          present: presentDays,
          late: lateDays,
          wfh: wfhDays,
          leave: leaveDays,
          absent: absentDays,
          lop: lopDays,
          halfDay: halfDays,
          weekends: weekOffDaysCount,
          holidays: holidayDaysCount
        }
      },
      leaveBalance: leaveSummary,
      holidays: holidayDates,
      attendance: calendar,
      breakdown: {
        present: presentDays,
        late: lateDays,
        wfh: wfhDays,
        leave: leaveDays,
        absent: absentDays,
        lop: lopDays,
        halfDay: halfDays,
        weekends: weekOffDaysCount,
        holidays: holidayDaysCount
      }
    };
  } catch (error) {
    logger.error("Error in calculateEmployeeMonthlySummary:", error);
    throw error;
  }
};

/**
 * Get monthly attendance summary for payroll calculation (Legacy Wrapper)
 */
export const getMonthlyAttendanceSummary = async (employeeId, month, year) => {
  const res = await calculateEmployeeMonthlySummary(employeeId, month, year);
  return {
    employeeId, month, year,
    totalWorkingDays: res.summary.totalWorkingDays,
    payableDays: res.summary.paidDays,
    paidDays: res.summary.paidDays,
    presentDays: res.summary.presentDays,
    leaveDays: res.summary.leaveDays,
    paidLeaveDays: res.summary.leaveDays,
    absentDays: res.summary.absentDays,
    unpaidLeaveDays: res.summary.unpaidLeaveDays,
    weekOffDays: res.summary.weekOffDays,
    holidayDays: res.summary.holidayDays,
    nonPayableDays: res.summary.lopDays,
    lopDays: res.summary.lopDays,
    totalLeaveBalance: res.summary.totalLeaveBalance,
    remainingBalance: res.summary.remainingBalance,
    breakdown: res.summary.breakdown,
    recordCount: res.attendance.filter(r => !r.isVirtual).length
  };
};

/**
 * GET STANDARDIZED ATTENDANCE SUMMARY (Primary Dashboard Wrapper)
 */
export const getStandardizedAttendanceSummary = async (employeeId, month, year) => {
  const res = await calculateEmployeeMonthlySummary(employeeId, month, year);
  return {
    present: res.summary.present,
    late: res.summary.late,
    wfh: res.summary.wfh,
    leave: res.summary.leave,
    absent: res.summary.absent,
    lopDays: res.summary.lopDays,
    halfDay: res.summary.halfDay,
    workingDays: res.summary.workingDays,
    totalWorkingDays: res.summary.totalWorkingDays,
    workedDays: res.summary.workedDays,
    monthTotalWorkingDays: res.summary.monthTotalWorkingDays,
    paidDays: res.summary.workedDays, // backend legacy standard
    presentDays: res.summary.presentDays,
    wfhDays: res.summary.wfhDays,
    leaveDays: res.summary.leaveDays,
    paidLeaveDays: res.summary.leaveDays,
    unpaidLeaveDays: res.summary.unpaidLeaveDays,
    absentDays: res.summary.absentDays,
    totalLeaveBalance: res.summary.totalLeaveBalance,
    remainingBalance: res.summary.remainingBalance,
    breakdown: res.summary.breakdown
  };
};

/**
 * Get attendance summary for multiple months
 */
export const getMultiMonthAttendanceSummary = async (employeeId, startMonth, endMonth, year) => {
  try {
    const summaries = [];
    for (let month = startMonth; month <= endMonth; month++) {
      summaries.push(await getMonthlyAttendanceSummary(employeeId, month, year));
    }
    return summaries;
  } catch (error) {
    logger.error("Error getting multi-month attendance summary:", error);
    throw error;
  }
};

/**
 * Get yearly attendance summary
 */
export const getYearlyAttendanceSummary = async (employeeId, year) => {
  try {
    const monthlySummaries = await getMultiMonthAttendanceSummary(employeeId, 1, 12, year);
    const yearlyTotal = {
      employeeId, year, totalWorkingDays: 0, payableDays: 0, nonPayableDays: 0, lopDays: 0,
      breakdown: { present: 0, late: 0, leave: 0, wfh: 0, halfDay: 0, lwp: 0, absent: 0, weekends: 0, holidays: 0 },
      months: monthlySummaries,
    };
    for (const monthly of monthlySummaries) {
      yearlyTotal.totalWorkingDays += monthly.totalWorkingDays;
      yearlyTotal.payableDays += monthly.payableDays;
      yearlyTotal.nonPayableDays += monthly.nonPayableDays;
      yearlyTotal.lopDays += monthly.lopDays;
      for (const key in monthly.breakdown) yearlyTotal.breakdown[key] += (monthly.breakdown[key] || 0);
    }
    return yearlyTotal;
  } catch (error) {
    logger.error("Error getting yearly attendance summary:", error);
    throw error;
  }
};

/**
 * GET ORGANIZATIONAL ATTENDANCE SUMMARY
 */
export const getOrgAttendanceSummary = async (month, year, managerId = null, date = null) => {
  try {
    let matchStage = { isDeleted: false, status: "APPROVED" };

    if (managerId && mongoose.Types.ObjectId.isValid(managerId)) {
      const managerEmployee = await Employee.findOne({ userId: managerId });
      const orConditions = [{ managerId: new mongoose.Types.ObjectId(managerId) }];
      if (managerEmployee && managerEmployee.isReportingManager) {
        orConditions.push({ reportingManagerId: managerEmployee._id });
      }
      matchStage.$or = orConditions;
    }

    const employees = await Employee.aggregate([
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
      { $match: { "user.0": { $exists: true }, ...matchStage } }
    ]);

    const totals = {
      present: 0, absent: 0, late: 0, leave: 0,
      wfh: 0, lopDays: 0, totalEmployees: employees.length
    };

    if (date) {
      // --- DAILY ORGANIZATIONAL SUMMARY ---
      const [holiday, approvedLeaves, attendanceRecords] = await Promise.all([
        HolidayCalendar.findOne({ date: { $gte: date + "T00:00:00Z", $lte: date + "T23:59:59Z" } }),
        Leave.find({
          startDate: { $lte: date },
          endDate: { $gte: date },
          $or: [
            { status: { $in: APPROVED_LEAVE_STATUSES } },
            { isFinalized: true, hrStatus: "approved" },
            { isFinalized: true, adminStatus: "approved" }
          ]
        }),
        Attendance.find({ date })
      ]);

      const policy = await LeavePolicy.findOne();
      const weeklyOffDays = policy?.weeklyOffDays || ["SATURDAY", "SUNDAY"];
      const d = new Date(date + "T00:00:00Z");
      const dayNames = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
      const isWeekOff = weeklyOffDays.includes(dayNames[d.getUTCDay()]);

      const recordMap = {};
      attendanceRecords.forEach(r => recordMap[r.employee.toString()] = r);
      const leaveMap = {};
      approvedLeaves.forEach(l => leaveMap[l.employeeId.toString()] = l);

      employees.forEach(emp => {
        const _depName = (emp.department?.dep_name || "").trim().toLowerCase();
        const isSalesAndMarketing = _depName === "sales" || _depName === "marketing" || _depName === "sales and marketing";

        const resolved = resolveDailyStatus({
          employee: emp,
          dateStr: date,
          record: recordMap[emp._id.toString()],
          leave: leaveMap[emp._id.toString()],
          holiday,
          isWeekOff,
          isSalesAndMarketing
        });

        // Skip calculations if inactive (before joining or upcoming)
        if (resolved.status === ATTENDANCE_STATUS.BEFORE_JOINING || resolved.status === ATTENDANCE_STATUS.UPCOMING) {
          return;
        }

        if (resolved.status === ATTENDANCE_STATUS.PRESENT) {
          totals.present++;
        } else if (resolved.status === ATTENDANCE_STATUS.LATE) {
          totals.present++;
          totals.late++;
        } else if (resolved.status === ATTENDANCE_STATUS.WFH) {
          totals.wfh++;
        } else if (resolved.status === ATTENDANCE_STATUS.HALF_DAY) {
          totals.present += 0.5;
          totals.leave += 0.5;
        } else if (resolved.status === ATTENDANCE_STATUS.APPROVED_LEAVE) {
          totals.leave++;
        } else if (resolved.status === ATTENDANCE_STATUS.ABSENT) {
          totals.absent++;
        } else if (resolved.status === ATTENDANCE_STATUS.LOP) {
          totals.absent++;
          totals.lopDays += resolved.lopApplied;
        }
      });
    } else {
      // --- BULK MONTHLY ORGANIZATIONAL SUMMARY ---
      const summaries = [];
      for (const emp of employees) {
        try {
          const empSummary = await calculateEmployeeMonthlySummary(emp._id, month, year);
          summaries.push({
            present: empSummary.summary.present,
            late: empSummary.summary.late,
            absent: empSummary.summary.absent,
            leave: empSummary.summary.leave,
            wfh: empSummary.summary.wfh,
            lopDays: empSummary.summary.lopDays,
            workingDays: empSummary.summary.workingDays,
            workedDays: empSummary.summary.workedDays,
            employee: emp
          });

          totals.present += empSummary.summary.present;
          totals.absent  += empSummary.summary.absent;
          totals.late    += empSummary.summary.late;
          totals.leave   += empSummary.summary.leave;
          totals.wfh     += empSummary.summary.wfh;
          totals.lopDays += empSummary.summary.lopDays;
        } catch (e) {
          logger.error(`Error calculating summary for employee ${emp._id}:`, e);
        }
      }
      totals.employeeSummaries = summaries;
    }

    return totals;
  } catch (error) {
    logger.error("Error in getOrgAttendanceSummary:", error);
    throw error;
  }
};

export const calculateCanonicalMonthlyBreakdown = async (employeeId, month, year) => {
  const res = await calculateEmployeeMonthlySummary(employeeId, month, year);

  // 1. Calculate total working days in the month (excluding holidays, weekends, and before joining dates)
  const startOfMonth = dayjs(`${year}-${String(month).padStart(2, '0')}-01`).startOf('month');
  const endOfMonth = startOfMonth.endOf('month');
  const daysInMonth = endOfMonth.date();

  const employee = await Employee.findById(employeeId).populate("department");
  if (!employee) throw new Error("Employee not found");

  // Fetch holidays for the month
  const holidays = await HolidayCalendar.find({
    date: { $gte: startOfMonth.toDate(), $lte: endOfMonth.toDate() }
  });
  const holidayDates = holidays.map(h => dayjs(h.date).format("YYYY-MM-DD"));

  // Fetch week-off policy
  const policy = await LeavePolicy.findOne();
  const weeklyOffs = policy?.weeklyOffDays || ["SATURDAY", "SUNDAY"];
  const dayMap = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

  let totalWorkingDays = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const date = startOfMonth.date(d);
    const dateStr = date.format("YYYY-MM-DD");
    const dayName = dayMap[date.day()];
    const isWeekOff = weeklyOffs.includes(dayName);
    const isHoliday = holidayDates.includes(dateStr);

    let isBeforeJoining = false;
    if (employee.joiningDate) {
      const joiningStr = dayjs(employee.joiningDate).format("YYYY-MM-DD");
      if (dateStr < joiningStr) {
        isBeforeJoining = true;
      }
    }

    if (!isBeforeJoining && !isWeekOff && !isHoliday) {
      totalWorkingDays++;
    }
  }

  // 2. Counted contribution days = presentDays + leaveDays
  const countedDays = res.presentDays + res.leaveDays;

  return {
    present: res.summary.present,
    absent: res.summary.absent,
    leave: res.summary.leave,
    wfh: res.summary.wfh,
    lop: res.summary.lopDays,
    payableDays: res.summary.paidDays,
    unpaidDays: res.summary.lopDays,
    deductions: res.summary.lopDays,
    breakdown: res.summary.breakdown,
    countedDays,
    totalWorkingDays,
    progressPercent: totalWorkingDays > 0 ? parseFloat(((countedDays / totalWorkingDays) * 100).toFixed(2)) : 0
  };
};
