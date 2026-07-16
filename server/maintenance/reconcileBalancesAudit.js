// Internal maintenance/debug utility — not production runtime.

import dotenv from "dotenv";
import mongoose from "mongoose";
import connectToDatabase from "../db/db.js";
import Employee from "../models/Employee.js";
import { getEmployeeLeaveBalanceSummary } from "../services/leaveBalanceSummaryService.js";
import { recordLeaveBalanceDrift } from "../audit/auditService.js";

dotenv.config();

// Environment-based safety guard to prevent execution in production unless explicitly forced
if (process.env.NODE_ENV === "production" && !process.argv.includes("--force-production")) {
    console.error("FATAL ERROR: Reconciliation script cannot run in production runtime environment.");
    console.error("If this is an intentional manual action, override with: --force-production");
    process.exit(1);
}

const targetDateArg = process.argv[2] === "--commit" ? null : process.argv[2];
const isCommit = process.argv.includes("--commit");
const targetDate = targetDateArg ? new Date(targetDateArg) : new Date();

if (Number.isNaN(targetDate.getTime())) {
  console.error("Invalid date. Use YYYY-MM-DD, for example: node scripts/reconcileBalancesAudit.js 2026-05-21 [--commit]");
  process.exit(1);
}

const run = async () => {
  console.log(`Connecting to database...`);
  await connectToDatabase();
  console.log(`Dry run mode: ${!isCommit}`);
  console.log(`Reference Date: ${targetDate.toISOString().split("T")[0]}`);

  const employees = await Employee.find({
    status: "APPROVED",
    isDeleted: { $ne: true },
  });

  let driftCount = 0;
  let reconciledCount = 0;

  for (const employee of employees) {
    const summary = await getEmployeeLeaveBalanceSummary(employee._id, targetDate);

    const actual = {
      casual: employee.casualLeaveBalance ?? 0,
      sick: employee.sickLeaveBalance ?? 0,
      earned: employee.earnedLeaveBalance ?? 0,
    };

    const computed = {
      casual: summary.casual.remaining,
      sick: summary.sick.remaining,
      earned: summary.earned.remaining,
    };

    const drift = {
      casual: actual.casual - computed.casual,
      sick: actual.sick - computed.sick,
      earned: actual.earned - computed.earned,
    };

    const hasDrift = Math.abs(drift.casual) > 0.01 || Math.abs(drift.sick) > 0.01 || Math.abs(drift.earned) > 0.01;

    if (!hasDrift) {
      continue;
    }

    driftCount++;
    console.log(`\nDiscrepancy found for ${employee.name} (${employee.employeeId}):`);
    console.log(`  Casual Leave: Stored = ${actual.casual}, Computed = ${computed.casual} (Drift = ${drift.casual})`);
    console.log(`  Sick Leave:   Stored = ${actual.sick}, Computed = ${computed.sick} (Drift = ${drift.sick})`);
    console.log(`  Earned Leave: Stored = ${actual.earned}, Computed = ${computed.earned} (Drift = ${drift.earned})`);

    if (isCommit) {
      console.log(`  --> Reconciling balances to match computed canonical values...`);
      await Employee.updateOne(
        { _id: employee._id },
        {
          $set: {
            casualLeaveBalance: computed.casual,
            sickLeaveBalance: computed.sick,
            earnedLeaveBalance: computed.earned,
          }
        }
      );
      reconciledCount++;

      // Log in audit service
      try {
        await recordLeaveBalanceDrift(
          employee._id,
          employee.employeeId,
          "HIGH",
          {
            casual: drift.casual,
            sick: drift.sick,
            earned: drift.earned,
          },
          {
            date: new Date().toISOString().split("T")[0],
            callsite: "scripts/reconcileBalancesAudit.js",
            action: "reconcile_migration",
          }
        );
        console.log(`  --> Audit log created.`);
      } catch (err) {
        console.error(`  --> Failed to write audit log:`, err.message);
      }
    }
  }

  console.log(`\nReconciliation Summary:`);
  console.log(`Total employees evaluated: ${employees.length}`);
  console.log(`Employees with drift: ${driftCount}`);
  if (isCommit) {
    console.log(`Employees successfully reconciled: ${reconciledCount}`);
  } else {
    console.log(`[DRY RUN] No changes were written. Run with --commit to reconcile.`);
  }
};

run()
  .catch((error) => {
    console.error("Reconciliation failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
