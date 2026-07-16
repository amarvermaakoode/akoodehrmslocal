"use client";
import logger from '@/utils/logger';

import { useEffect, useState, useCallback, memo } from "react";
import axios from "@/utils/axios";
import { useAuth } from "@/context/AuthContext";
import { isFutureMonth } from "@/utils/dateUtils";
import { useNotification } from "@/context/NotificationContext";
import {
    FaUsers,
    FaBuilding,
    FaMoneyBillWave,
    FaCalendarCheck,
    FaUserShield,
    FaExclamationCircle,
    FaCheckCircle,
    FaHourglassHalf,
    FaTimesCircle,
    FaFileAlt,
    FaClock,
} from "react-icons/fa";
import dynamic from "next/dynamic";
import SummaryCard from "@/components/dashboard/SummaryCard";

const BirthdayWidget = dynamic(
    () => import("@/components/birthday").then((m) => ({ default: m.BirthdayWidget })),
    { ssr: false }
);

const BirthdayPopup = dynamic(
    () => import("@/components/birthday").then((m) => ({ default: m.BirthdayPopup })),
    { ssr: false }
);
import StatCard from "@/components/dashboard/StatCard";
import SkeletonCard from "@/components/dashboard/SkeletonCard";

const SalaryBarChart = dynamic(
    () => import("@/components/dashboard/DashboardCharts").then((m) => m.SalaryBarChart),
    { ssr: false }
);

const LeavePieChart = dynamic(
    () => import("@/components/dashboard/DashboardCharts").then((m) => m.LeavePieChart),
    { ssr: false }
);

const PerformanceMetrics = dynamic(
    () => import("@/components/dashboard/PerformanceMetrics"),
    { ssr: false }
);

