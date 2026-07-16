import logger from "../utils/logger.js";

import SalaryStructure from "../models/SalaryStructure.js";
import Employee from "../models/Employee.js";
/**
 * Create a new salary structure for an employee
 * POST /api/salary-structure
 */
export const createSalaryStructure = async (req, res) => {
    try {
        const { employeeId, basicSalary, allowances, deductions, effectiveFrom } = req.body;

        if (!employeeId || basicSalary === undefined) {
            return res.status(400).json({ success: false, message: "Employee ID and Basic Salary are required" });
        }

        // Check if employee exists
        const employee = await Employee.findById(employeeId);
        if (!employee) {
            return res.status(404).json({ success: false, message: "Employee not found" });
        }

        // Check if structure already exists
        const existingStructure = await SalaryStructure.findOne({ employeeId });
        if (existingStructure) {
            return res.status(400).json({ success: false, message: "Salary structure already exists for this employee. Use update instead." });
        }

        const calculatedGrossSalary = Number(basicSalary) + (Number(allowances) || 0) - (Number(deductions) || 0);
        const calculatedSalaryPerDay = calculatedGrossSalary / 30;

        const newSalaryStructure = new SalaryStructure({
            employeeId,
            basicSalary,
            allowances: allowances || 0,
            deductions: deductions || 0,
            grossSalary: calculatedGrossSalary,
            salaryPerDay: calculatedSalaryPerDay,
            effectiveFrom: effectiveFrom || new Date(),
            createdBy: req.user?._id // Assuming authenticated user context
        });

        await newSalaryStructure.save();

        res.status(201).json({ success: true, data: newSalaryStructure });
    } catch (error) {
        logger.error("Error creating salary structure:", error);
        res.status(500).json({ success: false, message: "Failed to create salary structure", error: error.message });
    }
};

/**
 * Update salary structure
 * PUT /api/salary-structure/:id
 */
export const updateSalaryStructure = async (req, res) => {
    try {
        const { id } = req.params;
        const { basicSalary, allowances, deductions, effectiveFrom } = req.body;

        const salaryStructure = await SalaryStructure.findById(id);
        if (!salaryStructure) {
            return res.status(404).json({ success: false, message: "Salary structure not found" });
        }

        // Update fields if provided
        if (basicSalary !== undefined) salaryStructure.basicSalary = basicSalary;
        if (allowances !== undefined) salaryStructure.allowances = allowances;
        if (deductions !== undefined) salaryStructure.deductions = deductions;
        if (effectiveFrom !== undefined) salaryStructure.effectiveFrom = effectiveFrom;

        // Recalculate
        const currentBasic = basicSalary !== undefined ? Number(basicSalary) : salaryStructure.basicSalary;
        const currentAllowances = allowances !== undefined ? Number(allowances) : salaryStructure.allowances;
        const currentDeductions = deductions !== undefined ? Number(deductions) : salaryStructure.deductions;

        salaryStructure.grossSalary = currentBasic + currentAllowances - currentDeductions;
        salaryStructure.salaryPerDay = salaryStructure.grossSalary / 30;

        await salaryStructure.save();

        res.status(200).json({ success: true, data: salaryStructure });
    } catch (error) {
        logger.error("Error updating salary structure:", error);
        res.status(500).json({ success: false, message: "Failed to update salary structure", error: error.message });
    }
};

/**
 * Get salary structure by Employee ID
 * GET /api/salary-structure/employee/:employeeId
 */
export const getSalaryStructure = async (req, res) => {
    try {
        const { employeeId } = req.params;

        const salaryStructure = await SalaryStructure.findOne({ employeeId }).populate("employeeId", "name department designation");

        if (!salaryStructure) {
            return res.status(404).json({ success: false, message: "Salary structure not found for this employee" });
        }

        res.status(200).json({ success: true, data: salaryStructure });
    } catch (error) {
        logger.error("Error fetching salary structure:", error);
        res.status(500).json({ success: false, message: "Failed to fetch salary structure", error: error.message });
    }
};





