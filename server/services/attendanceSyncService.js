import logger from "../utils/logger.js";

import Attendance from "../models/attendance.js";
import Employee from "../models/Employee.js";
import HolidayCalendar from "../models/HolidayCalendar.js";
import Leave from "../models/Leave.js";
import LeavePolicy from "../models/LeavePolicy.js";
import mongoose from "mongoose";
import { applyAutoLeaveDeduction, isPayrollLocked } from "../utils/leaveUtils.js";
import { APPROVED_LEAVE_STATUSES } from "../config/constants.js";
import { processLeaveApproval } from "./leaveApprovalService.js";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";

dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * ATTENDANCE SYNC SERVICE
 * 
 * Purpose: Ensure every employee has a record for every day.
 * Status Priority: Holiday > Leave > Attendance > Absent
 */

const isPastShiftEnd = (employee, dateStr) => {
  const todayStr = dayjs().tz("Asia/Kolkata").format("YYYY-MM-DD");
  if (dateStr < todayStr) return true;
  if (dateStr > todayStr) return false;
  
  // dateStr === todayStr: check current time
  const nowIST = dayjs().tz("Asia/Kolkata");
  const totalMinutes = nowIST.hour() * 60 + nowIST.minute();
  
  const _depName = (employee?.department?.dep_name || "").trim().toLowerCase();
  const isSalesAndMarketing = _depName === "sales" || _depName === "marketing" || _depName === "sales and marketing";
  const shiftEndMinutes = isSalesAndMarketing ? (23 * 60 + 59) : (19 * 60 + 30); // 11:59 PM or 07:30 PM
  
  return totalMinutes >= shiftEndMinutes;
};

