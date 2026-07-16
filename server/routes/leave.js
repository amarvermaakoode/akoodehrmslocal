import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";
import { addLeave, editLeave, cancelLeave, getLeaves, getLeaveByEmployeeId, getLeaveDetail, getLeavesByManager, updateLeave, updateLeaveByManager, getNotificationCount, managerAction, hrAction, getUnavailableDates } from "../controllers/leaveController.js";

const router = express.Router();

router.get("/notification-count", authMiddleware, getNotificationCount);
router.get("/unavailable-dates", authMiddleware, getUnavailableDates);

// ADMIN - get all leaves
router.get("/", authMiddleware, getLeaves);

// ✅ MUST COME FIRST
router.get("/detail/:id", authMiddleware, getLeaveDetail);

// EMPLOYEE - get own leaves
router.get("/:id", authMiddleware, getLeaveByEmployeeId);

// APPLY + UPDATE
router.post("/add", authMiddleware, addLeave);
router.put("/edit/:id", authMiddleware, editLeave);
router.patch("/cancel/:id", authMiddleware, cancelLeave);
router.put("/:id", authMiddleware, updateLeave);

// MANAGER - get team leaves and update
router.get("/manager/:managerId", authMiddleware, authorizeRoles("manager", "employee"), getLeavesByManager);
router.put("/manager/:id", authMiddleware, authorizeRoles("manager", "employee"), updateLeaveByManager);

// Unified Decision Routes pointing to the same handler
router.put("/manager-revise/:id", authMiddleware, authorizeRoles("manager", "employee"), updateLeaveByManager);
router.put("/hr-decision/:id", authMiddleware, updateLeaveByManager);

// New Independent Action Routes
router.patch("/:id/manager-action", authMiddleware, authorizeRoles("manager", "employee"), managerAction);
router.patch("/:id/hr-action", authMiddleware, authorizeRoles("hr", "superadmin"), hrAction);

export default router;
