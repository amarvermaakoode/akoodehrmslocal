import logger from "../utils/logger.js";

import fs from "fs";
import Employee from "../models/Employee.js";
import ExitAuditLog from "../models/ExitAuditLog.js";
import User from "../models/User.js";
import Department from "../models/Department.js";
import bcrypt from "bcryptjs";
import SalaryStructure from "../models/SalaryStructure.js";
import Leave from "../models/Leave.js";
import LeavePolicy from "../models/LeavePolicy.js";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import { getStandardizedAttendanceSummary, calculateCanonicalMonthlyBreakdown } from "../services/attendanceSummaryService.js";
import { calculateQuarterlyCL } from "../utils/leaveUtils.js";
import { sendEmployeeWelcomeEmail, sendAdminResetPasswordEmail } from "../lib/emailService.js";
import crypto from "crypto";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


// --- password generation helper ---
const generateRandomPassword = () => {
  const upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const lower = "abcdefghijklmnopqrstuvwxyz";
  const numbers = "0123456789";
  const symbols = "@#$&*!";

  let password = "";
  password += upper[Math.floor(Math.random() * upper.length)];
  password += lower[Math.floor(Math.random() * lower.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  password += symbols[Math.floor(Math.random() * symbols.length)];

  const allChars = upper + lower + numbers + symbols;
  for (let i = 0; i < 4; i++) {
    password += allChars[Math.floor(Math.random() * allChars.length)];
  }

  return password.split('').sort(() => 0.5 - Math.random()).join('');
};

// --- Employee ID Helper ---
const generateNextEmployeeId = async () => {
  const ID_PREFIX = "AKEMP";
  const lastEmployee = await Employee.findOne({
    employeeId: new RegExp(`^${ID_PREFIX}`)
  }).sort({ employeeId: -1 }); // Sort by employeeId to get the actual highest number

  let nextIdNumber = 2; // Default to 2 for the first employee after reset

  if (lastEmployee && lastEmployee.employeeId) {
    const lastId = lastEmployee.employeeId;
    const numericPart = parseInt(lastId.replace(ID_PREFIX, ''));
    if (!isNaN(numericPart)) {
      nextIdNumber = numericPart + 1;
    }
  }

  return `${ID_PREFIX}${String(nextIdNumber).padStart(2, '0')}`;
};

// --- Salary Structure Sync Helper ---
const syncSalaryStructure = async (employeeId, annualCTC) => {
  try {
    const monthlySalary = (annualCTC * 100000) / 12;
    const basicSalary = monthlySalary * 0.5;
    const houseRentAllowance = basicSalary * 0.4;
    const allowances = monthlySalary - basicSalary - houseRentAllowance;

    await SalaryStructure.findOneAndUpdate(
      { employeeId },
      {
        employeeId,
        basicSalary,
        houseRentAllowance,
        allowances,
        deductions: 0,
        effectiveFrom: new Date(),
      },
      { upsert: true, new: true }
    );
  } catch (error) {
    logger.error("Salary structure sync error:", error);
  }
};

const updateEmployeeVerificationFlag = async (employee) => {
  const pendingFields = [
    employee.contactInfoStatus === "Pending",
    employee.appointmentLetterStatus === "Pending",
    employee.idProofStatus === "Pending",
    employee.addressProofStatus === "Pending",
    employee.highestQualificationStatus === "Pending"
  ];

  const rejectedFields = [
    employee.contactInfoStatus === "Rejected",
    employee.appointmentLetterStatus === "Rejected",
    employee.idProofStatus === "Rejected",
    employee.addressProofStatus === "Rejected",
    employee.highestQualificationStatus === "Rejected"
  ];

  if (pendingFields.some(isPending => isPending)) {
    employee.verificationStatus = "pending";
    employee.isUpdated = true;
  } else if (rejectedFields.some(isRejected => isRejected)) {
    employee.verificationStatus = "rejected";
    employee.isUpdated = false;
  } else {
    // Check if everything is verified
    const allVerified = [
      employee.contactInfoStatus === "Verified",
      employee.appointmentLetterStatus === "Verified",
      employee.idProofStatus === "Verified",
      employee.addressProofStatus === "Verified",
      employee.highestQualificationStatus === "Verified"
    ].every(isVerified => isVerified);

    if (allVerified) {
      employee.verificationStatus = "verified";
    } else {
      employee.verificationStatus = "none";
    }
    employee.isUpdated = false;
  }
  await employee.save();
};

const addEmployee = async (req, res) => {
  logger.info(`[Employee] addEmployee hit by user: ${req.user?._id} with role: ${req.user?.role}`);
  try {
    const {
      name,
      email,
      password,
      dob,
      gender,
      maritalStatus,
      designation,
      department,
      annualCTC, // LPA from frontend
      role,
      managerId,
      reportingManagerId,
      isReportingManager,
      joiningDate,
      onboardingDate,
      stipendAmount,
    } = req.body;

    const depObj = await Department.findById(department);
    const isResearchAndInnovation = depObj?.dep_name === "Research & Innovation" || depObj?.dep_name === "Research and Innovation";

    let salary = 0;
    let monthlySalary = 0;
    let annualCTCVal = 0;
    let stipendAmountVal = null;

    if (isResearchAndInnovation) {
      stipendAmountVal = parseFloat(stipendAmount) || 0;
      salary = stipendAmountVal;
      monthlySalary = stipendAmountVal;
      annualCTCVal = 0;
    } else {
      salary = (parseFloat(annualCTC) * 100000) / 12;
      monthlySalary = salary;
      annualCTCVal = parseFloat(annualCTC) || 0;
    }

    const user = await User.findOne({ email });
    if (user) {
      return res.status(400).json({
        success: false,
        error: "User with this email already exists",
      });
    }

    const finalPassword = password || generateRandomPassword();
    const hashedPassword = await bcrypt.hash(finalPassword, 10);

    const userRole = req.user.role.toLowerCase();
    const isSuperAdmin = userRole === "superadmin" || userRole === "admin";
    const status = isSuperAdmin ? "APPROVED" : "PENDING";
    const isActive = isSuperAdmin;
    const createdByRole = userRole;

    const newUser = new User({
      name,
      email,
      password: hashedPassword,
      role,
      profileImage: req.file ? req.file.filename : "",
      employeeId: "TEMP",
      createdBy: req.user._id,
      isActive: isActive
    });

    const newEmployeeId = await generateNextEmployeeId();

    newUser.employeeId = newEmployeeId;
    const savedUser = await newUser.save();

    const resolvedManagerId = managerId || req.body.managerId || null;

    let resolvedReportingManagerId = null;
    if (reportingManagerId && reportingManagerId !== "") {
      const reportingMgr = await Employee.findById(reportingManagerId);
      if (!reportingMgr) {
        return res.status(400).json({ success: false, error: "Reporting Manager not found in the system." });
      }
      if (!reportingMgr.isActive) {
        return res.status(400).json({ success: false, error: "Reporting Manager must be an active employee." });
      }
      if (!reportingMgr.isReportingManager) {
        return res.status(400).json({ success: false, error: "Selected employee is not eligible to be a Reporting Manager." });
      }
      resolvedReportingManagerId = reportingManagerId;
    }

    const leavePolicy = await LeavePolicy.findOne();
    const casualLeaveQuota = leavePolicy?.casualLeaveQuota || 10;
    const sickLeaveQuota = leavePolicy?.sickLeaveQuota || 7;

    const newEmployee = new Employee({
      userId: savedUser._id,
      employeeId: newEmployeeId,
      name,
      dob,
      gender,
      maritalStatus,
      designation,
      department: new mongoose.Types.ObjectId(department),
      salary,
      annualCTC: annualCTCVal,
      monthlySalary,
      stipendAmount: stipendAmountVal,
      joiningDate,
      onboardingDate,
      managerId: resolvedManagerId && resolvedManagerId !== "" ? new mongoose.Types.ObjectId(resolvedManagerId) : null,
      reportingManagerId: resolvedReportingManagerId ? new mongoose.Types.ObjectId(resolvedReportingManagerId) : null,
      isReportingManager: isReportingManager === "true" || isReportingManager === true,
      status: status,
      isActive: isActive,
      createdByRole: createdByRole,
      sickLeaveBalance: sickLeaveQuota, 
      casualLeaveBalance: calculateQuarterlyCL(joiningDate || new Date(), new Date(), casualLeaveQuota),
      lastCLCreditQuarter: `${new Date().getFullYear()}-Q${Math.ceil((new Date().getMonth() + 1) / 3)}`,
      lastCLCreditCycle: `${new Date(joiningDate || new Date()).getFullYear()}-Q${Math.ceil((new Date(joiningDate || new Date()).getMonth() + 1) / 3)}`,
      lastELCreditMonth: `${new Date(joiningDate || new Date()).getFullYear()}-${String(new Date(joiningDate || new Date()).getMonth() + 1).padStart(2, '0')}`,
      idCard: {
        token: crypto.randomBytes(32).toString("hex"),
        generatedAt: new Date(),
        status: "active"
      }
    });

    await newEmployee.save();

    if (!isResearchAndInnovation) {
      await syncSalaryStructure(newEmployee._id, annualCTCVal);
    }

    let emailSent = false;
    let emailError = null;

    if (isSuperAdmin) {
      try {
        emailSent = await sendEmployeeWelcomeEmail(email, finalPassword, name);
        if (!emailSent) {
          emailError = "Welcome email service skipped or failed.";
        }
      } catch (sendError) {
        emailError = sendError.message;
        logger.error(`[Employee] Failed to send welcome email to ${email}:`, sendError);
      }
    }

    return res.status(200).json({
      success: true,
      message: isSuperAdmin
        ? (emailSent
          ? "Employee added successfully and welcome email sent."
          : "Employee added successfully, but the welcome email could not be sent.")
        : "Employee request sent for approval. Welcome email will be sent after super admin approval.",
      employee: newEmployee,
      emailSent,
      ...(emailError && { emailError }),
    });

  } catch (error) {
    logger.error("EMPLOYEE ADD ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Add employee server error",
      error: error.message,
    });
  }
};

const getEmployees = async (req, res) => {
  try {
    const { status, isReportingManager } = req.query;
    let query = {};

    const requestedStatus = status?.toUpperCase() || "APPROVED";

    if (requestedStatus === "TERMINATED") {
      query = { $or: [{ status: "TERMINATED" }, { isDeleted: true }] };
    } else if (requestedStatus === "INACTIVE") {
      query = { status: "INACTIVE" };
    } else if (requestedStatus === "PENDING") {
      query = { status: "PENDING" };
    } else if (requestedStatus === "REJECTED") {
      query = { status: "REJECTED" };
    } else if (requestedStatus === "ALL") {
      query = { status: { $nin: ["PENDING", "REJECTED", "TERMINATED"] }, isDeleted: { $ne: true } };
    } else {
      query = { status: "APPROVED", isDeleted: { $ne: true } };
    }

    if (isReportingManager !== undefined) {
      query.isReportingManager = isReportingManager === "true";
    }

    const employees = await Employee.find(query)
      .populate('userId', { password: 0 })
      .populate('department')
      .populate('managerId', 'name')
      .populate("reportingManagerId", "name employeeId");

    const normalizedEmployees = employees
      .filter(emp => emp.userId)
      .map(emp => ({
        ...emp._doc,
        id: emp.employeeId,
        name: emp.userId?.name || "N/A",
        role: emp.userId?.role || "N/A",
        department: emp.department?.dep_name || "N/A",
        dob: emp.dob ? new Date(emp.dob).toLocaleDateString() : "N/A",
        joiningDate: emp.joiningDate ? new Date(emp.joiningDate).toLocaleDateString() : "N/A",
        onboardingDate: emp.onboardingDate ? new Date(emp.onboardingDate).toLocaleDateString() : "N/A",
        image: emp.userId?.profileImage || ""
      }));

    return res.status(200).json({
      success: true,
      message: "Employees fetched successfully",
      employees: normalizedEmployees,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Get employee server error",
      error: error.message,
    });
  }
};

const getEmployee = async (req, res) => {
  const { id } = req.params;

  try {
    const employee = await Employee.findById(id)
      .populate("userId", { password: 0 })
      .populate("department")
      .populate("managerId", "name")
      .populate("reportingManagerId", "name employeeId");

    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }

    const responseData = {
      ...employee._doc,
      id: employee.employeeId,
      name: employee.userId?.name || "N/A",
      departmentName: employee.department?.dep_name || "N/A",
      dobFormatted: employee.dob ? new Date(employee.dob).toLocaleDateString() : "N/A",
      joiningDateFormatted: employee.joiningDate ? new Date(employee.joiningDate).toLocaleDateString() : "Not Available",
      onboardingDateFormatted: employee.onboardingDate ? new Date(employee.onboardingDate).toLocaleDateString() : "Not Available",
      image: employee.userId?.profileImage || ""
    };

    // Include the new dynamic fields and normalize document statuses
    const dynamicFields = [
      'personalEmail', 'phoneNumber', 'emergencyContact', 'address',
      'joiningDate', 'onboardingDate', 'appointmentLetter', 'idProof', 'addressProof', 'highestQualification',
      'parentName', 'bloodGroup'
    ];

    dynamicFields.forEach(field => {
      responseData[field] = employee[field] || null;
    });

    // Normalize document statuses: If no path exists, status must be "Not Submitted"
    const docTypes = ['appointmentLetter', 'idProof', 'addressProof', 'highestQualification'];
    docTypes.forEach(type => {
      const path = employee[type];
      const statusField = `${type}Status`;
      if (!path) {
        responseData[statusField] = "Not Submitted";
      } else if (!employee[statusField] || employee[statusField] === "Not Submitted") {
        responseData[statusField] = "Pending";
      }
    });

    // Security: Hide salary from managers
    if (req.user.role === "manager") {
      delete responseData.salary;
    }

    return res.status(200).json({
      success: true,
      message: "Employee fetched successfully",
      employee: responseData,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Get employee server error",
      error: error.message,
    });
  }
};

