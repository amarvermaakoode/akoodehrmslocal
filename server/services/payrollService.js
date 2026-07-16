import logger from "../utils/logger.js";

import SalaryMonthly from "../models/SalaryMonthly.js";
import Employee from "../models/Employee.js";
import User from "../models/User.js";
import Department from "../models/Department.js";
import { calculateMonthlySalary } from "./salaryCalculationService.js";
import { calculateMonthlyPayroll } from "./payrollCalculationService.js";
import Payslip from "../models/Payslip.js";
// Phase 5B - Shadow payroll comparison (read-only, result discarded, never throws)
import { shadowComparePayroll } from "../audit/payrollShadowService.js";
/**
 * PAYROLL SERVICE
 *
 * Purpose: Orchestrate salary calculation and storage
 * - Generate monthly salary snapshots
 * - Store immutable payroll records
 * - Prevent duplicate generation
 *
 * SAFETY: Creates immutable records that cannot be modified
 */

/**
 * UNIFIED PAYROLL GENERATOR
 *
 * @param {ObjectId} employeeId
 * @param {Number} month
 * @param {Number} year
 * @param {ObjectId} generatedBy (HR/Admin User ID)
 * @returns {Object} { success, data, message, isNew }
 */
// Global Set to prevent concurrent batch generation for the same period
const activeRegenerationLocks = new Set();

/**
 * UNIFIED PAYROLL GENERATOR
 *
 * @param {ObjectId} employeeId
 * @param {Number} month
 * @param {Number} year
 * @param {ObjectId} generatedBy (HR/Admin User ID)
 * @returns {Object} { success, data, message, isNew, updated }
 */
