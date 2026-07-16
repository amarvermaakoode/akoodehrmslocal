import logger from "../utils/logger.js";
import { hasWorkReportForDate, syncWorkReportCheckout, checkPendingReport } from "../services/workReportService.js";
import Attendance from "../models/attendance.js";
import Employee from "../models/Employee.js";
import HolidayCalendar from "../models/HolidayCalendar.js";
import LeavePolicy from "../models/LeavePolicy.js";
import Leave from "../models/Leave.js";
import mongoose from "mongoose";
import { 
  resolveDailyStatus, 
  calculateEmployeeMonthlySummary, 
  getStandardizedAttendanceSummary, 
  getOrgAttendanceSummary, 
  ATTENDANCE_STATUS, 
  normalizeAttendanceStatus,
  calculateCanonicalMonthlyBreakdown
} from "../services/attendanceSummaryService.js";
import { validateNotFuture } from "../utils/dateValidator.js";
import { evaluateOfficeNetwork, getRequestClientIp } from "../utils/networkValidation.js";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import customParseFormat from "dayjs/plugin/customParseFormat.js";

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(customParseFormat);

import {
  getTodayIST,
  formatTimeIST,
  calculateWorkingHoursUTC
} from "../utils/attendanceHelpers.js";

import { updateMonthlyWorkingDays, revertMonthlyWorkingDays, applyAutoLeaveDeduction, isPayrollLocked } from "../utils/leaveUtils.js";
import { APPROVED_LEAVE_STATUSES } from "../config/constants.js";
import { computeAttendanceEditImpact } from "../services/attendanceImpactService.js";
import AttendanceAuditLog from "../models/AttendanceAuditLog.js";

const ATTENDANCE_TYPE = {
  OFFICE:  "Office",
  OUTSIDE: "Outside",
  WFH:     "WFH",
  UNKNOWN: "Unknown",
};

const sanitizeAttendanceType = (raw) => {
  if (!raw) return ATTENDANCE_TYPE.UNKNOWN;
  const s = String(raw).toLowerCase();
  if (s === "office") return ATTENDANCE_TYPE.OFFICE;
  if (s === "outside") return ATTENDANCE_TYPE.OUTSIDE;
  if (s === "wfh") return ATTENDANCE_TYPE.WFH;
  return ATTENDANCE_TYPE.UNKNOWN;
};

const resolveCheckInAttendanceType = ({ isOfficeNetwork, isApprovedWFH, locationType }) => {
  if (isOfficeNetwork) return "Office";
  if (isApprovedWFH || locationType === "WFH") return "WFH";
  return "Outside";
};

const isRealCheckOut = (record) => {
  if (record?.source === "system" || record?.autoCheckout) return true;
  if (record?.checkOutActualUTC) return true;
  if (record?.checkOutActual && record.checkOutActual !== "--") return true;
  if (!record?.checkOut || record.checkOut === "--") return false;
  if (record.isManualEdit) return true;
  return true;
};

const getCappedCheckout = (record) => {
  if (!record || !record.checkOut || record.checkOut === "--") return "--";
  if (record.checkOutEffective && record.checkOutEffective !== "--") return record.checkOutEffective;

  // Fallback/Legacy capping
  const [time, modifier] = record.checkOut.split(" ");
  let [hours, minutes] = time.split(":").map(Number);
  if (modifier === "PM" && hours !== 12) hours += 12;
  if (modifier === "AM" && hours === 12) hours = 0;

  if (hours * 60 + minutes > 1170) return "07:30 PM"; // 7:30 PM
  return record.checkOut;
};


// GET /api/attendance - Admin/HR/Manager: list for a date

