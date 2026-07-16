// Internal maintenance/debug utility — not production runtime.

import dotenv from "dotenv";
import mongoose from "mongoose";
import connectToDatabase from "../db/db.js";
import Employee from "../models/Employee.js";
import Leave from "../models/Leave.js";
import Attendance from "../models/attendance.js";
import HolidayCalendar from "../models/HolidayCalendar.js";
import LeavePolicy from "../models/LeavePolicy.js";
import SalaryMonthly from "../models/SalaryMonthly.js";
import Department from "../models/Department.js";
import User from "../models/User.js";
import { resolveDailyStatus } from "../services/attendanceSummaryService.js";
import { APPROVED_LEAVE_STATUSES } from "../config/constants.js";
import dayjs from "dayjs";

dotenv.config();

// Environment-based safety guard to prevent execution in production unless explicitly forced
if (process.env.NODE_ENV === "production" && !process.argv.includes("--force-production")) {
    console.error("FATAL ERROR: Forensic audit script cannot run in production runtime environment.");
    console.error("If this is an intentional manual action, override with: --force-production");
    process.exit(1);
}

const empId = process.argv[2];
const year = parseInt(process.argv[3]);
const month = parseInt(process.argv[4]);
const isCommit = process.argv.includes("--commit");


if (!empId || isNaN(year) || isNaN(month)) {
    console.error("Usage: node scripts/employeeAttendanceForensicAudit.js <EmployeeID> <Year> <Month> [--commit]");
    console.error("Example: node scripts/employeeAttendanceForensicAudit.js AKEMP11 2026 5");
    process.exit(1);
}

