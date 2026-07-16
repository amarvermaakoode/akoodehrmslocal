import express from "express";
import {
    generatePayrollForEmployee,
    getPayrollForEmployee,
    getYearlyPayrollForEmployee,
    getPayrollForMonth,
    generateBatchPayroll,
    approvePayroll,
    bulkApprovePayroll,
    rejectPayroll,
    downloadPayrollPDF,
    editPayrollRecord,
    finalizePayroll,
    recalculateWithOverride,
    getEmployeesWithMissingBankDetails
} from "../controllers/payrollController.js";
import verifyUser from "../middleware/authMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";

const router = express.Router();

/**
 * PAYROLL ROUTES
 *
 * All routes for payroll management
 */

// Generate payroll for a specific employee â€" HR/Admin only
// POST /api/payroll/generate
router.post("/generate", verifyUser, authorizeRoles("hr"), generatePayrollForEmployee);

// Batch generate payroll for all employees â€" HR/Admin only
// POST /api/payroll/batch
router.post("/batch", verifyUser, authorizeRoles("hr"), generateBatchPayroll);

// Get employees with missing bank account details – HR/Admin only
router.get("/missing-bank-details", verifyUser, authorizeRoles("hr"), getEmployeesWithMissingBankDetails);

// Get payroll for all employees for a specific month â€" HR/Admin only
// GET /api/payroll/month/:month/:year
router.get("/month/:month/:year", verifyUser, authorizeRoles("hr"), getPayrollForMonth);

// Download payroll report as PDF â€" HR/Admin only
// GET /api/payroll/download-pdf?month=&year=
router.get("/download-pdf", verifyUser, authorizeRoles("hr"), downloadPayrollPDF);

// Bulk approve salary slips – HR/Admin only
// PATCH /api/payroll/bulk-approve
router.patch("/bulk-approve", verifyUser, authorizeRoles("hr"), bulkApprovePayroll);

// Approve a salary slip â€" HR/Admin only
// PATCH /api/payroll/:id/approve
router.patch("/:id/approve", verifyUser, authorizeRoles("hr"), approvePayroll);

// Reject a salary slip â€" HR/Admin only
// PATCH /api/payroll/:id/reject
router.patch("/:id/reject", verifyUser, authorizeRoles("hr"), rejectPayroll);

// Edit payroll adjustments â€" HR/Admin only
// PATCH /api/payroll/:id/edit
router.patch("/:id/edit", verifyUser, authorizeRoles("hr"), editPayrollRecord);

// Get payroll for a specific employee â€" any authenticated user (employee sees own data)
// GET /api/payroll/:employeeId/:month/:year
router.get("/:employeeId/:month/:year", verifyUser, getPayrollForEmployee);

// Get yearly payroll for an employee â€" any authenticated user
// GET /api/payroll/:employeeId/year/:year
router.get("/:employeeId/year/:year", verifyUser, getYearlyPayrollForEmployee);

// Finalize Payroll â€" HR/Admin only
// POST /api/payroll/finalize
router.post("/finalize", verifyUser, authorizeRoles("hr"), finalizePayroll);

// Recalculate Payroll with Admin Override â€" HR/Admin only
// POST /api/payroll/recalculate-with-override
router.post("/recalculate-with-override", verifyUser, authorizeRoles("hr"), recalculateWithOverride);

export default router;


