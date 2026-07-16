import express from "express";
import verifyUser from "../middleware/authMiddleware.js";
import authorizeRoles from "../middleware/roleMiddleware.js";
import {
    uploadHolidayCalendar,
    addHoliday,
    getHolidaysByYear,
    deleteHoliday,
} from "../controllers/holidayCalendarController.js";
import { dataUpload } from "../lib/fileUpload.js";

const router = express.Router();

// Upload Excel holiday calendar â€" admin/hr only
router.post(
    "/upload",
    verifyUser,
    authorizeRoles("hr"),
    dataUpload,
    uploadHolidayCalendar
);

// Manually add a single holiday â€" admin/hr only
router.post("/add", verifyUser, authorizeRoles("hr"), addHoliday);

// Get holidays by year â€" any authenticated user
router.get("/year/:year", verifyUser, getHolidaysByYear);

// Delete a holiday â€" admin/hr only
router.delete("/:id", verifyUser, authorizeRoles("hr"), deleteHoliday);

export default router;


