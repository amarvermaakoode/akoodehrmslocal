// Internal maintenance/debug utility — not production runtime.

import dotenv from "dotenv";
import mongoose from "mongoose";
import connectToDatabase from "../db/db.js";
import Employee from "../models/Employee.js";
import Department from "../models/Department.js";
import Attendance from "../models/attendance.js";
import Leave from "../models/Leave.js";
import HolidayCalendar from "../models/HolidayCalendar.js";
import LeavePolicy from "../models/LeavePolicy.js";
import { isPayrollLocked } from "../utils/leaveUtils.js";
import { getEmployeeLeaveBalanceSummary, syncStoredLeaveBalances } from "../services/leaveBalanceSummaryService.js";
import { persistAuditLog } from "../audit/auditService.js";
import { APPROVED_LEAVE_STATUSES } from "../config/constants.js";
import { evaluateOfficeNetwork } from "../utils/networkValidation.js";
import dayjs from "dayjs";

dotenv.config();

// Environment-based safety guard to prevent execution in production unless explicitly forced
if (process.env.NODE_ENV === "production" && !process.argv.includes("--force-production")) {
    console.error("FATAL ERROR: Reconciliation script cannot run in production runtime environment.");
    console.error("If this is an intentional manual action, override with: --force-production");
    process.exit(1);
}

const isCommit = process.argv.includes("--commit");
const specificEmpId = process.argv.find(arg => arg.startsWith("AKEMP"));

