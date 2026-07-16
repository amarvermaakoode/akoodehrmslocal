// Internal maintenance/debug utility — not production runtime.

import logger from "../utils/logger.js";
import Employee from "../models/Employee.js";
import Attendance from "../models/attendance.js";
import Leave from "../models/Leave.js";
import HolidayCalendar from "../models/HolidayCalendar.js";
import LeavePolicy from "../models/LeavePolicy.js";
import SalaryMonthly from "../models/SalaryMonthly.js";
import mongoose from "mongoose";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import { calculateQuarterlyCL, calculateAccruedEL, isPayrollLocked } from "../utils/leaveUtils.js";
import { syncStoredLeaveBalances, getEmployeeLeaveBalanceSummary } from "../services/leaveBalanceSummaryService.js";
import { persistAuditLog } from "../audit/auditService.js";
import { APPROVED_LEAVE_STATUSES } from "../config/constants.js";
import { evaluateOfficeNetwork } from "../utils/networkValidation.js";

dayjs.extend(utc);
dayjs.extend(timezone);

const normalizeLeaveCategory = (value) => {
    const raw = (value || "").toUpperCase().trim();
    if (raw === "CL" || raw.includes("CASUAL")) return "casual";
    if (raw === "SL" || raw.includes("SICK")) return "sick";
    if (raw === "EL" || raw.includes("ANNUAL") || raw.includes("EARNED")) return "earned";
    return null;
};

/**
 * Centralized Rebuild Engine for Employee Leave balances and daily attendance deductions
 * 
 * Replays daily attendance history chronologically from January 1st to the target date.
 */
