import logger from "../utils/logger.js";
import WorkReport from "../models/WorkReport.js";
import Employee from "../models/Employee.js";
import Attendance from "../models/attendance.js";
import { getTodayIST } from "../utils/attendanceHelpers.js";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";

dayjs.extend(utc);
dayjs.extend(timezone);

// Current accepted values for new submissions; legacy values (Completed, etc.) accepted for
// historical re-submissions but not listed here — the model enum covers backward compat.
const VALID_WORK_STATUSES = ["On Time", "Delay", "Ongoing"];
// Include legacy values so clients that somehow submit old statuses don't get rejected
const ALL_VALID_STATUSES = [...VALID_WORK_STATUSES, "Completed", "Partially Completed", "Pending", "On Hold"];

/**
 * Validate work report fields.
 * Returns null if valid, or an error message string.
 */
export const validateWorkReportFields = ({ tasksCompleted, tomorrowPlan, workStatus }) => {
  if (!tasksCompleted || tasksCompleted.trim().length < 20) {
    return "Today's Work Summary must be at least 20 characters.";
  }
  if (!tomorrowPlan || !tomorrowPlan.trim()) {
    return "Tomorrow's Plan is required.";
  }
  if (!workStatus || !ALL_VALID_STATUSES.includes(workStatus)) {
    return `Work Status must be one of: ${VALID_WORK_STATUSES.join(", ")}.`;
  }
  return null;
};

/**
 * Submit a work report for an employee.
 * Returns { success, report } or throws.
 */
export const submitWorkReport = async (userId, { tasksCompleted, pendingTasks = "", tomorrowPlan, workStatus, date }) => {
  const employee = await Employee.findOne({ userId }).populate("department");
  if (!employee) throw Object.assign(new Error("Employee profile not found."), { statusCode: 404 });

  const reportDate = date || getTodayIST();

  // Duplicate guard
  const existing = await WorkReport.findOne({ employee: employee._id, reportDate });
  if (existing) {
    const err = Object.assign(
      new Error("Work report already submitted for today."),
      { statusCode: 409, reportId: existing._id }
    );
    throw err;
  }

  // Fetch attendance for linkage
  const attendance = await Attendance.findOne({ employee: employee._id, date: reportDate });

  const isPastReport = reportDate < getTodayIST();

  const report = await WorkReport.create({
    employee: employee._id,
    employeeId: employee.employeeId,
    employeeName: employee.name,
    department: employee.department?._id || null,
    departmentName: employee.department?.dep_name || "",
    designation: employee.designation || "",
    reportDate,
    checkInDate: reportDate,
    tasksCompleted: tasksCompleted.trim(),
    pendingTasks: (pendingTasks || "").trim(),
    tomorrowPlan: tomorrowPlan.trim(),
    workStatus,
    attendanceId: attendance?._id || null,
    checkInTime: attendance?.checkIn || "--",
    checkOutTime: attendance?.checkOut || "--",
    reportingManagerId: employee.reportingManagerId || null,
    checkoutCompleted: isPastReport || (attendance ? (attendance.checkOut && attendance.checkOut !== "--") : false),
  });

  logger.info(`[WorkReport] Submitted by emp=${employee.employeeId} date=${reportDate} reportId=${report._id}`);
  return report;
};

/**
 * Mark a work report's checkout as completed after attendance checkout succeeds.
 * Silently logs if not found — non-fatal.
 */
export const syncWorkReportCheckout = async (employeeId, reportDate, checkOutTime) => {
  try {
    const result = await WorkReport.findOneAndUpdate(
      { employee: employeeId, reportDate },
      { $set: { checkoutCompleted: true, checkOutTime: checkOutTime || "--" } },
      { new: true }
    );
    if (result) {
      logger.info(`[WorkReport] checkoutCompleted=true for emp=${employeeId} date=${reportDate}`);
    }
  } catch (err) {
    logger.error(`[WorkReport] syncWorkReportCheckout failed: ${err.message}`);
  }
};

/**
 * Get own reports for an employee with optional month filter.
 * month: "YYYY-MM" string (optional)
 */
export const getEmployeeReports = async (userId, month) => {
  const employee = await Employee.findOne({ userId });
  if (!employee) throw Object.assign(new Error("Employee profile not found."), { statusCode: 404 });

  const query = { employee: employee._id };

  if (month) {
    const start = `${month}-01`;
    const end = dayjs(start).endOf("month").format("YYYY-MM-DD");
    query.reportDate = { $gte: start, $lte: end };
  }

  const reports = await WorkReport.find(query).sort({ reportDate: -1 }).limit(100);
  return reports;
};

/**
 * Check whether a work report exists for an employee on a given date.
 * Used by the checkout gate in the attendance controller.
 */
export const hasWorkReportForDate = async (employeeMongoId, dateStr) => {
  const report = await WorkReport.findOne({ employee: employeeMongoId, reportDate: dateStr });
  return !!report;
};

/**
 * Check whether a work report is missing for the previous working day.
 * Returns { hasPendingReport: boolean, pendingDate: string | null }
 */
export const checkPendingReport = async (employeeMongoId) => {
  const todayStr = getTodayIST();
  
  // Find the most recent active checked-in day before today
  const lastAttendance = await Attendance.findOne({
    employee: employeeMongoId,
    date: { $lt: todayStr },
    checkIn: { $ne: "--" }
  }).sort({ date: -1 });

  if (!lastAttendance) {
    return { hasPendingReport: false, pendingDate: null };
  }

  const reportExists = await WorkReport.findOne({
    employee: employeeMongoId,
    reportDate: lastAttendance.date
  });

  if (!reportExists) {
    return { hasPendingReport: true, pendingDate: lastAttendance.date };
  }

  return { hasPendingReport: false, pendingDate: null };
};
