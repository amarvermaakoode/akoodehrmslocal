import logger from "../utils/logger.js";

import Employee from "../models/Employee.js";
import SalaryMonthly from "../models/SalaryMonthly.js";
import Payslip from "../models/Payslip.js";
import Attendance from "../models/attendance.js";

const cleanValue = (val) => {
    if (!val || val === "-" || val === "undefined" || val === "null" || String(val).trim() === "") return "N/A";
    return val;
};
/**
 * GET PAYSLIP DATA
 * GET /api/payslip/:employeeId/:month/:year
 */
export const getPayslipData = async (req, res) => {
    try {
        const { employeeId, month, year } = req.params;
        const monthNum = parseInt(month);
        const yearNum = parseInt(year);

        // 1. Fetch Salary Monthly Record (The source of truth for payroll)
        // Note: employeeId in params could be the Mongoose _id or the custom employeeId string.
        // Usually in this HRMS, _id is used in routes, but I'll check both for safety if needed.
        // However, looking at payrollController, it uses _id.
        const salaryRecord = await SalaryMonthly.findOne({
            employeeId,
            month: monthNum,
            year: yearNum
        }).populate({
            path: "employeeId",
            populate: {
                path: "department"
            }
        });

        if (!salaryRecord) {
            return res.status(200).json({
                success: true,
                data: null,
                message: "No salary record found for this period.",
            });
        }

        const employee = salaryRecord.employeeId;

        // 2. Fetch Attendance Summary (Optional additional check, but SalaryMonthly should have it)
        // The SalaryMonthly record already has totalWorkingDays, payableDays, lopDays, and attendanceBreakdown.

        // 3. Check if Payslip record exists, if not create a snapshot
        let payslip = await Payslip.findOne({
            employeeId: employee._id,
            month: monthNum,
            year: yearNum
        });

        if (!payslip) {
            // Create a new Payslip snapshot based on SalaryMonthly
            payslip = new Payslip({
                employeeId: employee._id,
                salaryId: salaryRecord._id,
                month: monthNum,
                year: yearNum
            });
        }

        // ─── Numeric helper: prevents NaN/undefined propagation ───────────────
        const n = (v) => parseFloat(Number(v || 0).toFixed(2));

        // ─── STEP 1: Gross Salary (source of truth) ───────────────────────────
        const gross = n(salaryRecord.fixedSalary || salaryRecord.grossSalary);

        // ─── STEP 2: Incentive & Extra Deduction ──────────────────────────────
        const incentive = n(salaryRecord.incentive);
        const extraDed  = n(salaryRecord.extraDeduction);

        // ─── STEP 3: Structured Salary Components ─────────────────────────────
        const isStipend = salaryRecord.payrollType === "stipend";
        let basicSalary = 0;
        let hra = 0;
        let cityCompensatoryAllowance = 0;

        if (!isStipend) {
            basicSalary = n(salaryRecord.basicSalary);
            hra = n(salaryRecord.hra);
            cityCompensatoryAllowance = n(salaryRecord.cityCompensatoryAllowance);

            // If none of the components are stored (legacy records or fallback required)
            if (!basicSalary && !hra && !cityCompensatoryAllowance) {
                if (gross <= 30000) {
                    basicSalary = n(Math.min(gross, Math.max(15000, gross * 0.65)));
                    hra = n(gross - basicSalary);
                    cityCompensatoryAllowance = 0;
                } else {
                    basicSalary = n(gross * 0.65);
                    hra = n(basicSalary * 0.50);
                    cityCompensatoryAllowance = n(gross - basicSalary - hra);
                }
            }
        }
        const salaryStructureVersion = salaryRecord.salaryStructureVersion || 1;

        // ─── STEP 4: LOP Deduction ────────────────────────────────────────────
        // CRITICAL: Mongoose returns schema-default 0 for fields not persisted on old records.
        // Using || (not ??) so a schema-default 0 falls through to reliable legacy fields.
        const lopDeduction = n(salaryRecord.lopDeduction) || n(salaryRecord.deductionAmount) || n(salaryRecord.lopAmount);

        // ─── STEP 5: Aggregate Totals (always computed fresh) ─────────────────
        // Never read totalEarnings / totalDeductions from DB on old records:
        // their schema default of 0 would silently pass through ?? and corrupt the payslip.
        const totalEarnings   = n(gross + incentive);
        const totalDeductions = n(lopDeduction + extraDed);
        const netSalary       = n(Math.max(0, totalEarnings - totalDeductions));

        // earnedSalary kept for legacy field compatibility
        const earnedSal = n(salaryRecord.earnedSalary) || n(gross - lopDeduction);

        payslip.earnings = {
            fixedSalary: gross,
            earnedSalary: earnedSal,
            incentive: incentive,
            total: totalEarnings,
        };
        payslip.deductions = {
            pf: 0,
            tax: 0,
            extraDeduction: extraDed,
            leaveDeduction: lopDeduction,
            total: totalDeductions,
        };

        // Net Salary = totalEarnings - totalDeductions (computed in STEP 5 above)
        payslip.netSalary = netSalary;
        const salaryStatus = salaryRecord.status || "Pending";
        payslip.status = salaryStatus;
        payslip.payrollType = salaryRecord.payrollType || "salary";
        if (payslip.isNew) {
            payslip.generatedAt = new Date();
        }
        await payslip.save();

        // 4. Respond with full structured data
        return res.status(200).json({
            success: true,
            data: {
                employee: {
                    _id: employee._id,
                    employeeId: employee.employeeId,
                    name: employee.name,
                    designation: employee.designation,
                    department: employee.department, // Should probably populate department name
                    joiningDate: employee.joiningDate,
                    onboardingDate: employee.onboardingDate,
                    bankName: employee.bankName || "N/A",
                    accountNumber: employee.accountNumber ? `XXXXXX${employee.accountNumber.slice(-4)}` : "N/A",
                    pan: cleanValue(employee.panNumber || employee.pan),
                    ifsc: cleanValue(employee.bankIFSC),
                    uan: cleanValue(employee.uanNumber),
                    pfNumber: cleanValue(employee.pfNumber),
                },
                attendance: {
                    totalWorkingDays: salaryRecord.totalWorkingDays || 0,
                    presentDays: salaryRecord.presentDays || 0,
                    leaveDays: salaryRecord.paidLeaveDays || salaryRecord.leaveDays || 0,
                    paidLeaveDays: salaryRecord.paidLeaveDays || 0,
                    absentDays: salaryRecord.absentDays || 0,
                    unpaidLeaveDays: salaryRecord.unpaidLeaveDays || 0,
                    paidDays: salaryRecord.paidDays || salaryRecord.payableDays || 0,
                    lopDays: salaryRecord.lopDays || 0,
                    breakdown: salaryRecord.attendanceBreakdown || {}
                },
                salary: {
                    ...payslip.toObject(),
                    payrollType: payslip.payrollType || "salary",
                    stipendAmount: salaryRecord.stipendAmount || salaryRecord.fixedSalary || 0,
                    earnings: {
                        fixedSalary: gross,
                        grossSalary: gross,
                        earnedSalary: earnedSal,
                        basicSalary,
                        hra,
                        cityCompensatoryAllowance,
                        incentive,
                        total: totalEarnings
                    },
                    deductions: {
                        pf: 0,
                        tax: 0,
                        extraDeduction: extraDed,
                        leaveDeduction: lopDeduction,
                        lopDeduction,
                        total: totalDeductions
                    },
                    perDaySalary: salaryRecord.perDaySalary || salaryRecord.salaryPerDay || 0,
                    earnedSalary: salaryRecord.earnedSalary || 0,
                    basicSalary,
                    hra,
                    cityCompensatoryAllowance,
                    lopDeduction,
                    totalDeductions,
                    totalEarnings,
                    salaryStructureVersion,
                    grossSalary: gross
                },
                period: {
                    month: monthNum,
                    year: yearNum,
                    monthName: new Date(yearNum, monthNum - 1).toLocaleString('default', { month: 'long' })
                },
                status: salaryStatus,
                payrollVersion: salaryRecord.payrollVersion || 1,
                explanation: salaryRecord.explanation || []
            }
        });

    } catch (error) {
        logger.error("Error fetching payslip data:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message
        });
    }
};

export const getMyPayslipData = async (req, res) => {
    try {
        const { month, year } = req.query;
        const userId = req.user._id;

        const employee = await Employee.findOne({ userId });
        if (!employee) {
            return res.status(404).json({
                success: false,
                message: "Employee record not found"
            });
        }

        // Reuse the logic of getPayslipData by calling it or mocking the params
        req.params = { employeeId: employee._id.toString(), month, year };
        return getPayslipData(req, res);

    } catch (error) {
        logger.error("Error fetching my payslip data:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

/**
 * GET PAYSLIP PDF (Optional Backend PDF Generation)
 * GET /api/payslip/pdf/:employeeId/:month/:year
 * Currently redirects or flags for frontend PDF generation
 */
export const getPayslipPdf = async (req, res) => {
    // For now, we will let the frontend handle PDF generation using html2pdf.js as requested.
    // This endpoint could be used to return the same data but with a header that tells the browser it's for print.
    return getPayslipData(req, res);
};