export const rebuildEmployeeLeaveLedger = async (employeeId, month, year, options = {}) => {
    const commit = options.commit === true;
    const supportsTransactions = mongoose.connection.client.topology?.description?.type !== 'Single';
    
    // Check if target month payroll is locked
    const isLocked = await isPayrollLocked(employeeId, month, year);
    if (commit && isLocked) {
        logger.warn(`[LeaveRebuild] Payroll is locked for ${year}-${month}. Rebuild updates will skip database mutations for this month.`);
    }

    const employee = await Employee.findById(employeeId).populate("department");
    if (!employee) throw new Error(`Employee not found: ${employeeId}`);

    const policy = await LeavePolicy.findOne() || { sickLeaveQuota: 7, casualLeaveQuota: 10 };
    const sickQuota = policy.sickLeaveQuota || 7;
    const clQuota = policy.casualLeaveQuota || 10;
    const weeklyOffs = policy.weeklyOffDays || ["SATURDAY", "SUNDAY"];
    const dayMap = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

    // Define timeline limits
    const startOfYear = dayjs(`${year}-01-01`).tz("Asia/Kolkata").startOf('day');
    const joiningDate = employee.joiningDate ? dayjs(employee.joiningDate).tz("Asia/Kolkata").startOf('day') : startOfYear;
    const replayStart = joiningDate.isAfter(startOfYear) ? joiningDate : startOfYear;
    
    const targetMonthEnd = dayjs(`${year}-${String(month).padStart(2, '0')}-01`).tz("Asia/Kolkata").endOf('month');
    const today = dayjs().tz("Asia/Kolkata");
    const todayStr = today.format("YYYY-MM-DD");
    const isCurrentPeriod = (year === today.year() && month === (today.month() + 1));
    
    // Shift end check: only process today if past shift end (7:30 PM IST)
    const shiftEndMinutes = 19 * 60 + 30; // 7:30 PM
    const currentMinutes = today.hour() * 60 + today.minute();
    const pastShiftEnd = currentMinutes >= shiftEndMinutes;
    
    const replayEnd = isCurrentPeriod 
        ? (pastShiftEnd ? today : today.subtract(1, 'day')) 
        : targetMonthEnd;

    const replayStartStr = replayStart.format("YYYY-MM-DD");
    const replayEndStr = replayEnd.format("YYYY-MM-DD");

    logger.info(`[LeaveRebuild] Replaying ${employee.name} (${employee.employeeId}) from ${replayStartStr} to ${replayEndStr}`);

    // Fetch records for the period
    const [attendanceRecords, approvedLeaves, holidays, finalizedPayrolls] = await Promise.all([
        Attendance.find({
            employee: employeeId,
            date: { $gte: replayStartStr, $lte: replayEndStr }
        }).sort({ date: 1 }),
        Leave.find({
            employeeId,
            startDate: { $lte: replayEndStr },
            endDate: { $gte: replayStartStr },
            $or: [
                { status: { $in: APPROVED_LEAVE_STATUSES } },
                { isFinalized: true, hrStatus: "approved" },
                { isFinalized: true, adminStatus: "approved" }
            ]
        }),
        HolidayCalendar.find({
            date: { $gte: replayStart.toDate(), $lte: replayEnd.toDate() }
        }),
        SalaryMonthly.find({
            employeeId,
            year: year,
            isFinalized: true
        })
    ]);

    const lockedMonths = new Set(finalizedPayrolls.map(p => p.month));

    const recordMap = {};
    attendanceRecords.forEach(r => recordMap[r.date] = r);

    const leaveMap = {};
    approvedLeaves.forEach(l => {
        let curr = dayjs(l.startDate);
        const end = dayjs(l.endDate);
        while (curr.isBefore(end) || curr.isSame(end, 'day')) {
            const dStr = curr.format("YYYY-MM-DD");
            if (dStr >= replayStartStr && dStr <= replayEndStr) {
                // Prioritize LEAVE/HALF_DAY over WFH if there are overlapping requests
                if (!leaveMap[dStr] || l.requestType !== "WFH") {
                    leaveMap[dStr] = l;
                }
            }
            curr = curr.add(1, 'day');
        }
    });

    const holidayMap = {};
    holidays.forEach(h => {
        holidayMap[dayjs(h.date).format("YYYY-MM-DD")] = h;
    });

    // Running Used trackers
    let usedCL = 0;
    let usedSL = 0;
    let usedEL = 0;

    let auditLogs = [];
    let processedDaysCount = 0;
    let dbRepairsCount = 0;

    const totalDays = replayEnd.diff(replayStart, 'day') + 1;
    const _depName = (employee.department?.dep_name || "").trim().toLowerCase();
    const isSalesAndMarketing = _depName === "sales" || _depName === "marketing" || _depName === "sales and marketing";

    const session = (commit && !isLocked && supportsTransactions) ? await mongoose.startSession() : null;
    if (session) {
        session.startTransaction();
    }

    try {
        for (let d = 0; d < totalDays; d++) {
            const currentDay = replayStart.add(d, 'day');
            const dateStr = currentDay.format("YYYY-MM-DD");
            const dayName = dayMap[currentDay.day()];
            const isWeekOff = weeklyOffs.includes(dayName);
            const holiday = holidayMap[dateStr];
            const record = recordMap[dateStr];
            const leave = leaveMap[dateStr];

            processedDaysCount++;

            // Calculate entitlement up to this day
            const accruedCL = calculateQuarterlyCL(employee.joiningDate || employee.createdAt, currentDay.toDate(), clQuota);
            const accruedSL = sickQuota;
            const accruedEL = calculateAccruedEL(employee.joiningDate || employee.createdAt, currentDay.toDate());

            const availableCL = Math.max(0, accruedCL - usedCL);
            const availableSL = Math.max(0, accruedSL - usedSL);
            const availableEL = Math.max(0, accruedEL - usedEL);

            // 1. Holiday or Week-Off
            if (holiday || isWeekOff) {
                continue;
            }

            // 1b. If the month of the current day is locked, respect the actual database records and skip database mutations
            const currentDayMonth = currentDay.month() + 1;
            const isDayMonthLocked = lockedMonths.has(currentDayMonth);

            if (isDayMonthLocked) {
                let category = null;
                let deduct = 0;

                if (record) {
                    const statusUpper = (record.status || "").toUpperCase();
                    const isAbsenceOrLeave = ["LEAVE", "HALF DAY", "HALF_DAY", "ABSENT"].some(s => statusUpper.includes(s));
                    if (record.isPaid === true && (record.leaveType || isAbsenceOrLeave)) {
                        category = normalizeLeaveCategory(record.leaveType);
                        if (!category && record.status) {
                            if (statusUpper.includes("AUTO SL")) category = "sick";
                            else if (statusUpper.includes("AUTO CL")) category = "casual";
                            else if (statusUpper.includes("AUTO EL")) category = "earned";
                        }
                        if (category) {
                            deduct = statusUpper.includes("HALF") ? 0.5 : 1.0;
                        }
                    }
                } else if (leave && (leave.requestType === "LEAVE" || leave.requestType === "HALF_DAY")) {
                    if (!leave.isUnpaid) {
                        category = normalizeLeaveCategory(leave.leaveCategory || leave.leaveType) || "casual";
                        deduct = leave.requestType === "HALF_DAY" ? 0.5 : 1.0;
                    }
                }

                if (category && deduct > 0) {
                    if (category === "casual") usedCL = parseFloat((usedCL + deduct).toFixed(2));
                    else if (category === "sick") usedSL = parseFloat((usedSL + deduct).toFixed(2));
                    else if (category === "earned") usedEL = parseFloat((usedEL + deduct).toFixed(2));
                }
                continue;
            }

            // 2. Check check-in record activity
            const hasCheckIn = record && record.checkIn && record.checkIn !== "--";
            const isOfficeCheckIn = hasCheckIn && (
                record.locationType === "Office" || 
                record.location === "Office" || 
                (record.ipAddress && evaluateOfficeNetwork(record.ipAddress).isOfficeNetwork)
            );

            // Case A: Office check-in overrides leave / WFH completely
            if (hasCheckIn && isOfficeCheckIn) {
                // No deduction
                continue;
            }

            // Case B: Approved Leave request (LEAVE or HALF_DAY)
            if (leave && (leave.requestType === "LEAVE" || leave.requestType === "HALF_DAY")) {
                const category = normalizeLeaveCategory(leave.leaveCategory || leave.leaveType) || "casual";
                const deduct = leave.requestType === "HALF_DAY" ? 0.5 : 1.0;
                
                if (!leave.isUnpaid) {
                    if (category === "casual") usedCL = parseFloat((usedCL + deduct).toFixed(2));
                    else if (category === "sick") usedSL = parseFloat((usedSL + deduct).toFixed(2));
                    else if (category === "earned") usedEL = parseFloat((usedEL + deduct).toFixed(2));
                }

                const targetLeaveType = category.toUpperCase();
                const targetIsPaid = !leave.isUnpaid;
                const targetStatus = leave.requestType === "HALF_DAY" ? "Half Day" : "Leave";
                const targetLopApplied = leave.isUnpaid ? deduct : 0;

                const isRecordConsistent = record &&
                    record.status === targetStatus &&
                    record.isPaid === targetIsPaid &&
                    record.lopApplied === targetLopApplied &&
                    record.leaveType === targetLeaveType &&
                    record.isAutoDeducted === false &&
                    record.autoLeaveProcessed === false;

                if (!isRecordConsistent) {
                    auditLogs.push({
                        date: dateStr,
                        type: "APPROVED_LEAVE_MISMATCH",
                        message: `Approved Leave record mismatch or missing. Stored: ${record ? record.status : "None"} (isPaid=${record?.isPaid}, type=${record?.leaveType}, auto=${record?.isAutoDeducted}), Expected: ${targetStatus} (isPaid=${targetIsPaid}, type=${targetLeaveType}, auto=false)`
                    });

                    if (commit && !isLocked) {
                        dbRepairsCount++;
                        const updateData = {
                            status: targetStatus,
                            resolvedStatus: targetStatus,
                            isPaid: targetIsPaid,
                            lopApplied: targetLopApplied,
                            leaveType: targetLeaveType,
                            isAutoDeducted: false,
                            autoLeaveProcessed: false
                        };
                        if (record) {
                            await Attendance.updateOne(
                                { _id: record._id },
                                { $set: updateData },
                                { session }
                            );
                        } else {
                            await Attendance.create([{
                                employee: employeeId,
                                date: dateStr,
                                checkIn: "--",
                                checkOut: "--",
                                ...updateData
                            }], session ? { session } : {});
                        }
                    }
                }
                continue;
            }

            // Case C: Valid WFH (approved WFH + check-in from outside network)
            const isWfhApproved = leave && leave.requestType === "WFH";
            if (isWfhApproved && hasCheckIn) {
                const targetStatus = "WFH";
                const targetIsPaid = true;
                const targetLopApplied = 0;
                
                const isRecordConsistent = record &&
                    record.status === targetStatus &&
                    record.isPaid === targetIsPaid &&
                    record.lopApplied === targetLopApplied &&
                    record.leaveType === null &&
                    record.isAutoDeducted === false;

                if (!isRecordConsistent) {
                    auditLogs.push({
                        date: dateStr,
                        type: "WFH_RECORD_MISMATCH",
                        message: `WFH record mismatch. Stored: ${record?.status} (isPaid=${record?.isPaid}, auto=${record?.isAutoDeducted}), Expected: ${targetStatus} (isPaid=${targetIsPaid}, auto=false)`
                    });

                    if (commit && !isLocked) {
                        dbRepairsCount++;
                        await Attendance.updateOne(
                            { _id: record._id },
                            { 
                                $set: { 
                                    status: targetStatus,
                                    resolvedStatus: targetStatus,
                                    isPaid: targetIsPaid,
                                    lopApplied: targetLopApplied,
                                    leaveType: null,
                                    isAutoDeducted: false,
                                    autoLeaveProcessed: true
                                } 
                            },
                            { session }
                        );
                    }
                }
                continue;
            }

            // Case D: Unplanned Absence (no check-in or approved WFH with no check-in)
            // Or checked in from outside network without WFH approved (treated as unplanned absence / LOP)
            const hasInvalidOutsideCheckIn = hasCheckIn && !isOfficeCheckIn && !isWfhApproved;

            if (!hasCheckIn || hasInvalidOutsideCheckIn) {
                // Deduction amount
                let amount = 1.0;
                const isHalfDayRecord = record && (record.status === "Half Day" || record.status === "HALF_DAY");
                if (isHalfDayRecord && hasCheckIn) {
                    // Worked half-day, other half is LOP if not covered
                    amount = 0.5;
                }

                // Normal unplanned absence fallback
                let leaveTypeUsed = null;
                if (availableCL >= amount) {
                    leaveTypeUsed = "CL";
                    usedCL = parseFloat((usedCL + amount).toFixed(2));
                } else if (availableSL >= amount) {
                    leaveTypeUsed = "SL";
                    usedSL = parseFloat((usedSL + amount).toFixed(2));
                } else if (availableEL >= amount) {
                    leaveTypeUsed = "EL";
                    usedEL = parseFloat((usedEL + amount).toFixed(2));
                }

                const targetIsPaid = !!leaveTypeUsed;
                const targetStatus = targetIsPaid ? (isHalfDayRecord ? "Half Day" : "ABSENT") : (isHalfDayRecord ? "Half Day" : "LOP");
                const targetLopApplied = targetIsPaid ? 0 : amount;
                
                const isRecordConsistent = record &&
                    record.status === targetStatus &&
                    record.isPaid === targetIsPaid &&
                    record.lopApplied === targetLopApplied &&
                    record.leaveType === (leaveTypeUsed || null) &&
                    record.autoLeaveProcessed === true;

                if (!isRecordConsistent) {
                    auditLogs.push({
                        date: dateStr,
                        type: targetIsPaid ? "MISSED_AUTO_DEDUCTION" : "OVER_DEDUCTION_LOP",
                        message: `Absence mismatch. Stored: ${record?.status} (isPaid=${record?.isPaid}, type=${record?.leaveType}), Expected: ${targetStatus} (isPaid=${targetIsPaid}, type=${leaveTypeUsed || "none"})`
                    });

                    if (commit && !isLocked) {
                        dbRepairsCount++;
                        const updateData = {
                            status: targetStatus,
                            resolvedStatus: targetStatus,
                            isPaid: targetIsPaid,
                            lopApplied: targetLopApplied,
                            leaveType: leaveTypeUsed || null,
                            isAutoDeducted: targetIsPaid,
                            autoLeaveProcessed: true
                        };

                        if (record) {
                            await Attendance.updateOne(
                                { _id: record._id },
                                { $set: updateData },
                                { session }
                            );
                        } else {
                            await Attendance.create([{
                                employee: employeeId,
                                date: dateStr,
                                checkIn: "--",
                                checkOut: "--",
                                ...updateData
                            }], session ? { session } : {});
                        }

                        await persistAuditLog("AUTO_DEDUCTION", "MEDIUM", {
                            employeeId,
                            employeeCode: employee.employeeId,
                            date: dateStr,
                            callsite: "leaveBalanceRebuildService",
                            payload: {
                                action: "rebuild_absence_repair",
                                oldStatus: record?.status || "None",
                                newStatus: targetStatus,
                                leaveTypeUsed,
                                isPaid: targetIsPaid
                            }
                        });
                    }
                }
            }
        }

        if (session) {
            await session.commitTransaction();
        }
    } catch (err) {
        if (session) {
            await session.abortTransaction();
        }
        logger.error(`[LeaveRebuild] Transaction aborted for ${employee.employeeId}:`, err);
        throw err;
    } finally {
        if (session) {
            session.endSession();
        }
    }

    // Final Accruals for current point in time
    const endAccruedCL = calculateQuarterlyCL(employee.joiningDate || employee.createdAt, replayEnd.toDate(), clQuota);
    const endAccruedSL = sickQuota;
    const endAccruedEL = calculateAccruedEL(employee.joiningDate || employee.createdAt, replayEnd.toDate());

    let expectedCL = Math.max(0, endAccruedCL - usedCL);
    let expectedSL = Math.max(0, endAccruedSL - usedSL);
    let expectedEL = Math.max(0, endAccruedEL - usedEL);

    if (isCurrentPeriod) {
        // Fetch all approved leaves that have days after replayEndStr
        const futureLeaves = await Leave.find({
            employeeId,
            requestType: { $in: ["LEAVE", "HALF_DAY"] },
            endDate: { $gt: replayEndStr },
            $or: [
                { status: { $in: APPROVED_LEAVE_STATUSES } },
                { isFinalized: true, hrStatus: "approved" },
                { isFinalized: true, adminStatus: "approved" }
            ]
        });

        let futureCL = 0;
        let futureSL = 0;
        let futureEL = 0;

        futureLeaves.forEach(l => {
            let curr = dayjs(l.startDate);
            const end = dayjs(l.endDate);
            const category = normalizeLeaveCategory(l.leaveCategory || l.leaveType) || "casual";
            const deduct = l.requestType === "HALF_DAY" ? 0.5 : 1.0;

            while (curr.isBefore(end) || curr.isSame(end, 'day')) {
                const dStr = curr.format("YYYY-MM-DD");
                if (dStr > replayEndStr) {
                    if (!l.isUnpaid) {
                        if (category === "casual") futureCL = parseFloat((futureCL + deduct).toFixed(2));
                        else if (category === "sick") futureSL = parseFloat((futureSL + deduct).toFixed(2));
                        else if (category === "earned") futureEL = parseFloat((futureEL + deduct).toFixed(2));
                    }
                }
                curr = curr.add(1, 'day');
            }
        });

        expectedCL = Math.max(0, expectedCL - futureCL);
        expectedSL = Math.max(0, expectedSL - futureSL);
        expectedEL = Math.max(0, expectedEL - futureEL);
    }

    let currentStoredCL = 0;
    let currentStoredSL = 0;
    let currentStoredEL = 0;

    if (isCurrentPeriod) {
        currentStoredCL = employee.casualLeaveBalance ?? 0;
        currentStoredSL = employee.sickLeaveBalance ?? 0;
        currentStoredEL = employee.earnedLeaveBalance ?? 0;
    } else {
        const historicalSummary = await getEmployeeLeaveBalanceSummary(employeeId, replayEnd.toDate());
        currentStoredCL = historicalSummary.casual.remaining;
        currentStoredSL = historicalSummary.sick.remaining;
        currentStoredEL = historicalSummary.earned.remaining;
    }

    const clDrift = Math.abs(currentStoredCL - expectedCL) > 0.01;
    const slDrift = Math.abs(currentStoredSL - expectedSL) > 0.01;
    const elDrift = Math.abs(currentStoredEL - expectedEL) > 0.01;
    const hasBalanceDrift = clDrift || slDrift || elDrift;

    if (hasBalanceDrift) {
        auditLogs.push({
            type: "BALANCE_DRIFT",
            message: `Balance drift detected. Stored: CL=${currentStoredCL}, SL=${currentStoredSL}, EL=${currentStoredEL} | Expected: CL=${expectedCL}, SL=${expectedSL}, EL=${expectedEL}`
        });

        if (commit && isCurrentPeriod) {
            await Employee.updateOne(
                { _id: employeeId },
                {
                    $set: {
                        casualLeaveBalance: expectedCL,
                        sickLeaveBalance: expectedSL,
                        earnedLeaveBalance: expectedEL
                    }
                }
            );

            // Re-sync monthly LeaveBalance cache documents
            await syncStoredLeaveBalances(employeeId, new Date());
            logger.info(`[LeaveRebuild] Updated Employee ${employee.employeeId} cached balances to CL=${expectedCL}, SL=${expectedSL}, EL=${expectedEL}`);
        } else if (commit && !isCurrentPeriod) {
            logger.info(`[LeaveRebuild] Rebuild committed for historical period ${year}-${month} for Employee ${employee.employeeId}. Skip updating live Employee model balances.`);
        }
    }

    return {
        employee: {
            id: employeeId,
            code: employee.employeeId,
            name: employee.name
        },
        period: { year, month },
        processedDays: processedDaysCount,
        dbRepairs: dbRepairsCount,
        balanceDrift: hasBalanceDrift,
        storedBalances: { CL: currentStoredCL, SL: currentStoredSL, EL: currentStoredEL },
        expectedBalances: { CL: expectedCL, SL: expectedSL, EL: expectedEL },
        usedBreakdown: { CL: usedCL, SL: usedSL, EL: usedEL },
        logs: auditLogs
    };
};

/**
 * Rebuild leave balance ledger for all active employees
 */
export const rebuildAllEmployees = async (month, year, options = {}) => {
    logger.info(`[LeaveRebuild] Starting batch rebuild for all employees for period ${year}-${month}`);
    const employees = await Employee.find({ status: "APPROVED", isDeleted: { $ne: true } });
    
    const results = [];
    for (const emp of employees) {
        try {
            const res = await rebuildEmployeeLeaveLedger(emp._id, month, year, options);
            results.push(res);
        } catch (e) {
            logger.error(`[LeaveRebuild] Failed to rebuild ledger for employee ${emp.employeeId || emp._id}:`, e);
            results.push({
                employee: { id: emp._id, code: emp.employeeId, name: emp.name },
                error: e.message
            });
        }
    }
    return results;
};