// ── Main Component ─────────────────────────────────────
const SuperAdminSummary = () => {
    useAuth(); // ensure auth context is present
    const { refreshTrigger } = useNotification();
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Selector states
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

    const months = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];

    const years = [2024, 2025, 2026, 2027];

    const fetchStats = useCallback(async () => {
        try {
            const token = localStorage.getItem("token");
            const { data } = await axios.get(`/dashboard/stats?month=${selectedMonth}&year=${selectedYear}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (data.success) {
                setStats(data.data);
            }
        } catch (err) {
            setError("Failed to load dashboard statistics.");
            logger.error("SuperAdmin dashboard stats error:", err);
        } finally {
            setLoading(false);
        }
    }, [selectedMonth, selectedYear]);

    useEffect(() => {
        fetchStats();
    }, [fetchStats, refreshTrigger]);

    const now = new Date();

    const getGreeting = () => {
        const hour = now.getHours();
        if (hour < 12) return "Good Morning";
        if (hour < 18) return "Good Afternoon";
        return "Good Evening";
    };


    return (
        <div className="relative min-h-screen bg-gray-50 p-6 md:p-8">
        <BirthdayPopup />
            {/* Subtle grid pattern overlay */}
            <div
                className="absolute inset-0 opacity-[0.015] pointer-events-none"
                style={{
                    backgroundImage: 'linear-gradient(to right, #212121 1px, transparent 1px), linear-gradient(to bottom, #212121 1px, transparent 1px)',
                    backgroundSize: '40px 40px'
                }}
            ></div>

            <div className="relative z-10">
                {error && (
                    <div className="bg-white border-l-4 border-[#7E57C2] text-[#212121] px-5 py-3 rounded-lg mb-6 shadow-sm flex items-center gap-2">
                        <FaExclamationCircle className="text-red-500" />
                        <p className="font-medium text-sm">{error}</p>
                    </div>
                )}

                {/* Enhanced Header Section */}
                <div className="mb-8">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 mb-6">
                        <div className="space-y-2">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="w-1 h-6 bg-[#4A148C] rounded-full"></div>
                                <p className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">Super Admin Control</p>
                            </div>
                            <h1 className="text-3xl md:text-4xl font-bold text-[#212121] mb-2 tracking-tight">
                                {getGreeting()}, Super Admin!
                            </h1>
                            <p className="text-sm text-[#64748B] font-normal max-w-2xl leading-relaxed">
                                System-wide overview. Monitor organizational health, manage access, and track critical metrics across all departments.
                            </p>
                        </div>
                        <div className="flex items-center gap-4">
                            {/* Dashboard Month Selector - Positioned to the Right */}
                            <div className="flex items-center gap-2 bg-white p-2 rounded-xl shadow-sm border border-[#E5E7EB]">
                                <select
                                    value={selectedMonth}
                                    onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                                    className="bg-transparent border-none text-sm font-bold text-[#212121] focus:ring-0 cursor-pointer px-2"
                                >
                                    {months.map((m, i) => (
                                        <option 
                                            key={i + 1} 
                                            value={i + 1}
                                            disabled={isFutureMonth(i + 1, selectedYear)}
                                        >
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
                                    {years.map(y => (
                                        <option key={y} value={y}>{y}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main KPI Cards - matching HR style */}
                <div className="mb-8">
                    {loading ? (
                        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-3 gap-4">
                            {[...Array(6)].map((_, i) => <SkeletonCard key={i} />)}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            <SummaryCard
                                icon={<FaUserShield />}
                                text="Total HR Admins"
                                number={stats?.totalAdmins || 0}
                                bgColor="#4A148C"
                                href="/super-admin-dashboard/employees?role=hr"
                            />
                            <SummaryCard
                                icon={<FaUsers />}
                                text="Total Employees"
                                number={stats?.totalEmployees || 0}
                                bgColor="#7E57C2"
                                href="/super-admin-dashboard/employees"
                            />
                            <SummaryCard
                                icon={<FaBuilding />}
                                text="Departments"
                                number={stats?.totalDepartments || 0}
                                bgColor="#5E35B1"
                                href="/super-admin-dashboard/departments"
                            />
                            <SummaryCard
                                icon={<FaCalendarCheck />}
                                text="Today's Attendance"
                                number={stats?.attendanceToday || 0}
                                bgColor="#43A047"
                                href="/super-admin-dashboard/attendance"
                            />
                            <SummaryCard
                                icon={<FaHourglassHalf />}
                                text="Pending Leaves"
                                number={stats?.leavePending || 0}
                                bgColor="#FB8C00"
                                href="/super-admin-dashboard/leaves"
                            />
                            <SummaryCard
                                icon={<FaMoneyBillWave />}
                                text="Monthly Payroll"
                                number={stats?.selectedMonthSalary != null ? `₹${stats.selectedMonthSalary.toLocaleString("en-IN")}` : "₹0"}
                                bgColor="#1E88E5"
                                href={`/super-admin-dashboard/payroll?month=${selectedMonth}&year=${selectedYear}`}
                            />
                        </div>
                    )}
                </div>
                {/* Today's Birthdays */}
                <div className="mb-8">
                    <BirthdayWidget />
                </div>

                {/* Monthly Attendance Status */}
                <div className="mb-8">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-1 h-6 bg-[#4A148C] rounded-full"></div>
                        <div>
                            <h2 className="text-xl font-semibold text-[#212121] mb-1 tracking-tight">Monthly Attendance Overview</h2>
                            <p className="text-xs text-[#64748B] font-normal">Attendance summary for {months[selectedMonth - 1]} {selectedYear}</p>
                        </div>
                    </div>

                    {loading ? (
                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                            {[...Array(5)].map((_, i) => <SkeletonCard key={i} />)}
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                            <StatCard
                                icon={<FaCheckCircle />}
                                title="Present"
                                value={stats?.monthlyAttendance?.present ?? 0}
                                color="#7E57C2"
                                gradient="linear-gradient(135deg, #7E57C2, #5E35B1)"
                            />
                            <StatCard
                                icon={<FaTimesCircle />}
                                title="Absent"
                                value={stats?.monthlyAttendance?.absent ?? 0}
                                color="#7E57C2"
                                gradient="linear-gradient(135deg, #7E57C2, #5E35B1)"
                            />
                            <StatCard
                                icon={<FaClock />}
                                title="Late Marks"
                                value={stats?.monthlyAttendance?.late ?? 0}
                                color="#7E57C2"
                                gradient="linear-gradient(135deg, #7E57C2, #5E35B1)"
                            />
                            <StatCard
                                icon={<FaCalendarCheck />}
                                title="On Leave"
                                value={stats?.monthlyAttendance?.leave ?? 0}
                                color="#7E57C2"
                                gradient="linear-gradient(135deg, #7E57C2, #5E35B1)"
                            />
                            <StatCard
                                icon={<FaMoneyBillWave />}
                                title="LOP"
                                value={stats?.monthlyAttendance?.lopDays ?? 0}
                                color="#7E57C2"
                                gradient="linear-gradient(135deg, #7E57C2, #5E35B1)"
                            />
                        </div>
                    )}
                </div>

                {/* Secondary breakdown - matching HR style */}
                <div className="mb-8">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-1 h-5 bg-[#4A148C] rounded-full"></div>
                        <h2 className="text-lg font-semibold text-[#212121] tracking-tight">Leaves Quick Stats</h2>
                    </div>
                    {loading ? (
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                            {[...Array(4)].map((_, i) => (
                                <div key={i} className="bg-white rounded-xl shadow-sm animate-pulse p-4 border border-[#E5E7EB] h-28" />
                            ))}
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                            <StatCard
                                icon={<FaCheckCircle />}
                                title="Approved"
                                value={stats?.leaveApproved || 0}
                                color="#7E57C2"
                                gradient="linear-gradient(135deg, #7E57C2, #5E35B1)"
                            />
                            <StatCard
                                icon={<FaHourglassHalf />}
                                title="Pending"
                                value={stats?.leavePending || 0}
                                color="#7E57C2"
                                gradient="linear-gradient(135deg, #7E57C2, #5E35B1)"
                            />
                            <StatCard
                                icon={<FaTimesCircle />}
                                title="Rejected"
                                value={stats?.leaveRejected || 0}
                                color="#7E57C2"
                                gradient="linear-gradient(135deg, #7E57C2, #5E35B1)"
                            />
                            <StatCard
                                icon={<FaFileAlt />}
                                title="Total Events"
                                value={stats?.leaveApplied || 0}
                                color="#7E57C2"
                                gradient="linear-gradient(135deg, #7E57C2, #5E35B1)"
                            />
                        </div>
                    )}
                </div>

                {/* Analytics Charts Section */}
                <div className="mb-8">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-1 h-6 bg-[#4A148C] rounded-full"></div>
                        <div>
                            <h2 className="text-xl font-semibold text-[#212121] mb-1 tracking-tight">Analytics & Insights</h2>
                            <p className="text-xs text-[#64748B] font-normal">Visual representation of organizational data</p>
                        </div>
                    </div>

                    {loading ? (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                            <div className="bg-white rounded-xl shadow-sm animate-pulse p-5 border border-[#E5E7EB] h-[400px]"></div>
                            <div className="bg-white rounded-xl shadow-sm animate-pulse p-5 border border-[#E5E7EB] h-[400px]"></div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <SalaryBarChart yearlySalaryDistribution={stats?.yearlySalaryDistribution} />
                            <LeavePieChart
                                leaveApproved={stats?.leaveApproved}
                                leavePending={stats?.leavePending}
                                leaveRejected={stats?.leaveRejected}
                                leaveTotal={stats?.leaveApplied}
                            />
                        </div>
                    )}
                </div>

                {/* Performance Metrics Section */}
                {!loading && stats && (
                    <PerformanceMetrics stats={stats} />
                )}
            </div>
        </div>
    );
};

export default memo(SuperAdminSummary);


