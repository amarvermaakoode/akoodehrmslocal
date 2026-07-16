import mongoose from "mongoose";

const fieldSnapshotSchema = new mongoose.Schema({
  status: { type: String },
  checkIn: { type: String },
  checkOut: { type: String },
  workingHours: { type: String },
  isPaid: { type: Boolean },
  leaveType: { type: String, default: null },
  isAutoDeducted: { type: Boolean },
  autoLeaveProcessed: { type: Boolean },
  lopApplied: { type: Number },
  isManualEdit: { type: Boolean },
}, { _id: false });

const deltaSchema = new mongoose.Schema({
  lopDelta: { type: Number, default: 0 },
  casualLeaveDelta: { type: Number, default: 0 },
  sickLeaveDelta: { type: Number, default: 0 },
  earnedLeaveDelta: { type: Number, default: 0 },
  payrollImpactAmount: { type: Number, default: 0 },
  payrollLocked: { type: Boolean, default: false },
  payrollAdjustmentQueued: { type: Boolean, default: false },
}, { _id: false });

const attendanceAuditLogSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
      index: true,
    },
    attendanceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Attendance",
      required: true,
      index: true,
    },
    date: {
      type: String, // YYYY-MM-DD
      required: true,
    },
    oldStatus: {
      type: String,
    },
    newStatus: {
      type: String,
    },
    action: {
      type: String, // e.g., "AUTO_ADJUSTMENT", "MIGRATION", "MANUAL_EDIT"
      required: true,
    },
    leaveTypeUsed: {
      type: String, // "CL", "SL", "EL", "LOP"
    },
    leaveAmount: {
      type: Number, // 0.5 or 1.0
    },
    previousBalance: {
      type: Number,
    },
    updatedBalance: {
      type: Number,
    },
    payrollImpact: {
      type: String, // e.g., "PAID", "UNPAID"
    },
    reason: {
      type: String,
    },
    migrationId: {
      type: String, // To group changes made by a single migration run
      index: true,
    },
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User", // Can be System User ID or HR User ID
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
    },

    // V1 manual-edit audit (added by attendance correction workflow).
    // Captures the full before/after snapshot, computed deltas, IP, and the
    // exact preview shown to HR at confirmation time so disputes can be replayed.
    editedByRole: {
      type: String,
      enum: ["hr", "superadmin", "manager", "admin"],
    },
    ipAddress: { type: String },
    before: { type: fieldSnapshotSchema },
    after: { type: fieldSnapshotSchema },
    deltas: { type: deltaSchema },
    previewShown: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true }
);

attendanceAuditLogSchema.index({ employeeId: 1, date: 1, createdAt: -1 });

const AttendanceAuditLog = mongoose.models.AttendanceAuditLog || mongoose.model("AttendanceAuditLog", attendanceAuditLogSchema);
export default AttendanceAuditLog;
