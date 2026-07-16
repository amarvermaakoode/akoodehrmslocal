import logger from "../utils/logger.js";

import Performance from "../models/Performance.js";
import Attendance from "../models/attendance.js";
import Employee from "../models/Employee.js";
import { validateNotFuture } from "../utils/dateValidator.js";

const ATTENDANCE_STATUS = {
    PRESENT: "PRESENT", LATE: "LATE", WFH: "WFH", HALF_DAY: "HALF_DAY",
    APPROVED_LEAVE: "APPROVED_LEAVE", ABSENT: "ABSENT", LOP: "LOP",
    HOLIDAY: "HOLIDAY", WEEK_OFF: "WEEK_OFF", UNKNOWN: "UNKNOWN",
};
const normalizeAttendanceStatus = (raw) => {
    if (!raw) return ATTENDANCE_STATUS.UNKNOWN;
    const s = String(raw).toUpperCase().trim();
    if (s === "PRESENT" || s === "ON TIME" || s === "ONTIME") return ATTENDANCE_STATUS.PRESENT;
    if (s === "LATE") return ATTENDANCE_STATUS.LATE;
    if (s === "WFH") return ATTENDANCE_STATUS.WFH;
    if (s === "HALF_DAY" || s === "HALF DAY") return ATTENDANCE_STATUS.HALF_DAY;
    if (s === "APPROVED_LEAVE" || s === "ON LEAVE" || s === "LEAVE") return ATTENDANCE_STATUS.APPROVED_LEAVE;
    if (s === "LOP" || s === "ABSENT (LOP)") return ATTENDANCE_STATUS.LOP;
    if (s === "ABSENT") return ATTENDANCE_STATUS.ABSENT;
    if (s === "HOLIDAY") return ATTENDANCE_STATUS.HOLIDAY;
    if (s === "WEEK_OFF" || s === "WEEKEND_OFF") return ATTENDANCE_STATUS.WEEK_OFF;
    return ATTENDANCE_STATUS.UNKNOWN;
};
const isWorkingStatus = (s) => s === ATTENDANCE_STATUS.PRESENT || s === ATTENDANCE_STATUS.LATE || s === ATTENDANCE_STATUS.WFH;
const isApprovedLeaveStatus = (s) => s === ATTENDANCE_STATUS.APPROVED_LEAVE || s === ATTENDANCE_STATUS.HALF_DAY;
const isAbsentStatus = (s) => s === ATTENDANCE_STATUS.ABSENT || s === ATTENDANCE_STATUS.LOP;

// Statuses that are locked and cannot be edited by managers
const LOCKED_STATUSES = ["Submitted", "Published", "Final"];
// Statuses visible to employees
const EMPLOYEE_VISIBLE_STATUSES = ["Published", "Final"];
// HR role check helper
const isHRAdmin = (role) => ["hr", "superadmin", "admin"].includes(role);

const getPerformance = async (req, res) => {
  const { employeeId } = req.params;
  const { month, year } = req.query;

  try {
    let emp = await Employee.findById(employeeId);
    if (!emp) {
      emp = await Employee.findOne({ userId: employeeId });
    }

    if (!emp) {
      return res.status(404).json({ success: false, message: "Employee record not found" });
    }

    const reviewerEmployee = await Employee.findOne({ userId: req.user._id });
    const reportsCount = reviewerEmployee ? await Employee.countDocuments({ reportingManagerId: reviewerEmployee._id }) : 0;
    const isRM = req.user.role === "employee" && (reviewerEmployee?.isReportingManager || reportsCount > 0);

    // Regular employees can only access their own record and only see Published reviews
    if (req.user.role === "employee" && !isRM) {
      if (!reviewerEmployee || emp._id.toString() !== reviewerEmployee._id.toString()) {
        return res.status(403).json({ success: false, message: "Access denied: You can only view your own performance" });
      }
    }

    // Managers and RMs can only view their direct reports
    if (req.user.role === "manager" || isRM) {
      const isDirectReport = emp.managerId?.toString() === req.user._id.toString();
      const isRMReport = reviewerEmployee && emp.reportingManagerId?.toString() === reviewerEmployee._id.toString();

      if (!isDirectReport && !isRMReport) {
        return res.status(403).json({ success: false, message: "Access denied: Employee not in your team" });
      }
    }
    // HR/admin can view all statuses

    // Regular employees only see Published reviews through this endpoint too
    const query = {
      employee: emp._id,
      month: parseInt(month),
      year: parseInt(year),
    };
    if (req.user.role === "employee" && !isRM) {
      query.status = { $in: EMPLOYEE_VISIBLE_STATUSES };
    }

    const performance = await Performance.findOne(query)
      .populate("reviewedBy", "name")
      .populate("submittedBy", "name")
      .populate("publishedBy", "name")
      .populate("employee", "name employeeId");

    if (!performance) {
      return res.status(200).json({
        success: true,
        data: null,
        message: "No performance record found for this period."
      });
    }

    return res.status(200).json({
      success: true,
      data: performance
    });
  } catch (error) {
    logger.error("Get Performance Error:", error);
    return res.status(500).json({ success: false, message: "Error fetching performance record" });
  }
};

