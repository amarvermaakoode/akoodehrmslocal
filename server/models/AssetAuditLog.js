import mongoose from "mongoose";

const assetAuditLogSchema = new mongoose.Schema(
  {
    asset: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CompanyAsset",
      required: true,
      index: true,
    },
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
      index: true,
    },
    action: {
      type: String,
      enum: [
        "Created",
        "Updated",
        "Submitted",
        "Approved",
        "Rejected",
        "ReturnVerified",
      ],
      required: true,
      index: true,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    performedByName: { type: String, required: true },
    performedByRole: { type: String, required: true },
    remarks: { type: String },
    snapshot: { type: mongoose.Schema.Types.Mixed }, // asset state at time of action
  },
  { timestamps: true }
);

assetAuditLogSchema.index({ asset: 1, createdAt: -1 });

const AssetAuditLog =
  mongoose.models.AssetAuditLog ||
  mongoose.model("AssetAuditLog", assetAuditLogSchema);

export default AssetAuditLog;
