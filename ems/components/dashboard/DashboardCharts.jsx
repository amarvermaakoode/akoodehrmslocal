"use client";

import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

// Bar Chart Component - Monthly Salary Distribution
export const SalaryBarChart = ({ yearlySalaryDistribution }) => {
  // Create visualization data based on yearly distribution
  const monthsArr = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
  ];

  const data = monthsArr.map((month, index) => {
    const monthIndex = index + 1;
    const foundData = yearlySalaryDistribution?.find(d => d.month === monthIndex);
    return {
      month,
      salary: foundData ? foundData.salary : 0
    };
  });

  return (
    <div className="group bg-white rounded-xl shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden border border-[#E5E7EB]">
      {/* Top accent bar - Lavender */}
      <div className="h-1 bg-[#D1C4E9]"></div>

      <div className="relative p-5">
        <div className="mb-5">
          <h3 className="text-lg font-semibold text-[#212121] mb-1 tracking-tight">Monthly Salary Distribution</h3>
          <p className="text-xs text-[#64748B] font-normal">Salary overview by month</p>
        </div>
        <ResponsiveContainer width="100%" height={350}>
          <BarChart data={data} margin={{ top: 20, right: 20, left: 10, bottom: 10 }}>
            <defs>
              <linearGradient id="salaryGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7E57C2" stopOpacity={0.9} />
                <stop offset="50%" stopColor="#7E57C2" stopOpacity={0.7} />
                <stop offset="100%" stopColor="#7E57C2" stopOpacity={0.5} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
            <XAxis
              dataKey="month"
              stroke="#94A3B8"
              tick={{ fill: '#212121', fontSize: 10, fontWeight: 500 }}
              axisLine={{ stroke: '#E5E7EB' }}
              interval={0}
            />
            <YAxis
              stroke="#94A3B8"
              tick={{ fill: '#64748B', fontSize: 11 }}
              axisLine={{ stroke: '#E5E7EB' }}
              tickFormatter={(value) => `₹${(value / 1000).toFixed(1)}k`}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #E5E7EB",
                borderRadius: "8px",
                color: "#212121",
                padding: "10px 14px",
                fontSize: "12px",
                fontWeight: 600,
                boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)",
              }}
              formatter={(value) => [`₹${value.toLocaleString()}`, "Salary"]}
              labelStyle={{ color: "#4A148C", fontWeight: 700, marginBottom: "4px" }}
              cursor={{ fill: '#F8FAFC' }}
            />
            <Bar
              dataKey="salary"
              fill="url(#salaryGradient)"
              radius={[8, 8, 0, 0]}
              name="Salary"
              barSize={30}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