export const generatePayroll = async (employeeId, month, year, generatedBy) => {
    try {
        const employee = await Employee.findById(employeeId);
        if (!employee) {
            throw new Error("Employee not found");
        }

        const isInvalidBankAccount = (acc) => {
            if (acc === null || acc === undefined) return true;
            const s = String(acc).trim();
            if (s === "" || s.toUpperCase() === "N/A" || s === "-") return true;
            return false;
        };

        if (isInvalidBankAccount(employee.accountNumber)) {
            throw new Error("Bank Account Number Missing");
        }

        // 1. Check if payroll record already exists for this period (duplicate prevention)
        const existingRecord = await SalaryMonthly.findOne({
            employeeId,
            month,
            year,
        }).populate("employeeId");

        // 2. Perform Calculation (Try New Service first, fallback to Legacy)
        let calculation;
        let usedLegacy = false;

        try {
            calculation = await calculateMonthlyPayroll(employeeId, month, year, {}, true);
        } catch (error) {
            calculation = await calculateMonthlySalary(employeeId, month, year);
            usedLegacy = true;
        }

        // 3. Compute structured salary fields with robust fallbacks
        const gross = calculation.grossSalary || 0;
        let basic = calculation.basicSalary;
        let hra = calculation.hra;
        let cca = calculation.cityCompensatoryAllowance;

        if (basic === undefined || hra === undefined || cca === undefined) {
            const isStipend = calculation.payrollType === "stipend";
            if (isStipend) {
                basic = 0;
                hra = 0;
                cca = 0;
            } else if (gross <= 30000) {
                basic = parseFloat(Math.min(gross, Math.max(15000, gross * 0.65)).toFixed(2));
                hra = parseFloat((gross - basic).toFixed(2));
                cca = 0;
            } else {
                basic = parseFloat((gross * 0.65).toFixed(2));
                hra = parseFloat((basic * 0.50).toFixed(2));
                cca = parseFloat((gross - (basic + hra)).toFixed(2));
            }
        }
        const lopDed = calculation.lopDeduction ?? calculation.deductionAmount ?? calculation.lopAmount ?? 0;
        const extraDed = calculation.extraDeduction || 0;
        const totalEarn = calculation.totalEarnings ?? parseFloat((gross + (calculation.incentive || 0)).toFixed(2));
        const totalDed = calculation.totalDeductions ?? parseFloat((lopDed + extraDed).toFixed(2));
        const newWfhDays = calculation.wfhDays || calculation.attendanceBreakdown?.wfh || calculation.attendanceSummary?.breakdown?.wfh || 0;

        if (existingRecord) {
            // Update logic: Compare previous values with newly calculated values
            const oldWorkingDays = existingRecord.totalWorkingDays || 0;
            const newWorkingDays = calculation.totalWorkingDays || 0;

            const oldPayableDays = existingRecord.payableDays || 0;
            const newPayableDays = calculation.payableDays || calculation.paidDays || 0;

            const oldPresentDays = existingRecord.presentDays || 0;
            const newPresentDays = calculation.presentDays || 0;

            const oldLeaveDays = existingRecord.paidLeaveDays || 0;
            const newLeaveDays = calculation.paidLeaveDays || 0;

            const oldWfhDays = existingRecord.wfhDays || existingRecord.attendanceBreakdown?.wfh || 0;

            const oldLopDays = existingRecord.lopDays || 0;
            const newLopDays = calculation.lopDays || 0;

            const oldGrossSalary = existingRecord.grossSalary || 0;
            const newGrossSalary = calculation.grossSalary || 0;

            const oldIncentive = existingRecord.incentive || 0;
            const newIncentive = calculation.incentive || 0;

            const oldDeductionAmount = existingRecord.deductionAmount || existingRecord.lopAmount || existingRecord.lopDeduction || 0;
            const newDeductionAmount = lopDed;

            const oldExtraDeduction = existingRecord.extraDeduction || 0;
            const newExtraDeduction = calculation.extraDeduction || 0;

            const oldTotalDeductions = existingRecord.totalDeductions || 0;
            const newTotalDeductions = totalDed;

            const oldNetSalary = existingRecord.netSalary || 0;
            const newNetSalary = calculation.netSalary || 0;

            const changes = [];
            const compareFloats = (a, b) => Math.abs(parseFloat(a || 0) - parseFloat(b || 0)) > 0.01;
            const addChangeIfDifferent = (field, oldVal, newVal) => {
                if (compareFloats(oldVal, newVal)) {
                    changes.push({
                        field,
                        previousValue: parseFloat(oldVal || 0),
                        newValue: parseFloat(newVal || 0)
                    });
                }
            };

            addChangeIfDifferent("Working Days", oldWorkingDays, newWorkingDays);
            addChangeIfDifferent("Payable Days", oldPayableDays, newPayableDays);
            addChangeIfDifferent("Present Days", oldPresentDays, newPresentDays);
            addChangeIfDifferent("Leave Days", oldLeaveDays, newLeaveDays);
            addChangeIfDifferent("WFH Days", oldWfhDays, newWfhDays);
            addChangeIfDifferent("LOP Days", oldLopDays, newLopDays);
            addChangeIfDifferent("Gross Salary", oldGrossSalary, newGrossSalary);
            addChangeIfDifferent("Incentives", oldIncentive, newIncentive);
            addChangeIfDifferent("Extra Deduction", oldExtraDeduction, newExtraDeduction);
            addChangeIfDifferent("LOP Deduction", oldDeductionAmount, newDeductionAmount);
            addChangeIfDifferent("Total Deductions", oldTotalDeductions, newTotalDeductions);
            addChangeIfDifferent("Net Salary", oldNetSalary, newNetSalary);

            if (changes.length > 0) {
                // Changes detected: Update the record, increment version, and add history log
                const attendanceChanged = changes.some(c => ["Present Days", "Leave Days", "WFH Days", "LOP Days", "Working Days", "Payable Days"].includes(c.field));
                const salaryChanged = changes.some(c => ["Gross Salary", "Incentives", "Extra Deduction", "LOP Deduction"].includes(c.field));

                let reason = "Regeneration triggered by HR";
                if (attendanceChanged && salaryChanged) {
                    reason = "Attendance and salary data updated by HR";
                } else if (attendanceChanged) {
                    reason = "Attendance updated by HR";
                } else if (salaryChanged) {
                    reason = "Salary/Payroll adjustments updated by HR";
                }

                const newHistoryEntries = changes.map(c => ({
                    field: c.field,
                    previousValue: c.previousValue,
                    newValue: c.newValue,
                    timestamp: new Date(),
                    updatedBy: generatedBy,
                    reason: reason,
                    source: "REGENERATION"
                }));

                const existingHistory = existingRecord.history || [];
                const updatedHistory = [...existingHistory, ...newHistoryEntries];
                const currentVersion = existingRecord.payrollVersion || 1;
                const newVersion = currentVersion + 1;

                const newStatus = "Pending";

                const updateFields = {
                    fixedSalary: calculation.fixedSalary || 0,
                    incentive: calculation.incentive || 0,
                    extraDeduction: calculation.extraDeduction || 0,

                    grossSalary: calculation.grossSalary,
                    earnedSalary: calculation.earnedSalary,
                    perDaySalary: calculation.perDaySalary || calculation.salaryPerDay || 0,
                    salaryPerDay: calculation.perDaySalary || calculation.salaryPerDay || 0,
                    deductionAmount: calculation.deductionAmount,
                    netSalary: calculation.netSalary,

                    basicSalary: basic,
                    hra: hra,
                    cityCompensatoryAllowance: cca,
                    lopDeduction: lopDed,
                    totalDeductions: totalDed,
                    totalEarnings: totalEarn,
                    salaryStructureVersion: calculation.salaryStructureVersion || 2,

                    lopDays: calculation.lopDays,
                    totalWorkingDays: calculation.totalWorkingDays, 
                    presentDays: calculation.presentDays || 0,
                    paidDays: calculation.payableDays || calculation.paidDays || 0,
                    payableDays: calculation.payableDays,
                    paidLeaveDays: calculation.paidLeaveDays || 0,
                    absentDays: calculation.absentDays || 0,
                    unpaidLeaveDays: calculation.unpaidLeaveDays || 0,
                    wfhDays: newWfhDays,
                    attendanceBreakdown: calculation.attendanceBreakdown,

                    lopAmount: calculation.deductionAmount || 0,

                    stipendAmount: calculation.stipendAmount,
                    payrollType: calculation.payrollType || "salary",

                    regeneratedAt: new Date(),
                    updatedBy: generatedBy,
                    payrollVersion: newVersion,
                    history: updatedHistory,
                    status: newStatus,
                    isLegacyCalculation: usedLegacy,
                    explanation: calculation.explanation || [],
                };

                await SalaryMonthly.updateOne({ _id: existingRecord._id }, { $set: updateFields });

                // Defer heavy shadow calculations to background (Goal 6)
                setImmediate(() => {
                    shadowComparePayroll(employeeId, month, year).catch(() => {});
                });

                return {
                    success: true,
                    isNew: false,
                    updated: true,
                    message: "Payroll regenerated successfully",
                    data: await SalaryMonthly.findById(existingRecord._id).populate("employeeId"),
                };
            } else {
                // No changes detected
                return {
                    success: true,
                    isNew: false,
                    updated: false,
                    message: "Payroll is already up to date",
                    data: existingRecord,
                };
            }
        }

        // Build and save snapshot (for new record)
        const snapshot = new SalaryMonthly({
            employeeId: calculation.employeeId,
            month: calculation.month,
            year: calculation.year,

            fixedSalary: calculation.fixedSalary || 0,
            incentive: calculation.incentive || 0,
            extraDeduction: calculation.extraDeduction || 0,

            grossSalary: calculation.grossSalary,
            earnedSalary: calculation.earnedSalary,
            perDaySalary: calculation.perDaySalary || calculation.salaryPerDay || 0,
            salaryPerDay: calculation.perDaySalary || calculation.salaryPerDay || 0,
            deductionAmount: calculation.deductionAmount,
            netSalary: calculation.netSalary,

            basicSalary: basic,
            hra: hra,
            cityCompensatoryAllowance: cca,
            lopDeduction: lopDed,
            totalDeductions: totalDed,
            totalEarnings: totalEarn,
            salaryStructureVersion: calculation.salaryStructureVersion || 2,
            stipendAmount: calculation.stipendAmount,
            payrollType: calculation.payrollType || "salary",

            lopDays: calculation.lopDays,
            totalWorkingDays: calculation.totalWorkingDays, 
            presentDays: calculation.presentDays || 0,
            paidDays: calculation.paidDays,
            payableDays: calculation.payableDays,
            paidLeaveDays: calculation.paidLeaveDays || 0,
            absentDays: calculation.absentDays || 0,
            unpaidLeaveDays: calculation.unpaidLeaveDays || 0,
            wfhDays: newWfhDays,
            attendanceBreakdown: calculation.attendanceBreakdown,

            lopAmount: calculation.deductionAmount || 0,

            generatedBy,
            generatedAt: new Date(),
            isLocked: true,
            isLegacyCalculation: usedLegacy,
            explanation: calculation.explanation || [],
            payrollVersion: 1,
        });

        await snapshot.save();

        // Defer heavy shadow calculations to background (Goal 6)
        setImmediate(() => {
            shadowComparePayroll(employeeId, month, year).catch(() => {});
        });

        return {
            success: true,
            isNew: true,
            updated: true,
            message: "Payroll generated successfully",
            data: await SalaryMonthly.findById(snapshot._id).populate("employeeId"),
        };
    } catch (error) {
        logger.error("Critical error in generatePayroll:", error);
        throw error;
    }
};

