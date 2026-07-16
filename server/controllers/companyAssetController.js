import logger from "../utils/logger.js";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import CompanyAsset from "../models/CompanyAsset.js";
import AssetAuditLog from "../models/AssetAuditLog.js";
import Employee from "../models/Employee.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Core fields that employees cannot change once an asset is Approved
const LOCKED_FIELDS = ["assetType", "assetName", "assetId", "allocationDate", "assetPhoto"];

const isHROrAdmin = (role) => ["hr", "superadmin"].includes(role?.toLowerCase());

const writeAuditLog = async ({ assetId, employeeId, action, user, remarks, snapshot }) => {
  try {
    await AssetAuditLog.create({
      asset: assetId,
      employee: employeeId,
      action,
      performedBy: user._id,
      performedByName: user.name || user.email,
      performedByRole: user.role,
      remarks,
      snapshot,
    });
  } catch (err) {
    logger.error(`[AssetAudit] Failed to write audit log: ${err.message}`);
  }
};

// GET /api/assets/employee/:employeeId
export const getAssetsByEmployee = async (req, res) => {
  try {
    const { employeeId } = req.params;
    const role = req.user.role?.toLowerCase();

    if (role === "manager") {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    // Employee can only view their own assets
    if (role === "employee") {
      const self = await Employee.findOne({ userId: req.user._id }).select("_id");
      if (!self || self._id.toString() !== employeeId) {
        return res.status(403).json({ success: false, message: "Access denied" });
      }
    }

    const assets = await CompanyAsset.find({ employee: employeeId })
      .populate("approvedBy", "name email")
      .populate("returnVerifiedBy", "name email")
      .sort({ createdAt: -1 });

    return res.json({ success: true, assets });
  } catch (err) {
    logger.error(`[getAssetsByEmployee] ${err.message}`);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// POST /api/assets
export const createAsset = async (req, res) => {
  try {
    const role = req.user.role?.toLowerCase();

    if (role === "manager") {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    let employeeId = req.body.employeeId;

    // Employees can only create assets for themselves
    if (role === "employee") {
      const self = await Employee.findOne({ userId: req.user._id }).select("_id");
      if (!self) return res.status(404).json({ success: false, message: "Employee record not found" });
      employeeId = self._id;
    }

    if (!employeeId) {
      return res.status(400).json({ success: false, message: "employeeId is required" });
    }

    const assetPhoto = req.file ? req.file.filename : undefined;

    const asset = await CompanyAsset.create({
      employee: employeeId,
      assetType: req.body.assetType,
      assetName: req.body.assetName,
      brandModel: req.body.brandModel,
      assetId: req.body.assetId,
      allocationDate: req.body.allocationDate,
      assetCondition: req.body.assetCondition,
      remarks: req.body.remarks,
      ...(assetPhoto && { assetPhoto }),
      status: "Draft",
    });

    await writeAuditLog({
      assetId: asset._id,
      employeeId,
      action: "Created",
      user: req.user,
      snapshot: asset.toObject(),
    });

    return res.status(201).json({ success: true, asset });
  } catch (err) {
    logger.error(`[createAsset] ${err.message}`);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// PUT /api/assets/:id
export const updateAsset = async (req, res) => {
  try {
    const role = req.user.role?.toLowerCase();

    if (role === "manager") {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    const asset = await CompanyAsset.findById(req.params.id);
    if (!asset) return res.status(404).json({ success: false, message: "Asset not found" });

    // Employees: verify ownership and status-based edit rights
    if (role === "employee") {
      const self = await Employee.findOne({ userId: req.user._id }).select("_id");
      if (!self || asset.employee.toString() !== self._id.toString()) {
        return res.status(403).json({ success: false, message: "Access denied" });
      }
      if (asset.status === "PendingApproval") {
        return res.status(403).json({ success: false, message: "Cannot edit while pending approval" });
      }
      if (asset.status === "Approved") {
        return res.status(403).json({ success: false, message: "Approved assets cannot be edited by employees" });
      }
    }

    const updates = { ...req.body };
    delete updates.employeeId; // never allow re-assignment
    delete updates.status;     // status only changes via dedicated endpoints
    delete updates.approvedBy;
    delete updates.approvedAt;
    delete updates.returnStatus;
    delete updates.returnVerifiedBy;

    // Enforce field lock: HR/SA bypass, employees cannot change locked fields if Approved
    // (This is already blocked above for employees on Approved assets, but kept as defence-in-depth)
    if (role === "employee" && asset.status === "Approved") {
      LOCKED_FIELDS.forEach((f) => delete updates[f]);
    }

    if (req.file) {
      // Remove old photo if it exists
      if (asset.assetPhoto) {
        const oldPath = path.join(__dirname, "../uploads", asset.assetPhoto);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      updates.assetPhoto = req.file.filename;
    }

    Object.assign(asset, updates);
    await asset.save();

    await writeAuditLog({
      assetId: asset._id,
      employeeId: asset.employee,
      action: "Updated",
      user: req.user,
      snapshot: asset.toObject(),
    });

    return res.json({ success: true, asset });
  } catch (err) {
    logger.error(`[updateAsset] ${err.message}`);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// DELETE /api/assets/:id
export const deleteAsset = async (req, res) => {
  try {
    const role = req.user.role?.toLowerCase();

    if (role === "manager") {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    const asset = await CompanyAsset.findById(req.params.id);
    if (!asset) return res.status(404).json({ success: false, message: "Asset not found" });

    if (role === "employee") {
      const self = await Employee.findOne({ userId: req.user._id }).select("_id");
      if (!self || asset.employee.toString() !== self._id.toString()) {
        return res.status(403).json({ success: false, message: "Access denied" });
      }
      if (asset.status !== "Draft") {
        return res.status(403).json({ success: false, message: "Only draft assets can be deleted" });
      }
    }

    // Remove associated photo file
    if (asset.assetPhoto) {
      const filePath = path.join(__dirname, "../uploads", asset.assetPhoto);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }

    await CompanyAsset.findByIdAndDelete(req.params.id);

    return res.json({ success: true, message: "Asset deleted" });
  } catch (err) {
    logger.error(`[deleteAsset] ${err.message}`);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// PATCH /api/assets/:id/submit
export const submitAsset = async (req, res) => {
  try {
    const role = req.user.role?.toLowerCase();

    if (role === "manager") {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    const asset = await CompanyAsset.findById(req.params.id);
    if (!asset) return res.status(404).json({ success: false, message: "Asset not found" });

    if (role === "employee") {
      const self = await Employee.findOne({ userId: req.user._id }).select("_id");
      if (!self || asset.employee.toString() !== self._id.toString()) {
        return res.status(403).json({ success: false, message: "Access denied" });
      }
    }

    if (!["Draft", "Rejected"].includes(asset.status)) {
      return res.status(400).json({ success: false, message: `Cannot submit asset with status: ${asset.status}` });
    }

    asset.status = "PendingApproval";
    asset.submittedAt = new Date();
    asset.rejectionRemark = undefined;
    await asset.save();

    await writeAuditLog({
      assetId: asset._id,
      employeeId: asset.employee,
      action: "Submitted",
      user: req.user,
      snapshot: asset.toObject(),
    });

    return res.json({ success: true, asset });
  } catch (err) {
    logger.error(`[submitAsset] ${err.message}`);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// PATCH /api/assets/:id/approve
export const approveAsset = async (req, res) => {
  try {
    if (!isHROrAdmin(req.user.role)) {
      return res.status(403).json({ success: false, message: "Only HR or Super Admin can approve assets" });
    }

    const asset = await CompanyAsset.findById(req.params.id);
    if (!asset) return res.status(404).json({ success: false, message: "Asset not found" });

    if (asset.status !== "PendingApproval") {
      return res.status(400).json({ success: false, message: `Asset is not pending approval (current: ${asset.status})` });
    }

    asset.status = "Approved";
    asset.approvedBy = req.user._id;
    asset.approvedByName = req.user.name || req.user.email;
    asset.approvedAt = new Date();
    asset.approvalRemarks = req.body.approvalRemarks || "";
    asset.verificationNotes = req.body.verificationNotes || "";
    await asset.save();

    await writeAuditLog({
      assetId: asset._id,
      employeeId: asset.employee,
      action: "Approved",
      user: req.user,
      remarks: asset.approvalRemarks,
      snapshot: asset.toObject(),
    });

    return res.json({ success: true, asset });
  } catch (err) {
    logger.error(`[approveAsset] ${err.message}`);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// PATCH /api/assets/:id/reject
export const rejectAsset = async (req, res) => {
  try {
    if (!isHROrAdmin(req.user.role)) {
      return res.status(403).json({ success: false, message: "Only HR or Super Admin can reject assets" });
    }

    const asset = await CompanyAsset.findById(req.params.id);
    if (!asset) return res.status(404).json({ success: false, message: "Asset not found" });

    if (asset.status !== "PendingApproval") {
      return res.status(400).json({ success: false, message: `Asset is not pending approval (current: ${asset.status})` });
    }

    if (!req.body.rejectionRemark) {
      return res.status(400).json({ success: false, message: "Rejection remark is required" });
    }

    asset.status = "Rejected";
    asset.rejectionRemark = req.body.rejectionRemark;
    await asset.save();

    await writeAuditLog({
      assetId: asset._id,
      employeeId: asset.employee,
      action: "Rejected",
      user: req.user,
      remarks: asset.rejectionRemark,
      snapshot: asset.toObject(),
    });

    return res.json({ success: true, asset });
  } catch (err) {
    logger.error(`[rejectAsset] ${err.message}`);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// PATCH /api/assets/:id/return  — called from exit management
export const verifyReturn = async (req, res) => {
  try {
    if (!isHROrAdmin(req.user.role)) {
      return res.status(403).json({ success: false, message: "Only HR or Super Admin can verify asset returns" });
    }

    const asset = await CompanyAsset.findById(req.params.id);
    if (!asset) return res.status(404).json({ success: false, message: "Asset not found" });

    if (asset.status !== "Approved") {
      return res.status(400).json({ success: false, message: "Only approved assets can be return-verified" });
    }

    const { returnStatus, returnDate, returnCondition, returnRemarks } = req.body;

    if (!returnStatus || !["Returned", "Damaged", "Lost"].includes(returnStatus)) {
      return res.status(400).json({ success: false, message: "Valid returnStatus is required: Returned | Damaged | Lost" });
    }

    asset.returnStatus = returnStatus;
    asset.returnDate = returnDate || new Date();
    asset.returnCondition = returnCondition;
    asset.returnRemarks = returnRemarks;
    asset.returnVerifiedBy = req.user._id;
    asset.returnVerifiedByName = req.user.name || req.user.email;
    asset.returnVerifiedAt = new Date();
    if (req.file) asset.returnPhoto = req.file.filename;

    await asset.save();

    await writeAuditLog({
      assetId: asset._id,
      employeeId: asset.employee,
      action: "ReturnVerified",
      user: req.user,
      remarks: `${returnStatus} — ${returnRemarks || ""}`,
      snapshot: asset.toObject(),
    });

    return res.json({ success: true, asset });
  } catch (err) {
    logger.error(`[verifyReturn] ${err.message}`);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// GET /api/assets/:id/audit  — audit trail for HR/SA
export const getAuditLog = async (req, res) => {
  try {
    if (!isHROrAdmin(req.user.role)) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    const logs = await AssetAuditLog.find({ asset: req.params.id })
      .sort({ createdAt: -1 });

    return res.json({ success: true, logs });
  } catch (err) {
    logger.error(`[getAuditLog] ${err.message}`);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};
