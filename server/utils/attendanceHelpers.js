import { OFFICE_TIMING, ATTENDANCE_TYPES } from '../config/constants.js';

const ATTENDANCE_STATUS = {
    PRESENT: "PRESENT", LATE: "LATE", WFH: "WFH", HALF_DAY: "HALF_DAY",
    APPROVED_LEAVE: "APPROVED_LEAVE", ABSENT: "ABSENT", LOP: "LOP",
    HOLIDAY: "HOLIDAY", WEEK_OFF: "WEEK_OFF",
};
const normalizeAttendanceStatus = (raw) => {
    if (!raw) return "UNKNOWN";
    const s = String(raw).toUpperCase().trim();
    if (s === "PRESENT" || s === "ON TIME" || s === "ONTIME") return ATTENDANCE_STATUS.PRESENT;
    if (s === "LATE") return ATTENDANCE_STATUS.LATE;
    if (s === "WFH") return ATTENDANCE_STATUS.WFH;
    if (s === "HALF_DAY" || s === "HALF DAY") return ATTENDANCE_STATUS.HALF_DAY;
    if (s === "APPROVED_LEAVE" || s === "ON LEAVE" || s === "LEAVE") return ATTENDANCE_STATUS.APPROVED_LEAVE;
    if (s === "LOP" || s === "ABSENT (LOP)" || s === "LOSS_OF_PAY") return ATTENDANCE_STATUS.LOP;
    if (s === "ABSENT") return ATTENDANCE_STATUS.ABSENT;
    if (s === "HOLIDAY") return ATTENDANCE_STATUS.HOLIDAY;
    if (s === "WEEK_OFF" || s === "WEEKEND_OFF") return ATTENDANCE_STATUS.WEEK_OFF;
    return "UNKNOWN";
};
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import customParseFormat from "dayjs/plugin/customParseFormat.js";

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(customParseFormat);

/**
 * Format Date object into "hh:mm A" string (IST)
 */
export const formatTimeIST = (date) => {
  if (!date) return "--";
  return dayjs(date).tz("Asia/Kolkata").format("hh:mm A");
};

/**
 * Calculate working hours from UTC Date objects
 * Supports optional start and end limits (IST)
 */
export const calculateWorkingHoursUTC = (checkInUTC, checkOutUTC, limits = null) => {
  if (!checkInUTC || !checkOutUTC) return "0h 0m";

  let start = dayjs(checkInUTC);
  let end = dayjs(checkOutUTC);

  // Validate dates
  if (!start.isValid() || !end.isValid()) return "0h 0m";

  // Handle cross-day shift: if checkout is before checkin, add 24 hours to checkout
  if (end.isBefore(start)) {
    end = end.add(1, "day");
  }

  const diffMinutes = end.diff(start, 'minute');
  
  if (diffMinutes <= 0) return "0h 0m";

  const h = Math.floor(diffMinutes / 60);
  const m = diffMinutes % 60;
  return `${h}h ${m}m`;
};


/**
 * Get today's date string in IST (YYYY-MM-DD)
 */
export const getTodayIST = () => dayjs().tz("Asia/Kolkata").format("YYYY-MM-DD");

/**
 * Parse time string (e.g., "09:10 AM") to minutes since midnight
 * @param {string} timeStr - Time string in format "HH:MM AM/PM"
 * @returns {number|null} - Minutes since midnight, or null if invalid
 */
export const parseTimeToMinutes = (timeStr) => {
    if (!timeStr || timeStr === '--') return null;

    const [time, modifier] = timeStr.split(' ');
    if (!time || !modifier) return null;

    let [hours, minutes] = time.split(':').map(Number);

    if (modifier === 'PM' && hours !== 12) hours += 12;
    if (modifier === 'AM' && hours === 12) hours = 0;

    return hours * 60 + minutes;
};

/**
 * Calculate attendance type based on check-in time and status
 * @param {string} checkInTime - Check-in time string
 * @param {string} status - Current attendance status
 * @returns {string|null} - Attendance type constant or null
 */
export const calculateAttendanceType = (checkInTime, status) => {
    const ns = normalizeAttendanceStatus(status);

    // If on leave / WFH / half-day, return leave type
    if (ns === ATTENDANCE_STATUS.APPROVED_LEAVE ||
        ns === ATTENDANCE_STATUS.WFH ||
        ns === ATTENDANCE_STATUS.HALF_DAY) {
        return ATTENDANCE_TYPES.LEAVE;
    }

    // If absent, return absent type
    if (ns === ATTENDANCE_STATUS.ABSENT || ns === ATTENDANCE_STATUS.LOP) {
        return ATTENDANCE_TYPES.ABSENT;
    }

    // If no check-in time, cannot determine
    if (!checkInTime || checkInTime === '--') {
        return null;
    }

    const checkInMinutes = parseTimeToMinutes(checkInTime);
    if (checkInMinutes === null) return null;

    const officeStartMinutes = OFFICE_TIMING.START_TIME.hours * 60 + OFFICE_TIMING.START_TIME.minutes;
    const graceEndMinutes = officeStartMinutes + (OFFICE_TIMING.GRACE_PERIOD_MINUTES || 0);

    // Check-in within grace period (before or at grace end time) = On Time
    if (checkInMinutes <= graceEndMinutes) {
        return ATTENDANCE_TYPES.ON_TIME;
    } else {
        return ATTENDANCE_TYPES.LATE;
    }
};

/**
 * Derive attendance type for historical records (runtime calculation)
 * @param {Object} record - Attendance record object
 * @returns {string|null} - Attendance type
 */
export const deriveAttendanceType = (record) => {
    if (record.attendanceType) {
        return record.attendanceType; // Already set
    }

    // Calculate on-the-fly for old records
    return calculateAttendanceType(record.checkIn, record.status);
};

/**
 * Check if a date is a weekend (Saturday or Sunday)
 * @param {string} dateStr - Date string in format "YYYY-MM-DD"
 * @returns {boolean} - True if weekend, false otherwise
 */
export const isWeekend = (dateStr) => {
    const date = new Date(dateStr);
    const day = date.getDay();
    return day === 0 || day === 6; // 0 = Sunday, 6 = Saturday
};


