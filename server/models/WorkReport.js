import mongoose from "mongoose";

const workReportSchema = new mongoose.Schema(
  {
    // Identity
    employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true, index: true },
    employeeId: { type: String, required: true, index: true },
    employeeName: { type: String, required: true },
    department: { type: mongoose.Schema.Types.ObjectId, ref: "Department" },
    departmentName: { type: String, default: "" },
    designation: { type: String, default: "" },

    // Report content
    reportDate: { type: String, required: true, index: true }, // YYYY-MM-DD (IST)
    checkInDate: { type: String, required: true }, // YYYY-MM-DD (IST)
    tasksCompleted: { type: String, required: true },
    pendingTasks: { type: String, default: "" },
    tomorrowPlan: { type: String, required: true },
    workStatus: {
      type: String,
      required: true,
      // "On Time" / "Delay" / "Ongoing" are current values; legacy values kept so historical records pass validation
      enum: ["On Time", "Delay", "Ongoing", "Completed", "Partially Completed", "Pending", "On Hold"],
    },

    // Attendance linkage
    attendanceId: { type: mongoose.Schema.Types.ObjectId, ref: "Attendance" },
    checkInTime: { type: String, default: "--" },
    checkOutTime: { type: String, default: "--" },

    // Checkout lifecycle tracking
    checkoutCompleted: { type: Boolean, default: false },

    // Manager linkage (for team queries)
    reportingManagerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
      index: true,
    },
  },
  { timestamps: true }
);

// One report per employee per day
workReportSchema.index({ employee: 1, reportDate: 1 }, { unique: true });
// Team report queries
workReportSchema.index({ reportingManagerId: 1, reportDate: 1 });
// HR/admin date-range queries
workReportSchema.index({ reportDate: 1 });

const WorkReport = mongoose.model("WorkReport", workReportSchema);
export default WorkReport;
