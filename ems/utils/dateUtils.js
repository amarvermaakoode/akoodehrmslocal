/**
 * Checks if a given month and year combination is in the future.
 * @param {number} month - 1-indexed month (1-12)
 * @param {number} year - 4-digit year
 * @returns {boolean}
 */
export const isFutureMonth = (month, year) => {
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  if (year > currentYear) return true;
  if (year === currentYear && month > currentMonth) return true;
  return false;
};

/**
 * Returns the maximum "YYYY-MM" string for HTML input type="month".
 * @returns {string}
 */
export const getMaxMonthValue = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
};

/**
 * Returns an object with the current month and year.
 * @returns {{month: number, year: number}}
 */
export const getCurrentPeriod = () => {
  const now = new Date();
  return {
    month: now.getMonth() + 1,
    year: now.getFullYear()
  };
};

/**
 * Formats a date string or object to DD/MM/YYYY format.
 * @param {Date|string} dateInput 
 * @returns {string}
 */
export const formatDate = (dateInput) => {
  if (!dateInput) return "N/A";
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return "Invalid Date";
  
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  
  return `${day}/${month}/${year}`;
};

/**
 * Returns a date string in YYYY-MM-DD format, adjusted to Asia/Kolkata timezone.
 * Useful for HTML date inputs.
 * @param {Date|string|number} dateInput 
 * @returns {string}
 */
export const formatDateYYYYMMDD = (dateInput) => {
  if (!dateInput) return "";
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return "";

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  
  return formatter.format(date);
};

/**
 * Returns a month string in YYYY-MM format, adjusted to Asia/Kolkata timezone.
 * @param {Date|string|number} dateInput 
 * @returns {string}
 */
export const formatDateYYYYMM = (dateInput) => {
  if (!dateInput) return "";
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return "";

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit'
  });
  
  return formatter.format(date);
};

/**
 * Formats a date string or object to IST (Asia/Kolkata) with 12-hour format and seconds.
 * Locale: en-IN
 * @param {Date|string|number} dateInput 
 * @returns {string}
 */
export const formatDateIST = (dateInput) => {
  if (!dateInput) return "N/A";
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return "Invalid Date";
  
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  }).format(date);
};

/**
 * Formats a date only (no time) to IST.
 * @param {Date|string|number} dateInput 
 * @returns {string}
 */
export const formatDateOnlyIST = (dateInput) => {
  if (!dateInput) return "N/A";
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return "Invalid Date";
  
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(date);
};
/**
 * Formats time only (no date) to IST.
 * Locale: en-IN
 * @param {Date|string|number} dateInput 
 * @returns {string}
 */
export const formatTimeIST = (dateInput) => {
  if (!dateInput) return "--";
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return "Invalid Time";
  
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  }).format(date);
};
