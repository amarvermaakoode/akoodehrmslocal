import mongoose from "mongoose";
import { Schema } from "mongoose";

const idCardVerificationLogSchema = new Schema({
  employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
  tokenUsed: { type: String, required: true },
  requesterName: { type: String, required: true },
  requesterEmail: { type: String, required: true },
  reason: { type: String, required: true },
  otp: { type: String, required: true },
  otpExpiresAt: { type: Date, required: true },
  attempts: { type: Number, default: 0 },
  status: {
    type: String,
    enum: ["pending", "verified", "failed", "expired"],
    default: "pending"
  },
  scannedAt: { type: Date, default: Date.now }
});

// Index to automatically expire logs after 24 hours to keep DB clean
idCardVerificationLogSchema.index({ scannedAt: 1 }, { expireAfterSeconds: 86400 });

const IdCardVerificationLog = mongoose.models.IdCardVerificationLog || mongoose.model("IdCardVerificationLog", idCardVerificationLogSchema);
export default IdCardVerificationLog;