const updateEmployee = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      role,
      dob,
      maritalStatus,
      designation,
      department,
      annualCTC, // NEW: LPA from frontend
      managerId,
      reportingManagerId,
      isReportingManager,
      personalEmail,
      phoneNumber,
      emergencyContact,
      address,
      joiningDate,
      onboardingDate,
      parentName,
      bloodGroup,
      gender,
      bankName,
      accountNumber,
      bankIFSC,
      uanNumber,
      stipendAmount,
      pfNumber,
      panNumber,
    } = req.body;

    // Validation
    const isHrOrAdmin = ["hr", "admin", "superadmin"].includes(req.user.role);

    if (personalEmail) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(personalEmail)) {
        return res.status(400).json({ success: false, message: "Invalid personal email format", error: "Invalid personal email format" });
      }
    }

    const validatePhone = (phone) => {
      if (!phone) return true;
      const sanitized = phone.replace(/[\s-]/g, "");
      if (sanitized.startsWith('+91')) {
        return /^\+91\d{10}$/.test(sanitized);
      }
      return /^\+\d{1,4}\d{6,15}$/.test(sanitized);
    };

    if (phoneNumber && !validatePhone(phoneNumber)) {
      return res.status(400).json({ success: false, message: "Invalid phone number format. Indian numbers must have 10 digits.", error: "Invalid phone number format." });
    }

    if (emergencyContact && !validatePhone(emergencyContact)) {
      return res.status(400).json({ success: false, message: "Invalid emergency contact format. Indian numbers must have 10 digits.", error: "Invalid emergency contact format." });
    }

    const employee = await Employee.findById(id);
    if (!employee) return res.status(404).json({ success: false, message: "Employee Not Found" });

    // Authorization: Only HR/Admin or the owner can edit the profile
    if (!isHrOrAdmin && req.user._id.toString() !== employee.userId.toString()) {
      return res.status(403).json({ success: false, message: "Unauthorized. You cannot edit another employee's profile." });
    }

    // Check if employeeId is being updated and if it's unique
    const { employeeId: newEmployeeIdInput } = req.body;
    if (newEmployeeIdInput && newEmployeeIdInput !== employee.employeeId) {
      if (!isHrOrAdmin) return res.status(403).json({ success: false, message: "Only HR/Admin can change Employee ID" });
      const existingEmp = await Employee.findOne({ employeeId: newEmployeeIdInput, isDeleted: { $ne: true } });
      if (existingEmp) return res.status(400).json({ success: false, message: "Employee ID already exists.", error: "Employee ID already exists." });
    }

    const user = await User.findById(employee.userId);
    if (!user) return res.status(404).json({ success: false, message: "User Not Found" });

    // Safety: Prevent self-assignment as manager
    if (managerId && managerId === employee.userId.toString()) {
      return res.status(400).json({ success: false, message: "An employee cannot be assigned as their own manager.", error: "An employee cannot be assigned as their own manager." });
    }

    // Build update object only with provided fields
    const updateData = {};
    if (maritalStatus !== undefined) updateData.maritalStatus = maritalStatus;
    if (designation !== undefined) updateData.designation = designation;
    if (dob !== undefined) updateData.dob = dob;
    if (joiningDate !== undefined) updateData.joiningDate = joiningDate;
    if (onboardingDate !== undefined) updateData.onboardingDate = onboardingDate;
    if (parentName !== undefined) updateData.parentName = parentName;
    if (bloodGroup !== undefined) updateData.bloodGroup = bloodGroup;
    if (gender !== undefined) updateData.gender = gender;
    if (bankName !== undefined) updateData.bankName = bankName;
    if (accountNumber !== undefined) updateData.accountNumber = accountNumber;
    if (bankIFSC !== undefined) updateData.bankIFSC = bankIFSC;
    if (uanNumber !== undefined) updateData.uanNumber = uanNumber;
    if (pfNumber !== undefined) updateData.pfNumber = pfNumber;
    if (panNumber !== undefined) {
      if (panNumber && panNumber.trim() !== "") {
        const trimmedPan = panNumber.trim().toUpperCase();
        const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
        if (!panRegex.test(trimmedPan)) {
          return res.status(400).json({ success: false, message: "Invalid PAN number format (e.g., ABCDE1234F)", error: "Invalid PAN number format" });
        }
        updateData.panNumber = trimmedPan;
      } else {
        updateData.panNumber = null;
      }
    }
    if (newEmployeeIdInput !== undefined) updateData.employeeId = newEmployeeIdInput;
    if (managerId !== undefined) {
      updateData.managerId = managerId && managerId !== "" ? new mongoose.Types.ObjectId(managerId) : null;
    }
    if (isReportingManager !== undefined) {
      updateData.isReportingManager = isReportingManager === "true" || isReportingManager === true;
    }
    // reportingManagerId update with full validation
    if (reportingManagerId !== undefined) {
      if (reportingManagerId === "" || reportingManagerId === null) {
        updateData.reportingManagerId = null;
      } else {
        if (reportingManagerId === id) {
          return res.status(400).json({ success: false, message: "An employee cannot be their own reporting manager.", error: "An employee cannot be their own reporting manager." });
        }
        const reportingMgr = await Employee.findById(reportingManagerId);
        if (!reportingMgr) {
          return res.status(400).json({ success: false, message: "Reporting Manager not found.", error: "Reporting Manager not found." });
        }
        if (!reportingMgr.isActive) {
          return res.status(400).json({ success: false, message: "Reporting Manager must be an active employee.", error: "Reporting Manager must be an active employee." });
        }
        if (!reportingMgr.isReportingManager) {
          return res.status(400).json({ success: false, message: "Selected employee is not eligible to be a Reporting Manager.", error: "Selected employee is not eligible to be a Reporting Manager." });
        }
        // Basic circular check
        if (reportingMgr.reportingManagerId && reportingMgr.reportingManagerId.toString() === id) {
          return res.status(400).json({ success: false, message: "Circular reporting relationship detected.", error: "Circular reporting relationship detected." });
        }
        updateData.reportingManagerId = new mongoose.Types.ObjectId(reportingManagerId);
      }
    }
    if (department && mongoose.Types.ObjectId.isValid(department)) {
      updateData.department = department;
    }

    // Salary logic - only if provided
    let annualCtcChanged = false;
    let isResearchAndInnovation = false;
    const deptId = department || employee.department;
    if (deptId && mongoose.Types.ObjectId.isValid(deptId)) {
      const depObj = await Department.findById(deptId);
      if (depObj?.dep_name === "Research & Innovation" || depObj?.dep_name === "Research and Innovation") {
        isResearchAndInnovation = true;
      }
    }

    if (isResearchAndInnovation) {
      if (stipendAmount !== undefined && stipendAmount !== "") {
        const stipendVal = parseFloat(stipendAmount);
        if (!isNaN(stipendVal)) {
          updateData.stipendAmount = stipendVal;
          updateData.salary = stipendVal;
          updateData.monthlySalary = stipendVal;
        }
      }
      updateData.annualCTC = 0;
    } else {
      updateData.stipendAmount = null;
      if (annualCTC !== undefined) {
        const annualCTCVal = parseFloat(annualCTC);
        if (!isNaN(annualCTCVal)) {
          updateData.annualCTC = annualCTCVal;
          updateData.salary = (annualCTCVal * 100000) / 12; // Monthly salary
          updateData.monthlySalary = updateData.salary;
          annualCtcChanged = true;
        }
      }
    }

    // Contact info verification logic
    const contactFields = ["personalEmail", "phoneNumber", "emergencyContact", "address"];
    const hasContactChanges = contactFields.some(field => req.body[field] !== undefined && req.body[field] !== employee[field]);

    if (hasContactChanges) {
      if (isHrOrAdmin) {
        // HR/Admin updates are immediate
        contactFields.forEach(field => {
          if (req.body[field] !== undefined) updateData[field] = req.body[field];
        });
        updateData.contactInfoStatus = "Verified";
        updateData.pendingContactInfo = {};
      } else {
        // Employee/Manager updates go to pending
        const pEmail = personalEmail !== undefined ? personalEmail : (employee.pendingContactInfo?.personalEmail || employee.personalEmail);
        const pPhone = phoneNumber !== undefined ? phoneNumber : (employee.pendingContactInfo?.phoneNumber || employee.phoneNumber);
        const pEmergency = emergencyContact !== undefined ? emergencyContact : (employee.pendingContactInfo?.emergencyContact || employee.emergencyContact);
        const pAddress = address !== undefined ? address : (employee.pendingContactInfo?.address || employee.address);

        // Validation: Status only becomes "Pending" if all required fields are filled
        if (pEmail && pPhone && pEmergency && pAddress) {
          employee.pendingContactInfo = {
            personalEmail: pEmail,
            phoneNumber: pPhone,
            emergencyContact: pEmergency,
            address: pAddress,
          };
          employee.contactInfoStatus = "Pending";
        } else {
          // If any field is missing, it remains "Not Submitted" or "Rejected" (if it was previously)
          // but we do NOT allow it to go to "Pending"
          if (employee.contactInfoStatus === "Verified") {
            // If they were verified and now cleared a field, it becomes Not Submitted
            employee.contactInfoStatus = "Not Submitted";
          }
          // Do not update pendingContactInfo if incomplete
        }
        await updateEmployeeVerificationFlag(employee);
      }
    }

    // Update USER name and role if provided
    const userUpdateData = {};
    if (name) userUpdateData.name = name;
    if (role && isHrOrAdmin) userUpdateData.role = role;

    if (Object.keys(userUpdateData).length > 0) {
      await User.findByIdAndUpdate(employee.userId, userUpdateData, { new: true });
    }

    // Update EMPLOYEE main fields
    const updatedEmployee = await Employee.findByIdAndUpdate(id, updateData, { new: true })
      .populate("userId", { password: 0 })
      .populate("department")
      .populate("managerId", "name");

    if (!updatedEmployee) {
      return res.status(404).json({ success: false, message: "Failed to update record" });
    }

    // Re-sync salary structure breakdown ONLY if annualCTC changed
    if (annualCtcChanged) {
      await syncSalaryStructure(updatedEmployee._id, updateData.annualCTC);
    }

    return res.status(200).json({
      success: true,
      message: "Employee details updated successfully.",
      employee: {
        ...updatedEmployee._doc,
        id: updatedEmployee.employeeId,
        name: updatedEmployee.userId?.name || "N/A",
        departmentName: updatedEmployee.department?.dep_name || "N/A",
        dobFormatted: updatedEmployee.dob ? new Date(updatedEmployee.dob).toLocaleDateString() : "N/A",
        joiningDateFormatted: updatedEmployee.joiningDate ? new Date(updatedEmployee.joiningDate).toLocaleDateString() : "Not Available",
        onboardingDateFormatted: updatedEmployee.onboardingDate ? new Date(updatedEmployee.onboardingDate).toLocaleDateString() : "Not Available",
        image: updatedEmployee.userId?.profileImage || ""
      }
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Update employee server error",
      error: error.message,
    });
  }
}