// Aliases for backward compatibility
export const generateMonthlyPayroll = generatePayroll;
export const generateMonthlySalarySnapshot = async (id, m, y, gen) => {
    const res = await generatePayroll(id, m, y, gen);
    if (!res.success) throw new Error(res.message);
    return res.data;
};

/**
 * Get salary snapshot for a specific month
 */
export const getSalarySnapshot = async (employeeId, month, year) => {
    try {
        return await SalaryMonthly.findOne({ employeeId, month, year })
            .populate("employeeId generatedBy");
    } catch (error) {
        logger.error("Error getting salary snapshot:", error);
        throw error;
    }
};

/**
 * Get all salary snapshots for an employee for a year
 */
export const getYearlySalarySnapshots = async (employeeId, year) => {
    try {
        return await SalaryMonthly.find({ employeeId, year })
            .sort({ month: 1 })
            .populate("employeeId generatedBy");
    } catch (error) {
        logger.error("Error getting yearly salary snapshots:", error);
        throw error;
    }
};

/**
 * Generate salary snapshots for all ELIGIBLE employees for a specific month
 * (Batch payroll processing)
 *
 * Eligibility rules:
 *   1. joiningDate <= endOfMonth  (not a future joiner)
 *   2. NOT isDeleted
 *   3. name !== 'admin-account'
 *   4. status === 'APPROVED'  OR  (lastWorkingDate && lastWorkingDate >= startOfMonth)
 *
 * @param {Number} month - Month (1-12)
 * @param {Number} year - Year (e.g., 2026)
 * @param {ObjectId} generatedBy - User who triggered the batch
 * @returns {Object} { processedCount, updatedCount, upToDateCount, duplicatesCreated, ineligibleCount, failedCount, errors }
 */
