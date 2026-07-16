import mongoose from "mongoose";

const payrollAuditLogSchema = new mongoose.Schema({
  employeeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Employee",
    required: true,
    index: true
  },
  month: {
    type: Number,
    required: true,
    index: true
  },
  year: {
    type: Number,
    required: true,
    index: true
  },
  eventType: {
    type: String,
    required: true,
    enum: ["LOP_APPLIED", "INCENTIVE_ADDED", "DEDUCTION_ADDED", "OVERRIDE", "FINALIZED", "CALCULATION", "MANUAL_ADJUSTMENT"]
  },
  changeType: {
    type: String,
    required: true,
    enum: ["SYSTEM", "MANUAL_OVERRIDE", "USER_ACTION"]
  },
  description: {
    type: String
  },
  impact: {
    type: Number,
    default: 0
  },
  newValue: {
    type: Number
  },
  meta: {
    type: mongoose.Schema.Types.Mixed
  },
  performedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const PayrollAuditLog = mongoose.models.PayrollAuditLog || mongoose.model("PayrollAuditLog", payrollAuditLogSchema);
export default PayrollAuditLog;