export const syncDailyAttendance = async (dateStr) => {
  const supportsTransactions = mongoose.connection.client.topology?.description?.type !== 'Single';
  const session = supportsTransactions ? await mongoose.startSession() : null;
  if (session) {
    session.startTransaction();
  }

  try {
    const dateObj = new Date(dateStr + "T00:00:00Z");
    
    // 1. Check if it's a Holiday
    const holidayQuery = HolidayCalendar.findOne({ 
      date: { 
        $gte: new Date(dateStr + "T00:00:00Z"), 
        $lte: new Date(dateStr + "T23:59:59Z") 
      } 
    });
    if (session) holidayQuery.session(session);
    const holiday = await holidayQuery;
    
    // 2. Get Weekly Off Policy
    const policyQuery = LeavePolicy.findOne();
    if (session) policyQuery.session(session);
    const policy = await policyQuery;
    const weeklyOffs = policy?.weeklyOffDays || ["SATURDAY", "SUNDAY"];
    const dayMap = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
    const currentDayName = dayMap[dateObj.getDay()];
    const isWeeklyOff = weeklyOffs.includes(currentDayName);

    // 3. Process all active employees
    const employeesQuery = Employee.find({ status: "APPROVED" }).populate("department");
    if (session) employeesQuery.session(session);
    const employees = await employeesQuery;
    
    let stats = { holiday: 0, leave: 0, present: 0, absent: 0, lop: 0, skipped: 0 };

    for (const employee of employees) {
      // [STRICT] Skip if payroll is locked for this month
      const [year, month] = dateStr.split("-").map(Number);
      const isLocked = await isPayrollLocked(employee._id, month, year);
      if (isLocked) {
        stats.skipped++;
        continue;
      }

      // Find existing attendance
      const attQuery = Attendance.findOne({ employee: employee._id, date: dateStr });
      if (session) attQuery.session(session);
      let attendance = await attQuery;

      // [STRICT] Skip if date is before employee joining date
      if (employee.joiningDate) {
        const joiningDateStr = new Date(employee.joiningDate).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
        if (dateStr < joiningDateStr) {
          stats.skipped++;
          continue;
        }
      }

      // [STRICT] Skip if manually edited
      if (attendance && attendance.isManualEdit) {
        stats.skipped++;
        continue;
      }
      
      // A. Holiday Priority (Overrides Everything)
      if (holiday) {
        if (!attendance) {
          await Attendance.create([{
            employee: employee._id,
            date: dateStr,
            status: "HOLIDAY",
            rawStatus: "HOLIDAY",
            resolvedStatus: "HOLIDAY",
            isPaid: true
          }], session ? { session } : {});
        } else if (!attendance.checkIn || attendance.checkIn === "--") {
          attendance.status = "HOLIDAY";
          attendance.rawStatus = "HOLIDAY";
          attendance.resolvedStatus = "HOLIDAY";
          attendance.isPaid = true;
          await attendance.save(session ? { session } : {});
        }
        stats.holiday++;
        continue;
      }

      // B. Approved Leave/WFH Priority (Already handles resolution internally in Sync)
      const approvedRequestQuery = Leave.findOne({
        employeeId: employee._id,
        startDate: { $lte: dateStr },
        endDate: { $gte: dateStr },
        $or: [
          { status: { $in: APPROVED_LEAVE_STATUSES } },
          { isFinalized: true, hrStatus: "approved" },
          { isFinalized: true, adminStatus: "approved" }
        ]
      });
      if (session) approvedRequestQuery.session(session);
      const approvedRequest = await approvedRequestQuery;

      if (approvedRequest && approvedRequest.requestType !== "WFH") {
          // If leave exists, we mark attendance accordingly
          const status = "APPROVED_LEAVE";
          if (!attendance) {
              const created = await Attendance.create([{
                  employee: employee._id,
                  date: dateStr,
                  status: status,
                  rawStatus: status,
                  resolvedStatus: status,
                  isPaid: !approvedRequest.isUnpaid,
                  leaveType: approvedRequest.leaveCategory
              }], session ? { session } : {});
              attendance = created[0];
          } else if (attendance.checkIn === "--") {
              attendance.status = status;
              attendance.rawStatus = status;
              attendance.resolvedStatus = status;
              attendance.isPaid = !approvedRequest.isUnpaid;
              attendance.leaveType = approvedRequest.leaveCategory;
              await attendance.save(session ? { session } : {});
          }
          stats.leave++;
          continue;
      }

      // B-WFH. Approved WFH Handling (FIX: was previously skipped entirely)
      if (approvedRequest && approvedRequest.requestType === "WFH") {
        if (attendance && attendance.checkIn && attendance.checkIn !== "--") {
          // Employee has WFH approval + actual check-in → ensure status reflects WFH
          if (attendance.status !== "WFH" && !attendance.isManualEdit) {
            attendance.status = "WFH";
            attendance.attendanceType = "WFH";
            await attendance.save(session ? { session } : {});
          }
          stats.present++;
        } else {
          // Approved WFH + NO check-in → Reconcile absence with normal auto-deduction logic (CL -> SL -> EL -> LOP)
          const isPast = isPastShiftEnd(employee, dateStr);
          if (isPast) {
            if (attendance && (attendance.autoLeaveProcessed || attendance.isManualEdit)) {
              stats.skipped++;
              continue;
            }

            if (!attendance) {
              attendance = new Attendance({
                employee: employee._id,
                date: dateStr,
                status: "ABSENT",
                checkIn: "--",
                checkOut: "--",
                workingHours: "--",
                autoResolved: true,
                resolvedAt: new Date(),
                resolvedBy: "SYSTEM_CRON_WFH_NOSHOW"
              });
              await attendance.save(session ? { session } : {});
            } else {
              attendance.autoResolved = true;
              attendance.resolvedAt = new Date();
              attendance.resolvedBy = "SYSTEM_CRON_WFH_NOSHOW";
              await attendance.save(session ? { session } : {});
            }

            const deductionResult = await applyAutoLeaveDeduction(employee, dateStr, attendance, session);

            // Force resolvedBy to remain SYSTEM_CRON_WFH_NOSHOW
            attendance.resolvedBy = "SYSTEM_CRON_WFH_NOSHOW";
            await attendance.save(session ? { session } : {});

            if (deductionResult.isPaid === false || deductionResult.status === "LOP") {
              stats.lop++;
            } else {
              stats.absent++;
            }
          } else {
            stats.skipped++;
          }
        }
        continue; // Skip normal absent/auto-deduction path
      }

      // B2. Pending Leave Check
      const pendingLeaveQuery = Leave.findOne({
        employeeId: employee._id,
        isFinalized: false,
        status: { $nin: ["cancelled", "rejected", "rejected_final"] },
        startDate: { $lte: dateStr },
        endDate: { $gte: dateStr }
      });
      if (session) pendingLeaveQuery.session(session);
      const pendingLeave = await pendingLeaveQuery;

      // C. Existing Attendance Check
      if (attendance && attendance.checkIn !== "--") {
        // Record has a check-in — already present/late/wfh, just mark as paid.
        attendance.isPaid = true;
        await attendance.save(session ? { session } : {});
        stats.present++;
        continue;
      }

      // D. Weekly Off
      if (isWeeklyOff) {
        if (!attendance) {
            await Attendance.create([{
                employee: employee._id,
                date: dateStr,
                status: "WEEKEND_OFF",
                rawStatus: "WEEKEND_OFF",
                resolvedStatus: "WEEKEND_OFF",
                isPaid: true
            }], session ? { session } : {});
        } else if (attendance.checkIn === "--") {
            attendance.status = "WEEKEND_OFF";
            attendance.rawStatus = "WEEKEND_OFF";
            attendance.resolvedStatus = "WEEKEND_OFF";
            attendance.isPaid = true;
            await attendance.save(session ? { session } : {});
        }
        stats.skipped++;
        continue;
      }

      // E. Absent (Fallback for working days) - unplanned absence
      const isPast = isPastShiftEnd(employee, dateStr);
      if (isPast && (!attendance || attendance.status === "Pending" || attendance.checkIn === "--")) {
        // [STRICT] Idempotency Protection
        if (attendance && attendance.autoLeaveProcessed) {
          stats.skipped++;
          continue;
        }

        if (!attendance) {
            attendance = new Attendance({
                employee: employee._id,
                date: dateStr,
                status: "ABSENT",
                checkIn: "--",
                checkOut: "--",
                autoResolved: true,
                resolvedAt: new Date(),
                resolvedBy: "SYSTEM_CRON",
                pendingLeaveId: pendingLeave ? pendingLeave._id : null
            });
            // We save it first so applyAutoLeaveDeduction can create audit log with ID
            await attendance.save(session ? { session } : {});
        } else {
            attendance.autoResolved = true;
            attendance.resolvedAt = new Date();
            attendance.resolvedBy = "SYSTEM_CRON";
            attendance.pendingLeaveId = pendingLeave ? pendingLeave._id : null;
            await attendance.save(session ? { session } : {});
        }

        // Use centralized auto-deduction logic within session.
        // applyAutoLeaveDeduction resolves CL->SL->EL->LOP and writes to
        // attendance via Object.assign. We must NOT overwrite status/resolvedStatus
        // after this call -- the deduction engine owns those fields.
        const deductionResult = await applyAutoLeaveDeduction(employee, dateStr, attendance, session);

        // [AutoLeaveResolutionMismatch] shadow log: if employee has leave balance
        // but deduction produced LOP, something went wrong upstream.
        if (deductionResult.isPaid === false && deductionResult.leaveTypeUsed === null) {
            const hasBalance = (employee.casualLeaveBalance || 0) > 0 ||
                               (employee.sickLeaveBalance || 0) > 0 ||
                               (employee.earnedLeaveBalance || 0) > 0;
            if (hasBalance) {
                logger.warn(
                    `[AutoLeaveResolutionMismatch] Employee ${employee.employeeId || employee._id} ` +
                    `has leave balance (CL=${employee.casualLeaveBalance}, SL=${employee.sickLeaveBalance}, ` +
                    `EL=${employee.earnedLeaveBalance}) but got direct LOP for date ${dateStr}. ` +
                    `Resolution chain may have failed. deductionResult: ${JSON.stringify(deductionResult)}`
                );
            }
        }

        // Persist the deduction result written to attendance by Object.assign above.
        // isPaid, leaveType, resolvedStatus, autoLeaveProcessed, isAutoDeducted are now set.
        // Do NOT overwrite status/resolvedStatus -- the deduction engine owns those.
        await attendance.save(session ? { session } : {});

        if (deductionResult.isPaid === false || deductionResult.status === "LOP") stats.lop++;
        else stats.absent++;
      } else {
        stats.skipped++;
      }
    }

    if (session) {
      await session.commitTransaction();
    }
    return stats;
  } catch (error) {
    if (session) {
      await session.abortTransaction();
    }
    logger.error(`[Sync] Error during daily attendance sync for ${dateStr}:`, error);
    throw error;
  } finally {
    if (session) {
      session.endSession();
    }
  }
};





