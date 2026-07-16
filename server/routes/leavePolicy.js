import express from "express";
import verifyUser from "../middleware/authMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";
import {
    getLeavePolicyHandler,
    updateLeavePolicyHandler,
} from "../controllers/leavePolicyController.js";

const router = express.Router();

// Get leave policy â€" admin/hr only
router.get("/", verifyUser, authorizeRoles("hr"), getLeavePolicyHandler);

// Update leave policy â€" admin/hr only
router.put("/", verifyUser, authorizeRoles("hr"), updateLeavePolicyHandler);

export default router;