const getSystemMetrics = async (req, res) => {
  const { employeeId } = req.params;
  const { month, year } = req.query;

  try {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = `${year}-${String(month).padStart(2, '0')}-31`;

    const attendanceRecords = await Attendance.find({
      employee: employeeId,
      date: { $gte: startDate, $lte: endDate }
    });

    const stats = {
      present: 0,
      absent: 0,
      late: 0,
      leave: 0,
      total: attendanceRecords.length
    };

    attendanceRecords.forEach(rec => {
      const normalized = normalizeAttendanceStatus(rec.status);

      if (normalized === ATTENDANCE_STATUS.PRESENT) {
        stats.present++;
      } else if (normalized === ATTENDANCE_STATUS.LATE) {
        stats.present++;
        stats.late++;
      } else if (normalized === ATTENDANCE_STATUS.WFH) {
        stats.present++;
      } else if (isAbsentStatus(normalized)) {
        stats.absent++;
      } else if (isApprovedLeaveStatus(normalized)) {
        stats.leave++;
      }
    });

    const attendanceConsistency = stats.total > 0 ? ((stats.present) / (stats.total - stats.leave)) * 100 : 0;
    const punctuality = stats.present > 0 ? ((stats.present - stats.late) / stats.present) * 100 : 0;

    return res.status(200).json({
      success: true,
      metrics: {
        attendanceConsistency: Math.round(attendanceConsistency),
        punctuality: Math.round(punctuality),
        attendanceStats: {
          present: stats.present,
          absent: stats.absent,
          late: stats.late,
          leave: stats.leave
        }
      }
    });
  } catch (error) {
    logger.error("Get System Metrics Error:", error);
    return res.status(500).json({ success: false, message: "Error deriving system metrics" });
  }
};

