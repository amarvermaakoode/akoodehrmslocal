import Employee from "../models/Employee.js";
import User from "../models/User.js";
import IdCardVerificationLog from "../models/IdCardVerificationLog.js";
import crypto from "crypto";
import logger from "../utils/logger.js";
import { sendEmail } from "../lib/emailService.js";
import { getIdCardOtpEmailHtml } from "../lib/emailTemplates.js";

const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

const cleanImageFilename = (image) => {
  if (!image) return null;
  if (image.startsWith("http://") || image.startsWith("https://")) {
    try {
      const url = new URL(image);
      const uploadsIdx = url.pathname.indexOf("/uploads/");
      if (uploadsIdx !== -1) {
        return url.pathname.slice(uploadsIdx + 1); // e.g. "uploads/filename.png"
      }
      return url.pathname.split("/").pop();
    } catch (e) {
      return image.split("/").pop();
    }
  }
  return image;
};

export const verifyToken = async (req, res) => {
  try {
    const { token } = req.params;

    if (!token) {
      return res.status(400).json({ success: false, message: "Token is required" });
    }

    const employee = await Employee.findOne({ "idCard.token": token });

    if (!employee) {
      return res.status(404).json({ success: false, message: "Invalid verification token" });
    }

    if (employee.idCard.status === "revoked" || !employee.isActive || employee.isDeleted) {
      return res.status(403).json({ success: false, message: "This ID card is no longer active." });
    }

    return res.status(200).json({
      success: true,
      message: "Token is valid. Proceed to OTP verification."
    });

  } catch (error) {
    logger.error("Verify Token Error:", error);
    return res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

export const generateOtpForVerification = async (req, res) => {
  try {
    const { token, requesterName, requesterEmail, reason } = req.body;

    if (!token || !requesterName || !requesterEmail || !reason) {
      return res.status(400).json({ success: false, message: "All fields are required" });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(requesterEmail)) {
      return res.status(400).json({ success: false, message: "Invalid email address format" });
    }

    const employee = await Employee.findOne({ "idCard.token": token }).populate("userId", "email");

    if (!employee) {
      return res.status(404).json({ success: false, message: "Invalid verification token" });
    }

    if (employee.idCard.status === "revoked" || !employee.isActive || employee.isDeleted) {
      return res.status(403).json({ success: false, message: "This ID card is no longer active." });
    }

    // Allow any valid email address to request OTP for public emergency access.
    // Logging of the entered requesterEmail is handled in the IdCardVerificationLog below.

    // Rate limiting: max 3 OTP requests per 5 minutes per email+employee combo
    const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000);
    const recentRequests = await IdCardVerificationLog.countDocuments({
      employeeId: employee._id,
      requesterEmail: requesterEmail.trim().toLowerCase(),
      scannedAt: { $gt: fiveMinsAgo }
    });

    if (recentRequests >= 3) {
      return res.status(429).json({ success: false, message: "Too many requests. Please try again later." });
    }

    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    const log = new IdCardVerificationLog({
      employeeId: employee._id,
      tokenUsed: token,
      requesterName,
      requesterEmail: requesterEmail.trim().toLowerCase(),
      reason,
      otp,
      otpExpiresAt: expiresAt,
      status: "pending"
    });

    await log.save();

    // Send OTP via email
    const html = getIdCardOtpEmailHtml({
      requesterName,
      otp,
      employeeName: employee.name,
      expiresInMinutes: 5
    });

    const emailSent = await sendEmail({
      to: requesterEmail.trim(),
      subject: "PeopleSphere | ID Card Verification OTP",
      html,
      text: `Hello ${requesterName},\n\nYour OTP for ID card verification of ${employee.name} is: ${otp}\n\nThis OTP is valid for 5 minutes. Do not share it with anyone.`
    });

    logger.info(`[ID Card OTP] Generated for employee ${employee.name}, sent to ${requesterEmail}. Email sent: ${emailSent}`);

    return res.status(200).json({
      success: true,
      message: emailSent
        ? "OTP sent successfully to your email address."
        : "OTP generated but email delivery failed. Please try again."
    });

  } catch (error) {
    logger.error("Generate OTP Error:", error);
    return res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

export const validateOtpForVerification = async (req, res) => {
  try {
    const { token, requesterEmail, otp } = req.body;

    if (!token || !requesterEmail || !otp) {
      return res.status(400).json({ success: false, message: "All fields are required" });
    }

    const employee = await Employee.findOne({ "idCard.token": token })
      .populate('department', 'dep_name')
      .populate('userId', 'profileImage');

    if (!employee) {
      return res.status(404).json({ success: false, message: "Invalid verification token" });
    }

    // Find the latest pending OTP log for this email & employee
    const log = await IdCardVerificationLog.findOne({
      employeeId: employee._id,
      tokenUsed: token,
      requesterEmail: requesterEmail.trim().toLowerCase(),
      status: "pending"
    }).sort({ scannedAt: -1 });

    if (!log) {
      return res.status(404).json({ success: false, message: "No pending OTP request found" });
    }

    if (new Date() > log.otpExpiresAt) {
      log.status = "expired";
      await log.save();
      return res.status(400).json({ success: false, message: "OTP has expired. Please request a new one." });
    }

    log.attempts += 1;

    if (log.otp !== otp) {
      if (log.attempts >= 3) {
        log.status = "failed";
        await log.save();
        return res.status(400).json({ success: false, message: "Maximum attempts reached. Please request a new OTP." });
      }
      await log.save();
      return res.status(400).json({ success: false, message: `Invalid OTP. ${3 - log.attempts} attempts remaining.` });
    }

    // Success
    log.status = "verified";
    await log.save();

    return res.status(200).json({
      success: true,
      message: "Verified successfully",
      employee: {
        name: employee.name,
        employeeId: employee.employeeId,
        department: employee.department?.dep_name || "N/A",
        bloodGroup: employee.bloodGroup || "N/A",
        parentName: employee.parentName || "N/A",
        emergencyContact: employee.emergencyContact || employee.pendingContactInfo?.emergencyContact || employee.phoneNumber || employee.pendingContactInfo?.phoneNumber || "N/A",
        status: employee.status,
        image: cleanImageFilename(employee.userId?.profileImage || employee.image)
      }
    });

  } catch (error) {
    logger.error("Validate OTP Error:", error);
    return res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// Admin Endpoints
export const adminPreviewIdCard = async (req, res) => {
  try {
    const { employeeId } = req.params;

    const employee = await Employee.findById(employeeId)
      .populate('department', 'dep_name')
      .populate('userId', 'profileImage name');

    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }

    return res.status(200).json({
      success: true,
      employee: {
        id: employee._id,
        name: employee.userId?.name || employee.name,
        employeeId: employee.employeeId,
        department: employee.department?.dep_name || "N/A",
        bloodGroup: employee.bloodGroup || "N/A",
        image: cleanImageFilename(employee.userId?.profileImage || employee.image),
        idCardToken: employee.idCard?.token || null,
        idCardStatus: employee.idCard?.status || "inactive"
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

export const adminGenerateNewToken = async (req, res) => {
  try {
    const { employeeId } = req.params;

    const employee = await Employee.findById(employeeId);
    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }

    employee.idCard = {
      token: crypto.randomBytes(32).toString("hex"),
      generatedAt: new Date(),
      status: "active"
    };

    await employee.save();

    return res.status(200).json({
      success: true,
      message: "New ID card token generated successfully",
      token: employee.idCard.token
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

export const adminRevokeToken = async (req, res) => {
  try {
    const { employeeId } = req.params;

    const employee = await Employee.findById(employeeId);
    if (!employee) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }

    if (employee.idCard) {
      employee.idCard.status = "revoked";
      await employee.save();
    }

    return res.status(200).json({
      success: true,
      message: "ID card revoked successfully"
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};