export const getAttendance = async (req, res) => {
  try {
    const todayStr = getTodayIST();
    const requestedDate = req.query.date || todayStr;

    // Do not return records for future dates
    if (requestedDate > todayStr) {
      return res.json([]);
    }

    // 1. Fetch All Active Employees
    let employeeQuery = {
      isDeleted: { $ne: true },
      status: "APPROVED"
    };

    const managerEmployee = await Employee.findOne({ userId: req.user._id });
    const reportsCount = managerEmployee ? await Employee.countDocuments({ reportingManagerId: managerEmployee._id }) : 0;
    const isRM = req.user.role === "employee" && (managerEmployee?.isReportingManager || reportsCount > 0);
    const isAdminHROrManager = ["superadmin", "hr", "admin", "manager"].includes(req.user.role);

    // Reject access for standard employees without reporting duties
    if (!isAdminHROrManager && !isRM) {
      return res.status(403).json({ success: false, message: "Access denied. Managerial privileges required." });
    }

    if (req.user.role === "manager" || isRM) {
      const orConditions = [{ managerId: req.user._id }];
      if (managerEmployee) {
        orConditions.push({ reportingManagerId: managerEmployee._id });
      }
      employeeQuery = { ...employeeQuery, $or: orConditions };
    }

    const employees = await Employee.find(employeeQuery)
      .populate("department")
      .populate({ path: "userId", select: "_id name profileImage isActive" });

    // 2. Fetch Attendance Records for the date
    const attendanceRecords = await Attendance.find({ date: requestedDate });
    const attendanceMap = {};
    attendanceRecords.forEach(r => {
      attendanceMap[r.employee.toString()] = r;
    });

    // 3. Fetch Approved Leaves/WFH for the date
    const leaveRecords = await Leave.find({
      startDate: { $lte: requestedDate },
      endDate: { $gte: requestedDate },
      $or: [
        { status: { $in: APPROVED_LEAVE_STATUSES } },
        { isFinalized: true, hrStatus: "approved" },
        { isFinalized: true, adminStatus: "approved" }
      ]
    });
    const leaveMap = {};
    leaveRecords.forEach(l => {
      leaveMap[l.employeeId.toString()] = l;
    });

    // 4. Determine day status (Holiday/Weekend)
    const holiday = await HolidayCalendar.findOne({
      date: {
        $gte: requestedDate + "T00:00:00Z",
        $lte: requestedDate + "T23:59:59Z"
      }
    });

    const policy = await LeavePolicy.findOne();
    const weeklyOffDays = policy?.weeklyOffDays || ["SATURDAY", "SUNDAY"];
    const d = new Date(requestedDate + "T00:00:00Z");
    const dayNames = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
    const isWeekOff = weeklyOffDays.includes(dayNames[d.getUTCDay()]);

    const _nowForTeam = new Date();
    const _nowISTForTeam = dayjs(_nowForTeam).tz("Asia/Kolkata");

    const finalData = employees.map(emp => {
      const empId = emp._id.toString();
      const record = attendanceMap[empId];
      const leave = leaveMap[empId];
      const _depName = (emp.department?.dep_name || "").trim().toLowerCase();
      const isSalesAndMarketing = _depName === "sales" || _depName === "marketing" || _depName === "sales and marketing";

      const resolved = resolveDailyStatus({
        employee: emp,
        dateStr: requestedDate,
        record,
        leave,
        holiday,
        isWeekOff,
        isSalesAndMarketing,
        nowIST: _nowISTForTeam
      });

      return {
        _id: record?._id || `temp-${empId}`,
        employee: emp.toObject ? emp.toObject() : emp,
        date: requestedDate,
        status: resolved.status,
        checkIn: resolved.checkIn,
        checkOut: resolved.checkOut,
        workingHours: resolved.workingHours,
        location: resolved.location,
        isVirtual: resolved.isVirtual,
        isPaid: resolved.isPaid,
        lopApplied: resolved.lopApplied,
        leaveType: resolved.leaveType,
        attendanceType: resolved.attendanceType
      };
    });

    res.json(finalData);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/attendance/today - Employee: get their own attendance for today
export const getTodayAttendance = async (req, res) => {
  try {
    const { date, employeeId } = req.query;
    const todayStr = getTodayIST();
    const requestedDate = date || todayStr;

    // Validate date format YYYY-MM-DD
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(requestedDate)) {
      return res.status(400).json({ success: false, message: "Invalid date format. Use YYYY-MM-DD." });
    }

    let targetEmployeeId;
    let employee;

    if (employeeId) {
      if (req.user.role === "admin" || req.user.role === "hr" || req.user.role === "superadmin") {
        targetEmployeeId = employeeId;
      } else if (req.user.role === "manager") {
        employee = await Employee.findById(employeeId);
        if (!employee || employee.managerId?.toString() !== req.user._id) {
          return res.status(403).json({ success: false, message: "Unauthorized: Access denied to this employee's records." });
        }
        targetEmployeeId = employeeId;
      } else {
        return res.status(403).json({ success: false, message: "Unauthorized: Employees can only view their own records." });
      }
    } else {
      employee = await Employee.findOne({ userId: req.user._id });
      if (!employee) {
        return res.status(200).json({ success: false, message: "Employee profile not found" });
      }
      targetEmployeeId = employee._id;
    }

    if (!employee && targetEmployeeId) {
      employee = await Employee.findById(targetEmployeeId).populate("department");
    } else if (employee && (!employee.department || !employee.department.dep_name)) {
      employee = await Employee.findById(employee._id).populate("department");
    }

    const record = await Attendance.findOne({ employee: targetEmployeeId, date: requestedDate });

    const _depName = (employee?.department?.dep_name || "").trim().toLowerCase();
    const isSalesAndMarketing = _depName === "sales" || _depName === "marketing" || _depName === "sales and marketing";
    const holiday = await HolidayCalendar.findOne({
      date: {
        $gte: requestedDate + "T00:00:00Z",
        $lte: requestedDate + "T23:59:59Z"
      }
    });

    const policy = await LeavePolicy.findOne();
    const weeklyOffDays = policy?.weeklyOffDays || ["SATURDAY", "SUNDAY"];
    const d = new Date(requestedDate + "T00:00:00Z");
    const dayNames = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
    const isWeekOff = weeklyOffDays.includes(dayNames[d.getUTCDay()]);

    const approvedRequest = await Leave.findOne({
      employeeId: targetEmployeeId,
      startDate: { $lte: requestedDate },
      endDate: { $gte: requestedDate },
      $or: [
        { status: { $in: APPROVED_LEAVE_STATUSES } },
        { isFinalized: true, hrStatus: "approved" },
        { isFinalized: true, adminStatus: "approved" }
      ]
    });

    const now = new Date();
    const nowIST = dayjs(now).tz("Asia/Kolkata");

    const resolved = resolveDailyStatus({
      employee,
      dateStr: requestedDate,
      record,
      leave: approvedRequest,
      holiday,
      isWeekOff,
      isSalesAndMarketing,
      nowIST
    });

    const responseData = {
      success: true,
      attendance: {
        _id: record?._id || `temp-${targetEmployeeId}`,
        employee: employee ? employee.toObject() : { _id: targetEmployeeId },
        date: requestedDate,
        status: resolved.status,
        checkIn: resolved.checkIn,
        checkInUTC: record?.checkInUTC || null,
        checkOut: resolved.checkOut,
        checkOutUTC: record?.checkOutUTC || null,
        checkOutActualUTC: record?.checkOutActualUTC || null,
        checkOutEffectiveUTC: record?.checkOutEffectiveUTC || null,
        checkOutActual: record?.checkOutActual || null,
        checkOutEffective: record?.checkOutEffective || null,
        autoCheckout: record?.autoCheckout || false,
        workingHours: resolved.workingHours,
        locationType: record?.locationType || resolved.locationType || null,
        location: resolved.location,
        attendanceType: resolved.attendanceType,
        lateReason: record?.lateReason || "",
        leaveType: resolved.leaveType,
        holidayName: resolved.holidayName || null,
        isPaid: resolved.isPaid,
        lopApplied: resolved.lopApplied,
        isVirtual: resolved.isVirtual
      }
    };

    if (responseData.attendance.employee && typeof responseData.attendance.employee === 'object') {
      responseData.attendance.employee.departmentName = employee?.department?.dep_name;
    }

    res.json(responseData);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// -----------------------------------------------------------------------------
// GET /api/attendance/checkin/network-status
// -----------------------------------------------------------------------------
export const getCheckInNetworkStatus = async (req, res) => {
  try {
    const networkStatus = evaluateOfficeNetwork(getRequestClientIp(req), req);
    res.json({
      success: true,
      isOfficeNetwork: networkStatus.isOfficeNetwork,
      requiresConfirmation: !networkStatus.isOfficeNetwork,
      locationType: networkStatus.locationType,
      clientIp: networkStatus.clientIp,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// -----------------------------------------------------------------------------
// POST /api/attendance/checkin - Employee: mark check-in
// -----------------------------------------------------------------------------
export const checkIn = async (req, res) => {
  try {
    const employee = await Employee.findOne({ userId: req.user._id }).populate("department");
    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee profile not found" });
    }

    // Verify previous working day's work report before check-in
    const pendingCheck = await checkPendingReport(employee._id);
    if (pendingCheck.hasPendingReport) {
      return res.status(400).json({
        success: false,
        message: "Please submit yesterday's work report before check-in.",
        hasPendingReport: true,
        pendingDate: pendingCheck.pendingDate,
      });
    }

    const _depName = (employee.department?.dep_name || "").trim().toLowerCase();
    const isSalesAndMarketing = _depName === "sales" || _depName === "marketing" || _depName === "sales and marketing";
    const now = new Date();
    const nowIST = dayjs(now).tz("Asia/Kolkata");
    const totalMinutes = nowIST.hour() * 60 + nowIST.minute();

    if (isSalesAndMarketing) {
      const checkInAllowedAfter = 14 * 60; // 2:00 PM
      if (totalMinutes < checkInAllowedAfter) {
        return res.status(400).json({ success: false, message: "Check-in allowed only after 2:00 PM for Sales & Marketing shift." });
      }
    } else {
      const checkInAllowedAfter = 9 * 60 + 30; // 9:30 AM
      const checkInAllowedUntil = 18 * 60; // 6:00 PM

      if (totalMinutes < checkInAllowedAfter) {
        return res.status(400).json({ success: false, message: "Check-in time starts at 9:30 AM" });
      }
      if (totalMinutes >= checkInAllowedUntil) {
        return res.status(400).json({ success: false, message: "Check-in is allowed only until 6:00 PM on working days." });
      }
    }

    const todayStr = getTodayIST();

    const holiday = await HolidayCalendar.findOne({
      date: {
        $gte: todayStr + "T00:00:00Z",
        $lte: todayStr + "T23:59:59Z"
      }
    });

    if (holiday) {
      return res.status(400).json({ success: false, message: `Today is a holiday: ${holiday.name}. Check-in disabled.` });
    }

    const policy = await LeavePolicy.findOne();
    const weeklyOffDays = policy?.weeklyOffDays || ["SATURDAY", "SUNDAY"];
    const d = new Date(todayStr + "T00:00:00Z");
    const dayNames = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
    const isWeekOff = weeklyOffDays.includes(dayNames[d.getUTCDay()]);
    if (isWeekOff) {
      return res.status(400).json({ success: false, message: "Today is your week-off. Check-in disabled." });
    }

    const approvedRequest = await Leave.findOne({
      employeeId: employee._id,
      startDate: { $lte: todayStr },
      endDate: { $gte: todayStr },
      $or: [
        { status: { $in: APPROVED_LEAVE_STATUSES } },
        { isFinalized: true, hrStatus: "approved" },
        { isFinalized: true, adminStatus: "approved" }
      ]
    });

    const existing = await Attendance.findOne({ employee: employee._id, date: todayStr });
    if (existing && existing.checkIn && existing.checkIn !== "--") {
      return res.status(409).json({ success: false, message: "Attendance already marked for today" });
    }

    const ip = getRequestClientIp(req);
    const networkResult = evaluateOfficeNetwork(ip, req);
    const isOffice = networkResult.isOfficeNetwork;
    const checkInTime = formatTimeIST(now);

    let isLate;
    if (isSalesAndMarketing) {
      const lateThresholdMinutes = 15 * 60; // 3:00 PM
      isLate = totalMinutes > lateThresholdMinutes;
    } else {
      const lateThresholdMinutes = 10 * 60 + 45; // 10:45 AM
      isLate = totalMinutes > lateThresholdMinutes;
    }

    let checkInStatus;
    let location;
    let locationType;

    const isLeave = approvedRequest && approvedRequest.requestType === "LEAVE";
    const isHalfDay = approvedRequest && approvedRequest.requestType === "HALF_DAY";
    const isWfh = approvedRequest && approvedRequest.requestType === "WFH";


    if (isOffice) {
      location = "Office";
      locationType = "Office";
      if (isHalfDay) {
        checkInStatus = "Half Day";
      } else {
        checkInStatus = isLate ? "Late" : "Present";
      }


      // RULE 6: Approved Leave + Office Check-in Override
      if (isLeave) {
        // Evaluate payroll lock
        const [yearLock, monthLock] = todayStr.split("-").map(Number);
        const isLocked = await isPayrollLocked(employee._id, monthLock, yearLock);

        if (isLocked) {
          logger.warn(`[LeaveOverride] Attempted leave override during locked payroll on ${todayStr} for ${employee.employeeId}. Reversion skipped.`);
          // Log to ShadowAuditLog
          const { persistAuditLog } = await import("../audit/auditService.js");
          persistAuditLog("ATTENDANCE_TYPE", "HIGH", {
            employeeId: employee._id,
            employeeCode: employee.employeeId,
            date: todayStr,
            callsite: "attendanceController:checkIn",
            payload: {
              action: "leave_override_attempt_locked",
              reason: "Employee checked in from office network on approved leave date during locked payroll period.",
              leaveId: approvedRequest._id,
            }
          }).catch(() => {});
        } else {
          // Revert leave balance
          const rawCategory = (approvedRequest.leaveCategory || approvedRequest.leaveType || "").toUpperCase().trim();
          let balanceField;
          if (rawCategory.includes("SICK")) {
            balanceField = "sickLeaveBalance";
          } else if (rawCategory.includes("CASUAL")) {
            balanceField = "casualLeaveBalance";
          } else if (rawCategory.includes("ANNUAL") || rawCategory.includes("EL") || rawCategory.includes("EARNED")) {
            balanceField = "earnedLeaveBalance";
          } else {
            balanceField = "earnedLeaveBalance";
          }

          employee[balanceField] += 1.0;
          await employee.save();

          approvedRequest.statusHistory.push({
            status: approvedRequest.status,
            changedBy: req.user._id,
            changedByRole: req.user.role,
            action: "override",
            reason: `Automatically overridden due to office check-in on ${todayStr}`,
            changedAt: new Date()
          });

          // Compare as date strings — Mongoose stores as Date objects which are !== string literals.
          const _leaveStartStr = dayjs(approvedRequest.startDate).format("YYYY-MM-DD");
          const _leaveEndStr   = dayjs(approvedRequest.endDate).format("YYYY-MM-DD");
          if (_leaveStartStr === todayStr && _leaveEndStr === todayStr) {
            approvedRequest.status = "overridden";
          }
          await approvedRequest.save();

          // Sync AFTER saving the leave so getEmployeeLeaveBalanceSummary sees the
          // updated leave status (overridden single-day leave won't be counted as used).
          // For multi-day leave the stored +1 above is the correct adjustment;
          // the sync will reconcile once today's attendance record is created.
          const { syncStoredLeaveBalances } = await import("../services/leaveBalanceSummaryService.js");
          await syncStoredLeaveBalances(employee._id, new Date());

          logger.info(`[LeaveOverride] Restored 1.0 day to ${balanceField} for employee ${employee.employeeId}.`);

          // Log to ShadowAuditLog
          const { persistAuditLog } = await import("../audit/auditService.js");
          persistAuditLog("ATTENDANCE_TYPE", "MEDIUM", {
            employeeId: employee._id,
            employeeCode: employee.employeeId,
            date: todayStr,
            callsite: "attendanceController:checkIn",
            payload: {
              action: "leave_override_success",
              reason: "Employee checked in from office network on approved leave date. Leave balance reverted.",
              leaveId: approvedRequest._id,
              restoredBalance: balanceField,
              amount: 1.0
            }
          }).catch(() => {});
        }
      }
    } else {
      // Outside check-in!
      if (isSalesAndMarketing) {
        if (isWfh) {
          checkInStatus = "WFH";
          location = "Outside";
          locationType = "WFH";
        } else if (isHalfDay) {
          checkInStatus = "Half Day";
          location = "Outside";
          locationType = "Outside";
        } else if (isLeave) {
          // Rule 7: Approved Leave + Outside Check-In (Sales/Marketing)
          checkInStatus = "LEAVE";
          location = "Outside";
          locationType = "Outside";

          // Log audit
          const { persistAuditLog } = await import("../audit/auditService.js");
          persistAuditLog("ATTENDANCE_TYPE", "MEDIUM", {
            employeeId: employee._id,
            employeeCode: employee.employeeId,
            date: todayStr,
            callsite: "attendanceController:checkIn",
            payload: {
              action: "leave_outside_checkin_sales_marketing",
              reason: "Employee checked in from outside network on approved leave date. Approved leave remains active.",
              leaveId: approvedRequest._id
            }
          }).catch(() => {});
        } else {
          checkInStatus = isLate ? "Late" : "Present";
          location = "Outside";
          locationType = "Outside";
        }
      } else {
        // Standard employee checking in from outside network
        if (isLeave) {
          // Rule 7: Approved Leave + Outside Check-In (Standard)
          checkInStatus = "LEAVE";
          location = "Outside";
          locationType = "Outside";

          // Log audit
          const { persistAuditLog } = await import("../audit/auditService.js");
          persistAuditLog("ATTENDANCE_TYPE", "MEDIUM", {
            employeeId: employee._id,
            employeeCode: employee.employeeId,
            date: todayStr,
            callsite: "attendanceController:checkIn",
            payload: {
              action: "leave_outside_checkin",
              reason: "Employee checked in from outside network on approved leave date. Approved leave remains active.",
              leaveId: approvedRequest._id
            }
          }).catch(() => {});
        } else {
          const wfhRequests = await Leave.find({
            employeeId: employee._id,
            requestType: "WFH",
            startDate: { $lte: todayStr },
            endDate: { $gte: todayStr }
          });

          // FIX: Removed isFinalized requirement — HR approval (status="approved" or hrStatus="approved") is sufficient
          const approvedWfh = wfhRequests.find(r =>
            APPROVED_LEAVE_STATUSES.includes(r.status) ||
            (r.isFinalized && r.hrStatus === "approved") ||
            (r.isFinalized && r.adminStatus === "approved")
          );



          if (approvedWfh) {
            checkInStatus = "WFH";
            location = "Outside";
            locationType = "WFH";
          } else {
            const pendingWfh = wfhRequests.find(r =>
              !r.isFinalized || r.status === "pending" || r.status?.toLowerCase()?.includes("pending")
            );

            if (pendingWfh) {
              return res.status(400).json({ success: false, message: "WFH request pending final approval." });
            } else {
              return res.status(400).json({ success: false, message: "Unauthorized network access. Check-in restricted to office premises." });
            }
          }
        }
      }
    }

    const checkInAttendanceType = resolveCheckInAttendanceType({
      isOfficeNetwork: isOffice,
      isApprovedWFH: checkInStatus === "WFH",
      locationType,
    });

    const attendanceData = {
      employee: employee._id,
      date: todayStr,
      checkIn: checkInTime,
      checkInUTC: now,
      checkOut: "--",
      checkOutActual: "--",
      checkOutActualUTC: null,
      checkOutEffective: "--",
      checkOutEffectiveUTC: null,
      workingHours: "--",
      ipAddress: ip,
      locationType: locationType,
      location: location,
      status: checkInStatus,
      attendanceType: checkInAttendanceType,
      resolvedStatus: null,
      rawStatus: null,
      autoLeaveProcessed: false,
      isPaid: true,
      lopApplied: 0,
      leaveType: null,
      isAutoDeducted: false
    };

    let attendance;
    if (existing) {
      Object.assign(existing, attendanceData);
      attendance = await existing.save();
    } else {
      attendance = await Attendance.create(attendanceData);
    }

    res.status(201).json({ success: true, attendance });
  } catch (error) {
    logger.error("Check-in Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// -----------------------------------------------------------------------------
// POST /api/attendance/checkout - Employee: mark check-out
// -----------------------------------------------------------------------------
export const checkOut = async (req, res) => {
  try {
    const employee = await Employee.findOne({ userId: req.user._id }).populate("department");
    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee profile not found" });
    }

    const _depName = (employee.department?.dep_name || "").trim().toLowerCase();
    const isSalesAndMarketing = _depName === "sales" || _depName === "marketing" || _depName === "sales and marketing";
    const todayStr = getTodayIST();
    const attendance = await Attendance.findOne({ employee: employee._id, date: todayStr });

    if (!attendance || !attendance.checkIn || attendance.checkIn === "--") {
      return res.status(400).json({ success: false, message: "Check-in not found. Please check in first." });
    }

    if (attendance.checkOutActual && attendance.checkOutActual !== "--") {
      return res.status(400).json({ success: false, message: "You have already checked out for today." });
    }

    // Work report gate: employee must submit a report before checking out.
    // Auto-checkout cron bypasses this API entirely (writes directly to DB), so this
    // guard only affects manual checkouts.
    const reportExists = await hasWorkReportForDate(employee._id, todayStr);
    if (!reportExists) {
      return res.status(400).json({
        success: false,
        message: "Please submit your work report before checking out.",
        requiresWorkReport: true,
      });
    }

    const now = new Date();
    const checkOutActualTime = formatTimeIST(now);

    const nowIST = dayjs(now).tz("Asia/Kolkata");
    const endHour = isSalesAndMarketing ? 23 : 19;
    const endMin = isSalesAndMarketing ? 59 : 30;
    const capTimeIST = nowIST.hour(endHour).minute(endMin).second(0).millisecond(0);

    const isPastCap = nowIST.isAfter(capTimeIST);
    const effectiveCheckoutUTC = isPastCap ? capTimeIST.toDate() : now;
    const checkOutEffectiveTime = formatTimeIST(effectiveCheckoutUTC);

    const shiftLimits = isSalesAndMarketing ? { startHour: 14, startMinute: 0, endHour: 23, endMinute: 59 } : null;
    const workingHours = calculateWorkingHoursUTC(attendance.checkInUTC, effectiveCheckoutUTC, shiftLimits);

    let finalStatus = attendance.status;

    const approvedRequest = await Leave.findOne({
      employeeId: employee._id,
      startDate: { $lte: todayStr },
      endDate: { $gte: todayStr },
      $or: [
        { status: { $in: APPROVED_LEAVE_STATUSES } },
        { isFinalized: true, hrStatus: "approved" },
        { isFinalized: true, adminStatus: "approved" }
      ]
    });

    if (approvedRequest) {
      if (approvedRequest.requestType === "LEAVE") {
        finalStatus = "LEAVE";
      } else if (approvedRequest.requestType === "WFH") {
        // Option B: Office presence overrides WFH — only set WFH if employee is NOT at office
        if (attendance.locationType !== "Office") {
          finalStatus = "WFH";
        }
        // else: keep existing status (Present/Late) for office employees with approved WFH
      } else if (approvedRequest.requestType === "HALF_DAY") {
        finalStatus = "Half Day";
      }
    }



    attendance.checkOut = checkOutActualTime;
    attendance.checkOutActual = checkOutActualTime;
    attendance.checkOutActualUTC = now;
    attendance.checkOutEffective = checkOutEffectiveTime;
    attendance.checkOutEffectiveUTC = effectiveCheckoutUTC;
    attendance.checkOutUTC = effectiveCheckoutUTC;
    attendance.workingHours = workingHours;
    attendance.status = finalStatus;

    if (approvedRequest && approvedRequest.requestType === "WFH" && attendance.locationType !== "Office") {
      attendance.attendanceType = ATTENDANCE_TYPE.WFH;
    } else if (!attendance.attendanceType || sanitizeAttendanceType(attendance.attendanceType) === ATTENDANCE_TYPE.UNKNOWN) {
      attendance.attendanceType = sanitizeAttendanceType(attendance.locationType) !== ATTENDANCE_TYPE.UNKNOWN
        ? sanitizeAttendanceType(attendance.locationType)
        : ATTENDANCE_TYPE.OFFICE;
    }

    const workingDaysResult = updateMonthlyWorkingDays(employee, attendance);
    if (workingDaysResult.appliedContribution > 0) {
      employee.monthlyWorkingDays = workingDaysResult.monthlyWorkingDays;
      await employee.save();

      attendance.processedForEL = true;
      attendance.elWorkingDaysApplied = workingDaysResult.appliedContribution;
    }

    await attendance.save();

    // Mark the work report as checkout-completed (non-blocking)
    await syncWorkReportCheckout(employee._id, todayStr, checkOutEffectiveTime);

    const response = attendance.toObject();
    response.checkOut = checkOutEffectiveTime;

    res.json({ success: true, attendance: response });
  } catch (error) {
    logger.error("Check-out Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// -----------------------------------------------------------------------------
// PUT /api/attendance/:id - HR/Admin: manually edit an attendance record
// -----------------------------------------------------------------------------
// ─────────────────────────────────────────────────────────────────────────────
// Shared loader: resolves the employee+date pair, loads or hydrates the record
// (without saving). Used by both the preview endpoint and the apply path so
// they see the exact same state.
// ─────────────────────────────────────────────────────────────────────────────
const loadAttendanceEditContext = async (req) => {
  const { id } = req.params;
  const { date, employeeId } = req.body;

  let targetEmployeeId = employeeId;
  if (!targetEmployeeId && id) {
    if (id.startsWith("temp-")) {
      targetEmployeeId = id.replace("temp-", "");
    } else if (mongoose.Types.ObjectId.isValid(id)) {
      const existingRecord = await Attendance.findById(id);
      targetEmployeeId = existingRecord?.employee;
    }
  }
  if (!targetEmployeeId) {
    return { error: { status: 400, message: "Employee ID is required" } };
  }

  const parsedDate = dayjs(date, ["YYYY-MM-DD", "MM/DD/YYYY"], true);
  if (!parsedDate.isValid()) {
    return { error: { status: 400, message: `Invalid date format received: ${date}. Expected YYYY-MM-DD or MM/DD/YYYY` } };
  }
  const normalizedDate = parsedDate.format("YYYY-MM-DD");

  const todayStr = getTodayIST();
  if (normalizedDate > todayStr) {
    return { error: { status: 400, message: "Future dates cannot be edited. Only past attendance records can be modified." } };
  }
  if (normalizedDate === todayStr) {
    return { error: { status: 400, message: "Today's attendance cannot be edited. Please use check-in/check-out." } };
  }

  let record = await Attendance.findOne({
    employee: targetEmployeeId,
    date: normalizedDate
  }).populate({
    path: "employee",
    populate: { path: "department" }
  });

  let isNewRecord = false;
  if (!record) {
    isNewRecord = true;
    record = new Attendance({
      employee: targetEmployeeId,
      date: normalizedDate,
      status: "Absent",
      checkIn: "--",
      checkOut: "--",
      workingHours: "--"
    });
    await record.populate({
      path: "employee",
      populate: { path: "department" }
    });
  }

  if (req.user.role === "manager") {
    if (!record.employee || record.employee.managerId?.toString() !== req.user._id) {
      return { error: { status: 403, message: "Unauthorized: You can only edit your own team's attendance" } };
    }
  }

  return { record, normalizedDate, isNewRecord };
};

// Capture a snapshot of the editable fields. Used for before/after audit log.
const snapshotAttendance = (record) => ({
  status: record.status,
  checkIn: record.checkIn,
  checkOut: record.checkOut,
  workingHours: record.workingHours,
  isPaid: record.isPaid,
  leaveType: record.leaveType || null,
  isAutoDeducted: !!record.isAutoDeducted,
  autoLeaveProcessed: !!record.autoLeaveProcessed,
  lopApplied: Number(record.lopApplied) || 0,
  isManualEdit: !!record.isManualEdit,
});

const balanceKeyForType = (leaveType) => {
  if (leaveType === "CL") return "casualLeaveBalance";
  if (leaveType === "SL") return "sickLeaveBalance";
  if (leaveType === "EL") return "earnedLeaveBalance";
  return null;
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/attendance/:id/preview-edit
// Read-only — returns the impact summary HR must confirm before save.
// ─────────────────────────────────────────────────────────────────────────────
export const previewAttendanceEdit = async (req, res) => {
  try {
    const { checkIn, checkOut, status } = req.body;

    if (status && DISPLAY_ONLY_STATUSES.has(String(status).toUpperCase())) {
      return res.status(400).json({
        message: `"${status}" is a display-only status and cannot be used for attendance edits. Please select a valid status.`,
      });
    }

    const ctx = await loadAttendanceEditContext(req);
    if (ctx.error) return res.status(ctx.error.status).json({ message: ctx.error.message });

    const { record, normalizedDate } = ctx;
    const preview = await computeAttendanceEditImpact({
      record,
      employee: record.employee,
      payload: { status, checkIn, checkOut },
      dateStr: normalizedDate,
    });
    return res.json(preview);
  } catch (error) {
    logger.error("Preview Attendance Edit Error:", error);
    return res.status(500).json({ message: error.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// PUT /api/attendance/:id
// Two-step contract:
//   - Without `confirmed === true` in the body → returns the preview WITHOUT
//     mutating any data. Frontend must show the preview to HR.
//   - With `confirmed === true` and a non-empty `editReason` → applies the edit,
//     refunds/consumes leave balance as needed, and writes the audit log.
// ─────────────────────────────────────────────────────────────────────────────
// Statuses that exist only for calendar display and must never be written to DB.
const DISPLAY_ONLY_STATUSES = new Set([
  "FUTURE", "BEFORE_JOINING", "UPCOMING", "PROCESSING", "UNKNOWN",
]);

export const updateAttendance = async (req, res) => {
  try {
    const { checkIn, checkOut, status, editReason, confirmed } = req.body;

    // Reject display-only statuses early — they are never valid DB values.
    // This happens when the frontend pre-fills the status field from the
    // calendar tile (e.g. "FUTURE" for a virtual record) and the HR saves
    // without changing it.
    if (status && DISPLAY_ONLY_STATUSES.has(String(status).toUpperCase())) {
      return res.status(400).json({
        message: `"${status}" is a display-only status and cannot be saved to an attendance record. Please select a valid status (e.g. Present, Absent, WFH, LOP, LEAVE).`,
      });
    }

    const ctx = await loadAttendanceEditContext(req);
    if (ctx.error) return res.status(ctx.error.status).json({ message: ctx.error.message });
    const { record, normalizedDate } = ctx;

    // Compute preview every time (cheap, deterministic). This is the source of
    // truth for both the confirmation dialog and the audit-log delta.
    const preview = await computeAttendanceEditImpact({
      record,
      employee: record.employee,
      payload: { status, checkIn, checkOut },
      dateStr: normalizedDate,
    });

    // Step 1: not confirmed → return preview, no DB write.
    if (confirmed !== true) {
      return res.json({ requiresConfirmation: true, preview });
    }

    // Step 2: confirmed → reason is mandatory.
    if (!editReason || !String(editReason).trim()) {
      return res.status(400).json({ message: "editReason is required to confirm the edit." });
    }

    // ── Compute times ──────────────────────────────────────────────────────
    let checkInUTC = null;
    let checkOutUTC = null;
    let workingHours = "--";
    if (checkIn && checkIn !== "--" && checkOut && checkOut !== "--") {
      checkInUTC = dayjs.tz(`${normalizedDate} ${checkIn}`, "YYYY-MM-DD hh:mm A", "Asia/Kolkata").utc().toDate();
      checkOutUTC = dayjs.tz(`${normalizedDate} ${checkOut}`, "YYYY-MM-DD hh:mm A", "Asia/Kolkata").utc().toDate();
      if (!checkInUTC || isNaN(checkInUTC.getTime()) || !checkOutUTC || isNaN(checkOutUTC.getTime())) {
        return res.status(400).json({ message: "Invalid time values. Expected format: hh:mm A" });
      }
      if (checkOutUTC < checkInUTC) {
        checkOutUTC = dayjs(checkOutUTC).add(1, "day").toDate();
      }
      const diffMs = checkOutUTC - checkInUTC;
      const hours = Math.floor(diffMs / (1000 * 60 * 60));
      const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      workingHours = `${hours}h ${minutes}m`;
    }

    const before = snapshotAttendance(record);
    const employee = record.employee;
    const balancesBefore = {
      CL: employee.casualLeaveBalance || 0,
      SL: employee.sickLeaveBalance || 0,
      EL: employee.earnedLeaveBalance || 0,
    };

    // ── Refund any prior auto-deduction if we're moving away from absence ──
    const oldToken = normalizeAttendanceStatus(record.status);
    const newToken = normalizeAttendanceStatus(status);
    const isAbsentTok = (t) => t === ATTENDANCE_STATUS.ABSENT || t === ATTENDANCE_STATUS.LOP || t === "AUTO_ADJUSTED";

    if (record.isAutoDeducted && record.leaveType && isAbsentTok(oldToken) && !isAbsentTok(newToken)) {
      const key = balanceKeyForType(record.leaveType);
      if (key) {
        const refundAmount = String(record.status || "").toUpperCase().includes("HALF") ? 0.5 : 1.0;
        employee[key] = (employee[key] || 0) + refundAmount;
        logger.info(`[ManualEditRefund] emp=${employee.employeeId} date=${normalizedDate} refunded ${refundAmount} ${record.leaveType}, new bal=${employee[key]}`);
      }
      record.isAutoDeducted = false;
      record.autoLeaveProcessed = false;
      record.leaveType = null;
      record.lopApplied = 0;
      record.isPaid = true;
    }

    // ── Apply the edit ────────────────────────────────────────────────────
    record.checkIn = checkIn || "--";
    record.checkInUTC = checkInUTC;
    record.checkOut = checkOut || "--";
    record.checkOutActual = checkOut || "--";
    record.checkOutActualUTC = checkOutUTC;
    record.checkOutEffective = checkOut || "--";
    record.checkOutEffectiveUTC = checkOutUTC;
    record.checkOutUTC = checkOutUTC;
    record.workingHours = workingHours;
    record.status = status;

    const _existingSanitized = sanitizeAttendanceType(record.attendanceType);
    if (_existingSanitized === ATTENDANCE_TYPE.UNKNOWN) {
      record.attendanceType = sanitizeAttendanceType(record.locationType) !== ATTENDANCE_TYPE.UNKNOWN
        ? sanitizeAttendanceType(record.locationType)
        : ATTENDANCE_TYPE.OFFICE;
    }

    record.isManualEdit = true;
    record.editedBy = req.user?._id;
    record.editReason = editReason;
    record.revision_reason = editReason;
    record.revised_by = req.user?._id;
    record.revised_at = new Date();

    if (record.processedForEL && record.employee) {
      record.employee.monthlyWorkingDays = revertMonthlyWorkingDays(record.employee, record);
    }

    // If the new status is ABSENT, run the auto-deduction (CL→SL→EL→LOP).
    if (newToken === ATTENDANCE_STATUS.ABSENT) {
      // LOP records have autoLeaveProcessed=true but isAutoDeducted=false (no balance was consumed).
      // The idempotency guard inside applyAutoLeaveDeduction would block re-running, leaving
      // isPaid=false and lopApplied=1.0 on the record even after this edit.
      // Clear the flag so the deduction engine runs fresh against the current balance.
      if (!record.isAutoDeducted) {
        record.autoLeaveProcessed = false;
        record.lopApplied = 0;
        record.isPaid = true; // optimistic; applyAutoLeaveDeduction will set the real value
      }
      await applyAutoLeaveDeduction(record.employee, record.date, record);
    }

    if (record.employee) {
      const workingDaysResult = updateMonthlyWorkingDays(record.employee, record);
      record.employee.monthlyWorkingDays = workingDaysResult.monthlyWorkingDays;
      record.processedForEL = true;
      record.elWorkingDaysApplied = workingDaysResult.appliedContribution;
      await record.employee.save();
    }

    await record.save();

    // ── Leave-balance sync for working-status override of an approved leave ──
    // When HR marks a leave day as Present/Late/WFH, that date is now excluded
    // from "used" leave in getEmployeeLeaveBalanceSummary (manualOverrideDates set).
    // Sync the stored balance fields so the dashboard leave card reflects the
    // refund immediately without waiting for the next nightly cron.
    const isWorkingOverride =
      newToken === ATTENDANCE_STATUS.PRESENT ||
      newToken === ATTENDANCE_STATUS.LATE  ||
      newToken === ATTENDANCE_STATUS.WFH;
    if (isWorkingOverride) {
      try {
        const { syncStoredLeaveBalances } = await import("../services/leaveBalanceSummaryService.js");
        await syncStoredLeaveBalances(employee._id, new Date());
      } catch (syncErr) {
        logger.error(`[LeaveOverrideSync] Balance sync failed for emp=${employee.employeeId}:`, syncErr);
      }
    }

    // ── Write audit log ───────────────────────────────────────────────────
    const after = snapshotAttendance(record);
    const balancesAfter = {
      CL: employee.casualLeaveBalance || 0,
      SL: employee.sickLeaveBalance || 0,
      EL: employee.earnedLeaveBalance || 0,
    };
    const deltas = {
      lopDelta: (after.lopApplied || 0) - (before.lopApplied || 0),
      casualLeaveDelta: balancesAfter.CL - balancesBefore.CL,
      sickLeaveDelta:   balancesAfter.SL - balancesBefore.SL,
      earnedLeaveDelta: balancesAfter.EL - balancesBefore.EL,
      payrollImpactAmount: preview.payroll.impactAmount,
      payrollLocked: preview.payroll.locked,
      payrollAdjustmentQueued: false, // wired up in Stage 2
    };

    try {
      await AttendanceAuditLog.create({
        employeeId: employee._id,
        attendanceId: record._id,
        date: normalizedDate,
        oldStatus: before.status,
        newStatus: after.status,
        action: "MANUAL_EDIT",
        leaveTypeUsed: after.leaveType || null,
        leaveAmount: Math.abs(deltas.casualLeaveDelta + deltas.sickLeaveDelta + deltas.earnedLeaveDelta) || null,
        previousBalance: balancesBefore.CL + balancesBefore.SL + balancesBefore.EL,
        updatedBalance: balancesAfter.CL + balancesAfter.SL + balancesAfter.EL,
        payrollImpact: deltas.lopDelta > 0 ? "UNPAID" : (deltas.lopDelta < 0 ? "PAID" : "NO_CHANGE"),
        reason: editReason,
        processedBy: req.user?._id,
        editedByRole: req.user?.role,
        ipAddress: (req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "").toString().split(",")[0].trim(),
        before,
        after,
        deltas,
        previewShown: preview,
        metadata: {
          balancesBefore,
          balancesAfter,
        }
      });
    } catch (auditErr) {
      // Audit log failure must NOT block the response — log loudly and continue.
      logger.error("AttendanceAuditLog write failed (edit was applied):", auditErr);
    }

    // ── Payroll auto-refresh ──────────────────────────────────────────────────
    // If the LOP count changed (day went paid→LOP or LOP→paid) and a payslip
    // snapshot already exists for this month AND it is not yet finalized,
    // recalculate it so the payslip reflects the attendance correction immediately.
    // This runs non-blocking: audit log + response are already done at this point.
    // A failed recalculation logs loudly but never rolls back the attendance edit.
    let payrollRefreshed = false;
    if (deltas.lopDelta !== 0) {
      try {
        const [attYear, attMonth] = normalizedDate.split("-").map(Number);
        const SalaryMonthly = (await import("../models/SalaryMonthly.js")).default;
        const existingPayroll = await SalaryMonthly.findOne({
          employeeId: employee._id,
          month: attMonth,
          year: attYear,
        });

        if (existingPayroll && !existingPayroll.isFinalized) {
          const { calculateMonthlyPayroll } = await import("../services/payrollCalculationService.js");
          const newCalc = await calculateMonthlyPayroll(
            employee._id.toString(),
            attMonth,
            attYear,
            {
              incentive: existingPayroll.incentive || 0,
              extraDeduction: existingPayroll.extraDeduction || 0,
            },
            true // allowOverride bypasses the isFinalized guard inside calculation service
          );

          // Use updateOne to bypass the isLocked pre-save hook on SalaryMonthly.
          await SalaryMonthly.updateOne(
            { employeeId: employee._id, month: attMonth, year: attYear },
            {
              $set: {
                lopDays:           newCalc.lopDays,
                lopDeduction:      newCalc.lopDeduction,
                lopAmount:         newCalc.lopDeduction,
                deductionAmount:   newCalc.lopDeduction,
                totalDeductions:   newCalc.totalDeductions,
                totalEarnings:     newCalc.totalEarnings,
                netSalary:         newCalc.netSalary,
                earnedSalary:      newCalc.earnedSalary,
                paidDays:          newCalc.paidDays,
                payableDays:       newCalc.payableDays,
                presentDays:       newCalc.presentDays,
                paidLeaveDays:     newCalc.paidLeaveDays,
                absentDays:        newCalc.absentDays,
                unpaidLeaveDays:   newCalc.unpaidLeaveDays,
                attendanceBreakdown: newCalc.attendanceBreakdown,
              },
            }
          );
          payrollRefreshed = true;
          logger.info(
            `[PayrollAutoRefresh] emp=${employee.employeeId} ${attMonth}/${attYear} ` +
            `lopDelta=${deltas.lopDelta} → lopDays=${newCalc.lopDays} netSalary=${newCalc.netSalary}`
          );
        }
      } catch (payrollErr) {
        logger.error(
          `[PayrollAutoRefresh] Failed for emp=${employee.employeeId} date=${normalizedDate}:`,
          payrollErr
        );
      }
    }

    return res.json({
      success: true,
      record: record.toObject(),
      deltas,
      auditLogged: true,
      payrollRefreshed,
    });
  } catch (error) {
    logger.error("Update Attendance Error:", error);
    res.status(500).json({ message: error.message });
  }
};

// -----------------------------------------------------------------------------
// GET /api/attendance/summary - Daily aggregate count
// -----------------------------------------------------------------------------
export const getAttendanceSummary = async (req, res) => {
  try {
    const today = getTodayIST();
    let matchQuery = { date: today };

    if (req.user.role === "manager") {
      const teamEmployees = await Employee.find({
        managerId: req.user._id,
        isDeleted: { $ne: true },
        status: "APPROVED"
      }).select("_id");
      const employeeIds = teamEmployees.map(emp => emp._id);
      matchQuery.employee = { $in: employeeIds };
    }

    const stats = await Attendance.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]);

    const summary = {
      Present: 0,
      Absent: 0,
      Late: 0,
      Leave: 0,
      WFH: 0
    };

    stats.forEach((s) => {
      const normalized = normalizeAttendanceStatus(s._id);
      if (normalized === ATTENDANCE_STATUS.PRESENT) {
        summary.Present += s.count;
      } else if (normalized === ATTENDANCE_STATUS.LATE) {
        summary.Present += s.count;
        summary.Late += s.count;
      } else if (normalized === ATTENDANCE_STATUS.WFH) {
        summary.Present += s.count;
        summary.WFH += s.count;
      } else if (normalized === ATTENDANCE_STATUS.APPROVED_LEAVE || normalized === ATTENDANCE_STATUS.HALF_DAY) {
        summary.Leave += s.count;
      } else if (normalized === ATTENDANCE_STATUS.ABSENT || normalized === ATTENDANCE_STATUS.LOP) {
        summary.Absent += s.count;
      }
    });

    res.json(summary);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// -----------------------------------------------------------------------------
// GET /api/attendance/summary/:employeeId - Individual summary for dashboard card
// -----------------------------------------------------------------------------
export const getAttendanceSummaryAPI = async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { month: monthStr, year: yearStr } = req.query;
    const today = new Date();
    const month = monthStr ? parseInt(monthStr) : today.getMonth() + 1;
    const year = yearStr ? parseInt(yearStr) : today.getFullYear();
    const summary = await getStandardizedAttendanceSummary(employeeId, month, year);
    const canonical = await calculateCanonicalMonthlyBreakdown(employeeId, month, year);
    res.json({
      success: true,
      ...summary,
      workingDays: canonical.countedDays,
      workedDays: canonical.countedDays,
      totalWorkingDays: canonical.countedDays,
      monthTotalWorkingDays: canonical.totalWorkingDays
    });
  } catch (error) {
    logger.error("Error in getAttendanceSummaryAPI:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// -----------------------------------------------------------------------------
// GET /api/attendance/:employeeId - History calendar & grid for individual
// -----------------------------------------------------------------------------
export const getEmployeeAttendance = async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { month: monthStr } = req.query; // YYYY-MM

    if (req.user?.role === "employee") {
      const self = await Employee.findOne({ userId: req.user._id });
      if (!self || self._id.toString() !== employeeId) {
        return res.status(403).json({
          success: false,
          message: "Access denied: you can only view your own attendance.",
        });
      }
    }

    let year, month;
    if (monthStr) {
      [year, month] = monthStr.split("-").map(Number);
    } else {
      const today = new Date();
      year = today.getFullYear();
      month = today.getMonth() + 1;
    }

    const result = await calculateEmployeeMonthlySummary(employeeId, month, year);
    const canonical = await calculateCanonicalMonthlyBreakdown(employeeId, month, year);

    if (result.summary) {
      result.summary.workingDays = canonical.countedDays;
      result.summary.workedDays = canonical.countedDays;
      result.summary.monthTotalWorkingDays = canonical.totalWorkingDays;
      result.summary.totalWorkingDays = canonical.totalWorkingDays;
    }

    res.json({
      success: true,
      employee: result.employee,
      summary: result.summary,
      leaveBalance: result.leaveBalance,
      holidays: result.holidays,
      attendance: result.attendance
    });
  } catch (error) {
    logger.error("Error in getEmployeeAttendance:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// -----------------------------------------------------------------------------
// GET /api/attendance/summary/organization - Org monthly summary
// -----------------------------------------------------------------------------
export const getOrganizationAttendanceSummary = async (req, res) => {
  try {
    const { month, year, managerId, date } = req.query;
    const now = new Date();
    const selectedMonth = (month && !isNaN(month)) ? parseInt(month) : now.getMonth() + 1;
    const selectedYear = (year && !isNaN(year)) ? parseInt(year) : now.getFullYear();

    try {
      validateNotFuture(selectedMonth, selectedYear);
    } catch (e) {
      return res.status(400).json({ success: false, message: e.message });
    }

    let queryManagerId = null;
    const isAdministrative = ["superadmin", "hr", "admin"].includes(req.user.role);

    if (req.user.role === "manager") {
      queryManagerId = req.user._id;
    } else if (isAdministrative) {
      queryManagerId = (managerId && mongoose.Types.ObjectId.isValid(managerId)) ? managerId : null;
    } else if (req.user.role === "employee") {
      const currentEmployee = await Employee.findOne({ userId: req.user._id });
      const reportsCount = currentEmployee ? await Employee.countDocuments({ reportingManagerId: currentEmployee._id }) : 0;
      const isRM = currentEmployee?.isReportingManager || reportsCount > 0;

      if (!isRM) {
        return res.status(403).json({ success: false, message: "Unauthorized: Access restricted to managers." });
      }
      queryManagerId = req.user._id;
    }

    const summary = await getOrgAttendanceSummary(selectedMonth, selectedYear, queryManagerId, date);
    res.json({ success: true, data: summary });
  } catch (error) {
    logger.error("Error in getOrganizationAttendanceSummary:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// -----------------------------------------------------------------------------
// PUT /api/attendance/late-reason/:id - Submit late reason
// -----------------------------------------------------------------------------
export const updateLateReason = async (req, res) => {
  try {
    const { id } = req.params;
    const { lateReason } = req.body;

    if (!lateReason || lateReason.trim().length < 10) {
      return res.status(400).json({ success: false, message: "Reason must be at least 10 characters long" });
    }

    const record = await Attendance.findById(id);
    if (!record) {
      return res.status(404).json({ success: false, message: "Attendance record not found" });
    }

    const employee = await Employee.findOne({ userId: req.user._id });
    if (!employee || record.employee.toString() !== employee._id.toString()) {
      return res.status(403).json({ success: false, message: "Unauthorized: You can only update your own late reason" });
    }

    record.lateReason = lateReason.trim();
    await record.save();

    res.json({ success: true, message: "Late reason updated successfully", attendance: record });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// -----------------------------------------------------------------------------
// GET /api/attendance/details - Paginated detailed records list
// -----------------------------------------------------------------------------
export const getAttendanceDetails = async (req, res) => {
  try {
    const { month, year, status, search, department, page = 1, limit = 20 } = req.query;
    const m = parseInt(month);
    const y = parseInt(year);
    const p = parseInt(page);
    const l = parseInt(limit);

    if (!month || !year || !status) {
      return res.status(400).json({ success: false, message: "Month, year and status are required." });
    }

    const skip = (p - 1) * l;

    let employeeQuery = { isDeleted: false, status: "APPROVED" };

    const currentEmployee = await Employee.findOne({ userId: req.user._id });
    const reportsCount = currentEmployee ? await Employee.countDocuments({ reportingManagerId: currentEmployee._id }) : 0;
    const isRM = currentEmployee?.isReportingManager || reportsCount > 0;
    const isManager = req.user.role === "manager";
    const isAdministrative = ["superadmin", "hr", "admin"].includes(req.user.role);

    if (isManager || (req.user.role === "employee" && isRM)) {
      const orConditions = [{ managerId: req.user._id }];
      if (currentEmployee) {
        orConditions.push({ reportingManagerId: currentEmployee._id });
      }
      employeeQuery.$or = orConditions;
    } else if (!isAdministrative) {
      return res.status(403).json({ success: false, message: "Unauthorized access" });
    }
    if (department && department !== "all") {
      employeeQuery.department = department;
    }

    const employees = await Employee.find(employeeQuery)
      .populate("department", "dep_name")
      .populate("userId", "email profileImage name");

    let filteredEmployees = employees;
    if (search) {
      const s = search.toLowerCase();
      filteredEmployees = employees.filter(e =>
        e.name?.toLowerCase().includes(s) ||
        e.userId?.email?.toLowerCase().includes(s) ||
        e.employeeId?.toLowerCase().includes(s)
      );
    }

    let instances = [];
    const todayStr = getTodayIST();

    for (const emp of filteredEmployees) {
      try {
        const empSummary = await calculateEmployeeMonthlySummary(emp._id, m, y);
        
        empSummary.attendance.forEach(resolvedDay => {
          if (resolvedDay.date > todayStr) return;
          if (resolvedDay.status === ATTENDANCE_STATUS.HOLIDAY || resolvedDay.status === ATTENDANCE_STATUS.WEEK_OFF) return;
          if (emp.joiningDate && dayjs(resolvedDay.date).isBefore(dayjs(emp.joiningDate), 'day')) return;

          const statusLower = status.toLowerCase();
          let include = false;
          if (statusLower === "present" && (
            resolvedDay.status === ATTENDANCE_STATUS.PRESENT ||
            resolvedDay.status === ATTENDANCE_STATUS.LATE ||
            resolvedDay.status === ATTENDANCE_STATUS.WFH ||
            resolvedDay.status === ATTENDANCE_STATUS.HALF_DAY
          )) include = true;
          else if (statusLower === "late" && resolvedDay.status === ATTENDANCE_STATUS.LATE) include = true;
          else if (statusLower === "absent" && (resolvedDay.status === ATTENDANCE_STATUS.ABSENT || resolvedDay.status === ATTENDANCE_STATUS.LOP)) include = true;
          else if (statusLower === "leave" && resolvedDay.status === ATTENDANCE_STATUS.APPROVED_LEAVE) include = true;

          if (include) {
            instances.push({
              employee: {
                _id: emp._id,
                name: emp.name,
                email: emp.userId?.email || "--",
                employeeId: emp.employeeId,
                profileImage: emp.userId?.profileImage || emp.image,
                department: emp.department?.dep_name || "--"
              },
              date: resolvedDay.date,
              checkIn: resolvedDay.checkIn,
              checkOut: resolvedDay.checkOut,
              workingHours: resolvedDay.workingHours,
              status: resolvedDay.status,
              location: resolvedDay.location || "--",
              lateReason: resolvedDay.lateReason || ""
            });
          }
        });
      } catch (err) {
        logger.error(`Error in getAttendanceDetails for employee ${emp._id}:`, err);
      }
    }

    instances.sort((a, b) => b.date.localeCompare(a.date));
    const totalCount = instances.length;
    const paginatedRecords = instances.slice(skip, skip + l);

    res.json({ success: true, data: paginatedRecords, total: totalCount });
  } catch (error) {
    logger.error("Error in getAttendanceDetails:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// -----------------------------------------------------------------------------
// GET /api/attendance/details/summary - Aggregated status summary per employee
// -----------------------------------------------------------------------------
export const getAttendanceDetailsSummary = async (req, res) => {
  try {
    const { month, year, status, search, department, page = 1, limit = 20 } = req.query;
    const m = parseInt(month);
    const y = parseInt(year);
    const p = parseInt(page);
    const l = parseInt(limit);

    if (!month || !year || !status) {
      return res.status(400).json({ success: false, message: "Month, year and status are required." });
    }

    const skip = (p - 1) * l;

    let employeeQuery = { isDeleted: { $ne: true }, status: "APPROVED" };

    const currentEmployee = await Employee.findOne({ userId: req.user._id });
    const reportsCount = currentEmployee ? await Employee.countDocuments({ reportingManagerId: currentEmployee._id }) : 0;
    const isRM = currentEmployee?.isReportingManager || reportsCount > 0;
    const isManager = req.user.role === "manager";
    const isAdministrative = ["superadmin", "hr", "admin"].includes(req.user.role);

    if (isManager || (req.user.role === "employee" && isRM)) {
      const orConditions = [{ managerId: req.user._id }];
      if (currentEmployee) {
        orConditions.push({ reportingManagerId: currentEmployee._id });
      }
      employeeQuery.$or = orConditions;
    } else if (!isAdministrative) {
      return res.status(403).json({ success: false, message: "Unauthorized access" });
    }
    if (department && department !== "all") {
      employeeQuery.department = department;
    }

    const employees = await Employee.find(employeeQuery)
      .populate("department", "dep_name")
      .populate("userId", "email profileImage name");

    let filteredEmployees = employees;
    if (search) {
      const s = search.toLowerCase();
      filteredEmployees = employees.filter(e =>
        e.name?.toLowerCase().includes(s) ||
        e.userId?.email?.toLowerCase().includes(s) ||
        e.employeeId?.toLowerCase().includes(s)
      );
    }

    const summaryData = [];
    for (const emp of filteredEmployees) {
      try {
        const empSummary = await calculateEmployeeMonthlySummary(emp._id, m, y);
        summaryData.push({
          employee: {
            _id: emp._id,
            name: emp.name,
            email: emp.userId?.email || "--",
            employeeId: emp.employeeId,
            profileImage: emp.userId?.profileImage || emp.image,
            department: emp.department?.dep_name || "--"
          },
          presentDays: empSummary.summary.present,
          absentDays: empSummary.summary.absent,
          leaveDays: empSummary.summary.leave,
          lateMarks: empSummary.summary.late
        });
      } catch (err) {
        logger.error(`Error in getAttendanceDetailsSummary for employee ${emp._id}:`, err);
      }
    }

    let finalResults = summaryData.filter(res => {
      if (status === "present") return res.presentDays > 0;
      if (status === "late") return res.lateMarks > 0;
      if (status === "absent") return res.absentDays > 0;
      if (status === "leave") return res.leaveDays > 0;
      return true;
    });

    finalResults.sort((a, b) => {
      if (status === "present") return b.presentDays - a.presentDays;
      if (status === "late") return b.lateMarks - a.lateMarks;
      if (status === "absent") return b.absentDays - a.absentDays;
      if (status === "leave") return b.leaveDays - a.leaveDays;
      return 0;
    });

    const totalCount = finalResults.length;
    const paginatedRecords = finalResults.slice(skip, skip + l);

    res.json({ success: true, data: paginatedRecords, total: totalCount });
  } catch (error) {
    logger.error("Error in getAttendanceDetailsSummary:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// -----------------------------------------------------------------------------
// GET /api/attendance/late-reasons - Late reasons query
// -----------------------------------------------------------------------------
export const getLateReasons = async (req, res) => {
  try {
    const { employeeId, month, year } = req.query;

    const isAdministrative = ["superadmin", "hr", "admin"].includes(req.user.role);
    if (!isAdministrative) {
      const currentEmployee = await Employee.findOne({ userId: req.user._id });
      const reportsCount = currentEmployee ? await Employee.countDocuments({ reportingManagerId: currentEmployee._id }) : 0;
      const isRM = currentEmployee?.isReportingManager || reportsCount > 0;
      const isManager = req.user.role === "manager";

      if (isManager || isRM) {
        const targetEmployee = await Employee.findById(employeeId);
        const isDirectReport = targetEmployee?.managerId?.toString() === req.user._id.toString();
        const isReportingReport = currentEmployee && targetEmployee?.reportingManagerId?.toString() === currentEmployee._id.toString();
        
        if (!isDirectReport && !isReportingReport) {
           return res.status(403).json({ success: false, message: "Unauthorized: You can only view late reasons for your team members." });
        }
      } else {
        return res.status(403).json({ success: false, message: "Unauthorized access" });
      }
    }

    if (!employeeId || !month || !year) {
      return res.status(400).json({ success: false, message: "Employee ID, month and year are required." });
    }

    const m = parseInt(month);
    const y = parseInt(year);
    const monthStr = `${y}-${String(m).padStart(2, "0")}`;

    const records = await Attendance.find({
      employee: employeeId,
      date: { $regex: new RegExp(`^${monthStr}`) },
      status: "Late"
    }).sort({ date: 1 });

    const formattedData = records.map(r => ({
      date: r.date,
      checkIn: r.checkIn,
      reason: r.lateReason || "No reason provided"
    }));

    res.json({ success: true, data: formattedData });
  } catch (error) {
    logger.error("Error in getLateReasons:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// -----------------------------------------------------------------------------
// POST /api/attendance/re-resolve-absences
// Re-runs the CL→SL→EL→LOP priority chain against past LOP records that were
// processed when the stored balance was stale (zero) even though leave was
// actually available.  Safe to run multiple times — the idempotency flag is
// cleared and re-set per record.  Skips payroll-locked months and manual edits.
//
// Body params (all optional):
//   employeeId {string}  – restrict to one employee
//   month      {number}  – restrict to a specific month (1-12), requires year
//   year       {number}  – restrict to a specific year
//   dryRun     {boolean} – report what WOULD change without writing anything
// -----------------------------------------------------------------------------
export const reResolveAbsences = async (req, res) => {
  try {
    const { employeeId, month, year, dryRun = false } = req.body;

    // Build the query for system-generated LOP records (not manual HR edits,
    // not records where leave was already consumed).
    const query = {
      isPaid: false,
      isAutoDeducted: { $ne: true },
      isManualEdit: { $ne: true },
    };

    if (employeeId && mongoose.Types.ObjectId.isValid(employeeId)) {
      query.employee = new mongoose.Types.ObjectId(employeeId);
    }

    if (year && month) {
      const monthStr = `${year}-${String(month).padStart(2, "0")}`;
      query.date = { $regex: new RegExp(`^${monthStr}`) };
    } else if (year) {
      query.date = { $regex: new RegExp(`^${year}-`) };
    }

    const lopRecords = await Attendance.find(query).sort({ date: 1 });

    const results = {
      total: lopRecords.length,
      processed: 0,
      resolvedToPaid: 0,
      stillLOP: 0,
      skippedPayrollLocked: 0,
      skippedNoEmployee: 0,
      errors: [],
    };

    for (const record of lopRecords) {
      try {
        // Skip payroll-locked months — cannot change financials retroactively.
        const [recYear, recMonth] = record.date.split("-").map(Number);
        const locked = await isPayrollLocked(record.employee, recMonth, recYear);
        if (locked) {
          results.skippedPayrollLocked++;
          continue;
        }

        const employee = await Employee.findById(record.employee).populate("department");
        if (!employee) {
          results.skippedNoEmployee++;
          continue;
        }

        if (dryRun) {
          // Import here to avoid top-level circular dep risk
          const { getEmployeeLeaveBalanceSummary } = await import("../services/leaveBalanceSummaryService.js");
          const computed = await getEmployeeLeaveBalanceSummary(employee._id.toString());
          const hasBalance = computed.casual.remaining >= 1 ||
                             computed.sick.remaining   >= 1 ||
                             computed.earned.remaining >= 1;
          results.processed++;
          if (hasBalance) results.resolvedToPaid++;
          else results.stillLOP++;
          continue;
        }

        // Clear the idempotency flag so applyAutoLeaveDeduction runs fresh.
        record.autoLeaveProcessed = false;

        // applyAutoLeaveDeduction now reads the canonical computed balance (Bug 3 fix).
        const deductionResult = await applyAutoLeaveDeduction(employee, record.date, record);

        // Persist the updated record — this must happen before the next iteration
        // so the next getEmployeeLeaveBalanceSummary call sees the correct used count.
        await record.save();

        results.processed++;
        if (deductionResult.isPaid) {
          results.resolvedToPaid++;
          logger.info(
            `[ReResolve] emp=${employee.employeeId} date=${record.date} → PAID (${deductionResult.leaveType})`
          );
        } else {
          results.stillLOP++;
        }
      } catch (err) {
        logger.error(`[ReResolve] Error on ${record.date} emp=${record.employee}:`, err);
        results.errors.push({
          date: record.date,
          employeeId: record.employee,
          error: err.message,
        });
      }
    }

    return res.json({ success: true, dryRun: !!dryRun, results });
  } catch (error) {
    logger.error("reResolveAbsences error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
