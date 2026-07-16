/**
 * System-level constants for HRMS
 * These values are used for calculation purposes only
 */

export const OFFICE_TIMING = {
    START_TIME: { hours: 10, minutes: 30 }, // 10:30 AM
    END_TIME: { hours: 19, minutes: 30 },   // 07:30 PM
    GRACE_PERIOD_MINUTES: 15,               // 15-minute grace period (until 10:45 AM)
};

export const ATTENDANCE_TYPES = {
    ON_TIME: 'Present',
    LATE: 'Late',
    LEAVE: 'Leave',
    HOLIDAY: 'Holiday',
    WEEKEND: 'Weekend',
    ABSENT: 'Absent',
    WFH: 'WFH',
};

/**
 * Canonical set of Leave.status values that represent a fully approved leave.
 * The Leave schema only permits lowercase "approved" as the valid approved status.
 * Legacy queries included casing variants and old workflow values ("approved_hr",
 * "APPROVED_BY_HR") that are no longer stored in the DB - they are kept here solely
 * for backward-compatibility with any records created before the schema was tightened.
 *
 * Use this constant everywhere a leave approval filter is needed so there is a single
 * source of truth and no silent divergence between services.
 */
export const APPROVED_LEAVE_STATUSES = [
    "approved",   // canonical
    "Approved",   // legacy casing
    "APPROVED",   // legacy casing
    "approved_hr",        // legacy workflow value - safe to query, returns 0 matches on current data
    "approved_manager",   // legacy workflow value
    "APPROVED_BY_HR",     // legacy workflow value
];

