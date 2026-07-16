import logger from "../utils/logger.js";
import Employee from "../models/Employee.js";
import Leave from "../models/Leave.js";
import User from "../models/User.js";
import HolidayCalendar from "../models/HolidayCalendar.js";
import { processLeaveApproval, processLeaveRollback } from "../services/leaveApprovalService.js";
import { sendEmail, sendActionNotificationEmail } from "../lib/emailService.js";
import { timeRequestEmailHtml, actionNotificationEmailHtml, getLeaveConfirmationEmailHtml } from "../lib/emailTemplates.js";
import { validateLeaveDates } from "../utils/dateValidator.js";
import { notifyUser, notifyRole } from "../lib/socketService.js";
import { isHoliday, isWeeklyOff, getLeavePolicy, getDatesBetween, calculateSandwichDays } from "../services/sandwichRuleService.js";

/**
 * Calculates pending leave notification count for a user or role.
 */
const getPendingCountForUserOrRole = async (target, isRole = false) => {
  try {
    if (isRole) {
      if (target === "hr" || target === "superadmin") {
        return await Leave.countDocuments({ hrStatus: "pending", isFinalized: false });
      }
      return 0;
    }

    // Target is userId
    const user = await User.findById(target);
    if (!user) return 0;

    if (user.role === "hr" || user.role === "superadmin") {
      return await Leave.countDocuments({ hrStatus: "pending", isFinalized: false });
    }

    // Manager role or general employee
    const managerEmployee = await Employee.findOne({ userId: target });
    const query = {
      isFinalized: false,
      managerStatus: "pending"
    };

    if (managerEmployee) {
      const orConditions = [{ managerId: target }];
      if (managerEmployee.isReportingManager) {
        orConditions.push({ reportingManagerId: managerEmployee._id });
      }
      query.$or = orConditions;
    } else {
      query.managerId = target;
    }

    return await Leave.countDocuments(query);
  } catch (err) {
    logger.error("Error calculating pending count for target:", target, err);
    return 0;
  }
};

/**
 * Triggers socket notifications for all interested stakeholders on leave changes.
 */
const triggerLeaveUpdateNotifications = async (leave, actorId, messageText, actionType) => {
  try {
    const hrCount = await getPendingCountForUserOrRole('hr', true);
    // 1. Notify HR role
    notifyRole('hr', { 
      type: 'LEAVE_STATUS_UPDATED', 
      message: messageText, 
      actorId: actorId ? actorId.toString() : null,
      leaveId: leave._id ? leave._id.toString() : null,
      actionType,
      pendingCount: hrCount
    });

    const superadminCount = await getPendingCountForUserOrRole('superadmin', true);
    // 2. Notify SuperAdmin role
    notifyRole('superadmin', { 
      type: 'LEAVE_STATUS_UPDATED', 
      message: messageText, 
      actorId: actorId ? actorId.toString() : null,
      leaveId: leave._id ? leave._id.toString() : null,
      actionType,
      pendingCount: superadminCount
    });

    // 3. Notify the Employee who requested
    let employeeUserId = null;
    if (leave.employeeId) {
      if (leave.employeeId.userId) {
        employeeUserId = leave.employeeId.userId._id || leave.employeeId.userId;
      } else {
        const emp = await Employee.findById(leave.employeeId).select('userId');
        if (emp) {
          employeeUserId = emp.userId;
        }
      }
    }
    if (employeeUserId) {
      const empCount = await getPendingCountForUserOrRole(employeeUserId, false);
      notifyUser(employeeUserId, {
        type: 'LEAVE_STATUS_UPDATED',
        message: messageText,
        actorId: actorId ? actorId.toString() : null,
        leaveId: leave._id ? leave._id.toString() : null,
        actionType,
        pendingCount: empCount
      });
    }

    // 4. Notify Direct Manager
    if (leave.managerId) {
      const managerCount = await getPendingCountForUserOrRole(leave.managerId, false);
      notifyUser(leave.managerId, {
        type: 'LEAVE_STATUS_UPDATED',
        message: messageText,
        actorId: actorId ? actorId.toString() : null,
        leaveId: leave._id ? leave._id.toString() : null,
        actionType,
        pendingCount: managerCount
      });
    }

    // 5. Notify Reporting Manager
    if (leave.reportingManagerId) {
      const rmEmp = await Employee.findById(leave.reportingManagerId).select('userId');
      if (rmEmp && rmEmp.userId) {
        const rmCount = await getPendingCountForUserOrRole(rmEmp.userId, false);
        notifyUser(rmEmp.userId, {
          type: 'LEAVE_STATUS_UPDATED',
          message: messageText,
          actorId: actorId ? actorId.toString() : null,
          leaveId: leave._id ? leave._id.toString() : null,
          actionType,
          pendingCount: rmCount
        });
      }
    }
  } catch (err) {
    logger.error("Error triggering leave update notifications:", err);
  }
};

