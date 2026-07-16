import logger from "../utils/logger.js";

import { generateMonthlyPayroll, generatePayroll, getSalarySnapshot, getYearlySalarySnapshots } from "../services/payrollService.js";
import Employee from "../models/Employee.js";
import SalaryMonthly from "../models/SalaryMonthly.js";
import User from "../models/User.js";
import PDFDocument from "pdfkit";
import { validateNotFuture } from "../utils/dateValidator.js";
import { formatDateIST } from "../utils/dateUtils.js";
/**
 * PAYROLL CONTROLLER
 * 
 * Handles HTTP requests for payroll operations
 * - Generate payroll for employee
 * - Get payroll for employee
 * - Get payroll for entire month
 */

/**
 * Generate payroll for a specific employee for a month
 * POST /api/payroll/generate
 * Body: { employeeId, month, year }
 */
export const generatePayrollForEmployee = async (req, res) => {
    try {
        const { employeeId, month, year } = req.body;

        // Validate input
        if (!employeeId || !month || !year) {
            return res.status(400).json({
                success: false,
                message: "employeeId, month, and year are required",
            });
        }

        // Validate future month
        try {
            validateNotFuture(month, year);
        } catch (e) {
            return res.status(400).json({ success: false, message: e.message });
        }

        // Validate month
        if (month < 1 || month > 12) {
            return res.status(400).json({
                success: false,
                message: "Month must be between 1 and 12",
            });
        }

        // Validate month completion
        const now = new Date();
        const currentMonth = now.getMonth() + 1;
        const currentYear = now.getFullYear();

        if (year > currentYear || (year === currentYear && month >= currentMonth)) {
            return res.status(400).json({
                success: false,
                message: "Payroll can only be generated after the month is completed.",
            });
        }

        // Get HR user ID from authenticated request
        const hrId = req.user?._id || null;

        // Generate payroll
        const result = await generatePayroll(employeeId, month, year, hrId);

        // Ensure status is set correctly if it's new (though service should handle it)
        if (result.isNew) {
            await SalaryMonthly.findByIdAndUpdate(result.data._id, { status: "Pending" });
        }

        return res.status(result.isNew ? 201 : 200).json(result);
    } catch (error) {
        logger.error("Error generating payroll:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to generate payroll",
            error: error.message,
        });
    }
};

/**
 * Get payroll for a specific employee for a month
 * GET /api/payroll/:employeeId/:month/:year
 */
export const getPayrollForEmployee = async (req, res) => {
    try {
        const { employeeId, month, year } = req.params;

        // Validate month
        const monthNum = parseInt(month);
        const yearNum = parseInt(year);

        if (monthNum < 1 || monthNum > 12) {
            return res.status(400).json({
                success: false,
                message: "Month must be between 1 and 12",
            });
        }

        // Get salary snapshot
        const snapshot = await getSalarySnapshot(employeeId, monthNum, yearNum);

        if (!snapshot) {
            return res.status(404).json({
                success: false,
                message: "Payroll not found for this month",
            });
        }

        // Employee access rule: Only show if approved
        const isEmployee = req.user?.role === "Employee";
        if (isEmployee && snapshot.status !== "Approved") {
            return res.status(403).json({
                success: false,
                message: "Payslip not yet approved by HR",
                isPending: snapshot.status === "Pending"
            });
        }

        return res.status(200).json({
            success: true,
            data: snapshot,
        });
    } catch (error) {
        logger.error("Error getting payroll:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to get payroll",
            error: error.message,
        });
    }
};

/**
 * Get yearly payroll for an employee
 * GET /api/payroll/:employeeId/year/:year
 */
export const getYearlyPayrollForEmployee = async (req, res) => {
    try {
        const { employeeId, year } = req.params;
        const yearNum = parseInt(year);

        const snapshots = await getYearlySalarySnapshots(employeeId, yearNum);

        return res.status(200).json({
            success: true,
            count: snapshots.length,
            data: snapshots,
        });
    } catch (error) {
        logger.error("Error getting yearly payroll:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to get yearly payroll",
            error: error.message,
        });
    }
};

