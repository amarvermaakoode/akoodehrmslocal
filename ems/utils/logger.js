export const logger = {
  error: (...args) => {
    if (process.env.NODE_ENV !== "production") {
      console.error(...args);
    }
  },
  warn: (...args) => {
    if (process.env.NODE_ENV !== "production") {
      console.warn(...args);
    }
  },
  info: (...args) => {
    if (process.env.NODE_ENV !== "production") {
      console.info(...args);
    }
  },
  log: (...args) => {
    if (process.env.NODE_ENV !== "production") {
      console.log(...args);
    }
  }
};

export default logger;
