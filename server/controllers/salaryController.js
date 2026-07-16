import logger from "../utils/logger.js";

import SalaryMonthly from "../models/SalaryMonthly.js";
/**
 * GET SALARY HISTORY FOR AN EMPLOYEE
 * GET /api/salary/:id
 */
export const getSalaryHistory = async (req, res) => {
    try {
        const { id } = req.params;

        // Fetch all salary monthly records for this employee
        // We use the new SalaryMonthly collection which is the source of truth for payroll
        const histories = await SalaryMonthly.find({ employeeId: id })
            .populate("employeeId", "employeeId name designation")
            .sort({ year: -1, month: -1 });

        // Map the records to match the format expected by the frontend
        // Frontend expects: _id, employeeId (populated object), basicSalary, allowances, deductions, netSalary, payDate
        const mappedHistories = histories.map(record => ({
            _id: record._id,
            employeeId: record.employeeId,
            basicSalary: record.basicSalary,
            allowances: record.allowances,
            deductions: record.deductionAmount || record.lopAmount || 0, // Frontend uses 'deductions'
            netSalary: record.netSalary,
            payDate: record.generatedAt, // Use generatedAt as payDate for historical viewing
        }));

        return res.status(200).json({
            success: true,
            salary: mappedHistories
        });

    } catch (error) {
        logger.error("Error fetching salary history:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error",
            error: error.message
        });
    }
};





