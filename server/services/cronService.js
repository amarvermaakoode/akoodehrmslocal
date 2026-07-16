import logger from "../utils/logger.js";

import cron from "node-cron";
import Attendance from "../models/attendance.js";
import Employee from "../models/Employee.js";
import Leave from "../models/Leave.js";
import LeaveBalance from "../models/LeaveBalance.js";
import { syncDailyAttendance } from "./attendanceSyncService.js";
import { processLeaveApproval } from "./leaveApprovalService.js";
import { getTodayIST, calculateWorkingHoursUTC, formatTimeIST } from "../utils/attendanceHelpers.js";
import dayjs from "dayjs";

export const startAutoCheckOutJob = () => {
  // Run every day at 11:59 PM IST
  cron.schedule("59 23 * * *", async () => {

    try {
      const todayIST = getTodayIST();
      const calculationEndTimeStr = "07:30 PM";

      // Find records with check-in but no check-out for today
      const records = await Attendance.find({
        date: todayIST,
        checkIn: { $ne: "--" },
        checkOut: "--",
      });

      if (records.length > 0) {

      }

      for (const record of records) {
        // [STRICT] Skip if manually edited
        if (record.isManualEdit) continue;

        // Fetch employee to check department
        const employee = await Employee.findById(record.employee).populate("department");
        const _depName = (employee?.department?.dep_name || "").trim().toLowerCase();
        const isSalesAndMarketing = _depName === "sales" || _depName === "marketing" || _depName === "sales and marketing";

        // Use shift-specific end times
        const calculationEndTimeStr = isSalesAndMarketing ? "11:59 PM" : "07:30 PM";
        const autoCheckOutUTC = dayjs.tz(`${record.date} ${calculationEndTimeStr}`, "YYYY-MM-DD hh:mm A", "Asia/Kolkata").toDate();
        const autoCheckOutFormatted = formatTimeIST(autoCheckOutUTC);

        // Custom shift limits for working hours calculation
        const shiftLimits = isSalesAndMarketing ? { startHour: 14, startMinute: 0, endHour: 23, endMinute: 59 } : null;
        const workingHours = calculateWorkingHoursUTC(record.checkInUTC, autoCheckOutUTC, shiftLimits);

        record.checkOut = autoCheckOutFormatted;
        record.checkOutActual = autoCheckOutFormatted;
        record.checkOutActualUTC = autoCheckOutUTC;
        record.checkOutEffective = autoCheckOutFormatted;
        record.checkOutEffectiveUTC = autoCheckOutUTC;
        record.checkOutUTC = autoCheckOutUTC;
        record.workingHours = workingHours;
        record.autoCheckout = true;
        record.source = "system";

        await record.save();
      }


    } catch (error) {
      logger.error(`[Cron] Error during Auto Check-Out task:`, error);
    }
  }, {
    scheduled: true,
    timezone: "Asia/Kolkata"
  });

};

// ── Monthly Earned Leave (EL) Credit & Reset Job ──────────────────────────────
export const startELCreditJob = () => {
  // Run at 00:01 AM on the 1st day of every month
  cron.schedule("1 0 1 * *", async () => {
    try {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1; // 1-12
      const currentMonthStr = `${currentYear}-${String(currentMonth).padStart(2, "0")}`;
      
      // The "1st of Current Month" date for comparison
      const firstDayOfCurrentMonth = dayjs().tz("Asia/Kolkata").startOf('month');

      // Fetch all active employees
      const employees = await Employee.find({ isDeleted: { $ne: true }, status: "APPROVED" });

      let creditCount = 0;
      let resetCount = 0;

      for (const employee of employees) {
        // 1. RESET Monthly Working Days (Every 1st)
        employee.monthlyWorkingDays = 0;
        resetCount++;

        // [STRICT CONDITION]: 
        // 1. If joined in a previous month: Eligible.
        // 2. If joined last month: Eligible ONLY if joining date was on or before the 10th.
        let isEligible = false;
        if (employee.joiningDate) {
          const joiningDate = dayjs(employee.joiningDate).tz("Asia/Kolkata");
          const firstDayOfCurrentMonth = dayjs().tz("Asia/Kolkata").startOf('month');
          const firstDayOfLastMonth = firstDayOfCurrentMonth.subtract(1, 'month');

          if (joiningDate.isBefore(firstDayOfLastMonth)) {
            // Case 1: Joined before last month
            isEligible = true;
          } else if (joiningDate.isBefore(firstDayOfCurrentMonth)) {
            // Case 2: Joined during last month
            // Only eligible if they joined on or before the 10th
            isEligible = joiningDate.date() <= 10;
          }
        }

        // Prevent duplicate credit for the same month
        if (isEligible && employee.lastELCreditMonth !== currentMonthStr) {
          // Credit 1 EL
          employee.earnedLeaveBalance = (employee.earnedLeaveBalance || 0) + 1;
          employee.lastELCreditMonth = currentMonthStr;
          employee.lastEarnedLeaveDate = now;
          
          // Sync leaveStats for historical consistency
          if (!employee.leaveStats) {
            employee.leaveStats = { earnedLeave: 0, workingDaysProgress: 0 };
          }
          employee.leaveStats.earnedLeave = employee.earnedLeaveBalance;

          // Optional: Reset legacy counters
          employee.continuousWorkingDays = 0;
          if (employee.leaveStats) {
            employee.leaveStats.workingDaysProgress = 0;
          }

          // 3. Update LeaveBalance model for historical transparency
          await LeaveBalance.findOneAndUpdate(
            { employeeId: employee._id, year: currentYear, month: currentMonth },
            { $inc: { accrued: 1 } },
            { upsert: true, new: true }
          );

          // 4. Log Entry (Audit Log)
          logger.info(`[EL_CREDIT] Value: 1, Reason: Monthly EL Credit, Employee: ${employee.name}, Date: ${now.toISOString()}`);
          
          creditCount++;
        }

        await employee.save();
      }

      logger.info(`[Cron] EL Credit Job Finished: ${creditCount} credited, ${resetCount} working days reset.`);
    } catch (error) {
      logger.error(`[Cron] Error during Monthly EL Credit task:`, error);
    }
  }, {
    scheduled: true,
    timezone: "Asia/Kolkata"
  });
};