export const generateBatchSalarySnapshots = async (month, year, generatedBy) => {
    const lockKey = `${month}_${year}`;
    if (activeRegenerationLocks.has(lockKey)) {
        throw new Error("A regeneration/generation process is already running for this period.");
    }
    activeRegenerationLocks.add(lockKey);
    try {
        const startOfMonth = new Date(year, month - 1, 1);
        const endOfMonth = new Date(year, month, 0); // last day of month

        // Fetch all non-deleted, non-admin employees
        const allEmployees = await Employee.find({
            name: { $ne: "admin-account" },
            isDeleted: { $ne: true },
        });

        const results = {
            processedCount: 0,
            updatedCount: 0,
            upToDateCount: 0,
            duplicatesCreated: 0,
            ineligibleCount: 0,
            failedCount: 0,
            errors: [],
            skippedCount: 0,
            skippedEmployees: []
        };

        for (const employee of allEmployees) {
            // ── Eligibility Check ──────────────────────────────────────────────────

            // 1. Must have joined on or before end of this month
            const joiningDate = employee.joiningDate ? new Date(employee.joiningDate) : null;
            if (joiningDate && joiningDate > endOfMonth) {
                results.ineligibleCount++;
                continue;
            }

            // 2. Must be active OR have worked some days this month before leaving
            const lastWorkingDate = employee.lastWorkingDate
                ? new Date(employee.lastWorkingDate)
                : null;

            const isActive = employee.status === "APPROVED";
            const resignedThisMonth = lastWorkingDate && lastWorkingDate >= startOfMonth;

            if (!isActive && !resignedThisMonth) {
                results.ineligibleCount++;
                continue;
            }

            // 3. Bank Account Validation
            const isInvalidBankAccount = (acc) => {
                if (acc === null || acc === undefined) return true;
                const s = String(acc).trim();
                if (s === "" || s.toUpperCase() === "N/A" || s === "-") return true;
                return false;
            };

            if (isInvalidBankAccount(employee.accountNumber)) {
                results.skippedCount++;
                results.skippedEmployees.push({
                    name: employee.name,
                    employeeId: employee.employeeId,
                    reason: "Bank Account Number Missing"
                });
                // Clean up any existing stale records for the target period
                await SalaryMonthly.deleteOne({
                    employeeId: employee._id,
                    month,
                    year
                });
                await Payslip.deleteOne({
                    employeeId: employee._id,
                    month,
                    year
                });
                continue;
            }

            results.processedCount++;

            // ── Duplicate Check / Update ───────────────────────────────────────────
            try {
                const existingPayslip = await SalaryMonthly.findOne({
                    employeeId: employee._id,
                    month,
                    year,
                });

                const res = await generatePayroll(employee._id, month, year, generatedBy);
                
                if (existingPayslip) {
                    if (res.updated) {
                        results.updatedCount++;
                    } else {
                        results.upToDateCount++;
                    }
                } else {
                    results.updatedCount++;
                }

            } catch (error) {
                results.failedCount++;
                results.errors.push({
                    employeeId: employee._id,
                    employeeName: employee.name,
                    reason: error.message,
                });
            }
        }

        return results;
    } catch (error) {
        logger.error("Error generating batch salary snapshots:", error);
        throw error;
    } finally {
        activeRegenerationLocks.delete(lockKey);
    }
};

