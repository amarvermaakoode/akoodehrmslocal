import Employee from "../models/Employee.js";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";
import timezone from "dayjs/plugin/timezone.js";
import logger from "../utils/logger.js";

dayjs.extend(utc);
dayjs.extend(timezone);

const IST = "Asia/Kolkata";

/**
 * GET /api/birthday/today
 * Returns all active employees whose birthday (day+month) matches today in IST.
 * Exposes only: name, employeeId, designation, department, profileImage.
 * Never exposes DOB, birth year, email, salary.
 */
export const getTodayBirthdays = async (req, res) => {
  try {
    const todayIST = dayjs().tz(IST);
    const todayMonth = todayIST.month() + 1; // 1-indexed
    const todayDay = todayIST.date();

    // Pull only active, non-deleted employees with DOB
    const employees = await Employee.find({
      isDeleted: false,
      isActive: true,
      status: "APPROVED",
      dob: { $exists: true, $ne: null },
    })
      .populate("userId", "profileImage")
      .populate("department", "dep_name")
      .select("name employeeId designation department dob userId gender")
      .lean();

    const birthdayEmployees = employees.filter((emp) => {
      if (!emp.dob) return false;
      const dob = dayjs(emp.dob).tz(IST);
      return dob.month() + 1 === todayMonth && dob.date() === todayDay;
    });

    const result = birthdayEmployees.map((emp) => ({
      _id: emp._id,
      employeeId: emp.employeeId,
      name: emp.name,
      designation: emp.designation,
      department: emp.department?.dep_name || "",
      profileImage: emp.userId?.profileImage || null,
      gender: emp.gender || null,
    }));

    return res.status(200).json({
      success: true,
      count: result.length,
      birthdays: result,
    });
  } catch (error) {
    logger.error("[Birthday] getTodayBirthdays error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch today's birthdays",
    });
  }
};

/**
 * POST /api/birthday/notify (internal — called by cron, not exposed to clients)
 * Generates birthday notifications for all birthday employees today.
 * Uses socket broadcast to notify all connected users.
 */
export const generateBirthdayNotifications = async (io) => {
  try {
    const todayIST = dayjs().tz(IST);
    const todayMonth = todayIST.month() + 1;
    const todayDay = todayIST.date();

    const employees = await Employee.find({
      isDeleted: false,
      isActive: true,
      status: "APPROVED",
      dob: { $exists: true, $ne: null },
    })
      .select("name employeeId dob")
      .lean();

    const birthdayEmployees = employees.filter((emp) => {
      if (!emp.dob) return false;
      const dob = dayjs(emp.dob).tz(IST);
      return dob.month() + 1 === todayMonth && dob.date() === todayDay;
    });

    if (birthdayEmployees.length === 0) {
      logger.info("[BirthdayCron] No birthdays today.");
      return;
    }

    for (const emp of birthdayEmployees) {
      const message = `🎂 Today is ${emp.name}'s birthday! Wish them well.`;
      logger.info(`[BirthdayCron] Broadcasting birthday notification: ${message}`);

      if (io) {
        io.emit("notification_update", {
          type: "birthday",
          message,
          employeeId: emp.employeeId,
          employeeName: emp.name,
          timestamp: new Date().toISOString(),
        });
      }
    }

    logger.info(`[BirthdayCron] Sent notifications for ${birthdayEmployees.length} birthday(s).`);
  } catch (error) {
    logger.error("[BirthdayCron] generateBirthdayNotifications error:", error.message);
  }
};
