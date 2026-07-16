"use client";

import { useState, useEffect, useCallback, memo, useMemo } from "react";
import axios from "@/utils/axios";
import { useSearchParams } from "next/navigation";
import { isFutureMonth } from "@/utils/dateUtils";
import SummaryCard from "@/components/dashboard/SummaryCard";
import StatCard from "@/components/dashboard/StatCard";
import SkeletonCard from "@/components/dashboard/SkeletonCard";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useNotification } from "@/context/NotificationContext";
import {
  FaBuilding,
  FaCheckCircle,
  FaFileAlt,
  FaHourglassHalf,
  FaMoneyBillAlt,
  FaTimesCircle,
  FaUser,
  FaClock,
  FaUsers,
  FaCalendarCheck,
  FaGift
} from "react-icons/fa";

// ─── Lazy-load heavy islands ───────────────────────────────────────────────
const AttendancePanel = dynamic(
  () => import("@/components/attendance").then((m) => ({ default: m.AttendancePanel })),
  { ssr: false }
);

const BirthdayWidget = dynamic(
  () => import("@/components/birthday").then((m) => ({ default: m.BirthdayWidget })),
  { ssr: false }
);

const BirthdayPopup = dynamic(
  () => import("@/components/birthday").then((m) => ({ default: m.BirthdayPopup })),
  { ssr: false }
);

const DashboardChartsSection = dynamic(
  () => import("./DashboardChartsSection"),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-xl shadow-sm animate-pulse p-5 border border-[#E5E7EB] h-[400px]">
            <div className="h-5 bg-[#E5E7EB] rounded w-40 mb-4"></div>
            <div className="h-full bg-[#E5E7EB] rounded"></div>
          </div>
          <div className="bg-white rounded-xl shadow-sm animate-pulse p-5 border border-[#E5E7EB] h-[400px]">
            <div className="h-5 bg-[#E5E7EB] rounded w-40 mb-4"></div>
            <div className="h-full bg-[#E5E7EB] rounded"></div>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow-sm animate-pulse p-5 border border-[#E5E7EB] h-[400px]">
          <div className="h-5 bg-[#E5E7EB] rounded w-40 mb-4"></div>
          <div className="h-full bg-[#E5E7EB] rounded"></div>
        </div>
      </div>
    ),
  }
);

// ─── Module-scope constants — never recreated ──────────────────────────────
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const YEARS = [2024, 2025, 2026, 2027];

const formatSalary = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 18) return "Good Afternoon";
  return "Good Evening";
};

const DEFAULT_STATS = {
  totalEmployees: 0,
  totalDepartments: 0,
  monthlySalary: 0,
  leaveApplied: 0,
  leaveApproved: 0,
  leavePending: 0,
  leaveRejected: 0,
  selectedMonthSalary: 0,
  yearlySalaryDistribution: [],
  employeeGrowthData: [],
};

const DEFAULT_PERSONAL = {
  sickLeave: 0,
  earnedLeave: 0,
  casualLeave: { total: 0, remaining: 0 },
};

// ─── Memoised sub-components ───────────────────────────────────────────────
const LeaveQuickStat = memo(function LeaveQuickStat({ icon, title, value, color, gradient }) {
  return (
    <StatCard icon={icon} title={title} value={value} color={color} gradient={gradient} />
  );
});

const PerformanceMetricCard = memo(function PerformanceMetricCard({ icon, label, badge, value, href }) {
  return (
    <Link
      href={href}
      className="group relative bg-gradient-to-br from-[#4A148C] via-[#7E57C2] to-[#5E35B1] rounded-xl p-5 text-white shadow-md hover:shadow-xl hover:-translate-y-1 hover:scale-[1.02] active:scale-[0.99] transition-all duration-300 overflow-hidden cursor-pointer focus:outline-none focus:ring-2 focus:ring-white/50 focus:ring-offset-2 focus:ring-offset-[#4A148C] block"
      aria-label={`Navigate to ${label}`}
    >
      <div className="absolute top-0 right-0 -mr-4 -mt-4 w-24 h-24 bg-white/10 rounded-full blur-2xl group-hover:bg-white/20 transition-all duration-500 pointer-events-none"></div>
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-3">
          <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
            {icon}
          </div>
          <span className="text-xs font-medium bg-white/20 px-2 py-1 rounded-md uppercase tracking-wide border border-white/10">{badge}</span>
        </div>
        <p className="text-xs opacity-90 mb-1.5 font-normal">{label}</p>
        <p className="text-2xl font-bold">{value}</p>
      </div>
      <div className="absolute bottom-2 right-2 opacity-10 group-hover:opacity-20 transition-opacity pointer-events-none">
        {icon}
      </div>
    </Link>
  );
});

