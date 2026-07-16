import logger from "../utils/logger.js";
import mongoose from "mongoose";
import {
  validateWorkReportFields,
  submitWorkReport,
  getEmployeeReports,
  checkPendingReport,
} from "../services/workReportService.js";
import WorkReport from "../models/WorkReport.js";
import Employee from "../models/Employee.js";
import { getTodayIST } from "../utils/attendanceHelpers.js";
import dayjs from "dayjs";

// ---------------------------------------------------------------------------
// GET /api/work-report/pending  (employee)
// ---------------------------------------------------------------------------
export const checkPendingReportHandler = async (req, res) => {
  try {
    const employee = await Employee.findOne({ userId: req.user._id });
    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee profile not found." });
    }
    const pendingCheck = await checkPendingReport(employee._id);
    return res.json({ success: true, ...pendingCheck });
  } catch (err) {
    logger.error("[WorkReport] checkPendingReportHandler error:", err.message);
    return res.status(500).json({ success: false, message: "Internal server error." });
  }
};

// ---------------------------------------------------------------------------
// POST /api/work-report/submit  (employee)
// ---------------------------------------------------------------------------
export const submitWorkReportHandler = async (req, res) => {
  try {
    const { tasksCompleted, pendingTasks = "", tomorrowPlan, workStatus, date } = req.body;

    // Backend validation
    const validationError = validateWorkReportFields({ tasksCompleted, tomorrowPlan, workStatus });
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    const report = await submitWorkReport(req.user._id, {
      tasksCompleted,
      pendingTasks,
      tomorrowPlan,
      workStatus,
      date,
    });

    return res.status(201).json({
      success: true,
      reportId: report._id,
      message: "Work report submitted.",
    });
  } catch (err) {
    if (err.statusCode === 404) {
      return res.status(404).json({ success: false, message: err.message });
    }
    if (err.statusCode === 409) {
      return res.status(409).json({
        success: false,
        message: err.message,
        reportId: err.reportId,
      });
    }
    logger.error("[WorkReport] submitWorkReportHandler error:", err.message);
    return res.status(500).json({ success: false, message: "Internal server error." });
  }
};

// ---------------------------------------------------------------------------
// GET /api/work-report/my-reports  (employee — own records)
// ---------------------------------------------------------------------------
export const getMyReports = async (req, res) => {
  try {
    const { month } = req.query; // "YYYY-MM" optional
    const reports = await getEmployeeReports(req.user._id, month || null);
    return res.json({ success: true, reports });
  } catch (err) {
    if (err.statusCode === 404) {
      return res.status(404).json({ success: false, message: err.message });
    }
    logger.error("[WorkReport] getMyReports error:", err.message);
    return res.status(500).json({ success: false, message: "Internal server error." });
  }
};

// ---------------------------------------------------------------------------
// GET /api/work-report/team  (manager / reporting manager)
// ---------------------------------------------------------------------------
export const getTeamReports = async (req, res) => {
  try {
    logger.info(`[WorkReport] getTeamReports handler triggered by user=${req.user._id} role=${req.user.role}`);
    const currentEmployee = await Employee.findOne({ userId: req.user._id });
    if (!currentEmployee) {
      logger.warn(`[WorkReport] getTeamReports failed: Employee profile not found for user=${req.user._id}`);
      return res.status(404).json({ success: false, message: "Employee profile not found." });
    }

    const { date, month, employeeId } = req.query;
    logger.info(`[WorkReport] getTeamReports inputs: date=${date || "none"}, month=${month || "none"}, employeeId=${employeeId || "none"}`);

    // Find all employees reporting to this manager (either via managerId or reportingManagerId)
    const orConditions = [{ managerId: req.user._id }];
    if (currentEmployee) {
      orConditions.push({ reportingManagerId: currentEmployee._id });
    }
    const teamEmployees = await Employee.find({
      $or: orConditions,
      isDeleted: { $ne: true },
      status: { $in: ["APPROVED", null, undefined] }
    }).select("_id");

    const teamEmployeeIds = teamEmployees.map(emp => emp._id);
    logger.info(`[WorkReport] getTeamReports resolved teamEmployeeIds count=${teamEmployeeIds.length}`);

    const query = { employee: { $in: teamEmployeeIds } };

    if (date) {
      query.reportDate = date;
    } else if (month) {
      const start = `${month}-01`;
      const end = dayjs(start).endOf("month").format("YYYY-MM-DD");
      query.reportDate = { $gte: start, $lte: end };
    }

    if (employeeId) {
      query.employeeId = employeeId;
    }

    logger.info(`[WorkReport] getTeamReports query built: ${JSON.stringify(query)}`);

    const reports = await WorkReport.find(query).sort({ reportDate: -1 }).limit(200);
    logger.info(`[WorkReport] getTeamReports query results count=${reports.length}`);

    return res.json({ success: true, reports });
  } catch (err) {
    logger.error("[WorkReport] getTeamReports error:", err.message);
    return res.status(500).json({ success: false, message: "Internal server error." });
  }
};