/**
 * Get payroll for all employees for a specific month
 * GET /api/payroll/month/:month/:year
 */
export const getPayrollForMonth = async (req, res) => {
    try {
        const { month, year } = req.params;
        const monthNum = parseInt(month);
        const yearNum = parseInt(year);

        // Validate month
        if (monthNum < 1 || monthNum > 12) {
            return res.status(400).json({
                success: false,
                message: "Month must be between 1 and 12",
            });
        }


        // Get all payroll records for the month
        // Exclude admin account if it has no proper name, or filter by employeeId.name if possible. 
        // Better: Assuming 'employeeId' is populated, filter out records where employeeId.name is "admin-account"
        // But for performance, we fetch then filter in memory or rely on good data.

        const payrolls = await SalaryMonthly.find({
            month: monthNum,
            year: yearNum,
        })
            .populate("employeeId", "name employeeId designation department onboardingDate")
            .populate("generatedBy", "name email")
            .sort({ createdAt: -1 });

        // Filter out any potential invalid records or admin accounts if they leaked in
        const filteredPayrolls = payrolls.filter(p => p.employeeId && p.employeeId.name !== "admin-account");

        return res.status(200).json({
            success: true,
            count: filteredPayrolls.length, // Update count
            month: monthNum,
            year: yearNum,
            data: filteredPayrolls, // Return filtered data
        });
    } catch (error) {
        logger.error("Error getting monthly payroll:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to get monthly payroll",
            error: error.message,
        });
    }
};

/**
 * Batch generate payroll for all eligible employees
 * POST /api/payroll/batch
 *
 * PAYROLL CYCLE RULE:
 *   - Always generates payroll for the PREVIOUS completed month (unless body overrides)
 *   - Eligibility filter applied: joiningDate <= endOfMonth AND (active OR resigned this month)
 *   - Duplicate check: skip if payslip already exists for (employeeId, month, year)
 */
export const generateBatchPayroll = async (req, res) => {
    try {
        // Step 1: Resolve target period (Request body or Prev Month fallback)
        const { month, year } = req.body;
        let payrollMonth = month ? parseInt(month) : null;
        let payrollYear = year ? parseInt(year) : null;

        if (!payrollMonth || !payrollYear) {
            const today = new Date();
            payrollMonth = today.getMonth(); // 0-based â†' previous month
            payrollYear = today.getFullYear();

            if (payrollMonth === 0) {
                payrollMonth = 12;
                payrollYear -= 1;
            }
        } else {
            // Validate future month
            try {
                validateNotFuture(payrollMonth, payrollYear);
            } catch (e) {
                return res.status(400).json({ success: false, message: e.message });
            }

            const now = new Date();
            const currentMonth = now.getMonth() + 1;
            const currentYear = now.getFullYear();

            if (payrollYear > currentYear || (payrollYear === currentYear && payrollMonth >= currentMonth)) {
                return res.status(400).json({
                    success: false,
                    message: "Payroll can only be generated after the month is completed.",
                });
            }
        }

        const monthNames = [
            "January", "February", "March", "April", "May", "June",
            "July", "August", "September", "October", "November", "December",
        ];
        const periodLabel = `${monthNames[payrollMonth - 1]} ${payrollYear}`;

        // Step 2: Resolve target period (Request body or Prev Month fallback)
        const { getEligibleEmployees, generateBatchSalarySnapshots } = await import("../services/payrollService.js");

        const hrId = req.user?._id || null;

        // Step 3: Generate/Regenerate payroll for all eligible employees
        const results = await generateBatchSalarySnapshots(payrollMonth, payrollYear, hrId);

        return res.status(200).json({
            success: true,
            message: `Payroll Regeneration Completed`,
            month: payrollMonth,
            year: payrollYear,
            periodLabel,
            processedCount: results.processedCount,
            updatedCount: results.updatedCount,
            upToDateCount: results.upToDateCount,
            duplicatesCreated: 0,
            ineligibleCount: results.ineligibleCount,
            failedCount: results.failedCount,
            errors: results.errors,
            skippedCount: results.skippedCount || 0,
            skippedEmployees: results.skippedEmployees || []
        });
    } catch (error) {
        logger.error("Error generating batch payroll:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to generate batch payroll",
            error: error.message,
        });
    }
};