const fetchEmployeeByDepId = async (req, res) => {
  const { id } = req.params;

  try {
    const employees = await Employee.find({
      department: id,
      isDeleted: { $ne: true },
      status: { $in: ["APPROVED", null, undefined] }
    })
      .populate("userId", { password: 0 })
      .populate("department");

    return res.status(200).json({
      success: true,
      message: "Employees fetched successfully",
      employees: employees,   // ✅ correct key
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Get employee by department server error",
      error: error.message,
    });
  }
};

const getEmployeeByUserId = async (req, res) => {
  const { userId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid User ID format",
    });
  }

  try {
    const employee = await Employee.findOne({ userId: userId })
      .populate("userId", { password: 0 })
      .populate("department")
      .populate("managerId", "name")
      .populate("reportingManagerId", "name employeeId");

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found for this user",
      });
    }

    const responseData = {
      ...employee._doc,
      id: employee.employeeId,
      name: employee.userId?.name || "N/A",
      departmentName: employee.department?.dep_name || "N/A",
      dobFormatted: employee.dob ? new Date(employee.dob).toLocaleDateString() : "N/A",
      joiningDateFormatted: employee.joiningDate ? new Date(employee.joiningDate).toLocaleDateString() : "Not Available",
      onboardingDateFormatted: employee.onboardingDate ? new Date(employee.onboardingDate).toLocaleDateString() : "Not Available",
      image: employee.userId?.profileImage || "",
      parentName: employee.parentName || null,
      bloodGroup: employee.bloodGroup || null
    };

    // Ensure document fields are explicitly set and normalized (for frontend reliability)
    const documentTypes = ['appointmentLetter', 'idProof', 'addressProof', 'highestQualification'];
    
    documentTypes.forEach(type => {
      const path = employee[type];
      const statusField = `${type}Status`;
      const remarksField = `${type}Remarks`;
      
      responseData[type] = path || null;
      responseData[remarksField] = employee[remarksField] || null;

      if (!path) {
        responseData[statusField] = "Not Submitted";
      } else {
        // If path exists, use stored status or default to Pending
        responseData[statusField] = employee[statusField] && employee[statusField] !== "Not Submitted" 
          ? employee[statusField] 
          : "Pending";
      }
    });

    return res.status(200).json({
      success: true,
      message: "Employee fetched successfully",
      employee: responseData,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Get employee by userId server error",
      error: error.message,
    });
  }
};


