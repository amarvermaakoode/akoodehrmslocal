import logger from "../utils/logger.js";

import Employee from "../models/Employee.js";
import Leave from "../models/Leave.js";
import Attendance from "../models/attendance.js";
import { APPROVED_LEAVE_STATUSES } from "../config/constants.js";
import { getTodayIST } from "../utils/attendanceHelpers.js";
const ATTENDANCE_STATUS = {
    PRESENT: "PRESENT", LATE: "LATE", WFH: "WFH", HALF_DAY: "HALF_DAY",
    APPROVED_LEAVE: "APPROVED_LEAVE", ABSENT: "ABSENT", LOP: "LOP",
    HOLIDAY: "HOLIDAY", WEEK_OFF: "WEEK_OFF", UNKNOWN: "UNKNOWN",
};
const normalizeAttendanceStatus = (raw) => {
    if (!raw) return ATTENDANCE_STATUS.UNKNOWN;
    const s = String(raw).toUpperCase().trim();
    if (s === "PRESENT" || s === "ON TIME" || s === "ONTIME") return ATTENDANCE_STATUS.PRESENT;
    if (s === "LATE") return ATTENDANCE_STATUS.LATE;
    if (s === "WFH") return ATTENDANCE_STATUS.WFH;
    if (s === "HALF_DAY" || s === "HALF DAY") return ATTENDANCE_STATUS.HALF_DAY;
    if (s === "APPROVED_LEAVE" || s === "ON LEAVE" || s === "LEAVE") return ATTENDANCE_STATUS.APPROVED_LEAVE;
    if (s === "LOP" || s === "ABSENT (LOP)") return ATTENDANCE_STATUS.LOP;
    if (s === "ABSENT") return ATTENDANCE_STATUS.ABSENT;
    if (s === "HOLIDAY") return ATTENDANCE_STATUS.HOLIDAY;
    if (s === "WEEK_OFF" || s === "WEEKEND_OFF") return ATTENDANCE_STATUS.WEEK_OFF;
    return ATTENDANCE_STATUS.UNKNOWN;
};
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
dayjs.extend(utc);
dayjs.extend(timezone);

const getTodayStatus = async (req, res) => {
    try {
        const managerId = req.user._id;

        // 1. Find all employees managed by this manager
        const employees = await Employee.find({ managerId: managerId });
        const employeeIds = employees.map((emp) => emp._id);

        // 2. Get today's date string (IST)
        const todayStr = getTodayIST();

        // 3. Find marked attendance for today
        const attendances = await Attendance.find({
            employee: { $in: employeeIds },
            date: todayStr,
        });

        let presentCount = 0;
        let wfhCount = 0;
        let leaveCount = 0;

        const countedEmployeeIds = [];

        // Count based on recorded attendance first
        attendances.forEach((record) => {
            const empIdStr = record.employee.toString();
            const normalized = normalizeAttendanceStatus(record.status);

            if (normalized === ATTENDANCE_STATUS.PRESENT || normalized === ATTENDANCE_STATUS.LATE) {
                presentCount++;
            } else if (normalized === ATTENDANCE_STATUS.WFH) {
                wfhCount++;
            } else if (
                normalized === ATTENDANCE_STATUS.APPROVED_LEAVE ||
                normalized === ATTENDANCE_STATUS.HALF_DAY
            ) {
                leaveCount++;
            }
            countedEmployeeIds.push(empIdStr);
        });

        // 4. Check active approved leaves for anyone who hasn't explicitly badged an attendance record yet (e.g., they fall under an approved leave request segment)
        const activeLeaves = await Leave.find({
            employeeId: { $in: employeeIds },
            $or: [
                { status: { $in: APPROVED_LEAVE_STATUSES } },
                { isFinalized: true, hrStatus: "approved" },
                { isFinalized: true, adminStatus: "approved" }
            ]
        });

        activeLeaves.forEach((l) => {
            const empIdStr = l.employeeId.toString();
            // Skip if they already have an explicit attendance marking today
            if (!countedEmployeeIds.includes(empIdStr)) {
                // Use dayjs for timezone-safe string conversion
                const start = dayjs(l.startDate).tz("Asia/Kolkata").format("YYYY-MM-DD");
                const end = dayjs(l.endDate).tz("Asia/Kolkata").format("YYYY-MM-DD");

                if (todayStr >= start && todayStr <= end) {
                    if (l.requestType === "WFH") {
                        wfhCount++;
                    } else {
                        leaveCount++;
                    }
                    countedEmployeeIds.push(empIdStr);
                }
            }
        });

        return res.status(200).json({
            success: true,
            present: presentCount,
            wfh: wfhCount,
            leave: leaveCount,
        });
    } catch (error) {
        logger.error("Error fetching Today's Status:", error);
        return res.status(500).json({
            success: false,
            message: "Server error while fetching today's status.",
            error: error.message,
        });
    }
};

export { getTodayStatus };