/**
 * Approve a salary slip
 * PATCH /api/payroll/:id/approve
 */
export const approvePayroll = async (req, res) => {
    try {
        const { id } = req.params;

        const record = await SalaryMonthly.findById(id);
        if (!record) {
            return res.status(404).json({
                success: false,
                message: "Payroll record not found",
            });
        }

        if (record.status === "Approved") {
            return res.status(400).json({
                success: false,
                message: "Salary slip is already approved",
            });
        }

        // Use updateOne to ensure status is updated correctly and bypass hooks
        await SalaryMonthly.updateOne(
            { _id: id },
            {
                $set: {
                    status: "Approved",
                    isApproved: true,
                    approvedBy: req.user?._id,
                    approvedAt: new Date(),
                },
            }
        );

        const updated = await SalaryMonthly.findById(id);

        return res.status(200).json({
            success: true,
            message: "Salary slip approved successfully",
            data: updated,
        });
    } catch (error) {
        logger.error("Error approving payroll:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to approve salary slip",
            error: error.message,
        });
    }
};

/**
 * Bulk approve a list of salary slips
 * PATCH /api/payroll/bulk-approve
 * Body: { ids: [...] }
 */
export const bulkApprovePayroll = async (req, res) => {
    try {
        const { ids } = req.body;

        if (!ids || !Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No salary slip IDs provided",
            });
        }

        // Use updateMany to bulk update pending records
        const result = await SalaryMonthly.updateMany(
            {
                _id: { $in: ids },
                status: "Pending" // Only update pending slips
            },
            {
                $set: {
                    status: "Approved",
                    isApproved: true,
                    approvedBy: req.user?._id,
                    approvedAt: new Date(),
                },
            }
        );

        return res.status(200).json({
            success: true,
            message: `${result.modifiedCount} salary slips approved successfully`,
            data: result,
        });
    } catch (error) {
        logger.error("Error bulk approving payroll:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to bulk approve salary slips",
            error: error.message,
        });
    }
};


/**
 * Download payroll report as PDF
 * GET /api/payroll/download-pdf?month=&year=
 */