// ─── Main component ────────────────────────────────────────────────────────
const AdminSummary = () => {
  const [stats, setStats] = useState(DEFAULT_STATS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { user } = useAuth();
  const router = useRouter();

  const [personalStats, setPersonalStats] = useState(DEFAULT_PERSONAL);

  const searchParams = useSearchParams();
  const paramMonth = searchParams.get("month");
  const paramYear = searchParams.get("year");

  const [selectedMonth, setSelectedMonth] = useState(
    paramMonth ? parseInt(paramMonth) : new Date().getMonth() + 1
  );
  const [selectedYear, setSelectedYear] = useState(
    paramYear ? parseInt(paramYear) : new Date().getFullYear()
  );

  // Sync state changes back to URL — debounced via replaceState (no re-render)
  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("month", selectedMonth.toString());
    params.set("year", selectedYear.toString());
    const newUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState({ ...window.history.state, as: newUrl, url: newUrl }, "", newUrl);
  }, [selectedMonth, selectedYear]); // eslint-disable-line react-hooks/exhaustive-deps

  // Main data fetch — single combined effect
  const fetchDashboardStats = useCallback(async (isInitial = false) => {
    try {
      if (!isInitial) {
        setLoading(true);
        setError(null);
      }

      // Parallelize primary dashboard stats and user profile fetch
      const [response, profileRes] = await Promise.all([
        axios.get(`/dashboard/stats?month=${selectedMonth}&year=${selectedYear}`),
        (user ? axios.get(`/employee/user/${user._id || user.id}`).catch(() => null) : Promise.resolve(null))
      ]);

      if (response.data.success) {
        setStats(response.data.data);
      } else {
        setError("Failed to fetch dashboard data");
      }

      // Fetch personal leave balance if profile was found
      if (profileRes?.data?.success) {
        try {
          const empId = profileRes.data.employee._id;
          const summaryRes = await axios.get(
            `/employee/dashboard-summary/${empId}?month=${selectedMonth}&year=${selectedYear}`
          );
          if (summaryRes.data.success) {
            const leaveBalance = summaryRes.data.data.leaveBalance;
            const casualLeave = leaveBalance.casual || { total: 0, remaining: 0 };
            setPersonalStats({
              sickLeave: leaveBalance.sick,
              earnedLeave: leaveBalance.earned,
              progress: leaveBalance.progress,
              casualLeave,
            });
          }
        } catch (err) {
          if (err.response?.status !== 404) {
            console.error("Personal Stats Error:", err);
          }
        }
      }
    } catch (error) {
      console.error("Dashboard stats error:", error);
      setError("Failed to load dashboard statistics");
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedYear, user]);

  // Real-time updates via centralized NotificationContext
  const { refreshTrigger } = useNotification();

  useEffect(() => {
    const initFetch = async () => {
      await fetchDashboardStats(true);
    };
    initFetch();
  }, [fetchDashboardStats, refreshTrigger]);

  // Memoise derived values
  const greeting = useMemo(() => getGreeting(), []);
  const formattedSalary = useMemo(
    () => formatSalary(stats.selectedMonthSalary || 0),
    [stats.selectedMonthSalary]
  );

  // Memoise chart data so DashboardChartsSection never re-renders unless data changes
  const chartData = useMemo(() => ({
    yearlySalaryDistribution: stats.yearlySalaryDistribution,
    leaveApproved: stats.leaveApproved,
    leavePending: stats.leavePending,
    leaveRejected: stats.leaveRejected,
    leaveTotal: stats.leaveApplied,
    employeeGrowthData: stats.employeeGrowthData || [],
    selectedYear,
  }), [
    stats.yearlySalaryDistribution,
    stats.leaveApproved,
    stats.leavePending,
    stats.leaveRejected,
    stats.leaveApplied,
    stats.employeeGrowthData,
    selectedYear,
  ]);

  const skeletonGrid4 = useMemo(() => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <SkeletonCard /><SkeletonCard /><SkeletonCard /><SkeletonCard />
    </div>
  ), []);

  return (
    <div className="relative min-h-screen overflow-hidden">
      <BirthdayPopup />
      <div className="absolute inset-0 bg-[#F4F5F7]"></div>
      <div
        className="absolute inset-0 opacity-[0.015]"
        style={{
          backgroundImage: "linear-gradient(to right, #212121 1px, transparent 1px), linear-gradient(to bottom, #212121 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      ></div>

      <div className="relative p-8 z-10">
        {error && (
          <div className="bg-white border-l-4 border-[#7E57C2] text-[#212121] px-5 py-3 rounded-lg mb-6 shadow-sm">
            <p className="font-medium text-sm">{error}</p>
          </div>
        )}

        {/* Header */}
        <div className="mb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 mb-6">
            <div className="space-y-2">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-1 h-6 bg-[#4A148C] rounded-full"></div>
                <p className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">Dashboard Overview</p>
              </div>
              <h1 className="text-3xl md:text-4xl font-bold text-[#212121] mb-2 tracking-tight">
                {greeting}, HR! 👋
              </h1>
              <p className="text-sm text-[#64748B] font-normal max-w-2xl leading-relaxed">
                Here&apos;s what&apos;s happening with your organization today. Monitor your team&apos;s performance and stay updated with real-time insights.
              </p>
            </div>
            <div className="flex flex-col md:flex-row items-center gap-4">
              <div className="flex items-center gap-2 bg-white p-2 rounded-xl shadow-sm border border-[#E5E7EB]">
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                  className="bg-transparent border-none text-sm font-bold text-[#212121] focus:ring-0 cursor-pointer px-2"
                >
                  {MONTHS.map((m, i) => (
                    <option key={i + 1} value={i + 1} disabled={isFutureMonth(i + 1, selectedYear)}>
                      {m}
                    </option>
                  ))}
                </select>
                <div className="h-4 w-px bg-gray-200"></div>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                  className="bg-transparent border-none text-sm font-bold text-[#212121] focus:ring-0 cursor-pointer px-2"
                >
                  {YEARS.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="mb-6">
          {loading ? skeletonGrid4 : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <SummaryCard icon={<FaUser />} text="Total Employees" number={stats.totalEmployees} bgColor="#7E57C2" />
              <SummaryCard icon={<FaBuilding />} text="Total Departments" number={stats.totalDepartments} bgColor="#7E57C2" />
              <Link
                href={`/hr-dashboard/payroll?month=${selectedMonth}&year=${selectedYear}`}
                className="block transition-all duration-300 hover:shadow-lg hover:-translate-y-1"
              >
                <SummaryCard icon={<FaMoneyBillAlt />} text="Monthly Salary" number={formattedSalary} bgColor="#7E57C2" />
              </Link>
              {/* Personal Leave Card */}
              <div className="bg-white rounded-xl shadow-sm border border-[#E5E7EB] overflow-hidden flex flex-col h-full group hover:shadow-md transition-all duration-300">
                <div className="h-1 bg-[#D1C4E9]" />
                <div className="p-5 flex flex-col h-full justify-between min-h-[120px]">
                  <div className="flex items-center justify-between mb-4">
                    <p
                      onClick={() => router.push("/hr-dashboard/my-time-request")}
                      className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest cursor-pointer hover:text-primary transition-colors"
                      title="View My Requests"
                    >
                      My Time Request
                    </p>
                    <div
                      onClick={() => router.push("/hr-dashboard/my-time-request")}
                      className="text-primary cursor-pointer p-1.5 bg-gray-50 rounded-lg hover:bg-primary/10 transition-all active:scale-95 shadow-sm"
                    >
                      <FaCalendarCheck className="text-base" />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center items-center">
                    <div className="flex flex-col items-center justify-center min-w-0">
                      <h2 className="text-lg font-semibold text-gray-900 whitespace-nowrap">
                        {personalStats.sickLeave?.remaining ?? 0}
                        <span className="text-sm text-gray-400 font-medium mx-1">/</span>
                        <span className="text-sm text-gray-500">{personalStats.sickLeave?.total ?? 0}</span>
                      </h2>
                      <p className="text-xs text-gray-500 mt-1 uppercase font-medium">SL</p>
                    </div>
                    <div className="flex flex-col items-center justify-center min-w-0 border-x border-gray-100 px-2">
                      <h2 className="text-lg font-semibold text-gray-900 whitespace-nowrap">
                        {personalStats.earnedLeave?.remaining ?? 0}
                        <span className="text-sm text-gray-400 font-medium mx-1">/</span>
                        <span className="text-sm text-gray-500">{personalStats.earnedLeave?.total ?? 0}</span>
                      </h2>
                      <p className="text-xs text-gray-500 mt-1 uppercase font-medium cursor-help" title="Earned Leave accrues every 20 working days.">EL</p>
                    </div>
                    <div className="flex flex-col items-center justify-center min-w-0">
                      <h2 className="text-lg font-semibold text-gray-900 whitespace-nowrap">
                        {personalStats.casualLeave?.remaining ?? 0}
                        <span className="text-sm text-gray-400 font-medium mx-1">/</span>
                        <span className="text-sm text-gray-500">{personalStats.casualLeave?.total ?? 0}</span>
                      </h2>
                      <p className="text-xs text-gray-500 mt-1 uppercase font-medium cursor-help" title="Casual Leave is credited quarterly.">CL</p>
                    </div>

                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Today's Birthdays */}
        <div className="mb-6">
          <BirthdayWidget />
        </div>

        {/* Attendance Panel — lazy-loaded */}
        <div className="mb-6">
          <AttendancePanel />
        </div>

        {/* Leave Quick Stats */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-1 h-5 bg-[#4A148C] rounded-full"></div>
            <h2 className="text-lg font-semibold text-[#212121] tracking-tight">Leaves Quick Stats</h2>
          </div>
          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-white rounded-xl shadow-sm animate-pulse p-4 border border-[#E5E7EB]">
                  <div className="h-9 w-9 bg-[#E5E7EB] rounded-lg mb-3"></div>
                  <div className="h-3 bg-[#E5E7EB] rounded w-14 mb-2"></div>
                  <div className="h-5 bg-[#E5E7EB] rounded w-10"></div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <LeaveQuickStat icon={<FaCheckCircle />} title="Approved" value={stats.leaveApproved} color="#7E57C2" gradient="linear-gradient(135deg, #7E57C2, #5E35B1)" />
              <LeaveQuickStat icon={<FaHourglassHalf />} title="Pending" value={stats.leavePending} color="#7E57C2" gradient="linear-gradient(135deg, #7E57C2, #5E35B1)" />
              <LeaveQuickStat icon={<FaTimesCircle />} title="Rejected" value={stats.leaveRejected} color="#7E57C2" gradient="linear-gradient(135deg, #7E57C2, #5E35B1)" />
              <LeaveQuickStat icon={<FaFileAlt />} title="Total Leaves" value={stats.leaveApplied} color="#7E57C2" gradient="linear-gradient(135deg, #7E57C2, #5E35B1)" />
            </div>
          )}
        </div>

        {/* Analytics Charts — lazy-loaded, only when data is ready */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-1 h-6 bg-[#4A148C] rounded-full"></div>
            <div>
              <h2 className="text-xl font-semibold text-[#212121] mb-1 tracking-tight">Analytics & Insights</h2>
              <p className="text-xs text-[#64748B] font-normal">Visual representation of your organizational data</p>
            </div>
          </div>
          {!loading && <DashboardChartsSection {...chartData} />}
          {loading && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white rounded-xl shadow-sm animate-pulse p-5 border border-[#E5E7EB] h-[400px]"><div className="h-5 bg-[#E5E7EB] rounded w-40 mb-4"></div><div className="h-full bg-[#E5E7EB] rounded"></div></div>
                <div className="bg-white rounded-xl shadow-sm animate-pulse p-5 border border-[#E5E7EB] h-[400px]"><div className="h-5 bg-[#E5E7EB] rounded w-40 mb-4"></div><div className="h-full bg-[#E5E7EB] rounded"></div></div>
              </div>
              <div className="bg-white rounded-xl shadow-sm animate-pulse p-5 border border-[#E5E7EB] h-[400px]"><div className="h-5 bg-[#E5E7EB] rounded w-40 mb-4"></div><div className="h-full bg-[#E5E7EB] rounded"></div></div>
            </div>
          )}
        </div>

        {/* Performance Metrics */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-1 h-6 bg-[#4A148C] rounded-full"></div>
            <h2 className="text-lg font-semibold text-[#212121] tracking-tight">Performance Metrics</h2>
          </div>
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-gradient-to-br from-[#4A148C] via-[#7E57C2] to-[#5E35B1] rounded-xl p-5 animate-pulse h-32">
                  <div className="h-10 w-10 bg-white/20 rounded-lg mb-3"></div>
                  <div className="h-3 bg-white/20 rounded w-20 mb-1.5"></div>
                  <div className="h-6 bg-white/20 rounded w-12"></div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <PerformanceMetricCard icon={<FaUsers className="text-lg" />} label="Team Members" badge="Active" value={stats.totalEmployees} href="/hr-dashboard/employees" />
              <PerformanceMetricCard icon={<FaCalendarCheck className="text-lg" />} label="Leaves Processed" badge="This Month" value={stats.leaveApplied} href="/hr-dashboard/leaves" />
              <PerformanceMetricCard icon={<FaClock className="text-lg" />} label="Awaiting Approval" badge="Pending" value={stats.leavePending} href="/hr-dashboard/leaves?status=pending" />
              <PerformanceMetricCard icon={<FaGift className="text-lg" />} label="Departments" badge="Today" value={stats.totalDepartments} href="/hr-dashboard/departments" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default memo(AdminSummary);
