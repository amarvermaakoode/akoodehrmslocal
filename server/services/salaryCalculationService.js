import logger from "../utils/logger.js";

import Employee from "../models/Employee.js";
import SalaryStructure from "../models/SalaryStructure.js";
import { getMonthlyAttendanceSummary } from "./attendanceSummaryService.js";
/**
 * SALARY CALCULATION SERVICE
 * 
 * Purpose: Calculate monthly salary based on attendance and LOP deductions
 * - Fetches employee base salary
 * - Uses attendance summary for working days
 * - Calculates LOP deductions
 * - Returns net salary
 * 
 * SAFETY: Does NOT store salary records - calculation only
 */

/**
 * Calculate monthly salary for an employee
 * 
 * @param {ObjectId} employeeId - Employee's MongoDB ObjectId
 * @param {Number} month - Month (1-12)
 * @param {Number} year - Year (e.g., 2026)
 * @returns {Object} Salary calculation breakdown
 */
export const calculateMonthlySalary = async (employeeId, month, year) => {
    try {
        // Step 1: Fetch employee details to get base salary
        const employee = await Employee.findById(employeeId).populate("department");

        if (!employee) {
            throw new Error("Employee not found");
        }

        // STEP C: Define month boundaries and total days
        const daysInMonth = new Date(year, month, 0).getDate();
        const totalDays = daysInMonth;

        // Step 2: Get monthly attendance summary
        let attendanceSummary;
        try {
            attendanceSummary = await getMonthlyAttendanceSummary(employeeId, month, year);
        } catch (error) {

            attendanceSummary = null;
        }

        // STEP E: Extract Breakdown with Safety Fallback
        const breakdown = attendanceSummary?.breakdown || {
            present: totalDays,
            wfh: 0,
            leave: 0,
            halfDay: 0,
            late: 0,
            absent: 0
        };

        // STEP F: Calculate Absents if not explicitly provided
        const present = breakdown.present || 0;
        const wfh = breakdown.wfh || 0;
        const leave = breakdown.leave || 0;
        const halfDay = breakdown.halfDay || 0;
        
        let absent = (breakdown.absent !== undefined && breakdown.absent !== null) ? breakdown.absent : null;
        if (absent === null) {
            absent = Math.max(0, totalDays - (present + wfh + leave + (halfDay * 0.5)));
        }

        // STEP G: Resolve LOP and Payable Days (Synchronized with Attendance Summary)
        const lopDays = attendanceSummary?.lopDays || 0;
        const totalWorkingDaysInSummary = attendanceSummary?.totalWorkingDays || totalDays;
        
        // STEP H: Resolve Payable Days
        const payableDays = Math.max(0, totalWorkingDaysInSummary - lopDays);
        const presentDays = Math.max(0, totalWorkingDaysInSummary - (breakdown.absent || 0));

        // Step 2b: Check for Salary Structure (New Logic)
        const isResearchAndInnovation = employee.department?.dep_name === "Research & Innovation" || employee.department?.dep_name === "Research and Innovation";
        let perDaySalary, monthGrossSalary;

        if (isResearchAndInnovation) {
            monthGrossSalary = employee.stipendAmount || employee.salary || employee.monthlySalary || 0;
        } else {
            const salaryStructure = await SalaryStructure.findOne({ employeeId });
            if (salaryStructure) {
                monthGrossSalary = salaryStructure.grossSalary;
            } else {
                // fallback to employee.salary
                monthGrossSalary = employee.salary || 0;
            }
        }

        perDaySalary = monthGrossSalary / totalDays;

        // Step 4: Calculate LOP deduction
        const lopAmount = perDaySalary * lopDays;

        // Step 5: Calculate net salary
        const earnedSalary = perDaySalary * payableDays;
        const netSalary = Math.max(0, earnedSalary);

        // Return detailed calculation breakdown
        return {
            employeeId,
            employeeName: employee.name,
            employeeCode: employee.employeeId,
            department: employee.department?.dep_name || "N/A",
            designation: employee.designation,
            month,
            year,

            // Salary components
            grossSalary: monthGrossSalary,
            stipendAmount: isResearchAndInnovation ? monthGrossSalary : undefined,
            payrollType: isResearchAndInnovation ? "stipend" : "salary",
            basicSalary: 0,
            houseRentAllowance: 0,
            allowances: 0,
            daysInMonth: totalDays,
            salaryPerDay: parseFloat(perDaySalary.toFixed(2)),
            perDaySalary: parseFloat(perDaySalary.toFixed(2)), // Alias

            // Attendance summary
            totalWorkingDays: totalDays, // Requirement: Calendar days
            presentDays: parseFloat(presentDays.toFixed(2)),
            payableDays: parseFloat(payableDays.toFixed(2)),
            paidDays: parseFloat(payableDays.toFixed(2)), // UI Alias
            lopDays: parseFloat(lopDays.toFixed(2)),

            // Deductions
            deductionAmount: parseFloat(lopAmount.toFixed(2)),

            // Final salary
            netSalary: parseFloat(netSalary.toFixed(2)),
            payableAmount: parseFloat(netSalary.toFixed(2)), 

            // Detailed breakdown
            attendanceBreakdown: breakdown,

            // Calculation metadata
            calculatedAt: new Date(),
        };
    } catch (error) {
        logger.error("Error calculating monthly salary:", error);
        throw error;
    }
};