const run = async () => {
    console.log(`Connecting to database...`);
    await connectToDatabase();

    const employee = await Employee.findOne({ employeeId: empId }).populate("department");
    if (!employee) {
        console.error(`Employee not found: ${empId}`);
        process.exit(1);
    }

    const monthStr = `${year}-${String(month).padStart(2, "0")}`;
    const startOfMonth = dayjs(`${monthStr}-01`);
    const endOfMonth = startOfMonth.endOf('month');
    const daysInMonth = endOfMonth.date();
    const todayStr = dayjs().format("YYYY-MM-DD");

    console.log(`\n======================================================================`);
    console.log(`FORENSIC AUDIT: ${employee.name} (${employee.employeeId}) for ${monthStr}`);
    console.log(`Stored Balances: CL=${employee.casualLeaveBalance}, SL=${employee.sickLeaveBalance}, EL=${employee.earnedLeaveBalance}`);
    console.log(`======================================================================\n`);

    // Fetch resources
    const attendanceRecords = await Attendance.find({
        employee: employee._id,
        date: { $regex: new RegExp(`^${monthStr}`) }
    }).sort({ date: 1 });
    const recordMap = {};
    attendanceRecords.forEach(r => recordMap[r.date] = r);

    // Fetch approved & pending leaves to diagnose pending state issue
    const leaves = await Leave.find({
        employeeId: employee._id,
        startDate: { $lte: endOfMonth.format("YYYY-MM-DD") },
        endDate: { $gte: startOfMonth.format("YYYY-MM-DD") }
    });

    const holidayCalendar = await HolidayCalendar.find({
        date: { $gte: startOfMonth.toDate(), $lte: endOfMonth.toDate() }
    });
    const holidayMap = {};
    holidayCalendar.forEach(h => {
        holidayMap[dayjs(h.date).format("YYYY-MM-DD")] = h;
    });

    const policy = await LeavePolicy.findOne();
    const weeklyOffs = policy?.weeklyOffDays || ["SATURDAY", "SUNDAY"];
    const dayNames = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

    // Match WFH & approved leaves using the enhanced lookup logic
    const leaveMap = {};
    leaves.forEach(l => {
        // Match if approved, or HR approved finalized, or manager approved advisory
        const isApproved = APPROVED_LEAVE_STATUSES.includes(l.status) || 
                           (l.isFinalized && (l.hrStatus === "approved" || l.adminStatus === "approved"));
        if (!isApproved) return;

        let curr = dayjs(l.startDate);
        const end = dayjs(l.endDate);
        while (curr.isBefore(end) || curr.isSame(end, 'day')) {
            const dStr = curr.format("YYYY-MM-DD");
            if (dStr >= startOfMonth.format("YYYY-MM-DD") && dStr <= endOfMonth.format("YYYY-MM-DD")) {
                if (!leaveMap[dStr] || l.requestType !== "WFH") {
                    leaveMap[dStr] = l;
                }
            }
            curr = curr.add(1, 'day');
        }
    });

    // Run Daily Audit
    let computedLop = 0;
    let computedPresent = 0;
    let computedWfh = 0;
    let computedLeave = 0;
    let computedAbsent = 0;
    let computedWeekOff = 0;
    let computedHoliday = 0;

    console.log(String("DATE").padEnd(12) + 
                String("RAW RECORD").padEnd(16) + 
                String("CHECK-IN").padEnd(10) + 
                String("NETWORK").padEnd(10) + 
                String("LEAVE").padEnd(10) + 
                String("WFH").padEnd(10) + 
                String("FINAL").padEnd(12) + 
                String("PAID").padEnd(8) + 
                String("LOP").padEnd(8) + 
                String("DEDUCT").padEnd(8) + 
                String("CONTRIB"));
    console.log("-".repeat(112));

    const _depName = (employee.department?.dep_name || "").trim().toLowerCase();
    const isSalesAndMarketing = _depName === "sales" || _depName === "marketing" || _depName === "sales and marketing";

    for (let d = 1; d <= daysInMonth; d++) {
        const date = startOfMonth.date(d);
        const dateStr = date.format("YYYY-MM-DD");
        const dayName = dayNames[date.day()];
        const isWeekOff = weeklyOffs.includes(dayName);
        const holiday = holidayMap[dateStr];
        const record = recordMap[dateStr];
        const leave = leaveMap[dateStr];

        const resolved = resolveDailyStatus({
            employee,
            dateStr,
            record,
            leave,
            holiday,
            isWeekOff,
            isSalesAndMarketing
        });

        // Skip upcoming/inactive
        if (resolved.finalStatus === "FUTURE" || resolved.finalStatus === "BEFORE_JOINING") {
            continue;
        }

        // Print row
        const rawStatus = record ? record.status : "--";
        const checkIn = record?.checkIn || "--";
        const network = record?.locationType || (record?.location === "Outside" ? "Outside" : "--");
        const hasLeave = leave && leave.requestType !== "WFH" ? "Yes" : "--";
        const hasWfh = leave && leave.requestType === "WFH" ? "Yes" : "--";
        const finalStatus = resolved.finalStatus;
        const isPaid = resolved.isPaid ? "Yes" : "No";
        const lop = resolved.lopApplied;
        const deduct = resolved.leaveDaysApplied;
        const contrib = resolved.isPaid ? (1.0 - resolved.lopApplied) : 0;

        console.log(dateStr.padEnd(12) + 
                    rawStatus.substring(0, 15).padEnd(16) + 
                    checkIn.padEnd(10) + 
                    network.padEnd(10) + 
                    hasLeave.padEnd(10) + 
                    hasWfh.padEnd(10) + 
                    finalStatus.padEnd(12) + 
                    isPaid.padEnd(8) + 
                    String(lop).padEnd(8) + 
                    String(deduct).padEnd(8) + 
                    String(contrib));

        if (finalStatus === "PRESENT" || finalStatus === "LATE") computedPresent++;
        else if (finalStatus === "WFH") computedWfh++;
        else if (finalStatus === "LEAVE") computedLeave += resolved.leaveDaysApplied;
        else if (finalStatus === "ABSENT") computedAbsent++;
        else if (finalStatus === "LOP") computedLop += resolved.lopApplied;
        else if (finalStatus === "WEEK_OFF") computedWeekOff++;
        else if (finalStatus === "HOLIDAY") computedHoliday++;
        else if (finalStatus === "HALF_DAY") {
            computedPresent += 0.5;
            computedLeave += resolved.leaveDaysApplied;
            computedLop += resolved.lopApplied;
        }
    }

    console.log("-".repeat(112));
    console.log(`Computed Totals: Present=${computedPresent}, WFH=${computedWfh}, Leave=${computedLeave}, Absent=${computedAbsent}, LOP=${computedLop}, WeekOff=${computedWeekOff}, Holiday=${computedHoliday}`);

    // Reconcile and find drift sources
    console.log(`\n======================================================================`);
    console.log(`FORENSIC DRIFT RECONCILIATION`);
    console.log(`======================================================================`);

    // A. Canonical calculated unpaid days
    const canonicalUnpaid = computedLop;
    console.log(`A. Canonical Calculated Unpaid (LOP) Days:  ${canonicalUnpaid}`);

    // B. Stored dashboard LOP count (we'll fetch the actual summary card value)
    const { getStandardizedAttendanceSummary } = await import("../services/attendanceSummaryService.js");
    let dashboardSummary = null;
    try {
        dashboardSummary = await getStandardizedAttendanceSummary(employee._id, month, year);
        console.log(`B. Stored Dashboard LOP count:              ${dashboardSummary.lopDays}`);
    } catch (err) {
        console.log(`B. Stored Dashboard LOP count:              Error: ${err.message}`);
    }

    // C. Payroll unpaidDays
    const payroll = await SalaryMonthly.findOne({ employeeId: employee._id, month, year });
    const payrollUnpaid = payroll ? (payroll.lopDays ?? 0) : null;
    console.log(`C. Stored Payroll LOP count:                ${payrollUnpaid !== null ? payrollUnpaid : "None (Draft/Not Generated)"}`);

    // D. Leave deduction history
    const leaveDeductions = leaves.filter(l => l.isDeducted && (l.status === "approved" || l.hrStatus === "approved"));
    console.log(`D. Leave Deduction History Entries:         ${leaveDeductions.length} request(s)`);

    // Evaluate drifts
    const drifts = [];
    if (dashboardSummary && Math.abs(dashboardSummary.lopDays - canonicalUnpaid) > 0.01) {
        drifts.push(`DRIFT: Dashboard LOP count (${dashboardSummary.lopDays}) differs from Canonical (${canonicalUnpaid})`);
    }
    if (payrollUnpaid !== null && Math.abs(payrollUnpaid - canonicalUnpaid) > 0.01) {
        drifts.push(`DRIFT: Payroll LOP count (${payrollUnpaid}) differs from Canonical (${canonicalUnpaid})`);
    }

    // Find and report specific problems
    let wfhLeakCount = 0;
    let pendingWfhApprovals = [];
    leaves.forEach(l => {
        if (l.requestType === "WFH") {
            const isApproved = l.status === "approved" || l.hrStatus === "approved" || l.adminStatus === "approved";
            if (!isApproved) {
                console.log(`⚠️  Found pending WFH request: Leave ID ${l._id} (${l.startDate.toISOString().split("T")[0]} to ${l.endDate.toISOString().split("T")[0]}), Status=${l.status}, hrStatus=${l.hrStatus}`);
                pendingWfhApprovals.push(l);
            }
        }
    });

    // Check database attendance records for inconsistencies
    for (const dateStr in recordMap) {
        const r = recordMap[dateStr];
        const isWFHDay = leaveMap[dateStr]?.requestType === "WFH";
        if (isWFHDay && r.status === "LOP" && r.checkIn && r.checkIn !== "--") {
            drifts.push(`WFH LEAK: Day ${dateStr} has WFH approved and valid outside check-in, but is marked LOP in DB.`);
            wfhLeakCount++;
        }
    }

    if (drifts.length === 0) {
        console.log(`\n✅ Zero drifts found. System is completely synchronized.`);
    } else {
        console.log(`\n🔴 Identified Drifts & Integrity Issues:`);
        drifts.forEach(d => console.log(`   - ${d}`));
    }

    // Commit Repair Mode
    if (isCommit) {
        console.log(`\n======================================================================`);
        console.log(`COMMITTING DB INTEGRITY REPAIRS...`);
        console.log(`======================================================================`);

        // 1. Correct status for HR approved leaves that are finalized but pending
        let leavesRepaired = 0;
        for (const l of leaves) {
            const isHrApproved = l.hrStatus === "approved" && l.isFinalized === true;
            if (isHrApproved && l.status !== "approved") {
                console.log(`   --> Repairing Leave ID ${l._id}: updating top-level status to "approved"`);
                l.status = "approved";
                await l.save();
                leavesRepaired++;
            }
        }

        if (leavesRepaired > 0) {
            console.log(`   ✅ Corrected ${leavesRepaired} leave request status values.`);
        }

        // 2. Trigger rebuild for the employee
        console.log(`   --> Triggering chronological leave balance ledger rebuild...`);
        const { rebuildEmployeeLeaveLedger } = await import("./leaveBalanceRebuildService.js");
        const rebuildResult = await rebuildEmployeeLeaveLedger(employee._id, month, year, { commit: true });
        console.log(`   ✅ Rebuild completed successfully. Repaired ${rebuildResult.dbRepairsCount} attendance records.`);

        // 3. Recalculate payroll if it exists and is not finalized
        if (payroll && !payroll.isFinalized) {
            console.log(`   --> Recalculating unfinalized payroll record...`);
            const { calculateMonthlyPayroll } = await import("../services/payrollCalculationService.js");
            const newPayrollData = await calculateMonthlyPayroll(employee._id, month, year, { incentive: payroll.incentive, extraDeduction: payroll.extraDeduction }, true);
            
            await SalaryMonthly.updateOne(
                { _id: payroll._id },
                {
                    $set: {
                        fixedSalary: newPayrollData.fixedSalary,
                        grossSalary: newPayrollData.grossSalary,
                        earnedSalary: newPayrollData.earnedSalary,
                        deductionAmount: newPayrollData.deductionAmount,
                        netSalary: newPayrollData.netSalary,
                        lopDays: newPayrollData.lopDays,
                        presentDays: newPayrollData.presentDays,
                        paidDays: newPayrollData.paidDays,
                        payableDays: newPayrollData.payableDays,
                        absentDays: newPayrollData.absentDays,
                        lopAmount: newPayrollData.deductionAmount,
                        attendanceBreakdown: newPayrollData.attendanceBreakdown
                    }
                }
            );
            console.log(`   ✅ Recalculated payroll successfully. Net Salary adjusted.`);
        }

        console.log(`\n🎉 DB Repairs and Rebuild completed. Please re-run the audit in dry-run mode to verify.`);
    } else {
        console.log(`\nℹ️  Run with --commit to repair identified database issues and trigger a rebuild.`);
    }
};

run()
    .catch(console.error)
    .finally(async () => {
        await mongoose.disconnect();
    });