// ---------------------------------------------------------------------------
// GET /api/work-report/employees  (hr, superadmin) — one row per employee
// ---------------------------------------------------------------------------
export const getEmployeeReportSummary = async (req, res) => {
  try {
    const { search } = req.query;
    let { month } = req.query;
    if (!month) {
      month = dayjs().format("YYYY-MM");
    }

    const matchStage = {};
    const start = `${month}-01`;
    const end = dayjs(start).endOf("month").format("YYYY-MM-DD");
    matchStage.reportDate = { $gte: start, $lte: end };

    const pipeline = [
      { $match: matchStage },
      {
        $group: {
          _id: "$employee",
          totalReports: { $sum: 1 },
          latestReportDate: { $max: "$reportDate" },
          latestWorkStatus: { $last: "$workStatus" },
          latestSummary: { $last: "$tasksCompleted" },
        },
      },
      {
        $lookup: {
          from: "employees",
          localField: "_id",
          foreignField: "_id",
          as: "empDetails",
        },
      },
      {
        $unwind: {
          path: "$empDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "empDetails.userId",
          foreignField: "_id",
          as: "userDetails",
        },
      },
      {
        $unwind: {
          path: "$userDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "departments",
          localField: "empDetails.department",
          foreignField: "_id",
          as: "deptDetails",
        },
      },
      {
        $unwind: {
          path: "$deptDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          _id: 1,
          employeeId: { $ifNull: ["$empDetails.employeeId", "—"] },
          employeeName: { $ifNull: ["$userDetails.name", "$empDetails.name"] },
          departmentName: { $ifNull: ["$deptDetails.dep_name", "—"] },
          designation: { $ifNull: ["$empDetails.designation", "—"] },
          totalReports: 1,
          latestReportDate: 1,
          latestWorkStatus: 1,
          latestSummary: 1,
        },
      },
      { $sort: { employeeName: 1 } },
    ];

    let employees = await WorkReport.aggregate(pipeline);

    if (search) {
      const q = search.toLowerCase();
      employees = employees.filter(
        (e) =>
          e.employeeName?.toLowerCase().includes(q) ||
          e.employeeId?.toLowerCase().includes(q) ||
          e.departmentName?.toLowerCase().includes(q)
      );
    }

    return res.json({ success: true, employees });
  } catch (err) {
    logger.error("[WorkReport] getEmployeeReportSummary error:", err.message);
    return res.status(500).json({ success: false, message: "Internal server error." });
  }
};

