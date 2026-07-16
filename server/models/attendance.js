import mongoose from "mongoose";

const attendanceSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },

    date: {
      type: String, // YYYY-MM-DD
      required: true,
    },

    checkIn: {
      type: String, // "09:10 AM"
      default: "--",
    },

    checkInUTC: {
      type: Date,
    },

    checkOut: {
      type: String,
      default: "--",
    },

    checkOutUTC: {
      type: Date,
    },

    checkOutActual: {
      type: String, // "10:45 PM"
      default: "--",
    },

    checkOutActualUTC: {
      type: Date,
    },

    checkOutEffective: {
      type: String, // "07:30 PM"
      default: "--",
    },

    checkOutEffectiveUTC: {
      type: Date,
    },

    ipAddress: {
      type: String,
    },

    locationType: {
      type: String,
      enum: ["Office", "Outside", "WFH"],
    },

    location: {
      type: String,
      enum: ["Office", "Outside"],
    },

    workingHours: {
      type: String, // "8h 55m"
      default: "--",
    },

    status: {
      type: String,
      enum: ["Present", "Absent", "Late", "On Leave", "Half Day", "LEAVE", "WFH", "HALF_DAY", "Holiday", "Pending", "Auto Leave", "Absent (LOP)", "NOT_CHECKED_IN", "HOLIDAY", "WEEK_OFF", "Leave (Auto CL)", "Leave (Auto SL)", "Leave (Auto EL)", "LOP", "AUTO_ADJUSTED_LEAVE", "APPROVED_LEAVE", "PRESENT", "WEEKEND_OFF", "ABSENT", "LATE"],
      required: true,
    },

    isPaid: {
      type: Boolean,
      default: true,
    },
    lopApplied: {
      type: Number,
      default: 0,
    },

    autoLeaveProcessed: {
      type: Boolean,
      default: false,
    },

    isAutoDeducted: {
      type: Boolean,
      default: false,
    },

    leaveType: {
      type: String,
    },

    attendanceType: {
      type: String,
      enum: ["Present", "WFH", "Leave", "Absent", "Late", "Half Day", "Holiday", "PRESENT", "WFH", "LEAVE", "ABSENT", "LATE", "HALF_DAY", "HOLIDAY", "WEEK_OFF", "Office", "Outside", "Unknown", "OFFICE", "OUTSIDE", "UNKNOWN"],
      required: false,
    },

    // Manual edit tracking
    isManualEdit: {
      type: Boolean,
      default: false,
    },

    editReason: {
      type: String,
    },

    editedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User", // HR/Admin
    },
    halfDaySession: {
      type: String,
      enum: ["FIRST_HALF", "SECOND_HALF"],
      required: false,
    },
    // STEP 7 â€" ATTENDANCE EDIT AUDIT
    revision_reason: {
      type: String,
      required: false, // Required only during manual override
    },
    revised_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    revised_at: {
      type: Date,
    },
    autoCheckout: {
      type: Boolean,
      default: false,
    },
    source: {
      type: String,
      enum: ["manual", "system"],
      default: "manual",
    },
    // Continuous EL Accrual Tracking
    processedForEL: {
      type: Boolean,
      default: false,
    },
    lateReason: {
      type: String,
      default: "",
    },
    elWorkingDaysApplied: {
      type: Number,
      default: 0, // e.g., 1 for Present, 0.5 for Half Day
    },
    pendingLeaveId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Leave",
      default: null,
    },
  },
  { timestamps: true }
);

attendanceSchema.index({ employee: 1, date: 1 });
attendanceSchema.index({ status: 1 });

const Attendance = mongoose.models.Attendance || mongoose.model("Attendance", attendanceSchema);
export default Attendance;


