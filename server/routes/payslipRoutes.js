import express from "express";
import { getPayslipData, getPayslipPdf, getMyPayslipData } from "../controllers/payslipController.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// My Payslip (logged in user) - Move this ABOVE parameterized routes
router.get("/me", authMiddleware, getMyPayslipData);

// GET payslip data
router.get("/:employeeId/:month/:year", authMiddleware, getPayslipData);

// GET payslip PDF (for future expansion or as a fallback)
router.get("/pdf/:employeeId/:month/:year", authMiddleware, getPayslipPdf);

export default router;


