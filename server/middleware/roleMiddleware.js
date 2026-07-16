import Employee from "../models/Employee.js";
import logger from "../utils/logger.js";

/**
 * Middleware: Authorize Roles
 * 
 * Simplifies role-based access control by accepting allowed roles dynamically.
 * Standardizes authorization logic across the application.
 * 
 * @param {...string} allowedRoles - List of roles permitted to access the route (e.g., "superadmin", "hr", "manager")
 */
const authorizeRoles = (...allowedRoles) => {
  // Normalize roles to lowercase for consistent comparison
  const normalizedAllowedRoles = allowedRoles.map((role) => role.toLowerCase());

  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({ 
          success: false, 
          message: "Unauthorized. User context missing." 
        });
      }

      const userId = req.user._id?.toString();
      const userRole = req.user.role?.toLowerCase();

      // 1. Precedence: Super Admin has access everywhere
      if (userRole === "superadmin") {
        return next();
      }

      // 2. Self-Access Logic: Preserve existing logic where users can access their own data
      // We check for common param names used for user/employee identification
      const targetUserId = req.params.userId; // Priority: direct userId match
      if (targetUserId && userId === targetUserId) {
        return next();
      }

      // 3. Direct Role Check
      if (normalizedAllowedRoles.includes(userRole)) {
        return next();
      }

      // 4. Special Dynamic Check for Reporting Managers (Employees with reports)
      // If "manager" is an allowed role, we also permit "employees" who are marked as RM or have reports.
      if (normalizedAllowedRoles.includes("manager") && userRole === "employee") {
        const currentEmployee = await Employee.findOne({ userId: req.user._id });
        if (currentEmployee) {
          const reportsCount = await Employee.countDocuments({ reportingManagerId: currentEmployee._id });
          if (currentEmployee.isReportingManager || reportsCount > 0) {
            return next();
          }
        }
      }

      // Final rejection if no conditions met
      return res.status(403).json({
        success: false,
        message: "Access denied: Unauthorized role",
      });
    } catch (error) {
      logger.error(`[authorizeRoles] Error: ${error.message}`, { stack: error.stack });
      return res.status(500).json({ 
        success: false, 
        message: "Internal Server Error during authorization" 
      });
    }
  };
};

export default authorizeRoles;
