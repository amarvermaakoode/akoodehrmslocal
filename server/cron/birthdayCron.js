import cron from "node-cron";
import { generateBirthdayNotifications } from "../controllers/birthdayController.js";
import logger from "../utils/logger.js";

/**
 * Runs every day at 00:01 IST to broadcast birthday notifications.
 * Cron expression uses UTC: IST is UTC+5:30, so 00:01 IST = 18:31 UTC previous day.
 * We use "31 18 * * *" which fires at 18:31 UTC = 00:01 IST next day.
 */
export const setupBirthdayCron = () => {
  cron.schedule("31 18 * * *", async () => {
    logger.info("[BirthdayCron] Running daily birthday notification job...");
    await generateBirthdayNotifications();
  });

  logger.info("[BirthdayCron] Birthday notification cron scheduled (18:31 UTC = 00:01 IST).");
};
