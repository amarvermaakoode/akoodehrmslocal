// Internal maintenance/debug utility — not production runtime.

import logger from '../utils/logger.js';
import Attendance from '../models/attendance.js';
import Leave from '../models/Leave.js';
import { APPROVED_LEAVE_STATUSES } from '../config/constants.js';
const ATTENDANCE_TYPE = { OFFICE: "Office", OUTSIDE: "Outside", WFH: "WFH", UNKNOWN: "Unknown" };

// All status values (in status OR resolvedStatus) that mean "attendance record
// was marked as Leave without an actual approved Leave document". Includes all
// legacy values written by older code versions.
const STALE_LEAVE_STATUSES = [
    "LEAVE",
    "On Leave",
    "APPROVED_LEAVE",
    "AUTO_ADJUSTED_LEAVE",
    "Leave (Auto CL)",
    "Leave (Auto SL)",
    "Leave (Auto EL)",
    "Auto Leave",
    "HALF_DAY",
    "Half Day",
    "WFH",
];

/**
 * runDataCleanup - Startup cleanup for orphaned/stale attendance records.
 *
 * Finds records whose status OR resolvedStatus indicates Leave/WFH/HalfDay but
 * have no matching approved Leave document. For past dates these are reset to
 * Absent (preserving the record). For future dates the record is deleted.
 *
 * Safe to run repeatedly - idempotent by design:
 *   - Never deletes past records (only resets status to Absent)
 *   - Never touches isManualEdit records
 *   - Never touches records with a matching approved Leave
 */
export const runDataCleanup = async () => {
    try {
        logger.info('[Maintenance] Starting startup data cleanup...');

        const todayStr = new Date().toISOString().split('T')[0];

        const records = await Attendance.find({
            $and: [
                {
                    $or: [
                        { status: { $in: STALE_LEAVE_STATUSES } },
                        { resolvedStatus: { $in: STALE_LEAVE_STATUSES } },
                    ],
                },
                { isManualEdit: { $ne: true } },
            ],
        });

        if (records.length === 0) {
            logger.info('[Maintenance] No potential stray records found.');
            return;
        }

        logger.info(`[Maintenance] Checking ${records.length} potential stray attendance records...`);

        let cleanedCount = 0;
        let deletedCount = 0;

        for (const record of records) {
            const date = record.date;
            const employeeId = record.employee?._id || record.employee;

            if (!employeeId) continue;

            const matchingLeave = await Leave.findOne({
                employeeId: employeeId,
                startDate: { $lte: date },
                endDate: { $gte: date },
                $or: [
                    { status: { $in: APPROVED_LEAVE_STATUSES } },
                    { isFinalized: true, hrStatus: "approved" },
                    { isFinalized: true, adminStatus: "approved" }
                ]
            });

            if (!matchingLeave) {
                if (date > todayStr) {
                    await Attendance.findByIdAndDelete(record._id);
                    deletedCount++;
                } else {
                    record.status = "LOP";
                    record.resolvedStatus = "LOP";
                    record.rawStatus = record.rawStatus || "LOP";
                    // Phase 4C: attendanceType is location metadata - "Absent" is a status string,
                    // not a valid location token. Use UNKNOWN so sanitizeAttendanceType returns
                    // UNKNOWN and no downstream code treats it as a location signal.
                    record.attendanceType = ATTENDANCE_TYPE.UNKNOWN;
                    record.checkIn = "--";
                    record.checkOut = "--";
                    record.workingHours = "--";
                    record.isPaid = false;
                    record.lopApplied = 1.0;
                    record.leaveType = null;
                    record.isAutoDeducted = false;
                    record.autoLeaveProcessed = false;
                    await record.save();
                    cleanedCount++;
                }
            }
        }

        if (cleanedCount > 0 || deletedCount > 0) {
            logger.info(`[Maintenance] Cleanup Finished: Reverted ${cleanedCount} past records to Absent, Deleted ${deletedCount} future records.`);
        } else {
            logger.info('[Maintenance] No stray records found after verification.');
        }

    } catch (error) {
        logger.error('[Maintenance] Startup cleanup error:', error);
    }
};
