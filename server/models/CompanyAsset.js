import mongoose from "mongoose";

const ASSET_TYPES = [
  "Laptop", "Desktop", "Monitor", "Mobile", "SIM Card",
  "ID Card", "Access Card", "Headset", "Other"
];

const companyAssetSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
      index: true,
    },

    // Core asset details — locked after approval (employee cannot change)
    assetType: {
      type: String,
      enum: ASSET_TYPES,
      required: true,
    },
    assetName: {
      type: String,
      required: true,
      trim: true,
    },
    brandModel: {
      type: String,
      trim: true,
    },
    assetId: {
      type: String,
      trim: true,
    },
    allocationDate: {
      type: Date,
      required: true,
    },
    assetPhoto: {
      type: String, // file path via Multer
    },

    // Mutable asset details (employee can update even after approval)
    assetCondition: {
      type: String,
      trim: true,
    },
    remarks: {
      type: String,
      trim: true,
    },

    // Approval workflow
    status: {
      type: String,
      enum: ["Draft", "PendingApproval", "Approved", "Rejected"],
      default: "Draft",
      index: true,
    },
    submittedAt: { type: Date },
    rejectionRemark: { type: String, trim: true },

    // Approval record
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    approvedByName: { type: String },
    approvedAt: { type: Date },
    approvalRemarks: { type: String, trim: true },
    verificationNotes: { type: String, trim: true },

    // Return tracking (set during exit management)
    returnStatus: {
      type: String,
      enum: ["Allocated", "Returned", "Damaged", "Lost"],
      default: "Allocated",
      index: true,
    },
    returnDate: { type: Date },
    returnCondition: { type: String, trim: true },
    returnRemarks: { type: String, trim: true },
    returnPhoto: { type: String },
    returnVerifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    returnVerifiedByName: { type: String },
    returnVerifiedAt: { type: Date },
  },
  { timestamps: true }
);

// Compound index for fast per-employee queries filtered by status
companyAssetSchema.index({ employee: 1, status: 1 });
companyAssetSchema.index({ employee: 1, returnStatus: 1 });

const CompanyAsset =
  mongoose.models.CompanyAsset ||
  mongoose.model("CompanyAsset", companyAssetSchema);

export default CompanyAsset;