// ---------------------------------------------------------------------------
// GET /api/work-report/employee/:employeeId  (hr, superadmin) — one employee's reports
// ---------------------------------------------------------------------------
export const getReportsByEmployee = async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { page = 1, limit = 20, month } = req.query;

    const isObjectId = mongoose.Types.ObjectId.isValid(employeeId);
    const employeeQuery = isObjectId ? { _id: employeeId } : { employeeId };
    const empDoc = await Employee.findOne(employeeQuery).populate("department");
    if (!empDoc) {
      return res.status(404).json({ success: false, message: "Employee profile not found." });
    }

    const query = { employee: empDoc._id };
    if (month) {
      const start = `${month}-01`;
      const end = dayjs(start).endOf("month").format("YYYY-MM-DD");
      query.reportDate = { $gte: start, $lte: end };
    }

    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

    const [reports, total] = await Promise.all([
      WorkReport.find(query)
        .sort({ reportDate: -1 })
        .skip(skip)
        .limit(parseInt(limit, 10)),
      WorkReport.countDocuments(query),
    ]);

    const employeeInfo = {
      employeeId: empDoc.employeeId,
      employeeName: empDoc.name,
      departmentName: empDoc.department?.dep_name || "",
      designation: empDoc.designation || "",
    };

    return res.json({
      success: true,
      employeeInfo,
      reports,
      total,
      page: parseInt(page, 10),
      pages: Math.ceil(total / parseInt(limit, 10)),
    });
  } catch (err) {
    logger.error("[WorkReport] getReportsByEmployee error:", err.message);
    return res.status(500).json({ success: false, message: "Internal server error." });
  }
};

// ---------------------------------------------------------------------------
// GET /api/work-report/team-employees  (manager, employee) — one row per team member
// ---------------------------------------------------------------------------
export const getTeamEmployeeSummary = async (req, res) => {
  try {
    const currentEmployee = await Employee.findOne({ userId: req.user._id });
    if (!currentEmployee) {
      return res.status(404).json({ success: false, message: "Employee profile not found." });
    }

    const orConditions = [{ managerId: req.user._id }];
    orConditions.push({ reportingManagerId: currentEmployee._id });
    const teamEmployees = await Employee.find({
      $or: orConditions,
      isDeleted: { $ne: true },
      status: { $in: ["APPROVED", null, undefined] },
    }).select("_id");
    const teamEmployeeIds = teamEmployees.map((e) => e._id);

    const { search } = req.query;
    let { month } = req.query;
    if (!month) {
      month = dayjs().format("YYYY-MM");
    }

    const matchQuery = { employee: { $in: teamEmployeeIds } };
    const start = `${month}-01`;
    const end = dayjs(start).endOf("month").format("YYYY-MM-DD");
    matchQuery.reportDate = { $gte: start, $lte: end };

    const pipeline = [
      { $match: matchQuery },
      {
        $group: {
          _id: "$employee",
          totalReports: { $sum: 1 },
          latestReportDate: { $max: "$reportDate" },
        },
      },
      {
        $lookup: {
          from: "employees",
          localField: "_id",
          foreignField: "_id",
          as: "empDetails",
        },
      },
      {
        $unwind: {
          path: "$empDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "empDetails.userId",
          foreignField: "_id",
          as: "userDetails",
        },
      },
      {
        $unwind: {
          path: "$userDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "departments",
          localField: "empDetails.department",
          foreignField: "_id",
          as: "deptDetails",
        },
      },
      {
        $unwind: {
          path: "$deptDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          _id: 1,
          employeeId: { $ifNull: ["$empDetails.employeeId", "—"] },
          employeeName: { $ifNull: ["$userDetails.name", "$empDetails.name"] },
          departmentName: { $ifNull: ["$deptDetails.dep_name", "—"] },
          designation: { $ifNull: ["$empDetails.designation", "—"] },
          totalReports: 1,
          latestReportDate: 1,
        },
      },
      { $sort: { employeeName: 1 } },
    ];

    let employees = await WorkReport.aggregate(pipeline);

    if (search) {
      const q = search.toLowerCase();
      employees = employees.filter(
        (e) =>
          e.employeeName?.toLowerCase().includes(q) ||
          e.employeeId?.toLowerCase().includes(q) ||
          e.departmentName?.toLowerCase().includes(q)
      );
    }

    return res.json({ success: true, employees });
  } catch (err) {
    logger.error("[WorkReport] getTeamEmployeeSummary error:", err.message);
    return res.status(500).json({ success: false, message: "Internal server error." });
  }
};