export const downloadPayrollPDF = async (req, res) => {
    try {
        const { month, year } = req.query;
        const monthNum = month ? parseInt(month) : null;
        const yearNum = year ? parseInt(year) : null;

        const query = {};
        if (monthNum && monthNum >= 1 && monthNum <= 12) query.month = monthNum;
        if (yearNum) query.year = yearNum;

        const payrolls = await SalaryMonthly.find(query)
            .populate("employeeId", "name employeeId designation department")
            .sort({ createdAt: -1 });

        const filteredPayrolls = payrolls.filter(
            (p) => p.employeeId && p.employeeId.name !== "admin-account"
        );

        const monthNames = [
            "January", "February", "March", "April", "May", "June",
            "July", "August", "September", "October", "November", "December",
        ];
        const monthLabel = monthNum ? monthNames[monthNum - 1] : "All Months";
        const fileName = `payroll-report-${monthNum || "all"}-${yearNum || "all"}.pdf`;

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);

        const doc = new PDFDocument({ margin: 40, size: "A4" });
        doc.pipe(res);

        // === Company Branding ===
        doc.fontSize(16).font("Helvetica-Bold").text("Akoode Technologies Private Limited", { align: "left" });
        doc.fontSize(8).font("Helvetica").text("Spaze IT Park, Sector 48, Gurugram, Haryana, India", { align: "left" });
        doc.moveDown(0.5);
        doc.rect(40, doc.y, 515, 1).fill("#EEEEEE");
        doc.moveDown(1.5);

        // === Report Header ===
        doc.fontSize(18).font("Helvetica-Bold").text("Payroll Report", { align: "center" });
        doc.fontSize(10).font("Helvetica").text(`Period: ${monthLabel} ${yearNum || ""}`, { align: "center" });
        doc.fontSize(8).text(`Generated: ${formatDateIST(new Date())}`, { align: "center" });
        doc.moveDown(2);

        // === Table Header ===
        const colWidths = [120, 70, 90, 80, 90, 65];
        const colHeaders = ["Employee Name", "Emp ID", "Gross Salary", "Deduction", "Net Salary", "Status"];
        const startX = 40;
        let x = startX;
        const headerY = doc.y;
        const rowHeight = 25;

        // Draw header background
        doc.rect(startX, headerY, colWidths.reduce((a, b) => a + b, 0), rowHeight)
            .fillColor("#474972") // Corporate theme color
            .fill();

        doc.fillColor("white").font("Helvetica-Bold").fontSize(9);
        colHeaders.forEach((h, i) => {
            const align = i > 1 && i < 5 ? "right" : "left";
            doc.text(h, x + 4, headerY + 8, { width: colWidths[i] - 10, align: align });
            x += colWidths[i];
        });

        let rowY = headerY + rowHeight;

        // === Table Rows ===
        filteredPayrolls.forEach((p, idx) => {
            const isEven = idx % 2 === 0;
            const rowBg = isEven ? "#FBFBFF" : "#FFFFFF";

            doc.rect(startX, rowY, colWidths.reduce((a, b) => a + b, 0), rowHeight)
                .fillColor(rowBg)
                .fill();

            const formatCurrency = (n) =>
                new Intl.NumberFormat("en-IN", {
                    style: "currency",
                    currency: "INR",
                    minimumFractionDigits: 2,
                }).format(n || 0);

            const rowData = [
                p.employeeId?.name || "N/A",
                p.employeeId?.employeeId || "N/A",
                formatCurrency(p.grossSalary),
                formatCurrency(p.deductionAmount || p.lopAmount || 0),
                formatCurrency(p.netSalary),
                p.isApproved ? "Approved" : "Pending",
            ];

            doc.fillColor("#474972").font("Helvetica").fontSize(8.5);
            x = startX;
            rowData.forEach((val, i) => {
                const align = i > 1 && i < 5 ? "right" : "left";
                doc.text(val, x + 4, rowY + 8, { width: colWidths[i] - 10, align: align });
                x += colWidths[i];
            });

            rowY += rowHeight;

            // Add new page if needed
            if (rowY > doc.page.height - 120) {
                doc.addPage();
                rowY = 40;
            }
        });

        // === Summary Section ===
        const totalNet = filteredPayrolls.reduce((sum, p) => sum + (p.netSalary || 0), 0);
        const totalGross = filteredPayrolls.reduce((sum, p) => sum + (p.grossSalary || 0), 0);
        const approvedCount = filteredPayrolls.filter((p) => p.isApproved).length;

        doc.moveDown(3);
        const summaryX = 350;
        const summaryWidth = 205;

        doc.rect(summaryX, doc.y, summaryWidth, 90).strokeColor("#EEEEEE").stroke();
        let summaryY = doc.y + 10;

        const summaryRow = (label, value, isBold = false) => {
            doc.fillColor("#6B7280").font("Helvetica").fontSize(8).text(label, summaryX + 10, summaryY);
            doc.fillColor("#111827").font(isBold ? "Helvetica-Bold" : "Helvetica").fontSize(isBold ? 9 : 8).text(value, summaryX + 10, summaryY, { align: "right", width: summaryWidth - 20 });
            summaryY += 18;
        };

        const formatCurrencySummary = (n) =>
            new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(n);

        summaryRow("Total Employees", filteredPayrolls.length.toString());
        summaryRow("Approved Slips", approvedCount.toString());
        summaryRow("Total Gross Salary", formatCurrencySummary(totalGross));
        doc.rect(summaryX + 10, summaryY - 5, summaryWidth - 20, 0.5).fill("#EEEEEE");
        summaryRow("Total Net Payable", formatCurrencySummary(totalNet), true);

        doc.end();
    } catch (error) {
        logger.error("Error generating payroll PDF:", error);
        if (!res.headersSent) {
            return res.status(500).json({
                success: false,
                message: "Failed to generate payroll PDF",
                error: error.message,
            });
        }
    }
};

