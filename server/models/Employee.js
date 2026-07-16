import mongoose from "mongoose";
import { Schema } from "mongoose";

const employeeSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  employeeId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  dob: { type: Date, required: true },
  gender: { type: String, required: true },
  maritalStatus: { type: String, required: true },
  designation: { type: String, required: true },
  department: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
  salary: { type: Number, required: true },
  annualCTC: { type: Number, default: 0 }, // Lakhs Per Annum (LPA)
  monthlySalary: { type: Number, default: 0 }, // Gross Fixed Monthly Salary (LPA * 100000 / 12)
  stipendAmount: { type: Number, required: false }, // For Research & Innovation stipend employees
  // TODO: Future migration - Add compensationType: { type: String, enum: ["salary", "stipend"], default: "salary" }
  // to avoid relying strictly on department name comparison.
  image: { type: String },
  managerId: { type: Schema.Types.ObjectId, ref: 'User', required: false }, // Manager assignment (optional)
  reportingManagerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', default: null, index: true }, // Dynamic reporting manager (Employee-based)
  isReportingManager: { type: Boolean, default: false, index: true }, // Controls if this employee can be assigned as an RM
  status: {
    type: String,
    enum: ["APPROVED", "INACTIVE", "TERMINATED", "PENDING", "REJECTED"],
    default: "APPROVED"
  },
  createdByRole: {
    type: String,
    enum: ["hr", "superadmin"],
    required: true
  },
  isActive: { type: Boolean, default: true },
  isDeleted: { type: Boolean, default: false },
  lastContinuousWorkingDayUpdate: { type: Date, default: null },
  isUpdated: { type: Boolean, default: false },
  verificationStatus: {
    type: String,
    enum: ["none", "pending", "verified", "rejected"],
    default: "none"
  },
  deletedAt: { type: Date, default: null },
  attendanceMode: {
    type: String,
    enum: ["STRICT", "FLEXIBLE"],
    default: "FLEXIBLE"
  },

  // ID Card System
  idCard: {
    token: { type: String },
    generatedAt: { type: Date },
    status: {
      type: String,
      enum: ["active", "revoked"],
      default: "active"
    }
  },
  bloodGroup: { type: String, required: false },
  parentName: { type: String, required: false },

  // Contact Information
  personalEmail: { type: String, required: false },
  phoneNumber: { type: String, required: false },
  emergencyContact: { type: String, required: false },
  address: { type: String, required: false },
  contactInfoStatus: {
    type: String,
    enum: ["Not Submitted", "Pending", "Verified", "Rejected"],
    default: "Not Submitted"
  },
  contactInfoRemarks: { type: String, required: false },
  pendingContactInfo: {
    personalEmail: { type: String },
    phoneNumber: { type: String },
    emergencyContact: { type: String },
    address: { type: String }
  },

  // Job Details
  joiningDate: { type: Date, required: false },
  onboardingDate: { type: Date, required: false },
  lastWorkingDate: { type: Date, required: false, default: null }, // Set when employee resigns/is terminated
  exitDetails: {
    exitType: { type: String, default: null },
    terminationCategory: { type: String, default: null },
    lastWorkingDay: { type: Date, default: null },
    reason: { type: String, default: null },
    employmentDuration: {
      years: { type: Number, default: 0 },
      months: { type: Number, default: 0 },
      days: { type: Number, default: 0 }
    },
    settlementDetails: {
      amount: { type: Number, default: 0 },
      status: { type: String, default: 'Pending' },
      date: { type: Date, default: null },
      remarks: { type: String, default: null }
    },
    rehireEligibility: { type: String, default: null },
    documents: {
      resignationLetter: { type: String, default: null },
      clearanceForm: { type: String, default: null },
      settlementDocuments: { type: String, default: null },
      warningLetters: { type: String, default: null },
      terminationLetter: { type: String, default: null },
      investigationDocuments: { type: String, default: null }
    },
    restoration: {
      isRestored: { type: Boolean, default: false },
      restoredAt: { type: Date, default: null },
      restoredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
    }
  },

  // Documents (Paths to uploaded files)
  appointmentLetter: { type: String, required: false },
  appointmentLetterStatus: {
    type: String,
    enum: ["Not Submitted", "Pending", "Verified", "Rejected"],
    default: "Not Submitted"
  },
  appointmentLetterRemarks: { type: String, required: false },

  idProof: { type: String, required: false },
  idProofStatus: {
    type: String,
    enum: ["Not Submitted", "Pending", "Verified", "Rejected"],
    default: "Not Submitted"
  },
  idProofRemarks: { type: String, required: false },

  addressProof: { type: String, required: false },
  addressProofStatus: {
    type: String,
    enum: ["Not Submitted", "Pending", "Verified", "Rejected"],
    default: "Not Submitted"
  },
  addressProofRemarks: { type: String, required: false },

  highestQualification: { type: String, required: false },
  highestQualificationStatus: {
    type: String,
    enum: ["Not Submitted", "Pending", "Verified", "Rejected"],
    default: "Not Submitted"
  },
  highestQualificationRemarks: { type: String, required: false },

  // Financial Information (for Payslip)
  bankName: { type: String, required: false },
  accountNumber: { type: String, required: false },
  bankIFSC: { type: String, required: false },
  uanNumber: { type: String, required: false },
  pan: { type: String, required: false },
  pfNumber: { type: String, required: false },
  panNumber: {
    type: String,
    required: false,
    trim: true,
    uppercase: true,
    match: [/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, "Please fill a valid PAN number"]
  },

  // Enhanced Leave System Fields (Legacy)
  earnedLeaveBalance: { type: Number, default: 0 }, // Earned leave balance (manually added by HR)
  sickLeaveBalance: { type: Number, default: 7 },
  casualLeaveBalance: { type: Number, default: 0 },
  continuousWorkingDays: { type: Number, default: 0 }, // Counter for continuous working days
  lastEarnedLeaveDate: { type: Date, default: null }, // Last date earned leave was added
  lastELCreditMonth: { type: String, default: null }, // Format: "YYYY-MM"
  lastCLCreditQuarter: { type: String, default: null }, // Format: "YYYY-Q1", "YYYY-Q2", etc.
  lastCLCreditCycle: { type: String, default: null }, // Format: "YYYY-Q1", "YYYY-Q2", etc.
  lastContinuousWorkingDayUpdate: { type: Date, default: null }, // Last date continuous working days was updated (prevents double-counting)

  // Continuous EL Accrual System (New)
  leaveStats: {
    earnedLeave: { type: Number, default: 0 },
    workingDaysProgress: { type: Number, default: 0 } // e.g., 7.5 / 20
  },

  monthlyWorkingDays: { type: Number, default: 0 }, // Track total working days in the current month

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

// Optimization Indexes
employeeSchema.index({ isDeleted: 1, status: 1 });
employeeSchema.index({ userId: 1 });
employeeSchema.index({ managerId: 1 });
employeeSchema.index({ joiningDate: 1 });
employeeSchema.index({ createdAt: 1 });

const Employee = mongoose.models.Employee || mongoose.model("Employee", employeeSchema);
export default Employee;