// ---------------------------------------------------------------------------
// GET /api/work-report/team-employee/:employeeId  (manager, employee) — one team member's reports
// ---------------------------------------------------------------------------
export const getTeamReportsByEmployee = async (req, res) => {
  try {
    const currentEmployee = await Employee.findOne({ userId: req.user._id });
    if (!currentEmployee) {
      return res.status(404).json({ success: false, message: "Employee profile not found." });
    }

    const { employeeId } = req.params;
    const { page = 1, limit = 15, month } = req.query;

    // Verify requested employee is in this user's team
    const orConditions = [{ managerId: req.user._id }];
    orConditions.push({ reportingManagerId: currentEmployee._id });
    
    const isObjectId = mongoose.Types.ObjectId.isValid(employeeId);
    const employeeQuery = isObjectId ? { _id: employeeId } : { employeeId };
    const teamMember = await Employee.findOne({
      ...employeeQuery,
      $or: orConditions,
      isDeleted: { $ne: true },
    }).populate("department");
    if (!teamMember) {
      return res.status(403).json({ success: false, message: "Access denied: employee not in your team." });
    }

    const query = { employee: teamMember._id };
    if (month) {
      const start = `${month}-01`;
      const end = dayjs(start).endOf("month").format("YYYY-MM-DD");
      query.reportDate = { $gte: start, $lte: end };
    }

    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const [reports, total] = await Promise.all([
      WorkReport.find(query).sort({ reportDate: -1 }).skip(skip).limit(parseInt(limit, 10)),
      WorkReport.countDocuments(query),
    ]);

    const employeeInfo = {
      employeeId: teamMember.employeeId,
      employeeName: teamMember.name || `${teamMember.firstName || ""} ${teamMember.lastName || ""}`.trim(),
      departmentName: teamMember.department?.dep_name || "",
      designation: teamMember.designation || "",
    };

    return res.json({
      success: true,
      employeeInfo,
      reports,
      total,
      page: parseInt(page, 10),
      pages: Math.ceil(total / parseInt(limit, 10)),
    });
  } catch (err) {
    logger.error("[WorkReport] getTeamReportsByEmployee error:", err.message);
    return res.status(500).json({ success: false, message: "Internal server error." });
  }
};

// ---------------------------------------------------------------------------
// GET /api/work-report/all  (hr, superadmin)
// ---------------------------------------------------------------------------
export const getAllReports = async (req, res) => {
  try {
    const { date, month, employeeId, departmentId, workStatus, page = 1 } = req.query;
    const PAGE_SIZE = 50;
    const query = {};

    if (date) query.reportDate = date;
    else if (month) {
      const start = `${month}-01`;
      const end = dayjs(start).endOf("month").format("YYYY-MM-DD");
      query.reportDate = { $gte: start, $lte: end };
    }

    if (employeeId) query.employeeId = employeeId;
    if (departmentId) query.department = departmentId;
    if (workStatus) query.workStatus = workStatus;

    const skip = (parseInt(page, 10) - 1) * PAGE_SIZE;
    const [reports, total] = await Promise.all([
      WorkReport.find(query).sort({ reportDate: -1 }).skip(skip).limit(PAGE_SIZE),
      WorkReport.countDocuments(query),
    ]);

    return res.json({
      success: true,
      reports,
      total,
      page: parseInt(page, 10),
      pages: Math.ceil(total / PAGE_SIZE),
    });
  } catch (err) {
    logger.error("[WorkReport] getAllReports error:", err.message);
    return res.status(500).json({ success: false, message: "Internal server error." });
  }
};
