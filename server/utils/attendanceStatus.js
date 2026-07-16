/**
 * Utility to calculate attendance status based on office timing and late buffer.
 * 
 * Office Start Time: 10:30 AM
 * Grace Period: 15 minutes
 * Late Threshold: 10:45 AM
 */

/**
 * Helper to convert time string to minutes since midnight
 * @param {string} timeStr - Time string in format "HH:MM AM/PM"
 * @returns {number|null} - Minutes since midnight, or null if invalid
 */
const parseTimeToMinutes = (timeStr) => {
    if (!timeStr || timeStr === '--') return null;

    const [time, modifier] = timeStr.split(' ');
    if (!time || !modifier) return null;

    let [hours, minutes] = time.split(':').map(Number);

    if (modifier === 'PM' && hours !== 12) hours += 12;
    if (modifier === 'AM' && hours === 12) hours = 0;

    return hours * 60 + minutes;
};

/**
 * Calculate attendance status with late buffer limit
 * @param {string} checkInTime - Check-in time string ("09:10 AM")
 * @returns {string} - "Present", "Late", or "Absent"
 */
export const getAttendanceStatus = (checkInTime) => {
    const checkInMinutes = parseTimeToMinutes(checkInTime);

    if (checkInMinutes === null) {
        return "Absent";
    }

    // Office Start Time is 10:30 AM (10 * 60 + 30 = 630 minutes)
    // 15-minute buffer -> 10:45 AM (10 * 60 + 45 = 645 minutes)
    const lateThresholdMinutes = 10 * 60 + 45; // 645

    if (checkInMinutes <= lateThresholdMinutes) {
        return "Present";
    } else {
        return "Late";
    }
};


