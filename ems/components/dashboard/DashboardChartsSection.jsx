"use client";

import { memo, useMemo } from "react";
import dynamic from "next/dynamic";

// Lazy-load Recharts — it's very large and never needed on first paint
const SalaryBarChart = dynamic(
  () => import("./DashboardCharts").then((m) => ({ default: m.SalaryBarChart })),
  { ssr: false }
);
const LeavePieChart = dynamic(
  () => import("./DashboardCharts").then((m) => ({ default: m.LeavePieChart })),
  { ssr: false }
);
const EmployeeLineChart = dynamic(
  () => import("./DashboardCharts").then((m) => ({ default: m.EmployeeLineChart })),
  { ssr: false }
);

/**
 * DashboardChartsSection
 * 
 * Isolated container that:
 * 1. Only renders when loading is complete (parent controls this)
 * 2. Double-lazy-loads Recharts (dynamic import of dynamic import)
 * 3. Memoises all chart data props to prevent re-renders
 */
const DashboardChartsSection = memo(function DashboardChartsSection({
  yearlySalaryDistribution,
  leaveApproved,
  leavePending,
  leaveRejected,
  leaveTotal,
  employeeGrowthData,
  selectedYear,
}) {
  // Prevent child re-renders on unrelated parent state changes
  const salaryData = useMemo(() => yearlySalaryDistribution, [yearlySalaryDistribution]);
  const growthData = useMemo(() => employeeGrowthData, [employeeGrowthData]);

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <SalaryBarChart yearlySalaryDistribution={salaryData} />
        <LeavePieChart
          leaveApproved={leaveApproved}
          leavePending={leavePending}
          leaveRejected={leaveRejected}
          leaveTotal={leaveTotal}
        />
      </div>
      <div>
        <EmployeeLineChart
          employeeGrowthData={growthData}
          selectedYear={selectedYear}
        />
      </div>
    </>
  );
});

export default DashboardChartsSection;
