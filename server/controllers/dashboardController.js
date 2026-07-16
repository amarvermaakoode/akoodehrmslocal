import logger from "../utils/logger.js";

import Employee from "../models/Employee.js";
import Department from "../models/Department.js";
import Salary from "../models/Salary.js";
import SalaryMonthly from "../models/SalaryMonthly.js";
import Leave from "../models/Leave.js";
import User from "../models/User.js";
import Attendance from "../models/attendance.js";
import { getOrgAttendanceSummary } from "../services/attendanceSummaryService.js";
const getDashboardStats = async (req, res) => {
  try {
    // â"€â"€ Helper: Get today's date string in IST (YYYY-MM-DD) â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
    const getTodayIST = () =>
      new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); // "YYYY-MM-DD"

    const now = new Date();
    const todayStr = getTodayIST();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const { month, year } = req.query;
    const selectedMonth = month ? parseInt(month) : now.getMonth() + 1;
    const selectedYear = year ? parseInt(year) : now.getFullYear();

    // For SalaryMonthly, we match by month and year fields directly
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    // Parallel queries for better performance
    const [
      employeeStats,         // 0: Employee.aggregate (total)
      totalDepartments,      // 1: Department.countDocuments
      monthlySalaries,       // 2: SalaryMonthly.aggregate (currentMonth)
      approvedLeaves,        // 3: Leave.aggregate $facet (approved/pending/rejected/total)
      ,                      // 4: placeholder (was pendingLeaves)
      ,                      // 5: placeholder (was rejectedLeaves)
      totalAdmins,           // 6: User.countDocuments (HR Role)
      todayAttendanceCount,  // 7: Attendance.countDocuments (Today)
      selectedMonthSalaries, // 8: SalaryMonthly.aggregate (selectedMonth)
      monthlyAttendance,     // 9: getOrgAttendanceSummary
      selectedYearSalaries,  // 10: SalaryMonthly.aggregate (Yearly distribution)
      ,                      // 11: placeholder (was monthlyLeavesCount)
      rawEmployeeGrowth,     // 12: Employee.aggregate (Growth Trend)
    ] = await Promise.all([
      // Count total employees (ONLY those with a valid User record)
      Employee.aggregate([
        {
          $lookup: {
            from: "users",
            localField: "userId",
            foreignField: "_id",
            as: "user"
          }
        },
        {
          $match: {
            "user.0": { $exists: true },
            isDeleted: { $ne: true }
          }
        },
        {
          $count: "total"
        }
      ]),

      // Count total departments
      Department.countDocuments(),

      // Sum of net salaries for current month using SalaryMonthly
      SalaryMonthly.aggregate([
        {
          $match: {
            month: currentMonth,
            year: currentYear,
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: "$netSalary" },
          },
        },
      ]),

      // Count total leaves (already handled by monthlyLeavesCount below)

      // Single aggregation to get approved/pending/rejected counts from the `status` field
      // so that approved + pending + rejected always equals the total active requests
      Leave.aggregate([
        {
          $match: {
            status: { $nin: ["cancelled", "N/A", "rejected_final"] },
            startDate: {
              $gte: new Date(selectedYear, selectedMonth - 1, 1),
              $lte: new Date(selectedYear, selectedMonth, 0, 23, 59, 59),
            },
          },
        },
        {
          $facet: {
            approved: [{ $match: { status: "approved" } }, { $count: "count" }],
            pending:  [{ $match: { status: "pending" } },  { $count: "count" }],
            rejected: [{ $match: { status: "rejected" } }, { $count: "count" }],
            total:    [{ $count: "count" }],
          },
        },
      ]),

      // Placeholder - kept so Promise.all indices stay the same (pendingLeaves slot)
      Promise.resolve(null),

      // Placeholder - kept so Promise.all indices stay the same (rejectedLeaves slot)
      Promise.resolve(null),

      // Count HR Admins (role = hr)
      User.countDocuments({ role: "hr" }),

      // Total ACTIVE attendance records for today (Present, Late, WFH, Half Day)
      // Matches the logic in Attendance Monitoring page
      Attendance.countDocuments({
        date: todayStr,
        status: { $in: ["Present", "Late", "WFH", "Half Day", "HALF_DAY"] }
      }),

      // Sum of net salaries for SELECTED month using SalaryMonthly
      SalaryMonthly.aggregate([
        {
          $match: {
            month: selectedMonth,
            year: selectedYear,
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: "$netSalary" },
          },
        },
      ]),

      // Fetch accurate monthly attendance summary using centralized service
      getOrgAttendanceSummary(selectedMonth, selectedYear),

      // NEW: Yearly salary distribution for the selected year
      SalaryMonthly.aggregate([
        {
          $match: {
            year: selectedYear,
          },
        },
        {
          $group: {
            _id: "$month",
            salary: { $sum: "$netSalary" },
          },
        },
        {
          $sort: { _id: 1 },
        },
      ]),

      // Count total active leaves for the SELECTED month (excludes cancelled/N/A/rejected_final)
      // NOTE: this is now derived from the $facet result above (index 3); kept as null placeholder
      // so index 11 stays consistent.
      Promise.resolve(null),

      // NEW: Employee growth â€" count employees joining per month in selected year
      Employee.aggregate([
        {
          $match: {
            isDeleted: { $ne: true },
            joiningDate: {
              $gte: new Date(selectedYear, 0, 1),
              $lt: new Date(selectedYear + 1, 0, 1),
            },
          },
        },
        {
          $group: {
            _id: { $month: "$joiningDate" },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    // Extract counts from aggregations
    const totalEmployees = employeeStats.length > 0 ? employeeStats[0].total : 0;

    // Extract monthly salary total (default to 0 if no salaries found)
    const monthlySalary = monthlySalaries.length > 0 ? monthlySalaries[0].total : 0;
    const selectedMonthSalary = selectedMonthSalaries.length > 0 ? selectedMonthSalaries[0].total : 0;

    // Extract leave status breakdown from the $facet aggregation (index 3)
    // approvedLeaves now holds the full facet result array
    const facetResult = approvedLeaves?.[0] || {};
    const leaveStatusApproved = facetResult.approved?.[0]?.count || 0;
    const leaveStatusPending  = facetResult.pending?.[0]?.count  || 0;
    const leaveStatusRejected = facetResult.rejected?.[0]?.count || 0;
    const leaveStatusTotal    = facetResult.total?.[0]?.count    || 0;

    // formatted top-level leave counts for the SELECTED month
    // total is derived from the facet so approved + pending + rejected always = total
    const leavesForSelectedMonth = {
      applied:  leaveStatusTotal,
      approved: leaveStatusApproved,
      pending:  leaveStatusPending,
      rejected: leaveStatusRejected,
    };

    const leavesProcessedThisMonth = leaveStatusTotal;
    const leavesPendingTotal = leaveStatusPending;

    // Format yearly distribution to ensure all 12 months are present (optional, can be done on frontend)
    // But let's return it as is, frontend will handle the 12-month mapping.
    const yearlySalaryDistribution = selectedYearSalaries.map(item => ({
      month: item._id,
      salary: item.salary
    }));

    // Build employee growth as cumulative total per month for the selected year
    const growthByMonth = {};
    rawEmployeeGrowth.forEach(item => { growthByMonth[item._id] = item.count; });
    let cumulative = 0;
    const employeeGrowthData = Array.from({ length: 12 }, (_, i) => {
      const monthNum = i + 1;
      cumulative += growthByMonth[monthNum] || 0;
      return { month: monthNum, employees: cumulative };
    });

    return res.status(200).json({
      success: true,
      data: {
        totalEmployees,
        totalDepartments,
        totalAdmins,
        attendanceToday: todayAttendanceCount, // Simplified to single count for compatibility
        monthlySalary,
        selectedMonthSalary,
        leaveApplied: leavesForSelectedMonth.applied,
        leaveApproved: leavesForSelectedMonth.approved,
        leavePending: leavesForSelectedMonth.pending,
        leaveRejected: leavesForSelectedMonth.rejected,
        monthlyAttendance, // NEW: Monthly attendance stats for selected month
        yearlySalaryDistribution, // NEW: Yearly salary data
        employeeGrowthData, // NEW: Real employee growth trend
        leavesProcessedThisMonth: leavesForSelectedMonth.applied,
        leavesPendingTotal: leavesForSelectedMonth.pending,
      },
    });
  } catch (error) {
    logger.error("Dashboard Stats Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard statistics",
      error: error.message,
    });
  }
};

export { getDashboardStats };





