import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
    createSalaryStructure,
    updateSalaryStructure,
    getSalaryStructure
} from "../controllers/salaryStructureController.js";

const router = express.Router();

// GET /api/salary-structure/
router.get("/:employeeId", authMiddleware, getSalaryStructure);

// POST /api/salary-structure/create
router.post("/create", authMiddleware, createSalaryStructure);

// PUT /api/salary-structure/update/:id
router.put("/update/:id", authMiddleware, updateSalaryStructure);

export default router;