/**
 * Reject a salary slip
 * PATCH /api/payroll/:id/reject
 */
export const rejectPayroll = async (req, res) => {
    try {
        const { id } = req.params;
        const { reason } = req.body;

        const record = await SalaryMonthly.findById(id);
        if (!record) {
            return res.status(404).json({
                success: false,
                message: "Payroll record not found",
            });
        }

        // Use updateOne to ensure status is updated correctly
        await SalaryMonthly.updateOne(
            { _id: id },
            {
                $set: {
                    status: "Rejected",
                    isApproved: false,
                    rejectionReason: reason || "No reason provided",
                },
            }
        );

        const updated = await SalaryMonthly.findById(id);

        return res.status(200).json({
            success: true,
            message: "Salary slip rejected",
            data: updated,
        });
    } catch (error) {
        logger.error("Error rejecting payroll:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to reject salary slip",
            error: error.message,
        });
    }
};





/**
 * Edit payroll record (incentive and extra deduction)
 * PATCH /api/payroll/:id/edit
 */
export const editPayrollRecord = async (req, res) => {
    try {
        const { id } = req.params;
        const { incentive, extraDeduction } = req.body;

        // Security: Validate input
        if (incentive < 0 || extraDeduction < 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid adjustment values. Incentive and Extra Deduction must be non-negative."
            });
        }

        const record = await SalaryMonthly.findById(id);
        if (!record) {
            return res.status(404).json({
                success: false,
                message: "Payroll record not found"
            });
        }

        // Rule: Only allow editing before approval
        if (record.status !== "Pending") {
            return res.status(400).json({
                success: false,
                message: "Cannot edit approved or rejected payroll record"
            });
        }

        // Recalculate using the stored components and safe fallbacks
        const grossSalary = Number(record.grossSalary || 0);
        const lopDeduction = Number(record.lopDeduction || record.lopAmount || record.deductionAmount || 0);

        const newIncentive = Number(incentive || 0);
        const newExtraDeduction = Number(extraDeduction || 0);

        // Recalculate only totalEarnings, totalDeductions, and netSalary
        // DO NOT regenerate basicSalary, hra, or cityCompensatoryAllowance
        const totalEarnings = Number((grossSalary + newIncentive).toFixed(2));
        const totalDeductions = Number((lopDeduction + newExtraDeduction).toFixed(2));
        const newNetSalary = Number(Math.max(0, totalEarnings - totalDeductions).toFixed(2));

        // Validation checks: netSalary == totalEarnings - totalDeductions
        // Ensure validation tolerance: difference < 0.01
        const expectedNetSalary = Math.max(0, totalEarnings - totalDeductions);
        const netSalaryDiff = Math.abs(newNetSalary - expectedNetSalary);

        if (netSalaryDiff > 0.01) {
            return res.status(400).json({
                success: false,
                message: `Adjustment validation mismatch error: netSalaryDiff=${netSalaryDiff}`
            });
        }

        // Store audit log dynamically
        const PayrollAuditLog = (await import("../models/PayrollAuditLog.js")).default;
        await PayrollAuditLog.create({
            employeeId: record.employeeId,
            month: record.month,
            year: record.year,
            eventType: "MANUAL_ADJUSTMENT",
            changeType: "MANUAL_OVERRIDE",
            description: `Manual adjustment edit: incentive=${newIncentive}, extraDeduction=${newExtraDeduction}`,
            newValue: newNetSalary,
            meta: {
                source: "manual_edit",
                incentive: newIncentive,
                extraDeduction: newExtraDeduction,
                totalEarnings,
                totalDeductions,
                netSalary: newNetSalary
            }
        });

        // Update record
        await SalaryMonthly.updateOne(
            { _id: id },
            {
                $set: {
                    incentive: newIncentive,
                    extraDeduction: newExtraDeduction,
                    totalEarnings: totalEarnings,
                    totalDeductions: totalDeductions,
                    netSalary: newNetSalary
                }
            }
        );

        const updated = await SalaryMonthly.findById(id);

        return res.status(200).json({
            success: true,
            message: "Payroll adjustments updated successfully",
            data: updated
        });
    } catch (error) {
        logger.error("Error editing payroll record:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update payroll adjustments",
            error: error.message
        });
    }
};

