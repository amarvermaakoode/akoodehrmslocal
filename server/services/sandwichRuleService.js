import HolidayCalendar from "../models/HolidayCalendar.js";
import LeavePolicy from "../models/LeavePolicy.js";

/**
 * SANDWICH RULE SERVICE
 * 
 * Core logic for sandwich leave calculation.
 * When an employee takes leave before and after non-working days,
 * those non-working days are also counted as leave.
 */

// Day name mapping: JS getUTCDay() â†' day name
const DAY_NAMES = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

/**
 * Fetch or create the singleton leave policy document.
 * @returns {Object} LeavePolicy document
 */
export const getLeavePolicy = async () => {
    let policy = await LeavePolicy.findOne();
    if (!policy) {
        policy = await LeavePolicy.create({
            weeklyOffDays: ["SATURDAY", "SUNDAY"],
            sandwichRuleEnabled: true,
        });
    }
    return policy;
};

/**
 * Check if a date string (YYYY-MM-DD) is a holiday.
 * @param {String} dateStr - "YYYY-MM-DD"
 * @param {Set} holidaySet - Set of date strings that are holidays
 * @returns {Boolean}
 */
export const isHoliday = (dateStr, holidaySet) => {
    return holidaySet.has(dateStr);
};

/**
 * Check if a date string (YYYY-MM-DD) is a weekly off.
 * @param {String} dateStr - "YYYY-MM-DD"
 * @param {String[]} weeklyOffDays - e.g. ["SATURDAY", "SUNDAY"]
 * @returns {Boolean}
 */
export const isWeeklyOff = (dateStr, weeklyOffDays) => {
    const d = new Date(dateStr + "T00:00:00Z");
    const dayName = DAY_NAMES[d.getUTCDay()];
    return weeklyOffDays.includes(dayName);
};

/**
 * Generate all date strings between start and end (inclusive).
 * @param {Date|String} startDate
 * @param {Date|String} endDate
 * @returns {String[]} Array of "YYYY-MM-DD" strings
 */
export const getDatesBetween = (startDate, endDate) => {
    const dates = [];
    let current = new Date(startDate);
    const stop = new Date(endDate);

    // Normalize to UTC start-of-day
    current = new Date(Date.UTC(current.getFullYear(), current.getMonth(), current.getDate()));
    const stopUTC = new Date(Date.UTC(stop.getFullYear(), stop.getMonth(), stop.getDate()));

    while (current <= stopUTC) {
        dates.push(current.toISOString().split("T")[0]);
        current.setUTCDate(current.getUTCDate() + 1);
    }
    return dates;
};

/**
 * Calculate sandwich leave days for a given leave range.
 * 
 * Algorithm:
 * 1. Expand the date range
 * 2. Classify each date as LEAVE or NON_WORKING (holiday/weekly off)
 * 3. Non-working days that have a LEAVE day both before AND after them
 *    in the range are classified as SANDWICH (counted as leave)
 * 
 * @param {Date|String} startDate - Leave start
 * @param {Date|String} endDate - Leave end
 * @returns {Object} {
 *   allDates: String[],           - all dates in range
 *   dateClassification: Object[], - { date, type: 'LEAVE'|'SANDWICH'|'NON_WORKING' }
 *   totalDeductionDays: Number,   - LEAVE + SANDWICH count
 *   leaveDays: Number,            - actual leave days
 *   sandwichDays: Number,         - sandwich days count
 *   sandwichRuleEnabled: Boolean  - whether rule was applied
 * }
 */
export const calculateSandwichDays = async (startDate, endDate) => {
    const policy = await getLeavePolicy();
    const allDates = getDatesBetween(startDate, endDate);

    // If sandwich rule is disabled, we still need to identify non-working days
    // but they will NOT be converted to SANDWICH days.
    
    // Fetch holidays
    const startUTC = new Date(allDates[0] + "T00:00:00Z");
    const endUTC = new Date(allDates[allDates.length - 1] + "T23:59:59Z");
    const holidays = await HolidayCalendar.find({
        date: { $gte: startUTC, $lte: endUTC },
    }).select("date");

    const holidaySet = new Set(
        holidays.map(h => {
            const d = new Date(h.date);
            return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
                .toISOString().split("T")[0];
        })
    );

    const weeklyOffDays = policy.weeklyOffDays;

    if (!policy.sandwichRuleEnabled) {
        const dateClassification = allDates.map(dateStr => {
            const isNonWorking = isHoliday(dateStr, holidaySet) || isWeeklyOff(dateStr, weeklyOffDays);
            return {
                date: dateStr,
                type: isNonWorking ? "NON_WORKING" : "LEAVE",
            };
        });

        const leaveDays = dateClassification.filter(d => d.type === "LEAVE").length;

        return {
            allDates,
            dateClassification,
            totalDeductionDays: leaveDays,
            leaveDays,
            sandwichDays: 0,
            sandwichRuleEnabled: false,
        };
    }

    // Step 1: Classify each date as LEAVE or NON_WORKING
    const initialClassification = allDates.map(dateStr => {
        const isNonWorking = isHoliday(dateStr, holidaySet) || isWeeklyOff(dateStr, weeklyOffDays);
        return {
            date: dateStr,
            type: isNonWorking ? "NON_WORKING" : "LEAVE",
        };
    });

    // Step 2: Apply sandwich rule
    // A NON_WORKING day becomes SANDWICH if it has a LEAVE day before AND after it
    const dateClassification = initialClassification.map((item, idx) => {
        if (item.type !== "NON_WORKING") return item;

        // Look backward for the nearest LEAVE day
        let hasLeaveBefore = false;
        for (let i = idx - 1; i >= 0; i--) {
            if (initialClassification[i].type === "LEAVE") {
                hasLeaveBefore = true;
                break;
            }
            // If we hit another NON_WORKING, keep looking (consecutive non-working days)
            if (initialClassification[i].type === "NON_WORKING") continue;
            break;
        }

        // Look forward for the nearest LEAVE day
        let hasLeaveAfter = false;
        for (let i = idx + 1; i < initialClassification.length; i++) {
            if (initialClassification[i].type === "LEAVE") {
                hasLeaveAfter = true;
                break;
            }
            if (initialClassification[i].type === "NON_WORKING") continue;
            break;
        }

        return {
            date: item.date,
            type: hasLeaveBefore && hasLeaveAfter ? "SANDWICH" : "NON_WORKING",
        };
    });

    const leaveDays = dateClassification.filter(d => d.type === "LEAVE").length;
    const sandwichDays = dateClassification.filter(d => d.type === "SANDWICH").length;

    return {
        allDates,
        dateClassification,
        totalDeductionDays: leaveDays + sandwichDays,
        leaveDays,
        sandwichDays,
        sandwichRuleEnabled: true,
    };
};


