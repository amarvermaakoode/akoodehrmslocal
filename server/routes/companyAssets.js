import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  getAssetsByEmployee,
  createAsset,
  updateAsset,
  deleteAsset,
  submitAsset,
  approveAsset,
  rejectAsset,
  verifyReturn,
  getAuditLog,
} from "../controllers/companyAssetController.js";
import { upload } from "../lib/fileUpload.js";

const router = express.Router();

const assetPhotoUpload = upload.single("assetPhoto");
const returnPhotoUpload = upload.single("returnPhoto");

// All routes require authentication
router.use(authMiddleware);

// List assets for an employee (visibility-controlled inside controller)
router.get("/employee/:employeeId", getAssetsByEmployee);

// Audit trail for a specific asset (HR/SA only)
router.get("/:id/audit", getAuditLog);

// Create a new asset (employee creates for self; HR/SA can specify employeeId)
router.post("/", assetPhotoUpload, createAsset);

// Update asset fields
router.put("/:id", assetPhotoUpload, updateAsset);

// Delete asset
router.delete("/:id", deleteAsset);

// Workflow transitions
router.patch("/:id/submit", submitAsset);
router.patch("/:id/approve", approveAsset);
router.patch("/:id/reject", rejectAsset);
router.patch("/:id/return", returnPhotoUpload, verifyReturn);

export default router;