// --- Daily Attendance Sync Job -------------------------------------------------
export const startAttendanceSyncJob = () => {
  // Run every day at 1:00 AM IST to sync previous day's data
  cron.schedule("0 1 * * *", async () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const dateStr = yesterday.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); // "YYYY-MM-DD"

    try {
      await syncDailyAttendance(dateStr);

    } catch (error) {
      logger.error(`[Cron] Error during Daily Attendance Sync for ${dateStr}:`, error);
    }
  }, {
    scheduled: true,
    timezone: "Asia/Kolkata"
  });

};

// --- Pending Leave Detection Job ---------------------------------------------
export const startPendingLeaveDetectionJob = () => {
    // Run every 6 hours
    cron.schedule("0 */6 * * *", async () => {
        try {
            const todayStr = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); // "YYYY-MM-DD"
            
            logger.info(`[PendingLeaveDetection] START: Checking for pending leaves starting on or before ${todayStr}`);

            // Find requests where startDate <= today, isFinalized = false, not already flagged, and not cancelled/rejected
            const pendingLeaves = await Leave.find({
                startDate: { $lte: todayStr },
                isFinalized: false,
                pendingPastDate: { $ne: true },
                status: { $nin: ["cancelled", "rejected", "rejected_final"] }
            });

            if (pendingLeaves.length === 0) {
                logger.info("[PendingLeaveDetection] No pending past leaves found.");
                return;
            }

            logger.info(`[PendingLeaveDetection] Found ${pendingLeaves.length} pending requests to flag.`);

            for (const leave of pendingLeaves) {
                try {
                    leave.pendingPastDate = true;
                    
                    // Calculate finalization deadline (end of month of leave endDate)
                    const endDate = new Date(leave.endDate);
                    leave.finalizationDeadline = new Date(
                        endDate.getFullYear(), endDate.getMonth() + 1, 0, 23, 59, 59
                    );

                    leave.statusHistory.push({
                        status: leave.status,
                        changedBy: null,
                        changedByRole: "SYSTEM",
                        action: "PENDING_PAST_DATE",
                        reason: "Leave date passed - pending HR review",
                        changedAt: new Date()
                    });

                    await leave.save();
                    logger.info(`[PendingLeaveDetection] SUCCESS: Flagged LeaveID ${leave._id}.`);
                } catch (err) {
                    logger.error(`[PendingLeaveDetection] ERROR processing LeaveID ${leave._id}:`, err);
                }
            }

            logger.info("[PendingLeaveDetection] FINISHED processing all candidates.");
        } catch (error) {
            logger.error("[PendingLeaveDetection] FATAL ERROR during job execution:", error);
        }
    }, {
        scheduled: true,
        timezone: "Asia/Kolkata"
    });
};

// --- Month-End Freeze Job -------------------------------------------------
export const startMonthEndFreezeJob = () => {
    // Run daily check at 11:59 PM (specifying 28-31 to save runs on other days, but still check carefully)
    cron.schedule("59 23 28-31 * *", async () => {
        try {
            const now = new Date();
            // Check if today is actually the last day of the month
            const tomorrow = new Date(now);
            tomorrow.setDate(tomorrow.getDate() + 1);
            if (tomorrow.getMonth() === now.getMonth()) return; // Not last day

            logger.info("[MonthEndFreeze] START: Freezing pending past leaves for the end of month.");

            const expiredLeaves = await Leave.find({
                isFinalized: false,
                pendingPastDate: true,
                finalizationDeadline: { $lte: now }
            });

            if (expiredLeaves.length === 0) {
                logger.info("[MonthEndFreeze] No expired leaves to freeze.");
                return;
            }

            logger.info(`[MonthEndFreeze] Freezing ${expiredLeaves.length} expired leaves.`);

            for (const leave of expiredLeaves) {
                try {
                    leave.payrollLocked = true;
                    leave.isFinalized = true;

                    leave.statusHistory.push({
                        status: leave.status,
                        changedBy: null,
                        changedByRole: "SYSTEM",
                        action: "MONTH_END_FROZEN",
                        reason: "Approval window expired - frozen for payroll",
                        changedAt: new Date()
                    });

                    await leave.save();
                    logger.info(`[MonthEndFreeze] SUCCESS: Frozen LeaveID ${leave._id}`);
                } catch (err) {
                    logger.error(`[MonthEndFreeze] ERROR freezing LeaveID ${leave._id}:`, err);
                }
            }
        } catch (error) {
            logger.error("[MonthEndFreeze] FATAL ERROR during job execution:", error);
        }
    }, {
        scheduled: true,
        timezone: "Asia/Kolkata"
    });
};


// --- Quarterly Casual Leave (CL) Credit Job -------------------------------------
// [DEPRECATED] Moved to leaveCron.js for Quarterly Prorated Model
// export const startCLCreditJob = () => { ... }