const getEmployeesByManager = async (req, res) => {
  try {
    const { managerId } = req.params;

    // Managers and RMs only get their team members
    // Check if user is Admin/HR or has reporting duties
    let hasReportingDuties = req.user.role === "manager";
    const managerEmployee = await Employee.findOne({ userId: managerId });

    if (req.user.role === "employee") {
      if (managerEmployee) {
        const reportsCount = await Employee.countDocuments({ reportingManagerId: managerEmployee._id });
        if (managerEmployee.isReportingManager || reportsCount > 0) hasReportingDuties = true;
      }
    }

    const isManagerial = ["superadmin", "hr", "admin"].includes(req.user.role);

    if (!isManagerial && !hasReportingDuties) {
      return res.status(403).json({ success: false, message: "Access denied. Managerial privileges required." });
    }

    if (!isManagerial && req.user._id.toString() !== managerId) {
      return res.status(403).json({ success: false, message: "Access denied. You can only view your own team members." });
    }

    // Build OR query: manager-assigned OR reporting-manager-assigned
    const orConditions = [{ managerId: managerId }];
    if (managerEmployee) {
      orConditions.push({ reportingManagerId: managerEmployee._id });
    }

    let employees = await Employee.find({
      $or: orConditions,
      isDeleted: { $ne: true },
      status: { $in: ["APPROVED", null, undefined] }
    })
      .populate("userId", { password: 0 })
      .populate("department")
      .populate("reportingManagerId", "name employeeId");

    // Security: Hide salary from manager view
    employees = employees.map(emp => {
      const empObj = emp.toObject ? emp.toObject() : emp;
      delete empObj.salary;
      return empObj;
    });

    return res.status(200).json({ success: true, message: "Team members fetched successfully", employees });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Get employees by manager server error", error: error.message });
  }
};


