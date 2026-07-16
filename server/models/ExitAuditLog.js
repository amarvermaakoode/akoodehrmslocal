import mongoose from "mongoose";

const exitAuditLogSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
      index: true,
    },
    employeeCode: {
      type: String,
      required: true,
    },
    employeeName: {
      type: String,
      required: true,
    },
    actionType: {
      type: String,
      enum: ["DEACTIVATE", "TERMINATE", "RESTORE"],
      required: true,
      index: true,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    performedByName: {
      type: String,
      required: true,
    },
    performedByEmail: {
      type: String,
      required: true,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
    },
  },
  { timestamps: true }
);

exitAuditLogSchema.index({ createdAt: -1 });

const ExitAuditLog =
  mongoose.models.ExitAuditLog ||
  mongoose.model("ExitAuditLog", exitAuditLogSchema);

export default ExitAuditLog;