/**
 * Calculate salary for multiple months
 * 
 * @param {ObjectId} employeeId - Employee's MongoDB ObjectId
 * @param {Number} startMonth - Start month (1-12)
 * @param {Number} endMonth - End month (1-12)
 * @param {Number} year - Year (e.g., 2026)
 * @returns {Array} Array of monthly salary calculations
 */
export const calculateMultiMonthSalary = async (
    employeeId,
    startMonth,
    endMonth,
    year
) => {
    try {
        const calculations = [];

        for (let month = startMonth; month <= endMonth; month++) {
            const calculation = await calculateMonthlySalary(employeeId, month, year);
            calculations.push(calculation);
        }

        return calculations;
    } catch (error) {
        logger.error("Error calculating multi-month salary:", error);
        throw error;
    }
};

/**
 * Calculate yearly salary summary
 * 
 * @param {ObjectId} employeeId - Employee's MongoDB ObjectId
 * @param {Number} year - Year (e.g., 2026)
 * @returns {Object} Yearly salary summary
 */
export const calculateYearlySalary = async (employeeId, year) => {
    try {
        const monthlyCalculations = await calculateMultiMonthSalary(
            employeeId,
            1,
            12,
            year
        );

        // Calculate yearly totals
        const yearlyTotal = {
            employeeId,
            year,
            totalGrossSalary: 0,
            totalLopAmount: 0,
            totalNetSalary: 0,
            totalWorkingDays: 0,
            totalPayableDays: 0,
            totalLopDays: 0,
            months: monthlyCalculations,
        };

        // Aggregate monthly data
        for (const monthly of monthlyCalculations) {
            yearlyTotal.totalGrossSalary += monthly.grossSalary;
            yearlyTotal.totalLopAmount += monthly.deductionAmount;
            yearlyTotal.totalNetSalary += monthly.netSalary;
            yearlyTotal.totalWorkingDays += monthly.totalWorkingDays;
            yearlyTotal.totalPayableDays += monthly.payableDays;
            yearlyTotal.totalLopDays += monthly.lopDays;
        }

        // Round totals
        yearlyTotal.totalGrossSalary = parseFloat(yearlyTotal.totalGrossSalary.toFixed(2));
        yearlyTotal.totalLopAmount = parseFloat(yearlyTotal.totalLopAmount.toFixed(2));
        yearlyTotal.totalNetSalary = parseFloat(yearlyTotal.totalNetSalary.toFixed(2));

        return yearlyTotal;
    } catch (error) {
        logger.error("Error calculating yearly salary:", error);
        throw error;
    }
};

/**
 * Get salary calculation summary (quick view without full breakdown)
 * 
 * @param {ObjectId} employeeId - Employee's MongoDB ObjectId
 * @param {Number} month - Month (1-12)
 * @param {Number} year - Year (e.g., 2026)
 * @returns {Object} Simplified salary summary
 */
export const getSalarySummary = async (employeeId, month, year) => {
    try {
        const fullCalculation = await calculateMonthlySalary(employeeId, month, year);

        // Return simplified summary
        return {
            employeeId: fullCalculation.employeeId,
            employeeName: fullCalculation.employeeName,
            month: fullCalculation.month,
            year: fullCalculation.year,
            grossSalary: fullCalculation.grossSalary,
            netSalary: fullCalculation.netSalary,
            deductionAmount: fullCalculation.deductionAmount,
            lopDays: fullCalculation.lopDays,
            payableDays: fullCalculation.payableDays,
        };
    } catch (error) {
        logger.error("Error getting salary summary:", error);
        throw error;
    }
};





