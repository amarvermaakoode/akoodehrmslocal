import dotenv from "dotenv";
import mongoose from "mongoose";
import connectToDatabase from "../db/db.js";
import Employee from "../models/Employee.js";
import { getEmployeeLeaveBalanceSummary } from "../services/leaveBalanceSummaryService.js";

dotenv.config();

// Environment-based safety guard to prevent execution in production unless explicitly forced
if (process.env.NODE_ENV === "production" && !process.argv.includes("--force-production")) {
    console.error("FATAL ERROR: Balance sync script cannot run in production runtime environment.");
    console.error("If this is an intentional manual action, override with: --force-production");
    process.exit(1);
}

const targetDateArg = process.argv[2];
const targetDate = targetDateArg ? new Date(targetDateArg) : new Date();

if (Number.isNaN(targetDate.getTime())) {
  console.error("Invalid date. Use YYYY-MM-DD, for example: node scripts/syncLeaveBalances.js 2026-05-21");
  process.exit(1);
}

const run = async () => {
  await connectToDatabase();

  const employees = await Employee.find({
    status: "APPROVED",
    isDeleted: { $ne: true },
  });

  let updated = 0;
  let unchanged = 0;

  for (const employee of employees) {
    const summary = await getEmployeeLeaveBalanceSummary(employee._id, targetDate);

    const nextBalances = {
      casualLeaveBalance: summary.casual.remaining,
      sickLeaveBalance: summary.sick.remaining,
      earnedLeaveBalance: summary.earned.remaining,
    };

    const hasChange =
      employee.casualLeaveBalance !== nextBalances.casualLeaveBalance ||
      employee.sickLeaveBalance !== nextBalances.sickLeaveBalance ||
      employee.earnedLeaveBalance !== nextBalances.earnedLeaveBalance;

    if (!hasChange) {
      unchanged += 1;
      continue;
    }

    await Employee.updateOne(
      { _id: employee._id },
      { $set: nextBalances }
    );

    updated += 1;
    console.log(
      `${employee.employeeId}: CL ${employee.casualLeaveBalance} -> ${nextBalances.casualLeaveBalance}, ` +
      `SL ${employee.sickLeaveBalance} -> ${nextBalances.sickLeaveBalance}, ` +
      `EL ${employee.earnedLeaveBalance} -> ${nextBalances.earnedLeaveBalance}`
    );
  }

  console.log(`Leave balance sync complete. Updated: ${updated}, unchanged: ${unchanged}.`);
};

run()
  .catch((error) => {
    console.error("Leave balance sync failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
