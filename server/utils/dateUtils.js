/**
 * dateUtils.js
 * Centralized date formatting utility for IST (Asia/Kolkata).
 */

/**
 * Formats a date string or object to IST (Asia/Kolkata) with 12-hour format and seconds.
 * Locale: en-IN
 * @param {Date|string|number} date 
 * @returns {string}
 */
export const formatDateIST = (date) => {
  if (!date) return "N/A";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "Invalid Date";
  
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  }).format(d);
};

/**
 * Formats a date only (no time) to IST.
 * @param {Date|string|number} date 
 * @returns {string}
 */
export const formatDateOnlyIST = (date) => {
  if (!date) return "N/A";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "Invalid Date";
  
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(d);
};

/**
 * Formats a date and time to IST with short month and 12-hour time (no seconds).
 * Example: 07 May 2026, 03:50 PM
 * @param {Date|string|number} date 
 * @returns {string}
 */
export const formatDateTimeIST = (date) => {
  if (!date) return "N/A";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "Invalid Date";
  
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(d);
};