const getManagers = async (req, res) => {
  try {
    const managers = await User.find({ role: "manager" }).select("-password");

    return res.status(200).json({
      success: true,
      message: "Managers fetched successfully",
      managers: managers,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Get managers server error",
      error: error.message,
    });
  }
};


const getDashboardSummary = async (req, res) => {
  try {
    const { employeeId } = req.params;

    // Validate employee exists
    const employee = await Employee.findById(employeeId)
      .populate("userId", { password: 0 })
      .populate("department");

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found",
      });
    }

    // Dynamic Date Calculation based on query or default to now
    const { month: queryMonth, year: queryYear } = req.query;
    const now = new Date();
    
    // If month/year provided, use the end of that month for calculation
    // This ensures totalCL shows the eligibility reached at that point in time
    const targetDate = (queryMonth && queryYear) 
      ? new Date(parseInt(queryYear), parseInt(queryMonth), 0) // Last day of month
      : now;
      
    const year = targetDate.getFullYear();
    const month = targetDate.getMonth(); // 0-indexed
    const todayDate = targetDate.getDate();

    // 1. Get Weekly Offs from Policy
    const LeavePolicy = (await import("../models/LeavePolicy.js")).default;
    const policy = await LeavePolicy.findOne();
    const weeklyOffs = policy?.weeklyOffDays || ["SATURDAY", "SUNDAY"];
    const dayMap = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

    // 2. Get Holidays for current month
    const HolidayCalendar = (await import("../models/HolidayCalendar.js")).default;
    const startOfMonth = new Date(year, month, 1);
    const endOfMonth = new Date(year, month + 1, 0);
    const holidays = await HolidayCalendar.find({
      date: { $gte: startOfMonth, $lte: endOfMonth }
    });
    const holidayDates = holidays.map(h => h.date.toISOString().split("T")[0]);

    // 3. Get Standardized Attendance Summary (Single Source of Truth)
    const currentMonth = (queryMonth && queryYear) ? parseInt(queryMonth) : now.getMonth() + 1;
    const currentYear = (queryMonth && queryYear) ? parseInt(queryYear) : now.getFullYear();
    const summaryData = await getStandardizedAttendanceSummary(employeeId, currentMonth, currentYear);

    const canonical = await calculateCanonicalMonthlyBreakdown(employeeId, currentMonth, currentYear);

    // 4. Get Unified Leave Balance Summary (Single Source of Truth)
    const { getEmployeeLeaveBalanceSummary } = await import("../services/leaveBalanceSummaryService.js");
    const leaveSummary = await getEmployeeLeaveBalanceSummary(employeeId, targetDate);

    // Initialize response data with standardized counts
    const dashboardData = {
      attendance: {
        present: summaryData.present,
        late: summaryData.late,
        wfh: summaryData.wfh,
        absent: summaryData.absent,
        leave: summaryData.leave,
        workingDays: canonical.countedDays,
        workedDays: canonical.countedDays,
        monthTotalWorkingDays: canonical.totalWorkingDays,
        trend: (canonical.countedDays) / (canonical.totalWorkingDays || 1) >= 0.95 ? "+2.5%" : "+0%"
      },
      leaveBalance: {
        ...leaveSummary,
        progress: summaryData.workingDays || 0 // Using real-time summary
      },
      // continuousWorkingDays field is deprecated but kept for UI compatibility
      continuousWorkingDays: summaryData.workingDays || 0,
      salary: {
        monthly: employee.salary || 0,
        formatted: employee.salary ? `₹${(employee.salary / 1000).toFixed(0)}K` : "N/A"
      },
      performance: {
        rating: null,
        outOf: 5.0,
        status: "N/A"
      }
    };

    // 5. Get Latest Performance Rating
    const Performance = (await import("../models/Performance.js")).default;
    const latestPerformance = await Performance.findOne({
      employee: employee._id
    }).sort({ year: -1, month: -1 });

    if (latestPerformance && latestPerformance.rating) {
      let status = "Average";
      if (latestPerformance.rating >= 4.5) status = "Excellent";
      else if (latestPerformance.rating >= 4.0) status = "Very Good";
      else if (latestPerformance.rating >= 3.5) status = "Good";
      else if (latestPerformance.rating >= 3.0) status = "Average";
      else status = "Needs Improvement";

      dashboardData.performance = {
        rating: latestPerformance.rating,
        outOf: 5.0,
        status
      };
    }

    return res.status(200).json({
      success: true,
      message: "Dashboard summary fetched successfully",
      data: dashboardData,
    });

  } catch (error) {
    logger.error("Get Dashboard Summary Error:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching dashboard summary",
      error: error.message,
    });
  }
};


/**
 * STEP 3: Add Earned Leave (HR Only)
 * Increments earned leave balance and resets continuous working days
 */
const addEarnedLeave = async (req, res) => {
  try {
    const { id } = req.params;

    const employee = await Employee.findById(id);
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found",
      });
    }

    // Increment earned leave balance (Manual override by HR)
    employee.earnedLeaveBalance += 1;

    // Update new Continuous accrual stats
    if (!employee.leaveStats) {
      employee.leaveStats = { earnedLeave: 0, workingDaysProgress: 0 };
    }
    employee.leaveStats.earnedLeave = employee.earnedLeaveBalance;
    // Manual credit no longer resets working days progress as they are decoupled

    // Reset continuous working days counter (Legacy)
    employee.continuousWorkingDays = 0;

    // Record the date
    employee.lastEarnedLeaveDate = new Date();

    await employee.save();

    return res.status(200).json({
      success: true,
      message: "Earned leave added successfully",
      employee: {
        _id: employee._id,
        name: employee.name,
        earnedLeaveBalance: employee.earnedLeaveBalance,
        monthlyWorkingDays: employee.monthlyWorkingDays,
        lastEarnedLeaveDate: employee.lastEarnedLeaveDate,
      },
    });
  } catch (error) {
    logger.error("Add Earned Leave Error:", error);
    return res.status(500).json({
      success: false,
      message: "Error adding earned leave",
      error: error.message,
    });
  }
};