/**
 * addLeave - Standard submission for Employee, HR, or SuperAdmin roles.
 */
const addLeave = async (req, res) => {
  try {
    const { userId, leaveType, requestType, leaveCategory, halfDaySession, startDate, endDate, reason } = req.body;

    try {
      validateLeaveDates(startDate, endDate);
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }

    const employee = await Employee.findOne({ userId });
    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }

    // 🚨 Overlap, Holiday, and Week-off Validation
    const sandwichResult = await calculateSandwichDays(startDate, endDate);
    if (sandwichResult.totalDeductionDays === 0) {
      return res.status(400).json({ 
        success: false, 
        message: "Selected dates only contain week-offs or holidays. No leave days will be deducted." 
      });
    }

    const overlappingLeave = await Leave.findOne({
      employeeId: employee._id,
      status: { $ne: "rejected" }, // Ignore rejected leaves
      $and: [
        { startDate: { $lte: endDate } },
        { endDate: { $gte: startDate } }
      ]
    });

    if (overlappingLeave) {
      const formatDate = (date) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
      return res.status(400).json({ 
        success: false, 
        message: `You already have a leave request for selected dates (${formatDate(overlappingLeave.startDate)} to ${formatDate(overlappingLeave.endDate)}).` 
      });
    }

    let isFinalized = false;

    // SuperAdmin requests are auto-approved and finalized immediately
    if (req.user.role === "superadmin") {
      isFinalized = true;
    }

    const requestedByRole = req.user.role.toUpperCase();
    const isManagerial = requestedByRole === "MANAGER" || requestedByRole === "HR" || requestedByRole === "SUPERADMIN";

    // Determine Approval Flow
    const approvalType = (requestedByRole === "HR") ? "ADMIN_ONLY" : "NORMAL";

    const newLeave = new Leave({
      employeeId: employee._id,
      managerId: employee.managerId,
      reportingManagerId: employee.reportingManagerId || null,
      leaveType,
      requestType: requestType || "LEAVE",

      // Approval Flow Logic
      approvalType,
      managerStatus: (approvalType === "ADMIN_ONLY") ? "N/A" : ((isFinalized || isManagerial) ? "approved" : "pending"),
      hrStatus: (approvalType === "ADMIN_ONLY") ? "N/A" : (isFinalized ? "approved" : "pending"),
      adminStatus: (approvalType === "ADMIN_ONLY") ? "pending" : "N/A",

      isFinalized,
      requestedByRole,
      handledByRole: (approvalType === "ADMIN_ONLY") ? "SUPER_ADMIN" : "HR",
      leaveCategory: leaveCategory || undefined,
      halfDaySession: halfDaySession || undefined,
      startDate,
      endDate,
      reason,
      statusHistory: [{
        status: isFinalized ? "approved" : "pending",
        changedBy: req.user._id,
        changedByRole: requestedByRole,
        action: "created",
        reason: "Initial submission",
        changedAt: new Date()
      }]
    });

    await newLeave.save();

    // If auto-approved (SuperAdmin), process deduction immediately
    if (isFinalized) {
      logger.info(`[LeaveFlow] Auto-approving SuperAdmin submission - processing deduction for LeaveID: ${newLeave._id}`);
      try {
        await processLeaveApproval(newLeave, employee._id);
      } catch (err) {
        logger.error(`[LeaveFlow] SuperAdmin auto-deduction failed for LeaveID: ${newLeave._id}:`, err);
      }
    }


    // Email Notification (Non-blocking and Deduplicated)
    try {
      const employeeName = employee.name || req.user.name || 'Employee';
      logger.info(`[LeaveFlow] Processing non-blocking email notifications for new request from ${employeeName} (LeaveID: ${newLeave._id})`);
      
      const emailHtml = timeRequestEmailHtml({
        employeeName,
        requestId: newLeave._id.toString(),
        requestType: newLeave.requestType,
        leaveCategory: newLeave.leaveCategory,
        halfDaySession: newLeave.halfDaySession,
        startDate: newLeave.startDate,
        endDate: newLeave.endDate,
        reason: newLeave.reason,
        submittedAt: new Date().toISOString(),
        submittedByRole: req.user.role,
      });

      // Collect recipient emails
      const recipients = new Set();

      // 1. HRs
      const hrs = await User.find({ role: 'hr' }).select('email');
      hrs.forEach(h => {
        if (h.email) recipients.add(h.email.trim().toLowerCase());
      });

      // 2. Direct Manager
      if (employee.managerId) {
        const mgr = await User.findById(employee.managerId).select('email');
        if (mgr?.email) {
          recipients.add(mgr.email.trim().toLowerCase());
        }
      }

      // 3. Reporting Manager (Dynamic)
      if (employee.reportingManagerId) {
        const rmEmp = await Employee.findById(employee.reportingManagerId).populate('userId', 'email');
        if (rmEmp?.userId?.email) {
          recipients.add(rmEmp.userId.email.trim().toLowerCase());
        }
      }

      // 4. Employee Confirmation Email
      const empUser = await User.findById(userId).select('email');
      const employeeEmail = empUser?.email || employee.personalEmail;

      const emailPromises = [];

      // Add manager/HR email promises
      recipients.forEach(email => {
        emailPromises.push(
          sendEmail({
            to: email,
            subject: `[HRMS] New Request from ${employeeName}`,
            html: emailHtml
          })
        );
      });

      // Add employee confirmation email promise
      if (employeeEmail) {
        const confirmationHtml = getLeaveConfirmationEmailHtml({
          employeeName,
          requestType: newLeave.requestType,
          leaveCategory: newLeave.leaveCategory,
          halfDaySession: newLeave.halfDaySession,
          startDate: newLeave.startDate,
          endDate: newLeave.endDate,
          reason: newLeave.reason,
          submittedAt: new Date().toISOString()
        });

        emailPromises.push(
          sendEmail({
            to: employeeEmail.trim(),
            subject: `[HRMS] Request Submitted: ${newLeave.requestType.replace('_', ' ')}`,
            html: confirmationHtml
          })
        );
      }

      // Dispatch emails asynchronously in parallel (non-blocking)
      Promise.all(emailPromises)
        .then(results => {
          logger.info(`[LeaveFlow] Async emails sent successfully for LeaveID: ${newLeave._id}. Total sent: ${results.filter(Boolean).length}`);
        })
        .catch(err => {
          logger.error(`[LeaveFlow] Async email dispatch error for LeaveID: ${newLeave._id}:`, err);
        });

      // Real-time socket notification update to all stakeholders
      await triggerLeaveUpdateNotifications(newLeave, req.user._id, `New request from ${employeeName}`, "CREATE");
      logger.info(`[LeaveFlow] Socket notifications triggered for LeaveID: ${newLeave._id}`);
    } catch (err) { 
      logger.error(`[LeaveFlow] Submission Notification Error for LeaveID: ${newLeave._id}:`, err); 
    }

    return res.status(201).json({ success: true, message: "Leave applied successfully", leave: newLeave });
  } catch (error) {
    logger.error("Add Leave Error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server Error" });
  }
};

