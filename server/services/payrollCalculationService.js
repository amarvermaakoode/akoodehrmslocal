import logger from "../utils/logger.js";

import SalaryStructure from "../models/SalaryStructure.js";
import Employee from "../models/Employee.js";
import dayjs from "dayjs";
import { getStandardizedAttendanceSummary } from "./attendanceSummaryService.js";
import SalaryMonthly from "../models/SalaryMonthly.js";
import PayrollAuditLog from "../models/PayrollAuditLog.js";
/**
 * PAYROLL CALCULATION SERVICE (REFACTORED)
 *
 * Purpose: Calculate monthly payroll based on Fixed Monthly Salary model
 * 
 * Logic:
 * - totalDays = days in month (30, 31, etc.)
 * - lopDays = derived solely from attendance breakdown (Absent + LWP)
 * - payableDays = totalDays - lopDays
 * - salaryPerDay = grossSalary / totalDays
 * - netSalary = salaryPerDay * payableDays
 */

/**
 * Calculate monthly payroll for an employee
 *
 * @param {ObjectId} employeeId - Employee's MongoDB ObjectId
 * @param {Number} month - Month (1-12)
 * @param {Number} year - Year (e.g., 2026)
 * @param {Object} adjustments - { incentive, extraDeduction }
 * @param {Boolean} allowOverride - Allow recalculation if finalized (admin only)
 * @returns {Object} Payroll calculation result
 */
