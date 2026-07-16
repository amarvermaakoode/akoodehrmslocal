import mongoose from "mongoose";

const leaveSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    leaveType: {
      type: String,
      required: false,
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    reason: { type: String, required: true },
    requestType: {
      type: String,
      enum: ["LEAVE", "WFH", "HALF_DAY"],
      default: "LEAVE",
    },
    leaveCategory: {
      type: String,
      enum: ["SICK", "CASUAL", "ANNUAL"],
      required: false,
    },
    halfDaySession: {
      type: String,
      enum: ["FIRST_HALF", "SECOND_HALF"],
      required: false,
    },
    managerStatus: {
      type: String,
      enum: ["pending", "approved", "rejected", "cancelled", "N/A"],
      default: "pending",
    },
    hrStatus: {
      type: String,
      enum: ["pending", "approved", "rejected", "cancelled", "N/A"],
      default: "pending",
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "rejected_final", "cancelled", "N/A"],
      default: "pending",
    },
    rejectionReason: {
      type: String,
      required: false,
    },
    rejectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    rejectedByRole: {
      type: String,
    },
    
    // New Decision Fields
    managerRemarks: { type: String },
    managerUpdatedAt: { type: Date },
    hrRemarks: { type: String },
    hrDecisionAt: { type: Date },
    adminRemarks: { type: String },
    adminDecisionAt: { type: Date },

    approvalType: {
      type: String,
      enum: ["NORMAL", "ADMIN_ONLY"],
      default: "NORMAL"
    },
    adminStatus: {
      type: String,
      enum: ["pending", "approved", "rejected", "N/A"],
      default: "N/A"
    },

    isFinalized: {
      type: Boolean,
      default: false,
    },
    isRewritten: {
      type: Boolean,
      default: false,
    },
    isDeducted: {
      type: Boolean,
      default: false,
    },
    parentRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Leave",
    },
    approvalSource: {
      type: String,
      enum: ["MANUAL", "AUTO"],
      default: "MANUAL"
    },
    statusHistory: [
      {
        status: String,
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        changedByRole: String,
        changedAt: { type: Date, default: Date.now },
        reason: String,
        action: String, // e.g., "rejected", "revised", "overridden"
      },
    ],
    approvalOwner: {
      type: String,
      enum: ["MANAGER", "HR"],
      default: "HR",
    },
    managerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    reportingManagerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
    approvedByRole: {
      type: String,
      enum: ["MANAGER", "HR", "SUPERADMIN", "REPORTING_MANAGER"],
    },
    approvedById: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    approvedAt: {
      type: Date,
    },
    currentApprover: {
      type: String,
      enum: ["Manager", "HR", "SuperAdmin", "ReportingManager"],
      default: null,
    },
    requestedByRole: {
      type: String,
      enum: ["EMPLOYEE", "HR", "MANAGER"],
      default: "EMPLOYEE",
    },
    handledByRole: {
      type: String,
      enum: ["MANAGER", "HR", "SUPER_ADMIN"],
      default: "HR",
    },
    pendingPastDate: {
      type: Boolean,
      default: false,
    },
    payrollLocked: {
      type: Boolean,
      default: false,
    },
    finalizationDeadline: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Optimization Indexes
leaveSchema.index({ employeeId: 1, startDate: -1 });
leaveSchema.index({ startDate: 1, endDate: 1 });
leaveSchema.index({ hrStatus: 1, managerStatus: 1 });
leaveSchema.index({ requestType: 1 });
leaveSchema.index({ isFinalized: 1 });

export default mongoose.models.Leave || mongoose.model("Leave", leaveSchema);