const run = async () => {
  console.log(`Connecting to database...`);
  await connectToDatabase();
  console.log(`Dry run mode: ${!isCommit}`);
  const todayStr = dayjs().format("YYYY-MM-DD");

  // Query employees
  let employeeQuery = { status: "APPROVED", isDeleted: { $ne: true } };
  if (specificEmpId) {
    employeeQuery.employeeId = specificEmpId;
    console.log(`Filtering for single employee: ${specificEmpId}`);
  }

  const employees = await Employee.find(employeeQuery).populate("department");
  console.log(`Found ${employees.length} active employees to audit.\n`);

  const monthsToAudit = [
    { year: 2026, month: 4 },
    { year: 2026, month: 5 }
  ];

  const supportsTransactions = mongoose.connection.client.topology?.description?.type !== 'Single';
  console.log(`MongoDB Transactions Supported: ${supportsTransactions}`);

  for (const employee of employees) {
    console.log(`\n======================================================`);
    console.log(`AUDITING EMPLOYEE: ${employee.name} (${employee.employeeId})`);
    console.log(`======================================================`);
    console.log(`Live Stored Balances: CL=${employee.casualLeaveBalance ?? 0}, SL=${employee.sickLeaveBalance ?? 0}, EL=${employee.earnedLeaveBalance ?? 0}`);

    // Track chronological leave balances across the audited months
    let clBalance = employee.casualLeaveBalance ?? 0;
    let slBalance = employee.sickLeaveBalance ?? 0;
    let elBalance = employee.earnedLeaveBalance ?? 0;

    // Fetch weekly off policy
    const policy = await LeavePolicy.findOne();
    const weeklyOffs = policy?.weeklyOffDays || ["SATURDAY", "SUNDAY"];
    const dayMap = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

    for (const { year, month } of monthsToAudit) {
      const monthStr = `${year}-${String(month).padStart(2, "0")}`;
      console.log(`\n--- Auditing Period: ${monthStr} ---`);

      // 1. Check if payroll is locked
      const isLocked = await isPayrollLocked(employee._id, month, year);
      if (isLocked) {
        console.log(`⚠️  PAYROLL IS LOCKED for ${monthStr}. Database modifications are disabled for this month.`);
      }

      // Fetch starting balances for this month dynamically
      const startOfMonth = dayjs(`${year}-${String(month).padStart(2, '0')}-01`).startOf('month');
      const endOfMonth = startOfMonth.endOf('month');
      const daysInMonth = endOfMonth.date();

      const dayBefore = startOfMonth.subtract(1, 'day').toDate();
      let startingBalances = { casual: 0, sick: 0, earned: 0 };
      try {
        const preSummary = await getEmployeeLeaveBalanceSummary(employee._id, dayBefore);
        startingBalances = {
          casual: preSummary.casual.remaining,
          sick: preSummary.sick.remaining,
          earned: preSummary.earned.remaining
        };
      } catch (err) {
        console.error(`Failed to compute starting balances for ${monthStr}:`, err.message);
      }

      console.log(`Computed Starting Balances for ${monthStr}: CL=${startingBalances.casual}, SL=${startingBalances.sick}, EL=${startingBalances.earned}`);

      let runningCL = startingBalances.casual;
      let runningSL = startingBalances.sick;
      let runningEL = startingBalances.earned;

      // Fetch all approved leaves overlapping this month
      const startOfMonthStr = startOfMonth.format("YYYY-MM-DD");
      const endOfMonthStr = endOfMonth.format("YYYY-MM-DD");
      const approvedLeaves = await Leave.find({
        employeeId: employee._id,
        startDate: { $lte: endOfMonthStr },
        endDate: { $gte: startOfMonthStr },
        $or: [
          { status: { $in: APPROVED_LEAVE_STATUSES } },
          { isFinalized: true, hrStatus: "approved" },
          { isFinalized: true, adminStatus: "approved" }
        ]
      });

      const leaveMap = {};
      approvedLeaves.forEach(l => {
        let curr = dayjs(l.startDate);
        const end = dayjs(l.endDate);
        while (curr.isBefore(end) || curr.isSame(end, 'day')) {
          const dStr = curr.format("YYYY-MM-DD");
          if (dStr >= startOfMonthStr && dStr <= endOfMonthStr) {
            leaveMap[dStr] = l;
          }
          curr = curr.add(1, 'day');
        }
      });

      // Fetch holidays
      const holidays = await HolidayCalendar.find({
        date: { $gte: startOfMonth.toDate(), $lte: endOfMonth.toDate() }
      });
      const holidayMap = {};
      holidays.forEach(h => {
        holidayMap[dayjs(h.date).format("YYYY-MM-DD")] = h;
      });

      // Fetch attendance records
      const attendanceRecords = await Attendance.find({
        employee: employee._id,
        date: { $regex: new RegExp(`^${monthStr}`) }
      }).sort({ date: 1 });

      const recordMap = {};
      attendanceRecords.forEach(r => {
        recordMap[r.date] = r;
      });

      const depName = (employee.department?.dep_name || "").trim().toLowerCase();
      const isSalesAndMarketing = depName === "sales" || depName === "marketing" || depName === "sales and marketing";

      const isDataMissingOrCorrupted = (attendanceRecords.filter(r => r.checkIn && r.checkIn !== "--").length === 0);

      // Start Transaction if commit mode and not locked
      const session = (isCommit && !isLocked && supportsTransactions) ? await mongoose.startSession() : null;
      if (session) {
        session.startTransaction();
      }

      try {
        console.log(`Chronological Leaf Consumption Timeline:`);
        for (let d = 1; d <= daysInMonth; d++) {
          const date = startOfMonth.date(d);
          const dateStr = date.format("YYYY-MM-DD");
          const dayName = dayMap[date.day()];
          const isWeekOff = weeklyOffs.includes(dayName);
          const holiday = holidayMap[dateStr];
          const record = recordMap[dateStr];
          const leave = leaveMap[dateStr];

          // Skip if before joining
          if (employee.joiningDate) {
            const joiningStr = employee.joiningDate instanceof Date
              ? employee.joiningDate.toISOString().split("T")[0]
              : String(employee.joiningDate).split("T")[0];
            if (dateStr < joiningStr) continue;
          }

          // Skip if after resignation/last working date
          if (employee.lastWorkingDate) {
            const lastWorkingStr = employee.lastWorkingDate instanceof Date
              ? employee.lastWorkingDate.toISOString().split("T")[0]
              : String(employee.lastWorkingDate).split("T")[0];
            if (dateStr > lastWorkingStr) continue;
          }

          // Skip if future date
          if (dateStr > todayStr) {
            continue;
          }

          // Case A: Approved Leave Request exists (WFH requests are processed as work days unless check-in is missing)
          const isWFHRequest = leave && leave.requestType === "WFH";
          if (leave && !isWFHRequest) {
            const category = (leave.leaveCategory || leave.leaveType || "").toUpperCase().trim();
            const isUnpaid = leave.isUnpaid === true;
            const deduct = leave.requestType === "HALF_DAY" ? 0.5 : 1.0;

            if (!isUnpaid) {
              if (category.includes("CASUAL") || category === "CL") {
                runningCL = Math.max(0, runningCL - deduct);
                console.log(`  Day ${d} (${dateStr}): Approved CL deducted (${deduct} day) -> CL Balance: ${runningCL}`);
              } else if (category.includes("SICK") || category === "SL") {
                runningSL = Math.max(0, runningSL - deduct);
                console.log(`  Day ${d} (${dateStr}): Approved SL deducted (${deduct} day) -> SL Balance: ${runningSL}`);
              } else if (category.includes("EARNED") || category.includes("ANNUAL") || category === "EL") {
                runningEL = Math.max(0, runningEL - deduct);
                console.log(`  Day ${d} (${dateStr}): Approved EL deducted (${deduct} day) -> EL Balance: ${runningEL}`);
              }
            } else {
              console.log(`  Day ${d} (${dateStr}): Approved Unpaid Leave -> No balance consumed.`);
            }
            continue;
          }

          // Case B: Weekend / Holiday
          if (isWeekOff || holiday) {
            continue;
          }

          const hasCheckIn = record && record.checkIn && record.checkIn !== "--";
          const isOfficeCheckIn = hasCheckIn && (
              record.locationType === "Office" || 
              record.location === "Office" || 
              (record.ipAddress && evaluateOfficeNetwork(record.ipAddress).isOfficeNetwork)
          );
          const isWfhApproved = leave && leave.requestType === "WFH";

          const isValidCheckIn = hasCheckIn && (isOfficeCheckIn || isWfhApproved || isSalesAndMarketing);

          if (isValidCheckIn) {
            // Repair valid check-in
            let targetStatus = "Present";
            if (isWfhApproved && !isOfficeCheckIn) {
              targetStatus = "WFH";
            } else {
              // Parse check-in time and check if late
              const [time, modifier] = record.checkIn.split(" ");
              let [hours, minutes] = time.split(":").map(Number);
              if (modifier === "PM" && hours !== 12) hours += 12;
              if (modifier === "AM" && hours === 12) hours = 0;
              const checkInMinutes = hours * 60 + minutes;
              const isLate = checkInMinutes && checkInMinutes > (isSalesAndMarketing ? (15 * 60) : (10 * 60 + 45));
              targetStatus = isLate ? "Late" : "Present";
            }

            const isMatch = record.status === targetStatus && record.isPaid === true && record.lopApplied === 0;
            if (isMatch) {
              continue;
            }

            console.log(`  🔧 Repairing valid check-in for ${dateStr} from ${record.status} back to ${targetStatus}`);
            if (isCommit && !isLocked) {
              await Attendance.updateOne(
                { _id: record._id },
                { 
                  $set: { 
                    status: targetStatus,
                    resolvedStatus: targetStatus,
                    isPaid: true,
                    lopApplied: 0,
                    leaveType: null,
                    autoLeaveProcessed: false,
                    isAutoDeducted: false
                  }
                },
                { session }
              );
            }
            continue;
          }

          // Case C: Unplanned Absence (No check-in, no leave, no holiday, no weekend)
          // Or checked in from outside network without WFH approved (treated as unplanned absence / LOP)
          const hasInvalidOutsideCheckIn = hasCheckIn && !isOfficeCheckIn && !isWfhApproved;

          // If data is missing or corrupted, do not apply LOP. Mark as Pending instead.
          if (isDataMissingOrCorrupted) {
            const targetStatus = "Pending";
            const isMatch = record &&
                            record.status === targetStatus &&
                            record.isPaid === true &&
                            record.lopApplied === 0 &&
                            record.leaveType === null;

            if (isMatch) {
              continue;
            }

            console.log(`  ⚠️  Data missing/corrupted. Marking ${dateStr} as Pending Reconciliation.`);
            if (isCommit && !isLocked) {
              const updateData = {
                status: targetStatus,
                resolvedStatus: targetStatus,
                isPaid: true,
                lopApplied: 0,
                leaveType: null,
                autoLeaveProcessed: false,
                isAutoDeducted: false
              };
              if (record) {
                await Attendance.updateOne(
                  { _id: record._id },
                  { $set: updateData },
                  { session }
                );
              } else {
                await Attendance.create([{
                  employee: employee._id,
                  date: dateStr,
                  checkIn: "--",
                  checkOut: "--",
                  ...updateData
                }], { session });
              }
            }
            continue;
          }

          const isHalfDay = record?.status === "Half Day" || record?.status === "HALF_DAY";
          const deductionAmount = isHalfDay ? 0.5 : 1.0;

          // Priority: CL -> SL -> EL -> LOP
          let leaveTypeUsed = null;
          if (runningCL >= deductionAmount) {
            leaveTypeUsed = "CL";
            runningCL = parseFloat((runningCL - deductionAmount).toFixed(2));
          } else if (runningSL >= deductionAmount) {
            leaveTypeUsed = "SL";
            runningSL = parseFloat((runningSL - deductionAmount).toFixed(2));
          } else if (runningEL >= deductionAmount) {
            leaveTypeUsed = "EL";
            runningEL = parseFloat((runningEL - deductionAmount).toFixed(2));
          }

          const targetIsPaid = !!leaveTypeUsed;
          const targetStatus = targetIsPaid ? (isHalfDay ? "Half Day" : "ABSENT") : (isHalfDay ? "Half Day" : "LOP");
          const targetLopApplied = targetIsPaid ? 0 : deductionAmount;

          const isMatch = record &&
                          record.status === targetStatus &&
                          record.isPaid === targetIsPaid &&
                          record.lopApplied === targetLopApplied &&
                          record.leaveType === (leaveTypeUsed || null) &&
                          record.autoLeaveProcessed === true;

          const detailsStr = `Status: ${record?.status || "none"} (isPaid: ${record?.isPaid ?? "none"}, lop: ${record?.lopApplied ?? "none"}, leaveType: ${record?.leaveType ?? "none"})`;

          if (isMatch) {
            if (targetIsPaid) {
              console.log(`  Day ${d} (${dateStr}): Unplanned Absence covered by AUTO_ADJUSTED (${leaveTypeUsed}) -> CL: ${runningCL}, SL: ${runningSL}, EL: ${runningEL}`);
            }
            continue;
          }

          // Discrepancy Found!
          console.log(`  🔴 Mismatch on ${dateStr}:`);
          console.log(`     Current Record: ${detailsStr}`);
          console.log(`     Correct Record: Status: ${targetStatus} (isPaid: ${targetIsPaid}, lop: ${targetLopApplied}, leaveType: ${leaveTypeUsed || "null"})`);

          if (targetIsPaid) {
            console.log(`     -> CL: ${runningCL}, SL: ${runningSL}, EL: ${runningEL}`);
          } else {
            console.log(`     -> Exhausted! Marked as Loss of Pay (LOP)`);
          }

          if (isCommit && !isLocked) {
            console.log(`     --> COMMITTING REPAIR...`);
            const oldStatus = record?.status || "None";
            const oldIsPaid = record?.isPaid ?? null;
            const oldLopApplied = record?.lopApplied ?? null;
            const oldLeaveType = record?.leaveType ?? null;

            const updateData = {
              status: targetStatus,
              resolvedStatus: targetStatus,
              isPaid: targetIsPaid,
              lopApplied: targetLopApplied,
              leaveType: leaveTypeUsed || null,
              isAutoDeducted: targetIsPaid,
              autoLeaveProcessed: true,
              isManualEdit: false
            };

            if (record) {
              await Attendance.updateOne(
                { _id: record._id },
                { $set: updateData },
                { session }
              );
            } else {
              await Attendance.create([{
                employee: employee._id,
                date: dateStr,
                checkIn: "--",
                checkOut: "--",
                ...updateData
              }], { session });
            }

            // Create Shadow Audit Log entry
            await persistAuditLog("AUTO_DEDUCTION", "HIGH", {
              employeeId: employee._id,
              employeeCode: employee.employeeId,
              date: dateStr,
              callsite: "scripts/reconcileAttendanceAbsences.js",
              payload: {
                oldStatus,
                newStatus: targetStatus,
                oldIsPaid,
                newIsPaid: targetIsPaid,
                oldLopApplied,
                newLopApplied: targetLopApplied,
                oldLeaveType,
                newLeaveType: leaveTypeUsed || null,
                reason: "Auto-deduction reconciliation repair"
              }
            });
          }
        }

        // Commit transaction if all succeeded
        if (session) {
          await session.commitTransaction();
          console.log(`✅ Transaction committed successfully for ${monthStr}.`);
        }

        // Keep final balances for the last audited month
        clBalance = runningCL;
        slBalance = runningSL;
        elBalance = runningEL;

      } catch (err) {
        if (session) {
          await session.abortTransaction();
        }
        console.error(`❌ Error reconciling month ${monthStr} for ${employee.employeeId}:`, err);
      } finally {
        if (session) {
          session.endSession();
        }
      }
    }

    // Final live balance write-back (if committing)
    if (isCommit) {
      console.log(`\nReconciling Employee Model Cached Balances...`);
      console.log(`  Updating Cached balances: CL: ${employee.casualLeaveBalance ?? 0} -> ${clBalance}, SL: ${employee.sickLeaveBalance ?? 0} -> ${slBalance}, EL: ${employee.earnedLeaveBalance ?? 0} -> ${elBalance}`);
      
      await Employee.updateOne(
        { _id: employee._id },
        {
          $set: {
            casualLeaveBalance: clBalance,
            sickLeaveBalance: slBalance,
            earnedLeaveBalance: elBalance
          }
        }
      );

      // Perform a final sync with LeaveBalance collection
      try {
        await syncStoredLeaveBalances(employee._id, new Date());
        console.log(`  ✅ Stored LeaveBalance monthly documents successfully synchronized.`);
      } catch (syncErr) {
        console.error(`  ⚠️ Failed to sync monthly LeaveBalance documents:`, syncErr.message);
      }
    }
  }

  await mongoose.disconnect();
  console.log(`\nDisconnected from DB. Reconciliation completed.`);
};

run().catch(console.error);