export const calculateMonthlyPayroll = async (employeeId, month, year, adjustments = {}, allowOverride = false) => {
    try {
        // [STRICT] Recalculation Protection
        const existingPayroll = await SalaryMonthly.findOne({ employeeId, month, year });
        if (existingPayroll?.isFinalized && !allowOverride) {
            throw new Error("Payroll locked. Admin override required.");
        }

        const incentive = Math.max(0, Number(adjustments.incentive) || 0);
        const extraDeduction = Math.max(0, Number(adjustments.extraDeduction) || 0);
        // STEP C: Define month boundaries and effective total days
        const startOfMonth = dayjs(`${year}-${String(month).padStart(2, '0')}-01`).startOf('month');
        const endOfMonth = startOfMonth.endOf('month');
        const daysInMonth = endOfMonth.date();

        // [STRICT] Joining Date Logic & Department check
        const employee = await Employee.findById(employeeId).populate("department");
        if (!employee) throw new Error("Employee not found");
        
        const isResearchAndInnovation = employee.department?.dep_name === "Research & Innovation" || employee.department?.dep_name === "Research and Innovation";

        // STEP B: Fetch salary structure (or set stipend fixed salary)
        let salaryStructure = null;
        let fixedSalary = 0;

        if (isResearchAndInnovation) {
            fixedSalary = employee.stipendAmount || employee.salary || employee.monthlySalary || 0;
        } else {
            salaryStructure = await SalaryStructure.findOne({ employeeId });
            if (!salaryStructure) {
                throw new Error("Salary structure not found for this employee");
            }
            fixedSalary = salaryStructure.grossSalary || 
                               ((salaryStructure.basicSalary || 0) + 
                                (salaryStructure.houseRentAllowance || 0) + 
                                (salaryStructure.allowances || 0));
        }

        const joiningDate = employee.joiningDate ? dayjs(employee.joiningDate) : startOfMonth;
        const effectiveStartDate = joiningDate.isAfter(startOfMonth) ? joiningDate : startOfMonth;
        const effectiveStartDateStr = effectiveStartDate.format("YYYY-MM-DD");
        
        // Total Working Days for this employee (active days in month)
        const totalWorkingDays = endOfMonth.diff(effectiveStartDate, 'days') + 1;

        // STEP D: Fetch attendance summary
        let attendanceSummary;
        try {
            attendanceSummary = await getStandardizedAttendanceSummary(employeeId, month, year);
        } catch (error) {
            attendanceSummary = null;
        }


        // STEP E: Robust Day Counts
        const presentDays = attendanceSummary?.presentDays || 0;
        const paidLeaveDays = attendanceSummary?.paidLeaveDays || 0;
        const absentDays = attendanceSummary?.absentDays || 0;
        const unpaidLeaveDays = attendanceSummary?.unpaidLeaveDays || 0;
        const lopDays = attendanceSummary?.lopDays || 0;
        
        // Calculate inactive days (before joining or after resignation)
        const inactiveDaysBeforeJoining = effectiveStartDate.date() - 1;
        
        let inactiveDaysAfterResignation = 0;
        const lastWorkingDate = employee.lastWorkingDate ? dayjs(employee.lastWorkingDate) : null;
        if (lastWorkingDate && lastWorkingDate.isBefore(endOfMonth)) {
            // Only count as inactive if it resigned in THIS month or before
            if (lastWorkingDate.isAfter(startOfMonth) || lastWorkingDate.isSame(startOfMonth, 'day')) {
                 inactiveDaysAfterResignation = endOfMonth.diff(lastWorkingDate, 'days');
            }
        }

        // Paid Days = Total Days - Inactive Days - LOP Days
        const paidDays = Math.max(0, daysInMonth - inactiveDaysBeforeJoining - inactiveDaysAfterResignation - lopDays);

        // STEP F: Salary Calculation (SIMPLE FIXED MONTHLY SALARY MODEL)
        let basicSalary = 0;
        let hra = 0;
        let cityCompensatoryAllowance = 0;

        if (!isResearchAndInnovation) {
            // Generate structured salary components dynamically based on revised rules
            if (fixedSalary <= 30000) {
                const basicSalaryRaw = fixedSalary * 0.65;
                basicSalary = parseFloat(Math.min(fixedSalary, Math.max(15000, basicSalaryRaw)).toFixed(2));
                hra = parseFloat((fixedSalary - basicSalary).toFixed(2));
                cityCompensatoryAllowance = 0;
            } else {
                const basicSalaryRaw = fixedSalary * 0.65;
                const hraRaw = basicSalaryRaw * 0.50;
                basicSalary = parseFloat(basicSalaryRaw.toFixed(2));
                hra = parseFloat(hraRaw.toFixed(2));
                cityCompensatoryAllowance = parseFloat((fixedSalary - (basicSalary + hra)).toFixed(2));
            }
        }

        // Standard per-day rate based on calendar days
        const perDaySalary = fixedSalary / daysInMonth; 

        // Total days to deduct (Attendance LOP + Inactive days before join/after resign)
        const totalUnpaidDays = inactiveDaysBeforeJoining + inactiveDaysAfterResignation + lopDays;

        // Calculate LOP Deduction
        const lopDeduction = parseFloat((perDaySalary * totalUnpaidDays).toFixed(2));
        
        // Calculate Total Earnings and Deductions
        const totalEarnings = parseFloat((fixedSalary + incentive).toFixed(2));
        const totalDeductions = parseFloat((lopDeduction + extraDeduction).toFixed(2));
        
        // FINAL NET SALARY
        const netSalary = parseFloat(Math.max(0, totalEarnings - totalDeductions).toFixed(2));

        // VALIDATION RULES: If mismatch exceeds 0.01, throw error and block generation
        if (!isResearchAndInnovation) {
            const grossSalarySumDiff = Math.abs((basicSalary + hra + cityCompensatoryAllowance) - fixedSalary);
            const totalEarningsDiff = Math.abs(totalEarnings - (fixedSalary + incentive));
            const totalDeductionsDiff = Math.abs(totalDeductions - (lopDeduction + extraDeduction));
            const netSalaryDiff = Math.abs(netSalary - (totalEarnings - totalDeductions));

            if (grossSalarySumDiff > 0.01 || totalEarningsDiff > 0.01 || totalDeductionsDiff > 0.01 || netSalaryDiff > 0.01) {
                throw new Error(
                    `Payroll validation mismatch error: grossSalarySumDiff=${grossSalarySumDiff}, ` +
                    `totalEarningsDiff=${totalEarningsDiff}, totalDeductionsDiff=${totalDeductionsDiff}, ` +
                    `netSalaryDiff=${netSalaryDiff}`
                );
            }
        }

        // Earned Salary (for backward compatibility and audit logs)
        const earnedSalary = parseFloat((fixedSalary - lopDeduction).toFixed(2));

        // [ENTERPRISE] Build Explanation Mode
        const explanation = [];

        if (totalUnpaidDays > 0) {
            const message = lopDays > 0 
                ? `${totalUnpaidDays} unpaid days (${lopDays} LOP + ${totalUnpaidDays - lopDays} inactive) reduced salary`
                : `${totalUnpaidDays} inactive days (joined late/resigned) reduced salary`;

            explanation.push({
                type: "DEDUCTION",
                message: message,
                impact: -lopDeduction
            });
            
            // Audit Log
            await PayrollAuditLog.create({
                employeeId,
                month,
                year,
                eventType: "LOP_APPLIED",
                changeType: allowOverride ? "MANUAL_OVERRIDE" : "SYSTEM",
                description: message,
                impact: -lopDeduction,
                newValue: netSalary,
                meta: {
                    source: "attendance",
                    totalUnpaidDays,
                    lopDays,
                    inactiveDays: totalUnpaidDays - lopDays,
                    basicSalary,
                    hra,
                    cityCompensatoryAllowance,
                    totalEarnings,
                    totalDeductions
                }
            });
        }

        if (paidLeaveDays > 0) {
            explanation.push({
                type: "INFO",
                message: `${paidLeaveDays} paid leave included`
            });
        }

        const wfhDays = attendanceSummary?.breakdown?.wfh || 0;
        if (wfhDays > 0) {
            explanation.push({
                type: "INFO",
                message: `${wfhDays} WFH days counted as paid`
            });
        }





        // STEP J: Build Return Object
        return {
            employeeId,
            month,
            year,
            daysInMonth: daysInMonth,
            stipendAmount: isResearchAndInnovation ? parseFloat(fixedSalary.toFixed(2)) : undefined,
            payrollType: isResearchAndInnovation ? "stipend" : "salary",
            
            // Salary components
            fixedSalary: parseFloat(fixedSalary.toFixed(2)),
            basicSalary: basicSalary,
            hra: hra,
            cityCompensatoryAllowance: cityCompensatoryAllowance,
            houseRentAllowance: hra, // Alias/compatibility
            allowances: cityCompensatoryAllowance, // Alias/compatibility
            incentive: incentive,
            extraDeduction: extraDeduction,
            grossSalary: parseFloat(fixedSalary.toFixed(2)),
            earnedSalary: parseFloat(earnedSalary.toFixed(2)),
            totalEarnings: totalEarnings,
            totalDeductions: totalDeductions,
            lopDeduction: lopDeduction,
            salaryStructureVersion: 2,
            
            perDaySalary: parseFloat(perDaySalary.toFixed(2)),
            
            totalWorkingDays: totalWorkingDays, 
            presentDays: parseFloat(presentDays.toFixed(2)),
            paidLeaveDays: parseFloat(paidLeaveDays.toFixed(2)),
            absentDays: parseFloat(absentDays.toFixed(2)),
            unpaidLeaveDays: parseFloat(unpaidLeaveDays.toFixed(2)),
            lopDays: parseFloat(lopDays.toFixed(2)),
            payableDays: parseFloat(paidDays.toFixed(2)),
            paidDays: parseFloat(paidDays.toFixed(2)),
            
            lopAmount: lopDeduction,
            deductionAmount: lopDeduction,
            netSalary: parseFloat(netSalary.toFixed(2)),
            
            leaveBalance: {
                total: attendanceSummary?.totalLeaveBalance || 0,
                remaining: attendanceSummary?.remainingBalance || 0
            },
            
            attendanceBreakdown: attendanceSummary?.breakdown || {},
            attendanceSummary: {
                ...attendanceSummary,
                totalWorkingDays: totalWorkingDays,
                presentDays: attendanceSummary?.present || 0,
                paidLeaveDays: attendanceSummary?.leave || 0,
                absentDays: attendanceSummary?.absent || 0,
                lopDays: lopDays,
                paidDays: paidDays
            },
            actualWorkedDays: presentDays
        };

    } catch (error) {
        logger.error("Error calculating monthly payroll:", error);
        throw error;
    }
};