/**
 * Finalize Payroll for a specific month
 * POST /api/payroll/finalize
 */
export const finalizePayroll = async (req, res) => {
    try {
        const { month, year } = req.body;
        const userId = req.user._id;

        if (!month || !year) {
            return res.status(400).json({ success: false, message: "Month and Year are required." });
        }

        await SalaryMonthly.updateMany(
            { month: parseInt(month), year: parseInt(year) },
            {
                isFinalized: true,
                finalizedAt: new Date(),
                finalizedBy: userId
            }
        );

        return res.status(200).json({ success: true, message: "Payroll finalized successfully" });
    } catch (error) {
        logger.error("Error finalizing payroll:", error);
        return res.status(500).json({ success: false, message: "Failed to finalize payroll" });
    }
};

/**
 * Recalculate Payroll With Override
 * POST /api/payroll/recalculate-with-override
 */
export const recalculateWithOverride = async (req, res) => {
    try {
        // Must be admin or HR
        if (req.user.role !== "superadmin" && req.user.role !== "hr") {
            return res.status(403).json({ success: false, message: "Only Admin can override finalized payroll" });
        }

        const { employeeId, month, year, adjustments } = req.body;

        if (!employeeId || !month || !year) {
            return res.status(400).json({ success: false, message: "Missing required fields." });
        }

        // We import calculateMonthlyPayroll directly at the top or inside the function
        const { calculateMonthlyPayroll } = await import("../services/payrollCalculationService.js");

        // Pass allowOverride = true
        const result = await calculateMonthlyPayroll(employeeId, parseInt(month), parseInt(year), adjustments || {}, true);

        // Update the SalaryMonthly record with the new calculation
        await SalaryMonthly.updateOne(
            { employeeId, month: parseInt(month), year: parseInt(year) },
            {
                $set: {
                    ...result,
                    // Keep it finalized but update timestamp
                    finalizedAt: new Date(),
                    finalizedBy: req.user._id
                }
            }
        );

        return res.status(200).json({
            success: true,
            message: "Recalculation applied successfully via admin override.",
            data: result
        });

    } catch (error) {
        logger.error("Error recalculating payroll with override:", error);
        return res.status(500).json({ success: false, message: error.message || "Failed to recalculate payroll" });
    }
};

export const getEmployeesWithMissingBankDetails = async (req, res) => {
    try {
        // Find all non-deleted active approved employees
        const employees = await Employee.find({
            name: { $ne: "admin-account" },
            isDeleted: { $ne: true },
            status: "APPROVED"
        }).populate("userId", "name email");

        const isInvalidBankAccount = (acc) => {
            if (acc === null || acc === undefined) return true;
            const s = String(acc).trim();
            if (s === "" || s.toUpperCase() === "N/A" || s === "-") return true;
            return false;
        };

        const filtered = employees.filter(emp => isInvalidBankAccount(emp.accountNumber));

        return res.status(200).json({
            success: true,
            count: filtered.length,
            data: filtered.map(emp => ({
                _id: emp._id,
                employeeId: emp.employeeId,
                name: emp.name || emp.userId?.name || "N/A",
                email: emp.personalEmail || emp.userId?.email || "N/A",
                designation: emp.designation,
                department: emp.department
            }))
        });
    } catch (error) {
        logger.error("Error fetching employees with missing bank details:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch employees with missing bank details",
            error: error.message
        });
    }
};