/**
 * STEP 7: Get Leave Summary (HR Dashboard)
 * Returns earned leave, sick leave, and continuous working days
 */
const getLeaveSummary = async (req, res) => {
  try {
    const { id } = req.params;

    const employee = await Employee.findById(id)
      .select("name employeeId earnedLeaveBalance sickLeaveBalance monthlyWorkingDays lastEarnedLeaveDate");

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found",
      });
    }

    // Use Unified Leave Balance Summary (Single Source of Truth)
    const { getEmployeeLeaveBalanceSummary } = await import("../services/leaveBalanceSummaryService.js");
    const leaveSummary = await getEmployeeLeaveBalanceSummary(id);

    return res.status(200).json({
      success: true,
      message: "Leave summary fetched successfully",
      data: {
        employeeId: employee._id,
        name: employee.name,
        employeeCode: employee.employeeId,
        earnedLeaveBalance: leaveSummary.earned.remaining,
        workingDaysProgress: employee.monthlyWorkingDays || 0, // This could also be real-time if needed
        sickLeaveBalance: leaveSummary.sick.remaining,
        casualLeave: {
          total: leaveSummary.casual.total,
          remaining: leaveSummary.casual.remaining
        },
        lastEarnedLeaveDate: employee.lastEarnedLeaveDate,
      },
    });
  } catch (error) {
    logger.error("Get Leave Summary Error:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching leave summary",
      error: error.message,
    });
  }
};


const getProfile = async (req, res) => {
  try {
    const userId = req.user._id;

    let employee = await Employee.findOne({ userId: userId })
      .populate("userId", { password: 0 })
      .populate("department")
      .populate("managerId", "name")
      .populate("reportingManagerId", "name employeeId");

    if (!employee) {
      // Fallback: If not an employee, at least return basic User info
      const user = await User.findById(userId).select("-password");
      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User record not found",
        });
      }
      return res.status(200).json({
        success: true,
        message: "Profile fetched from User record",
        isEmployee: false,
        employee: {
          userId: user,
          name: user.name,
          image: user.profileImage || "",
          employeeId: "N/A",
          departmentName: "N/A",
          designation: user.role === 'hr' ? 'HR' : (user.role === 'superadmin' ? 'Super Admin' : 'N/A'),
          dobFormatted: "N/A",
          joiningDateFormatted: "N/A",
        }
      });
    }

    // Check for reports - Support both Legacy (managerId) and Dynamic (reportingManagerId)
    const reportsCount = await Employee.countDocuments({ 
      $or: [
        { reportingManagerId: employee._id },
        { managerId: userId }
      ]
    });

    return res.status(200).json({
      success: true,
      message: "Profile fetched successfully",
      isEmployee: true,
      employee: {
        ...employee._doc,
        id: employee.employeeId,
        name: employee.userId?.name || "N/A",
        departmentName: employee.department?.dep_name || "N/A",
        dobFormatted: employee.dob ? new Date(employee.dob).toLocaleDateString() : "N/A",
        joiningDateFormatted: employee.joiningDate ? new Date(employee.joiningDate).toLocaleDateString() : "Not Available",
        image: employee.userId?.profileImage || "",
        hasReports: employee.isReportingManager || reportsCount > 0 || ["manager", "hr", "superadmin", "admin"].includes(employee.userId?.role)
      }
    });
  } catch (error) {
    logger.error("Get Profile Error:", error);
    return res.status(500).json({
      success: false,
      message: "Get profile server error",
      error: error.message,
    });
  }
};


const getNextEmployeeId = async (req, res) => {
  try {
    const nextId = await generateNextEmployeeId();

    return res.status(200).json({
      success: true,
      employeeId: nextId
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Error generating next Employee ID",
      error: error.message
    });
  }
};

const uploadDocument = async (req, res) => {
  try {
    const { id } = req.params;
    const { docType } = req.body;


    if (!req.file) {
      return res.status(400).json({ success: false, message: "No file uploaded" });
    }

    if (!docType) {
      return res.status(400).json({ success: false, message: "docType is required" });
    }

    const employee = await Employee.findById(id);
    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }

    // Update the specific document field
    employee[docType] = req.file.filename;
    employee[`${docType}Status`] = "Pending"; // Reset status to Pending on upload/re-upload
    await updateEmployeeVerificationFlag(employee);

    return res.status(200).json({
      success: true,
      message: "Document uploaded successfully",
      employee
    });
  } catch (error) {
    logger.error("[UPLOAD] ERROR:", error);
    return res.status(500).json({ success: false, message: "Error uploading document", error: error.message });
  }
};

const calculateEmploymentDurationObj = (joiningDate, lastWorkingDate) => {
  if (!joiningDate || !lastWorkingDate) return { years: 0, months: 0, days: 0 };
  const start = new Date(joiningDate);
  const end = new Date(lastWorkingDate);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return { years: 0, months: 0, days: 0 };
  
  let years = end.getFullYear() - start.getFullYear();
  let months = end.getMonth() - start.getMonth();
  let days = end.getDate() - start.getDate();
  
  if (days < 0) {
    months -= 1;
    const prevMonthEnd = new Date(end.getFullYear(), end.getMonth(), 0).getDate();
    days += prevMonthEnd;
  }
  
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  
  return {
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: Math.max(0, days)
  };
};