/**
 * Build the same eligibility query used by batch generation.
 * Used by the controller to count eligible employees for the 409 check.
 */
export const getEligibleEmployees = async (month, year) => {
    const endOfMonth = new Date(year, month, 0);
    const startOfMonth = new Date(year, month - 1, 1);

    const allEmployees = await Employee.find({
        name: { $ne: "admin-account" },
        isDeleted: { $ne: true },
    });

    return allEmployees.filter((emp) => {
        const joiningDate = emp.joiningDate ? new Date(emp.joiningDate) : null;
        if (joiningDate && joiningDate > endOfMonth) return false;

        const lastWorkingDate = emp.lastWorkingDate ? new Date(emp.lastWorkingDate) : null;
        const isActive = emp.status === "APPROVED";
        const resignedThisMonth = lastWorkingDate && lastWorkingDate >= startOfMonth;

        return isActive || resignedThisMonth;
    });
};

/**
 * Check if salary snapshot exists for a month
 */
export const salarySnapshotExists = async (employeeId, month, year) => {
    try {
        return !!(await SalaryMonthly.findOne({ employeeId, month, year }));
    } catch (error) {
        logger.error("Error checking salary snapshot existence:", error);
        throw error;
    }
};

/**
 * Get or generate salary snapshot
 */
export const getOrGenerateSalarySnapshot = async (
    employeeId, month, year, generatedBy = null
) => {
    try {
        let snapshot = await getSalarySnapshot(employeeId, month, year);
        if (!snapshot) {
            snapshot = await generateMonthlySalarySnapshot(employeeId, month, year, generatedBy);
        }
        return snapshot;
    } catch (error) {
        logger.error("Error getting or generating salary snapshot:", error);
        throw error;
    }
};