// Pie/Donut Chart Component - Leave Status Breakdown
export const LeavePieChart = ({ leaveApproved, leavePending, leaveRejected, leaveTotal }) => {
  const rawData = [
    { name: "Approved", value: leaveApproved || 0, color: "#4A148C" },
    { name: "Pending",  value: leavePending  || 0, color: "#9C88D4" },
    { name: "Rejected", value: leaveRejected || 0, color: "#D32F2F" },
  ];
  const data = rawData.filter(item => item.value > 0);

  const COLORS = data.map(item => item.color);
  // Use backend-provided total when available; fall back to sum of visible slices
  const total = leaveTotal > 0 ? leaveTotal : data.reduce((sum, item) => sum + item.value, 0);

  const RADIAN = Math.PI / 180;
  const renderCustomLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, value }) => {
    if (total === 0) return null;
    const pct = (value / total) * 100;
    if (pct < 5) return null;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);
    return (
      <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={14} fontWeight={700}>
        {`${Math.round(pct)}%`}
      </text>
    );
  };

  return (
    <div className="group bg-white rounded-xl shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden border border-[#E5E7EB]">
      <div className="h-1 bg-[#D1C4E9]"></div>

      <div className="relative p-5">
        <div className="mb-5">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-lg font-semibold text-[#212121] mb-1 tracking-tight">Leave Status Breakdown</h3>
              <p className="text-xs text-[#64748B] font-normal">Distribution of leave requests</p>
            </div>
            {total > 0 && (
              <span className="text-xs font-semibold text-[#4A148C] bg-[#EDE7F6] px-2 py-1 rounded-md">
                Total: {total}
              </span>
            )}
          </div>
        </div>
        {total === 0 ? (
          <div className="flex items-center justify-center h-[350px] text-[#7A7A8C]">
            <p>No leave data available</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={350}>
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={renderCustomLabel}
                outerRadius={110}
                innerRadius={60}
                fill="#8884d8"
                dataKey="value"
                paddingAngle={4}
                isAnimationActive={false}
              >
                {data.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={COLORS[index % COLORS.length]}
                    stroke="#fff"
                    strokeWidth={3}
                  />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #E5E7EB",
                  borderRadius: "8px",
                  color: "#212121",
                  padding: "10px 14px",
                  fontSize: "12px",
                  fontWeight: 600,
                  boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)",
                }}
                formatter={(value, name) => {
                  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
                  return [`${value} (${pct}%)`, name];
                }}
              />
              <Legend
                verticalAlign="bottom"
                height={50}
                iconType="circle"
                formatter={(value) => <span style={{ color: '#212121', fontSize: '13px', fontWeight: 600 }}>{value}</span>}
                wrapperStyle={{ paddingTop: '20px' }}
              />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

// Line Chart Component - Employee Growth Trend
const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const EmployeeLineChart = ({ employeeGrowthData = [], selectedYear }) => {
  // Map real API data (array of {month: 1..12, employees: number}) to chart-friendly format
  // Build a lookup so months with no data show 0 but still appear in the chart
  const lookup = {};
  employeeGrowthData.forEach(d => { lookup[d.month] = d.employees; });

  // Only show months up to the current month-of-year when viewing current year,
  // otherwise show all 12 months
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1; // 1-based
  const maxMonth = selectedYear === currentYear ? currentMonth : 12;

  const data = MONTH_LABELS.map((label, i) => ({
    month: label,
    employees: lookup[i + 1] ?? (i + 1 <= maxMonth ? 0 : null),
  }));

  const maxEmployeesFound = Math.max(...data.map(d => d.employees), 0);
  const isDynamic = maxEmployeesFound > 100;

  const hasData = data.some(d => d.employees > 0);

  return (
    <div className="group bg-white rounded-xl shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden border border-[#E5E7EB]">
      {/* Top accent bar - Lavender */}
      <div className="h-1 bg-[#D1C4E9]"></div>

      <div className="relative p-5">
        <div className="mb-5">
          <h3 className="text-lg font-semibold text-[#212121] mb-1 tracking-tight">Employee Growth Trend</h3>
          <p className="text-xs text-[#64748B] font-normal">Cumulative employee headcount for {selectedYear}</p>
        </div>
        {!hasData ? (
          <div className="flex items-center justify-center h-[350px] text-[#7A7A8C]">
            <p>No employee data for {selectedYear}</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={350}>
            <LineChart data={data} margin={{ top: 20, right: 20, left: 10, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
              <XAxis
                dataKey="month"
                stroke="#94A3B8"
                tick={{ fill: '#212121', fontSize: 10, fontWeight: 500 }}
                axisLine={{ stroke: '#E5E7EB' }}
                interval={0}
              />
              <YAxis
                stroke="#94A3B8"
                tick={{ fill: '#64748B', fontSize: 11 }}
                axisLine={{ stroke: '#E5E7EB' }}
                allowDecimals={false}
                ticks={isDynamic ? undefined : [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]}
                domain={isDynamic ? [0, 'auto'] : [0, 100]}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "rgba(33, 33, 33, 0.95)",
                  border: "none",
                  borderRadius: "8px",
                  color: "#FFFFFF",
                  padding: "10px 14px",
                  fontSize: "12px",
                  fontWeight: 500,
                  boxShadow: "0 4px 12px rgba(33, 33, 33, 0.2)",
                }}
                formatter={(value) => [value, "Employees"]}
                labelStyle={{ color: "#D1C4E9", fontWeight: 600, marginBottom: "4px" }}
              />
              <Line
                type="monotone"
                dataKey="employees"
                stroke="#7E57C2"
                strokeWidth={2.5}
                dot={{ fill: "#7E57C2", r: 4, strokeWidth: 2, stroke: "#fff" }}
                activeDot={{ r: 7, fill: "#7E57C2", stroke: "#fff", strokeWidth: 2 }}
                name="Employees"
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};
