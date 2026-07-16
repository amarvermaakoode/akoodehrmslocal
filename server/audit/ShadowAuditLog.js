import mongoose from "mongoose";

/**
 * SHADOW AUDIT LOG
 *
 * Stores structured mismatch records emitted by the shadow validation layer.
 * Read-only by design - production code never updates or deletes these.
 * Queried by the /api/audit monitoring endpoints.
 *
 * auditType values:
 *   PAYROLL_SHADOW        - dual payroll engine comparison
 *   SUMMARY_ENGINE        - attendance summary engine comparison
 *   LEAVE_BALANCE_DRIFT   - stored vs computed leave balance
 *   LEAVE_DEDUCTION_RISK  - pre-deduction validation failure
 *   AUTO_DEDUCTION        - post-deduction resolution inconsistency
 *   ATTENDANCE_TYPE       - attendanceType field corruption detected
 */

const shadowAuditLogSchema = new mongoose.Schema(
  {
    auditType: {
      type: String,
      required: true,
      enum: [
        "PAYROLL_SHADOW",
        "SUMMARY_ENGINE",
        "LEAVE_BALANCE_DRIFT",
        "LEAVE_DEDUCTION_RISK",
        "AUTO_DEDUCTION",
        "ATTENDANCE_TYPE",
      ],
      index: true,
    },
    severity: {
      type: String,
      required: true,
      enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
      index: true,
    },
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      index: true,
    },
    employeeCode: { type: String },
    date: { type: String },          // YYYY-MM-DD for attendance/leave events
    month: { type: Number },          // 1-12 for payroll events
    year: { type: Number },
    callsite: { type: String },       // function that triggered the audit
    // Structured diff payload - shape varies by auditType
    payload: { type: mongoose.Schema.Types.Mixed, required: true },
    // Resolved = manually acknowledged by HR/admin
    resolved: { type: Boolean, default: false, index: true },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    resolvedAt: { type: Date },
    resolvedNote: { type: String },
  },
  { timestamps: true }
);

// Compound and single indexes for the most common dashboard queries
shadowAuditLogSchema.index({ createdAt: -1 });
shadowAuditLogSchema.index({ auditType: 1, severity: 1, createdAt: -1 });
shadowAuditLogSchema.index({ employeeId: 1, auditType: 1, createdAt: -1 });
shadowAuditLogSchema.index({ resolved: 1, severity: 1, createdAt: -1 });
shadowAuditLogSchema.index({ month: 1, year: 1, auditType: 1 });

const ShadowAuditLog =
  mongoose.models.ShadowAuditLog ||
  mongoose.model("ShadowAuditLog", shadowAuditLogSchema);

export default ShadowAuditLog;