/**
 * editLeave - Allows owners to modify pending, non-finalized requests.
 */
const editLeave = async (req, res) => {
  try {
    const { id } = req.params;
    const { leaveType, requestType, leaveCategory, halfDaySession, startDate, endDate, reason } = req.body;

    const leave = await Leave.findById(id);
    if (!leave) return res.status(404).json({ success: false, message: "Request not found" });
    if (leave.isFinalized) return res.status(400).json({ success: false, message: "Finalized requests cannot be edited." });

    const employee = await Employee.findOne({ userId: req.user._id });
    if (!employee || leave.employeeId.toString() !== employee._id.toString()) {
      return res.status(403).json({ success: false, message: "Access denied." });
    }

    if (startDate || endDate) validateLeaveDates(startDate || leave.startDate, endDate || leave.endDate);

    // 🚨 Overlap, Holiday, and Week-off Validation for Edit
    if (startDate || endDate) {
      const checkStart = startDate || leave.startDate;
      const checkEnd = endDate || leave.endDate;

      const sandwichResult = await calculateSandwichDays(checkStart, checkEnd);
      if (sandwichResult.totalDeductionDays === 0) {
        return res.status(400).json({ 
          success: false, 
          message: "Update failed: Selected dates only contain week-offs or holidays." 
        });
      }

      const overlappingLeave = await Leave.findOne({
        _id: { $ne: id },
        employeeId: leave.employeeId,
        status: { $ne: "rejected" },
        $and: [
          { startDate: { $lte: checkEnd } },
          { endDate: { $gte: checkStart } }
        ]
      });

      if (overlappingLeave) {
        const formatDate = (date) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
        return res.status(400).json({ 
          success: false, 
          message: `Update failed: The new dates overlap with an existing request (${formatDate(overlappingLeave.startDate)} to ${formatDate(overlappingLeave.endDate)}).` 
        });
      }
    }

    leave.requestType = requestType || leave.requestType;
    leave.leaveType = leaveType || leave.leaveType;
    leave.startDate = startDate || leave.startDate;
    leave.endDate = endDate || leave.endDate;
    leave.reason = reason || leave.reason;
    leave.leaveCategory = leave.requestType === "LEAVE" ? leaveCategory : undefined;
    leave.halfDaySession = leave.requestType === "HALF_DAY" ? halfDaySession : undefined;

    await leave.save();
    const employeeName = employee?.name || "An employee";
    await triggerLeaveUpdateNotifications(leave, req.user._id, `${employeeName} updated their request`, "EDIT");
    return res.status(200).json({ success: true, message: "Updated successfully", leave });
  } catch (error) {
    logger.error("Edit Leave Error:", error);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

/**
 * getLeaves - Organization-wide view for HR and SuperAdmin.
 */
const getLeaves = async (req, res) => {
  try {
    if (req.user.role !== "hr" && req.user.role !== "superadmin") {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    const { date, all } = req.query;
    const isSuperAdmin = req.user.role === "superadmin";

    // Default: Show only non-finalized requests (Sync with notifications)
    // If all=true, show everything (Sync with All/History tabs)
    let query = (all === "true" || isSuperAdmin) ? {} : { isFinalized: false };

    if (date) {
      const selectedDate = new Date(date);
      query.startDate = { $lte: selectedDate };
      query.endDate = { $gte: selectedDate };
    }

    const leaves = await Leave.find(query)
      .populate({
        path: "employeeId",
        select: "name employeeId department userId",
        populate: [
          { path: "department", select: "dep_name" },
          { path: "userId", select: "name profileImage" },
        ],
      })
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, leaves });
  } catch (error) {
    logger.error("Get Leaves Error:", error);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

/**
 * getLeavesByManager - Team view for Managers and Reporting Managers.
 */
const getLeavesByManager = async (req, res) => {
  try {
    const { managerId } = req.params;

    // Check if the requester is HR or SuperAdmin to provide organizational view
    const isHRorAdmin = ["hr", "superadmin"].includes(req.user.role);

    let query;
    if (isHRorAdmin) {
      // HR and SuperAdmin see all requests in organizational view
      query = {};
    } else {
      const managerEmployee = await Employee.findOne({ userId: managerId });
      
      const orConditions = [{ managerId: managerId }];
      
      // Strict Check: Only show RM leaves if the employee is marked as a Reporting Manager
      if (managerEmployee && managerEmployee.isReportingManager) {
        orConditions.push({ reportingManagerId: managerEmployee._id });
      }

      query = { $or: orConditions };
    }

    const leaves = await Leave.find(query)
      .populate({
        path: "employeeId",
        populate: [
          { path: "department", select: "dep_name" },
          { path: "userId", select: "name profileImage" },
        ],
      })
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, leaves });
  } catch (error) {
    logger.error("Get Leaves By Manager Error:", error);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

/**
 * updateLeaveByManager - The core parallel approval logic handler.
 * Supports Advisory (Manager/RM) and Final (HR/Admin) actions.
 */
const updateLeaveByManager = async (req, res) => {
  try {
    const { id } = req.params;
    const { status: action, remarks, managerComment, hrRemarks } = req.body;
    const comment = remarks || managerComment || hrRemarks;

    const leave = await Leave.findById(id).populate({
      path: "employeeId",
      populate: { path: "userId", select: "email name" }
    });
    if (!leave) return res.status(404).json({ success: false, message: "Request not found" });
    if (leave.payrollLocked) {
      return res.status(400).json({ success: false, message: "Approval window has expired. This request is frozen." });
    }
    if (leave.isFinalized || leave.hrStatus === "approved" || leave.hrStatus === "rejected") {
      return res.status(400).json({ success: false, message: "This request is already finalized by HR" });
    }


    const loggedInUserId = req.user._id.toString();
    const managerEmployee = await Employee.findOne({ userId: req.user._id });
    const loggedInEmployeeId = managerEmployee?._id?.toString();

    // 🚨 SELF-APPROVAL GUARD
    if (leave.employeeId?.userId?.toString() === loggedInUserId || leave.employeeId?.toString() === loggedInEmployeeId) {
      return res.status(403).json({ success: false, message: "You cannot act on your own request." });
    }

    const isHRorAdmin = ["hr", "superadmin"].includes(req.user.role);
    const isDirectManager = leave.managerId?.toString() === loggedInUserId;
    const isReportingManager = loggedInEmployeeId && 
                               leave.reportingManagerId?.toString() === loggedInEmployeeId &&
                               managerEmployee?.isReportingManager;

    if (!isHRorAdmin && !isDirectManager && !isReportingManager) {
      return res.status(403).json({ success: false, message: "Not authorized to review this request." });
    }

    const isApproving = action?.toLowerCase() === "approved";
    const actionLabel = isApproving ? "APPROVED" : "REJECTED";

    // CASE 1: HR/SuperAdmin (Final Authority)
    if (isHRorAdmin) {
      const oldStatus = leave.status;
      const nextStatus = isApproving ? "approved" : "rejected";

      leave.status = nextStatus;
      
      if (leave.approvalType === "ADMIN_ONLY") {
        leave.adminStatus = nextStatus;
        leave.adminRemarks = comment;
        leave.adminDecisionAt = new Date();
      } else {
        leave.hrStatus = nextStatus;
        leave.hrRemarks = comment;
        leave.hrDecisionAt = new Date();
      }

      leave.isFinalized = true;
      leave.approvedByRole = req.user.role.toUpperCase();
      leave.approvedById = req.user._id;
      leave.approvedAt = new Date();

      leave.statusHistory.push({
        status: nextStatus,
        changedBy: req.user._id,
        changedByRole: req.user.role.toUpperCase(),
        action: actionLabel,
        reason: comment || `Final Decision by ${req.user.role.toUpperCase()}`,
        changedAt: new Date()
      });

      // If retroactive approval, mark attendance as adjusted
      if (leave.pendingPastDate && isApproving) {
        leave.attendanceAdjusted = true;
      }

      await leave.save();

      if (isApproving && oldStatus !== "approved") {
        logger.info("[LeaveFlow] HR approved leave - triggering deduction processing");
        try {
          await processLeaveApproval(leave, leave.employeeId?._id || leave.employeeId);
        } catch (err) {
          logger.error("[LeaveFlow] processLeaveApproval failed:", err);
        }
      } else if (!isApproving && oldStatus === "approved") {
        logger.info("[LeaveFlow] HR rejected leave (rollback) - triggering rollback processing");
        try {
          await processLeaveRollback(leave, leave.employeeId?._id || leave.employeeId);
        } catch (err) {
          logger.error("[LeaveFlow] processLeaveRollback failed:", err);
        }
      }

      // Email Notification to Employee (Non-blocking)
      const recipientEmail = leave.employeeId?.userId?.email || leave.employeeId?.personalEmail;
      logger.info(`[LeaveFlow] Dispatching HR final action email (via Parallel) to: ${recipientEmail} for LeaveID: ${leave._id}`);
      if (recipientEmail) {
        const finalStatus = isApproving ? "Approved" : "Rejected";
        sendActionNotificationEmail(recipientEmail, {
          employeeName: leave.employeeId?.name || "Employee",
          requestType: leave.requestType,
          newStatus: finalStatus,
          actionByName: req.user.name,
          actionByRole: "HR",
          comment: comment,
          startDate: leave.startDate,
          endDate: leave.endDate,
          subMessage: `Your request has been ${finalStatus.toLowerCase()} by HR. This is the final decision.`
        }, "Leave Request Final Decision")
        .then(emailSent => {
          logger.info(`[LeaveFlow] HR Parallel final email status for LeaveID: ${leave._id}: ${emailSent}`);
        })
        .catch(err => {
          logger.error(`[LeaveFlow] HR Parallel final email error for LeaveID: ${leave._id}:`, err);
        });

        // Real-time socket notification update to all stakeholders
        const employeeName = leave.employeeId?.name || "Employee";
        await triggerLeaveUpdateNotifications(leave, req.user._id, `Request for ${employeeName} has been ${finalStatus} by HR`, isApproving ? "HR_APPROVE" : "HR_REJECT");
      }

      return res.status(200).json({ success: true, message: `Finalized: Request ${actionLabel}`, leave });
    }

    // CASE 2: Manager/RM (Advisory)
    if (isDirectManager || isReportingManager) {
      const roleLabel = isReportingManager ? "REPORTING_MANAGER" : "MANAGER";

      // RULE: Locking after approval
      if (leave.managerStatus === "approved") {
        return res.status(400).json({ success: false, message: "Action locked. Approvals cannot be changed." });
      }

      leave.managerStatus = isApproving ? "approved" : "rejected";
      leave.managerRemarks = comment;
      leave.managerUpdatedAt = new Date();

      leave.statusHistory.push({
        status: leave.status, // Stays pending or whatever it was
        changedBy: req.user._id,
        changedByRole: roleLabel,
        action: actionLabel,
        reason: comment || `Advisory action by ${roleLabel}`,
        changedAt: new Date()
      });

      await leave.save();

      // Email Notification to Employee (Non-blocking)
      const recipientEmail = leave.employeeId?.userId?.email || leave.employeeId?.personalEmail;
      logger.info(`[LeaveFlow] Dispatching Manager action email (Intermediate-Parallel) to: ${recipientEmail} for LeaveID: ${leave._id}`);
      if (recipientEmail) {
        const intermediateStatus = isApproving ? "Approved" : "Rejected";
        sendActionNotificationEmail(recipientEmail, {
          employeeName: leave.employeeId?.name || "Employee",
          requestType: leave.requestType,
          newStatus: isApproving ? "Recommended" : "Not Recommended",
          actionByName: req.user.name,
          actionByRole: roleLabel,
          comment: comment,
          startDate: leave.startDate,
          endDate: leave.endDate,
          subMessage: `Your request has been ${intermediateStatus.toLowerCase()} by your Manager. Final approval is pending from HR.`
        }, "Leave Request Update - Manager Decision")
        .then(emailSent => {
          logger.info(`[LeaveFlow] Manager Parallel intermediate email status for LeaveID: ${leave._id}: ${emailSent}`);
        })
        .catch(err => {
          logger.error(`[LeaveFlow] Manager Intermediate email error for LeaveID: ${leave._id}:`, err);
        });
      }

      // Real-time socket notification update to all stakeholders
      const employeeName = leave.employeeId?.name || "Employee";
      const intermediateStatus = isApproving ? "Recommended" : "Not Recommended";
      await triggerLeaveUpdateNotifications(leave, req.user._id, `Request for ${employeeName} has been ${intermediateStatus.toLowerCase()} by Manager`, isApproving ? "MANAGER_RECOMMEND" : "MANAGER_NOT_RECOMMEND");

      return res.status(200).json({ success: true, message: `Advisory ${actionLabel} recorded.`, leave });
    }

  } catch (error) {
    logger.error("Update Parallel Error:", error);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

/**
 * managerAction - Independent action by Manager/RM.
 */
const managerAction = async (req, res) => {
  try {
    const { id } = req.params;
    const { status: action, remarks } = req.body; // status here is "approved" or "rejected"

    const leave = await Leave.findById(id).populate({
      path: "employeeId",
      populate: { path: "userId", select: "email name" }
    });
    if (!leave) return res.status(404).json({ success: false, message: "Request not found" });
    if (leave.payrollLocked) {
      return res.status(400).json({ success: false, message: "Approval window has expired. This request is frozen." });
    }
    if (leave.isFinalized || leave.hrStatus === "approved" || leave.hrStatus === "rejected") {
      return res.status(400).json({ success: false, message: "This request is already finalized by HR" });
    }


    const isApproving = action?.toLowerCase() === "approved";
    leave.managerStatus = isApproving ? "approved" : "rejected";
    leave.managerRemarks = remarks;
    leave.managerUpdatedAt = new Date();

    // Manager action does NOT finalize the request if HR is still pending
    // We maintain current status unless HR has already acted (which shouldn't happen here due to isFinalized guard)
    if (!leave.isFinalized && leave.hrStatus === "pending") {
       leave.status = "pending"; 
    }

    leave.statusHistory.push({
      status: leave.status,
      changedBy: req.user._id,
      changedByRole: req.user.role.toUpperCase(),
      action: isApproving ? "MANAGER_APPROVED" : "MANAGER_REJECTED",
      reason: remarks || `Action by Manager`,
      changedAt: new Date()
    });

    logger.info("[LeaveFlow] Manager action recorded - Status:", action);
    await leave.save();

    // Real-time socket notification update to all stakeholders
    const employeeName = leave.employeeId?.name || "Employee";
    const actionName = isApproving ? "recommended" : "not recommended";
    await triggerLeaveUpdateNotifications(leave, req.user._id, `Request for ${employeeName} has been ${actionName} by Manager`, isApproving ? "MANAGER_APPROVE" : "MANAGER_REJECT");

    // Email Notification to Employee (Non-blocking)
    const recipientEmail = leave.employeeId?.userId?.email || leave.employeeId?.personalEmail;
    logger.info(`[LeaveFlow] Dispatching Manager action email (Intermediate) to: ${recipientEmail} for LeaveID: ${leave._id}`);
    if (recipientEmail) {
      const intermediateStatus = isApproving ? "Approved" : "Rejected";
      sendActionNotificationEmail(recipientEmail, {
        employeeName: leave.employeeId?.name || "Employee",
        requestType: leave.requestType,
        newStatus: isApproving ? "Recommended" : "Not Recommended",
        actionByName: req.user.name,
        actionByRole: req.user.role.toUpperCase(),
        comment: remarks,
        startDate: leave.startDate,
        endDate: leave.endDate,
        subMessage: `Your request has been ${intermediateStatus.toLowerCase()} by your Manager. Final approval is pending from HR.`
      }, "Leave Request Update - Manager Decision")
      .then(emailSent => {
        logger.info(`[LeaveFlow] Manager action email status for LeaveID: ${leave._id}: ${emailSent}`);
      })
      .catch(err => {
        logger.error(`[LeaveFlow] Manager Email Error for LeaveID: ${leave._id}:`, err);
      });
    } else {
      logger.warn(`[LeaveFlow] Missing recipient email for LeaveID: ${leave._id}`);
    }

    return res.status(200).json({ success: true, message: `Manager action recorded.`, leave });
  } catch (error) {
    logger.error("Manager Action Error:", error);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

/**
 * hrAction - Independent action by HR.
 */
const hrAction = async (req, res) => {
  try {
    const { id } = req.params;
    const { status: action, remarks } = req.body;

    const leave = await Leave.findById(id).populate({
      path: "employeeId",
      populate: { path: "userId", select: "email name" }
    });
    if (!leave) return res.status(404).json({ success: false, message: "Request not found" });
    if (leave.payrollLocked) {
      return res.status(400).json({ success: false, message: "Approval window has expired. This request is frozen." });
    }
    if (leave.isFinalized) return res.status(400).json({ success: false, message: "Request already finalized." });

    const loggedInUserId = req.user._id.toString();
    if (leave.employeeId?.userId?.toString() === loggedInUserId) {
      return res.status(403).json({ success: false, message: "You cannot act on your own request." });
    }

    const isApproving = action?.toLowerCase() === "approved";
    
    if (leave.approvalType === "ADMIN_ONLY") {
      leave.adminStatus = isApproving ? "approved" : "rejected";
      leave.adminRemarks = remarks;
      leave.adminDecisionAt = new Date();
    } else {
      leave.hrStatus = isApproving ? "approved" : "rejected";
      leave.hrRemarks = remarks;
      leave.hrDecisionAt = new Date();
    }

    // HR action ALWAYS finalizes the request and determines the final status
    leave.isFinalized = true;
    leave.status = isApproving ? "approved" : "rejected";

    leave.statusHistory.push({
      status: leave.status,
      changedBy: req.user._id,
      changedByRole: "HR",
      action: isApproving ? "HR_APPROVED" : "HR_REJECTED",
      reason: remarks || `Action by HR`,
      changedAt: new Date()
    });

    logger.info("[LeaveFlow] HR Independent Action - Status:", action);
    
    // If retroactive approval, mark attendance as adjusted
    if (leave.pendingPastDate && isApproving) {
      leave.attendanceAdjusted = true;
    }

    await leave.save();

    // Process balance deduction ONLY if HR approves
    if (isApproving) {
      logger.info("[LeaveFlow] HR approved leave (Independent) - processing approval");
      try {
        await processLeaveApproval(leave, leave.employeeId?._id || leave.employeeId);
      } catch (err) {
        logger.error("[LeaveFlow] hrAction processLeaveApproval failed:", err);
      }
    }

    // Email Notification to Employee (Non-blocking)
    const recipientEmail = leave.employeeId?.userId?.email || leave.employeeId?.personalEmail;
    logger.info(`[LeaveFlow] Dispatching HR final action email to: ${recipientEmail} for LeaveID: ${leave._id}`);

    if (recipientEmail) {
      const finalStatus = isApproving ? "Approved" : "Rejected";
      sendActionNotificationEmail(recipientEmail, {
        employeeName: leave.employeeId?.name || "Employee",
        requestType: leave.requestType,
        newStatus: finalStatus,
        actionByName: req.user.name,
        actionByRole: "HR",
        comment: remarks,
        startDate: leave.startDate,
        endDate: leave.endDate,
        subMessage: `Your request has been ${finalStatus.toLowerCase()} by HR. This is the final decision.`
      }, "Leave Request Final Decision")
      .then(emailSent => {
        logger.info(`[LeaveFlow] HR action email status for LeaveID: ${leave._id}: ${emailSent}`);
      })
      .catch(err => {
        logger.error(`[LeaveFlow] HR Action Email Error for LeaveID: ${leave._id}:`, err);
      });

      // Real-time socket notification update to all stakeholders
      const employeeName = leave.employeeId?.name || "Employee";
      await triggerLeaveUpdateNotifications(leave, req.user._id, `Request for ${employeeName} has been ${finalStatus} by HR`, isApproving ? "HR_APPROVE" : "HR_REJECT");
    } else {
      logger.warn(`[LeaveFlow] Missing recipient email for HR decision on LeaveID: ${leave._id}`);
    }

    return res.status(200).json({ success: true, message: `HR action recorded.`, leave });
  } catch (error) {
    logger.error("HR Action Error:", error);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

/**
 * getNotificationCount - Updated for independent flow.
 */
const getNotificationCount = async (req, res) => {
  try {
    const { role, _id } = req.user;

    if (role === "hr" || role === "superadmin") {
      // HR sees requests where hrStatus is still pending and not finalized by rejection
      const count = await Leave.countDocuments({ hrStatus: "pending", isFinalized: false });
      return res.status(200).json({ success: true, count });
    }

    // Manager sees requests where managerStatus is still pending
    const managerEmployee = await Employee.findOne({ userId: _id });
    const query = {
      isFinalized: false,
      managerStatus: "pending"
    };

    if (managerEmployee) {
      const orConditions = [{ managerId: _id }];
      
      if (managerEmployee.isReportingManager) {
        orConditions.push({ reportingManagerId: managerEmployee._id });
      }
      
      query.$or = orConditions;
    } else {
      query.managerId = _id;
    }

    const count = await Leave.countDocuments(query);
    return res.status(200).json({ success: true, count });
  } catch (error) {
    logger.error("Notification Count Error:", error);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

// Compatibility export (aliases updateLeaveByManager as updateLeave for existing routes)
const updateLeave = updateLeaveByManager;

const getLeaveByEmployeeId = async (req, res) => {
  try {
    const { id } = req.params;
    const employee = await Employee.findOne({ userId: id });
    const leaves = await Leave.find({ employeeId: employee?._id }).sort({ createdAt: -1 });
    return res.status(200).json({ success: true, leaves });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

const getLeaveDetail = async (req, res) => {
  try {
    const { id } = req.params;
    const leave = await Leave.findById(id)
      .populate({
        path: "employeeId",
        populate: [{ path: "department" }, { path: "userId" }]
      })
      .populate("managerId", "name")
      .populate({
        path: "reportingManagerId",
        populate: { path: "userId", select: "name" }
      });
    if (!leave) return res.status(404).json({ success: false, message: "Not found" });
    return res.status(200).json({ success: true, leave });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

const getUnavailableDates = async (req, res) => {
  try {
    const { employeeId } = req.query;
    if (!employeeId) return res.status(400).json({ success: false, message: "Employee ID is required" });

    // 1. Existing Leaves
    const leaves = await Leave.find({ 
      employeeId, 
      status: { $in: ["pending", "approved"] } 
    }).select("startDate endDate");

    const leaveDates = [];
    leaves.forEach(l => {
      leaveDates.push(...getDatesBetween(l.startDate, l.endDate));
    });

    // 2. Holidays (Current year and next)
    const holidays = await HolidayCalendar.find({
      date: { $gte: new Date(new Date().getFullYear(), 0, 1) }
    }).select("date name");

    // 3. Weekly Offs
    const policy = await getLeavePolicy();

    return res.status(200).json({
      success: true,
      existingLeaveDates: [...new Set(leaveDates)],
      holidays: holidays.map(h => ({ date: h.date.toISOString().split("T")[0], name: h.name })),
      weekOffDays: policy.weeklyOffDays
    });
  } catch (error) {
    logger.error("Get Unavailable Dates Error:", error);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

/**
 * cancelLeave - Allows employee to cancel their own pending request.
 */
const cancelLeave = async (req, res) => {
  try {
    const { id } = req.params;
    const leave = await Leave.findById(id);

    if (!leave) {
      return res.status(404).json({ success: false, message: "Request not found" });
    }

    // Authorization: Only owner can cancel
    const employee = await Employee.findOne({ userId: req.user._id });
    if (!employee || leave.employeeId.toString() !== employee._id.toString()) {
      return res.status(403).json({ success: false, message: "Unauthorized to cancel this request" });
    }

    // Validation: Only pending can be cancelled
    if (leave.status !== "pending" || leave.isFinalized) {
      return res.status(400).json({ 
        success: false, 
        message: `Cannot cancel request with status: ${leave.status}` 
      });
    }

    // Update status
    leave.status = "cancelled";
    leave.managerStatus = "cancelled";
    leave.hrStatus = "cancelled";
    leave.isFinalized = true;
    leave.statusHistory.push({
      status: "cancelled",
      changedBy: req.user._id,
      changedByRole: "EMPLOYEE",
      action: "cancelled",
      reason: "Cancelled by employee",
      changedAt: new Date()
    });

    await leave.save();

    logger.info(`[LeaveFlow] LeaveID: ${id} cancelled by employee.`);
    const employeeName = employee?.name || "An employee";
    await triggerLeaveUpdateNotifications(leave, req.user._id, `${employeeName} cancelled their request`, "CANCEL");
    return res.status(200).json({ success: true, message: "Request cancelled successfully" });
  } catch (error) {
    logger.error("Cancel Leave Error:", error);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

export {
  addLeave,
  editLeave,
  cancelLeave,
  getLeaves,
  getLeaveByEmployeeId,
  getLeaveDetail,
  getLeavesByManager,
  updateLeave,
  updateLeaveByManager,
  managerAction,
  hrAction,
  getNotificationCount,
  getUnavailableDates
};