const deactivateEmployee = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      exitType,
      lastWorkingDay,
      reason,
      settlementAmount,
      settlementStatus,
      settlementDate,
      settlementRemarks
    } = req.body;

    const employee = await Employee.findById(id).populate("userId");
    if (!employee) return res.status(404).json({ success: false, message: "Employee not found" });

    if (!exitType || !lastWorkingDay || !reason) {
      return res.status(400).json({ success: false, message: "Exit Type, Last Working Day, and Exit Reason are required." });
    }

    const joiningDate = employee.joiningDate;
    const durationObj = calculateEmploymentDurationObj(joiningDate, lastWorkingDay);

    employee.status = "INACTIVE";
    employee.isActive = false;
    employee.isDeleted = false;
    employee.deletedAt = null;
    employee.lastWorkingDate = new Date(lastWorkingDay);

    const docFiles = {};
    if (req.files) {
      if (req.files.resignationLetter) docFiles.resignationLetter = req.files.resignationLetter[0].filename;
      if (req.files.clearanceForm) docFiles.clearanceForm = req.files.clearanceForm[0].filename;
      if (req.files.settlementDocuments) docFiles.settlementDocuments = req.files.settlementDocuments[0].filename;
    }

    employee.exitDetails = {
      ...employee.exitDetails?.toObject(),
      exitType,
      lastWorkingDay: new Date(lastWorkingDay),
      reason,
      employmentDuration: durationObj,
      settlementDetails: {
        amount: Number(settlementAmount) || 0,
        status: settlementStatus || "Pending",
        date: settlementDate ? new Date(settlementDate) : null,
        remarks: settlementRemarks || ""
      },
      documents: {
        ...employee.exitDetails?.documents,
        ...docFiles
      }
    };

    await employee.save();

    await User.findByIdAndUpdate(employee.userId, { isActive: false });

    await ExitAuditLog.create({
      employeeId: employee._id,
      employeeCode: employee.employeeId,
      employeeName: employee.name,
      actionType: "DEACTIVATE",
      performedBy: req.user._id,
      performedByName: req.user.name,
      performedByEmail: req.user.email,
      details: {
        exitType,
        lastWorkingDay,
        reason,
        employmentDuration: durationObj,
        settlementDetails: employee.exitDetails.settlementDetails
      }
    });

    logger.info(`[ExitManagement] Employee ${employee.employeeId} deactivated by ${req.user.email}`);

    return res.status(200).json({ success: true, message: "Employee deactivated successfully", employee });
  } catch (error) {
    logger.error("Deactivate Employee Error:", error);
    return res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

const terminateEmployee = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      terminationCategory,
      lastWorkingDay,
      reason,
      settlementAmount,
      settlementStatus,
      settlementDate,
      settlementRemarks,
      rehireEligibility
    } = req.body;

    const employee = await Employee.findById(id).populate("userId");
    if (!employee) return res.status(404).json({ success: false, message: "Employee not found" });

    if (!terminationCategory || !lastWorkingDay || !reason || !rehireEligibility) {
      return res.status(400).json({ success: false, message: "Termination Category, Last Working Day, Reason, and Rehire Eligibility are required." });
    }

    const joiningDate = employee.joiningDate;
    const durationObj = calculateEmploymentDurationObj(joiningDate, lastWorkingDay);

    employee.status = "TERMINATED";
    employee.isActive = false;
    employee.isDeleted = false; // Terminated employees remain queryable (not hard-deleted)
    employee.deletedAt = new Date();
    employee.lastWorkingDate = new Date(lastWorkingDay);

    const docFiles = {};
    if (req.files) {
      if (req.files.warningLetters) docFiles.warningLetters = req.files.warningLetters[0].filename;
      if (req.files.terminationLetter) docFiles.terminationLetter = req.files.terminationLetter[0].filename;
      if (req.files.investigationDocuments) docFiles.investigationDocuments = req.files.investigationDocuments[0].filename;
    }

    employee.exitDetails = {
      ...employee.exitDetails?.toObject(),
      terminationCategory,
      lastWorkingDay: new Date(lastWorkingDay),
      reason,
      employmentDuration: durationObj,
      rehireEligibility,
      settlementDetails: {
        amount: Number(settlementAmount) || 0,
        status: settlementStatus || "Pending",
        date: settlementDate ? new Date(settlementDate) : null,
        remarks: settlementRemarks || ""
      },
      documents: {
        ...employee.exitDetails?.documents,
        ...docFiles
      }
    };

    await employee.save();

    await User.findByIdAndUpdate(employee.userId, { isActive: false });

    await ExitAuditLog.create({
      employeeId: employee._id,
      employeeCode: employee.employeeId,
      employeeName: employee.name,
      actionType: "TERMINATE",
      performedBy: req.user._id,
      performedByName: req.user.name,
      performedByEmail: req.user.email,
      details: {
        terminationCategory,
        lastWorkingDay,
        reason,
        employmentDuration: durationObj,
        rehireEligibility,
        settlementDetails: employee.exitDetails.settlementDetails
      }
    });

    logger.info(`[ExitManagement] Employee ${employee.employeeId} terminated by ${req.user.email}`);

    return res.status(200).json({ success: true, message: "Employee terminated successfully", employee });
  } catch (error) {
    logger.error("Terminate Employee Error:", error);
    return res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

const restoreEmployee = async (req, res) => {
  try {
    const { id } = req.params;
    const employee = await Employee.findById(id);
    if (!employee) return res.status(404).json({ success: false, message: "Employee not found" });

    employee.status = "APPROVED";
    employee.isActive = true;
    employee.isDeleted = false;
    employee.deletedAt = null;
    employee.lastWorkingDate = null;

    if (!employee.exitDetails) {
      employee.exitDetails = {};
    }
    employee.exitDetails.restoration = {
      isRestored: true,
      restoredAt: new Date(),
      restoredBy: req.user._id
    };

    await employee.save();

    await User.findByIdAndUpdate(employee.userId, { isActive: true });

    await ExitAuditLog.create({
      employeeId: employee._id,
      employeeCode: employee.employeeId,
      employeeName: employee.name,
      actionType: "RESTORE",
      performedBy: req.user._id,
      performedByName: req.user.name,
      performedByEmail: req.user.email,
      details: {
        restoredAt: new Date()
      }
    });

    logger.info(`[ExitManagement] Employee ${employee.employeeId} restored by ${req.user.email}`);

    return res.status(200).json({ success: true, message: "Employee restored successfully", employee });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

const removeEmployeeFromTeam = async (req, res) => {
  try {
    const { id } = req.params;
    const employee = await Employee.findById(id);
    if (!employee) return res.status(404).json({ success: false, message: "Employee not found" });

    employee.managerId = null;
    await employee.save();

    return res.status(200).json({ success: true, message: "Employee removed from team successfully" });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

const updateEmployeeStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const userRole = req.user.role;

    if (!["APPROVED", "INACTIVE", "TERMINATED", "PENDING", "REJECTED"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }

    // Role-based restriction: HR can't terminate
    if (userRole === "hr" && status === "TERMINATED") {
      return res.status(403).json({
        success: false,
        message: "Unauthorized: Only Super Admin can perform employee termination."
      });
    }

    const employee = await Employee.findById(id);
    if (!employee) return res.status(404).json({ success: false, message: "Employee not found" });

    // Apply the requested status
    employee.status = status;

    // Sync flags
    if (status === "TERMINATED") {
      employee.isDeleted = true;
      employee.deletedAt = new Date();
    } else {
      employee.isDeleted = false;
      employee.deletedAt = null;
    }

    await employee.save();

    // Sync User Account Access
    // APPROVED = true, INACTIVE/TERMINATED/PENDING/REJECTED = false
    const isActive = status === "APPROVED";
    await User.findByIdAndUpdate(employee.userId, { isActive });

    return res.status(200).json({
      success: true,
      message: status === "APPROVED" ? "Employee reactivated successfully." : `Employee status updated to ${status} successfully`,
      employee
    });
  } catch (error) {
    logger.error("Status update error:", error);
    return res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

const approveEmployee = async (req, res) => {
  try {
    if (req.user.role !== "superadmin") {
      return res.status(403).json({ success: false, message: "Unauthorized: Only Super Admin can approve employees" });
    }

    const { id } = req.params;
    const employee = await Employee.findById(id).populate("userId");
    if (!employee) return res.status(404).json({ success: false, message: "Employee not found" });

    employee.status = "APPROVED";
    employee.isActive = true;
    await employee.save();

    // Ensure User account is active so they can log in
    if (employee.userId) {
      await User.findByIdAndUpdate(employee.userId._id || employee.userId, { isActive: true });
    }

    let emailSent = false;
    let emailError = null;

    // Trigger Onboarding Email
    try {
      // Since we don't store plain passwords, and this is a post-creation approval,
      // we generate a NEW password now and send it to the employee.
      const newPassword = generateRandomPassword();
      const hashedPassword = await bcrypt.hash(newPassword, 10);

      await User.findByIdAndUpdate(employee.userId._id || employee.userId, {
        password: hashedPassword,
        isActive: true
      });

      emailSent = await sendEmployeeWelcomeEmail(employee.userId.email, newPassword, employee.userId.name);
      if (!emailSent) {
        emailError = "Onboarding email service skipped or failed.";
      }
    } catch (sendError) {
      emailError = sendError.message;
      logger.error(`[Employee] Failed to send welcome email to ${employee.userId?.email}:`, sendError);
    }

    return res.status(200).json({
      success: true,
      message: emailSent
        ? "Employee approved successfully and welcome email sent."
        : "Employee approved successfully, but the welcome email could not be sent.",
      emailSent,
      ...(emailError && { emailError }),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

const rejectEmployee = async (req, res) => {
  try {
    const { id } = req.params;
    const employee = await Employee.findById(id);
    if (!employee) return res.status(404).json({ success: false, message: "Employee not found" });

    employee.status = "REJECTED";
    employee.isActive = false;
    await employee.save();

    return res.status(200).json({ success: true, message: "Employee request rejected" });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};


const verifyContactInfo = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, remarks } = req.body; // "Verified" or "Rejected"

    if (!["Verified", "Rejected"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }

    const employee = await Employee.findById(id);
    if (!employee) return res.status(404).json({ success: false, message: "Employee not found" });

    if (status === "Verified") {
      // Move pending data to main fields
      if (employee.pendingContactInfo.personalEmail) employee.personalEmail = employee.pendingContactInfo.personalEmail;
      if (employee.pendingContactInfo.phoneNumber) employee.phoneNumber = employee.pendingContactInfo.phoneNumber;
      if (employee.pendingContactInfo.emergencyContact) employee.emergencyContact = employee.pendingContactInfo.emergencyContact;
      if (employee.pendingContactInfo.address) employee.address = employee.pendingContactInfo.address;

      employee.contactInfoStatus = "Verified";
      employee.pendingContactInfo = {};
      employee.contactInfoRemarks = "";
    } else {
      employee.contactInfoStatus = "Rejected";
      employee.contactInfoRemarks = remarks || "Rejected by HR";
    }

    await updateEmployeeVerificationFlag(employee);
    return res.status(200).json({ success: true, message: `Contact information ${status.toLowerCase()} successfully`, employee });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

const verifyDocument = async (req, res) => {
  try {
    const { id } = req.params;
    const { docType, status, remarks } = req.body;

    if (!["Verified", "Rejected"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }

    const employee = await Employee.findById(id);
    if (!employee) return res.status(404).json({ success: false, message: "Employee not found" });

    employee[`${docType}Status`] = status;
    employee[`${docType}Remarks`] = remarks || "";

    await updateEmployeeVerificationFlag(employee);
    return res.status(200).json({ success: true, message: `Document ${status.toLowerCase()} successfully`, employee });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

const resetPassword = async (req, res) => {
  try {
    if (!["superadmin", "hr", "admin"].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: "Unauthorized: You do not have permission to reset passwords" });
    }

    const { id } = req.params;
    const employee = await Employee.findById(id).populate("userId");

    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }

    if (!employee.userId) {
      return res.status(404).json({ success: false, message: "User account not found" });
    }

    const newPassword = generateRandomPassword();
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await User.findByIdAndUpdate(employee.userId._id, { password: hashedPassword });

    try {
      await sendAdminResetPasswordEmail(employee.userId.email, newPassword, employee.userId.name);
    } catch (emailError) {
      logger.error("Failed to send password reset email:", emailError);
    }

    return res.status(200).json({
      success: true,
      message: "Password reset successfully and email sent to employee.",
      newPassword: newPassword // Returning plain password for HR to see temporarily
    });
  } catch (error) {
    logger.error("Reset Password Error:", error);
    return res.status(500).json({ success: false, message: "Error resetting password", error: error.message });
  }
};

// --- PATCH /:id/reporting-manager ---
const assignReportingManager = async (req, res) => {
  try {
    const { id } = req.params;
    const { reportingManagerId } = req.body;

    const employee = await Employee.findById(id);
    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee not found." });
    }

    // Allow clearing the reporting manager (set to null)
    if (reportingManagerId === null || reportingManagerId === undefined || reportingManagerId === "") {
      employee.reportingManagerId = null;
      await employee.save();
      return res.status(200).json({ success: true, message: "Reporting manager removed successfully." });
    }

    // Cannot be their own reporting manager
    if (reportingManagerId === id || reportingManagerId === employee._id.toString()) {
      return res.status(400).json({ success: false, message: "An employee cannot be their own reporting manager." });
    }

    // 2. Validate Reporting Manager eligibility
    const reportingMgr = await Employee.findById(reportingManagerId);
    if (!reportingMgr) {
      return res.status(404).json({ success: false, message: "Reporting Manager not found." });
    }

    if (!reportingMgr.isActive) {
      return res.status(400).json({ success: false, message: "Reporting Manager must be an active employee." });
    }

    if (!reportingMgr.isReportingManager) {
      return res.status(400).json({ success: false, message: "Selected employee is not eligible to be a Reporting Manager." });
    }

    // 3. Basic circular check

    // Basic circular check: the RM cannot already report to this employee
    if (reportingMgr.reportingManagerId && reportingMgr.reportingManagerId.toString() === id) {
      return res.status(400).json({ success: false, message: "Circular reporting relationship detected. The selected employee already reports to this employee." });
    }

    employee.reportingManagerId = new mongoose.Types.ObjectId(reportingManagerId);
    await employee.save();

    const updated = await Employee.findById(id)
      .populate("reportingManagerId", "name employeeId")
      .populate("managerId", "name")
      .populate("department");

    return res.status(200).json({ success: true, message: "Reporting manager assigned successfully.", employee: updated });
  } catch (error) {
    logger.error("Assign Reporting Manager Error:", error);
    return res.status(500).json({ success: false, message: "Error assigning reporting manager.", error: error.message });
  }
};

export {
  addEmployee,
  addEarnedLeave,
  fetchEmployeeByDepId,
  getDashboardSummary,
  getEmployee,
  getEmployeeByUserId,
  getEmployees,
  getEmployeesByManager,
  getLeaveSummary,
  getManagers,
  updateEmployee,
  getProfile,
  getNextEmployeeId,
  uploadDocument,
  deactivateEmployee,
  terminateEmployee,
  restoreEmployee,
  removeEmployeeFromTeam,
  updateEmployeeStatus,
  approveEmployee,
  rejectEmployee,
  verifyContactInfo,
  verifyDocument,
  resetPassword,
  assignReportingManager
};