// Manager saves/updates a Draft or Returned review
// Status is always forced to "Draft" — submit/publish are separate actions
const savePerformanceReview = async (req, res) => {
  const { employeeId } = req.params;
  const {
    month,
    year,
    workQuality,
    communicationBehavior,
    remarks,
    strengths,
    areasOfImprovement,
    systemMetrics
  } = req.body;

  try {
    // HR cannot create performance reviews — they use hrEditReview for submitted ones
    if (isHRAdmin(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Access denied: Performance reviews are created by Managers. Use the HR edit endpoint for submitted reviews."
      });
    }

    const reviewerEmployee = await Employee.findOne({ userId: req.user._id });
    const reportsCount = reviewerEmployee ? await Employee.countDocuments({ reportingManagerId: reviewerEmployee._id }) : 0;
    const isRM = req.user.role === "employee" && (reviewerEmployee?.isReportingManager || reportsCount > 0);

    if (req.user.role === "manager" || isRM) {
      const employee = await Employee.findById(employeeId);
      if (!employee) {
        return res.status(404).json({ success: false, message: "Employee not found" });
      }

      const isDirectReport = employee.managerId?.toString() === req.user._id.toString();
      const isRMReport = reviewerEmployee && employee.reportingManagerId?.toString() === reviewerEmployee._id.toString();

      if (!isDirectReport && !isRMReport) {
        return res.status(403).json({
          success: false,
          message: "Access denied: You can only manage performance for your assigned team members"
        });
      }
    }

    try {
      validateNotFuture(month, year);
    } catch (e) {
      return res.status(400).json({ success: false, message: e.message });
    }

    // Check if existing review is in a locked state
    const existing = await Performance.findOne({ employee: employeeId, month, year });
    if (existing && LOCKED_STATUSES.includes(existing.status)) {
      return res.status(403).json({
        success: false,
        message: `Cannot edit a review with status "${existing.status}". Only Draft and Returned reviews can be edited.`
      });
    }

    const qualityScore = (workQuality / 5) * 100;
    const commScore = (communicationBehavior / 5) * 100;

    const overallScore = Math.round(
      (0.3 * systemMetrics.attendanceConsistency) +
      (0.2 * systemMetrics.punctuality) +
      (0.3 * qualityScore) +
      (0.2 * commScore)
    );

    const rating = Math.round((overallScore / 100) * 5 * 10) / 10;

    const performance = await Performance.findOneAndUpdate(
      { employee: employeeId, month, year },
      {
        employee: employeeId,
        month,
        year,
        attendanceConsistency: systemMetrics.attendanceConsistency,
        punctuality: systemMetrics.punctuality,
        attendanceStats: systemMetrics.attendanceStats,
        workQuality,
        communicationBehavior,
        remarks,
        strengths,
        areasOfImprovement,
        overallScore,
        rating,
        status: "Draft",
        reviewedBy: req.user._id,
        lastReviewed: new Date()
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return res.status(200).json({
      success: true,
      message: "Performance review saved as Draft",
      data: performance
    });
  } catch (error) {
    logger.error("Save Performance Review Error:", error);
    return res.status(500).json({ success: false, message: "Error saving performance review" });
  }
};

// Manager submits a Draft or Returned review to HR for approval
const submitForHRReview = async (req, res) => {
  const { employeeId } = req.params;
  const { month, year } = req.body;

  try {
    if (req.user.role !== "manager") {
      const reviewerEmployee = await Employee.findOne({ userId: req.user._id });
      const reportsCount = reviewerEmployee ? await Employee.countDocuments({ reportingManagerId: reviewerEmployee._id }) : 0;
      const isRM = req.user.role === "employee" && (reviewerEmployee?.isReportingManager || reportsCount > 0);
      if (!isRM) {
        return res.status(403).json({ success: false, message: "Access denied: Only Managers can submit reviews for HR approval" });
      }
    }

    const employee = await Employee.findById(employeeId);
    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }

    const isDirectReport = employee.managerId?.toString() === req.user._id.toString();
    const reviewerEmployee = await Employee.findOne({ userId: req.user._id });
    const isRMReport = reviewerEmployee && employee.reportingManagerId?.toString() === reviewerEmployee._id.toString();

    if (!isDirectReport && !isRMReport) {
      return res.status(403).json({ success: false, message: "Access denied: Employee not in your team" });
    }

    const performance = await Performance.findOne({ employee: employeeId, month: parseInt(month), year: parseInt(year) });

    if (!performance) {
      return res.status(404).json({ success: false, message: "Performance review not found. Please save a draft first." });
    }

    if (!["Draft", "Returned"].includes(performance.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot submit a review with status "${performance.status}". Only Draft or Returned reviews can be submitted.`
      });
    }

    performance.status = "Submitted";
    performance.submittedAt = new Date();
    performance.submittedBy = req.user._id;
    await performance.save();

    return res.status(200).json({
      success: true,
      message: "Performance review submitted to HR for approval",
      data: performance
    });
  } catch (error) {
    logger.error("Submit For HR Review Error:", error);
    return res.status(500).json({ success: false, message: "Error submitting performance review" });
  }
};

// HR/Admin edits a Submitted review before publishing
const hrEditReview = async (req, res) => {
  const { employeeId } = req.params;
  const { month, year, workQuality, communicationBehavior, remarks, strengths, areasOfImprovement } = req.body;

  try {
    if (!isHRAdmin(req.user.role)) {
      return res.status(403).json({ success: false, message: "Access denied: HR or Admin role required" });
    }

    const performance = await Performance.findOne({ employee: employeeId, month: parseInt(month), year: parseInt(year) });

    if (!performance) {
      return res.status(404).json({ success: false, message: "Performance review not found" });
    }

    if (performance.status !== "Submitted") {
      return res.status(400).json({ success: false, message: "Only Submitted reviews can be edited by HR" });
    }

    const qualityScore = (workQuality / 5) * 100;
    const commScore = (communicationBehavior / 5) * 100;
    const overallScore = Math.round(
      (0.3 * performance.attendanceConsistency) +
      (0.2 * performance.punctuality) +
      (0.3 * qualityScore) +
      (0.2 * commScore)
    );
    const rating = Math.round((overallScore / 100) * 5 * 10) / 10;

    performance.workQuality = workQuality;
    performance.communicationBehavior = communicationBehavior;
    performance.remarks = remarks;
    performance.strengths = strengths;
    performance.areasOfImprovement = areasOfImprovement;
    performance.overallScore = overallScore;
    performance.rating = rating;
    performance.reviewedBy = req.user._id;
    performance.lastReviewed = new Date();

    await performance.save();

    return res.status(200).json({ success: true, message: "Review updated successfully", data: performance });
  } catch (error) {
    logger.error("HR Edit Review Error:", error);
    return res.status(500).json({ success: false, message: "Error editing review" });
  }
};

// HR/Admin publishes a Submitted review — makes it visible to the employee
const hrPublishReview = async (req, res) => {
  const { employeeId } = req.params;
  const { month, year } = req.body;

  try {
    if (!isHRAdmin(req.user.role)) {
      return res.status(403).json({ success: false, message: "Access denied: HR or Admin role required" });
    }

    const performance = await Performance.findOne({ employee: employeeId, month: parseInt(month), year: parseInt(year) });

    if (!performance) {
      return res.status(404).json({ success: false, message: "Performance review not found" });
    }

    if (performance.status !== "Submitted") {
      return res.status(400).json({ success: false, message: "Only Submitted reviews can be published" });
    }

    performance.status = "Published";
    performance.publishedAt = new Date();
    performance.publishedBy = req.user._id;
    await performance.save();

    return res.status(200).json({ success: true, message: "Review published successfully. Employee can now view it.", data: performance });
  } catch (error) {
    logger.error("HR Publish Review Error:", error);
    return res.status(500).json({ success: false, message: "Error publishing review" });
  }
};

// HR/Admin returns a Submitted review to the Manager for corrections
const hrReturnReview = async (req, res) => {
  const { employeeId } = req.params;
  const { month, year, returnReason } = req.body;

  try {
    if (!isHRAdmin(req.user.role)) {
      return res.status(403).json({ success: false, message: "Access denied: HR or Admin role required" });
    }

    if (!returnReason || returnReason.trim().length < 5) {
      return res.status(400).json({ success: false, message: "A return reason is required (minimum 5 characters)" });
    }

    const performance = await Performance.findOne({ employee: employeeId, month: parseInt(month), year: parseInt(year) });

    if (!performance) {
      return res.status(404).json({ success: false, message: "Performance review not found" });
    }

    if (performance.status !== "Submitted") {
      return res.status(400).json({ success: false, message: "Only Submitted reviews can be returned" });
    }

    performance.returnHistory = performance.returnHistory || [];
    performance.returnHistory.push({
      returnedAt: new Date(),
      returnedBy: req.user._id,
      reason: returnReason.trim()
    });
    performance.returnReason = returnReason.trim();
    performance.status = "Returned";

    await performance.save();

    return res.status(200).json({ success: true, message: "Review returned to Manager for corrections", data: performance });
  } catch (error) {
    logger.error("HR Return Review Error:", error);
    return res.status(500).json({ success: false, message: "Error returning review" });
  }
};

// HR/Admin gets all Submitted reviews awaiting approval
const getHRReviewQueue = async (req, res) => {
  try {
    if (!isHRAdmin(req.user.role)) {
      return res.status(403).json({ success: false, message: "Access denied: HR or Admin role required" });
    }

    const performances = await Performance.find({ status: "Submitted" })
      .populate("reviewedBy", "name email")
      .populate("submittedBy", "name email")
      .populate("employee", "name employeeId")
      .sort({ submittedAt: -1 });

    return res.status(200).json({
      success: true,
      data: performances,
      count: performances.length
    });
  } catch (error) {
    logger.error("Get HR Review Queue Error:", error);
    return res.status(500).json({ success: false, message: "Error fetching review queue" });
  }
};

const getAllPerformanceForEmployee = async (req, res) => {
  const { employeeId } = req.params;

  try {
    const reviewerEmployee = await Employee.findOne({ userId: req.user._id });
    const reportsCount = reviewerEmployee ? await Employee.countDocuments({ reportingManagerId: reviewerEmployee._id }) : 0;
    const isRM = req.user.role === "employee" && (reviewerEmployee?.isReportingManager || reportsCount > 0);

    if (req.user.role === "manager" || isRM) {
      const employee = await Employee.findById(employeeId);
      if (!employee) {
        return res.status(404).json({ success: false, message: "Employee not found" });
      }

      const isDirectReport = employee.managerId?.toString() === req.user._id.toString();
      const isRMReport = reviewerEmployee && employee.reportingManagerId?.toString() === reviewerEmployee._id.toString();

      if (!isDirectReport && !isRMReport) {
        return res.status(403).json({ success: false, message: "Access denied: Employee not in your team" });
      }
    }

    const performances = await Performance.find({ employee: employeeId })
      .populate("reviewedBy", "name email")
      .populate("submittedBy", "name email")
      .populate("publishedBy", "name email")
      .populate("employee", "name employeeId")
      .sort({ year: -1, month: -1 });

    return res.status(200).json({
      success: true,
      data: performances
    });
  } catch (error) {
    logger.error("Get All Performance Error:", error);
    return res.status(500).json({ success: false, message: "Error fetching performance records" });
  }
};

const getTeamPerformance = async (req, res) => {
  const { month, year, employeeId } = req.query;
  try {
    const reviewerEmployee = await Employee.findOne({ userId: req.user._id });
    const reportsCount = reviewerEmployee ? await Employee.countDocuments({ reportingManagerId: reviewerEmployee._id }) : 0;
    const isRM = req.user.role === "employee" && (reviewerEmployee?.isReportingManager || reportsCount > 0);

    if (req.user.role !== "manager" && !isRM && !isHRAdmin(req.user.role)) {
      return res.status(403).json({ success: false, message: "Access denied: Managerial privileges required" });
    }

    const isManagerialRole = isHRAdmin(req.user.role);

    let teamIds = [];
    if (!isManagerialRole) {
      const orConditions = [{ managerId: req.user._id }];
      if (reviewerEmployee) {
        orConditions.push({ reportingManagerId: reviewerEmployee._id });
      }
      const teamEmployees = await Employee.find({ $or: orConditions }).select("_id");
      teamIds = teamEmployees.map(emp => emp._id);
    } else {
      const allEmployees = await Employee.find({ isDeleted: { $ne: true } }).select("_id");
      teamIds = allEmployees.map(emp => emp._id);
    }

    const filter = {
      employee: { $in: teamIds }
    };

    if (month) filter.month = parseInt(month);
    if (year) filter.year = parseInt(year);
    if (employeeId) {
      if (!teamIds.some(id => id.toString() === employeeId)) {
        return res.status(403).json({ success: false, message: "Access denied: Employee not in your team" });
      }
      filter.employee = employeeId;
    }

    const performances = await Performance.find(filter)
      .populate("reviewedBy", "name")
      .populate("submittedBy", "name")
      .populate("publishedBy", "name")
      .populate("employee", "name employeeId")
      .sort({ year: -1, month: -1 });

    const reviewCount = performances.length;
    const averageOverallScore = reviewCount > 0
      ? Number(
        (
          performances.reduce((sum, p) => sum + (p.overallScore || 0), 0) /
          reviewCount
        ).toFixed(1)
      )
      : null;

    return res.status(200).json({
      success: true,
      data: performances,
      summary: {
        month: month ? parseInt(month) : null,
        year: year ? parseInt(year) : null,
        reviewCount,
        averageOverallScore,
        hasData: reviewCount > 0
      }
    });
  } catch (error) {
    logger.error("Get Team Performance Error:", error);
    return res.status(500).json({ success: false, message: "Error fetching team performance records" });
  }
};

// Employees only see Published reviews
const getMyPerformance = async (req, res) => {
  const { month, year } = req.query;
  const userId = req.user._id;

  try {
    const emp = await Employee.findOne({ userId });
    if (!emp) {
      return res.status(404).json({ success: false, message: "Employee record not found" });
    }

    const performance = await Performance.findOne({
      employee: emp._id,
      month: parseInt(month),
      year: parseInt(year),
      status: { $in: EMPLOYEE_VISIBLE_STATUSES },
    })
      .populate("reviewedBy", "name")
      .populate("publishedBy", "name")
      .populate("employee", "name employeeId");

    if (!performance) {
      return res.status(200).json({
        success: true,
        data: null,
        message: "No published performance review found for this period."
      });
    }

    return res.status(200).json({
      success: true,
      data: performance
    });
  } catch (error) {
    logger.error("Get My Performance Error:", error);
    return res.status(500).json({ success: false, message: "Error fetching performance record" });
  }
};

// Employees only see Published reviews
const getMyPerformanceHistory = async (req, res) => {
  const userId = req.user._id;

  try {
    const emp = await Employee.findOne({ userId });
    if (!emp) {
      return res.status(404).json({ success: false, message: "Employee record not found" });
    }

    const performances = await Performance.find({
      employee: emp._id,
      status: { $in: EMPLOYEE_VISIBLE_STATUSES },
    })
      .populate("reviewedBy", "name email")
      .populate("publishedBy", "name email")
      .populate("employee", "name employeeId")
      .sort({ year: -1, month: -1 });

    return res.status(200).json({
      success: true,
      data: performances
    });
  } catch (error) {
    logger.error("Get My Performance History Error:", error);
    return res.status(500).json({ success: false, message: "Error fetching performance history" });
  }
};

// Reporting Manager adds a secondary review note
const addReportingManagerReview = async (req, res) => {
  const { employeeId } = req.params;
  const { month, year, rating, comment } = req.body;

  try {
    const reviewerEmployee = await Employee.findOne({ userId: req.user._id });
    const reportsCount = reviewerEmployee ? await Employee.countDocuments({ reportingManagerId: reviewerEmployee._id }) : 0;
    const isRM = req.user.role === "employee" && (reviewerEmployee?.isReportingManager || reportsCount > 0);

    if (req.user.role !== "manager" && !isRM) {
      return res.status(403).json({ success: false, message: "Access denied: Managerial privileges required" });
    }
    if (!reviewerEmployee) {
      return res.status(404).json({ success: false, message: "Reviewer employee record not found" });
    }

    const targetEmployee = await Employee.findById(employeeId);
    if (!targetEmployee) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }

    if (!targetEmployee.reportingManagerId || targetEmployee.reportingManagerId.toString() !== reviewerEmployee._id.toString()) {
      return res.status(403).json({ success: false, message: "Access denied: You are not this employee's Reporting Manager" });
    }

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, message: "Rating must be between 1 and 5" });
    }

    const performance = await Performance.findOneAndUpdate(
      { employee: employeeId, month: parseInt(month), year: parseInt(year) },
      {
        $setOnInsert: { employee: employeeId, month: parseInt(month), year: parseInt(year) },
        $push: {
          reportingManagerReviews: {
            reviewerId: reviewerEmployee._id,
            rating: parseFloat(rating),
            comment: comment || "",
            reviewedAt: new Date()
          }
        }
      },
      { upsert: true, new: true }
    );

    return res.status(200).json({ success: true, message: "Reporting Manager review submitted successfully", data: performance });
  } catch (error) {
    logger.error("Add RM Review Error:", error);
    return res.status(500).json({ success: false, message: "Error submitting Reporting Manager review" });
  }
};

export {
  getPerformance,
  getSystemMetrics,
  savePerformanceReview,
  submitForHRReview,
  hrEditReview,
  hrPublishReview,
  hrReturnReview,
  getHRReviewQueue,
  getAllPerformanceForEmployee,
  getTeamPerformance,
  getMyPerformance,
  getMyPerformanceHistory,
  addReportingManagerReview
};
