/**
 * Validates that a month and year are not in the future.
 * @param {number|string} month 
 * @param {number|string} year 
 * @returns {boolean}
 */
export const isFutureMonth = (month, year) => {
  const m = parseInt(month);
  const y = parseInt(year);
  
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  if (y > currentYear) return true;
  if (y === currentYear && m > currentMonth) return true;
  return false;
};

/**
 * Normalizes a date to midnight for day-only comparison.
 * @param {Date|string} date 
 * @returns {Date}
 */
export const normalizeDate = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

/**
 * Validates leave/WFH date ranges.
 * - Start date must not be in the past.
 * - End date must be >= start date.
 * @param {string|Date} startDate 
 * @param {string|Date} endDate 
 * @throws {Error} if validation fails
 */
export const validateLeaveDates = (startDate, endDate) => {
  const start = normalizeDate(startDate);
  const end = normalizeDate(endDate || startDate);
  const today = normalizeDate(new Date());

  if (start < today) {
    throw new Error("Start date cannot be in the past.");
  }

  if (end < start) {
    throw new Error("End date cannot be earlier than the start date.");
  }
};

/**
 * Middleware or helper to validate month/year in request
 * Throws error if future
 */
export const validateNotFuture = (month, year) => {
  if (isFutureMonth(month, year)) {
    throw new Error("Future month selection is not allowed");
  }
};


