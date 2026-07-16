"use client";
import logger from '@/utils/logger';

import { useAuth } from "@/context/AuthContext";
import { useAttendance } from "@/context/AttendanceContext";
import {
    FaUser,
    FaCalendarCheck,
    FaUmbrellaBeach,
    FaChartLine,
    FaFileAlt,
    FaClock,
    FaBriefcase,
    FaUsers,
    FaCheckCircle,
    FaTimesCircle,
} from "react-icons/fa";
import { useState, useEffect } from "react";
import axios from "@/utils/axios";
import { SERVER_BASE_URL } from "@/config/apiConfig";
import { AttendancePanel } from "@/components/attendance";
import { isFutureMonth } from "@/utils/dateUtils";
import KPICard from "@/components/dashboard/KPICard";
import UserAvatar from "@/components/ui/UserAvatar";
import dynamic from "next/dynamic";

const BirthdayWidget = dynamic(
    () => import("@/components/birthday").then((m) => ({ default: m.BirthdayWidget })),
    { ssr: false }
);

const BirthdayPopup = dynamic(
    () => import("@/components/birthday").then((m) => ({ default: m.BirthdayPopup })),
    { ssr: false }
);

export default function EmployeeDashboardClient() {
    const { user, loading: authLoading } = useAuth() || {};
    const [employee, setEmployee] = useState(null);
    const [loading, setLoading] = useState(true);
    const [dashboardData, setDashboardData] = useState(null);
    const [attendanceSummary, setAttendanceSummary] = useState(null);
    const [teamStats, setTeamStats] = useState(null);
    const [loadingDashboard, setLoadingDashboard] = useState(true);
    const [loadingAttendance, setLoadingAttendance] = useState(true);
    const [loadingTeamStats, setLoadingTeamStats] = useState(false);

    const { attendance: contextAttendance } = useAttendance();

    useEffect(() => {
        const fetchEmployeeData = async () => {
            const userId = user?._id || user?.id;
            if (!userId) { setLoading(false); return; }
            try {
                const res = await axios.get(`/employee/user/${userId}`);
                if (res.data.success && res.data.employee) setEmployee(res.data.employee);
            } catch (e) {
                // Ignore 404 errors for administrative users who don't have an employee profile
                if (e.response?.status !== 404) {
                    logger.error("Error fetching employee:", e);
                }
            } finally {
                setLoading(false);
            }
        };
        if (user) fetchEmployeeData();
    }, [user]);

    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

    const months = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];
    const years = [2024, 2025, 2026, 2027];

    useEffect(() => {
        const fetchDashboardData = async () => {
            if (!employee?._id) return;
            try {
                setLoadingDashboard(true);
                setLoadingAttendance(true);
                const [dashRes, attRes] = await Promise.all([
                    axios.get(`/employee/dashboard-summary/${employee._id}?month=${selectedMonth}&year=${selectedYear}`),
                    axios.get(`/attendance/summary/${employee._id}?month=${selectedMonth}&year=${selectedYear}`)
                ]);

                if (dashRes.data.success) setDashboardData(dashRes.data.data);
                if (attRes.data.success) setAttendanceSummary(attRes.data);
            } catch (e) {
                logger.error("Error fetching dashboard data:", e);
            } finally {
                setLoadingDashboard(false);
                setLoadingAttendance(false);
            }
        };

        const fetchTeamStats = async () => {
            if (!user?.hasReports) return;
            try {
                setLoadingTeamStats(true);
                const res = await axios.get(`/attendance/summary?month=${selectedMonth}&year=${selectedYear}`);
                if (res.data.success) {
                    setTeamStats(res.data.data);
                }
            } catch (e) {
                logger.error("Error fetching team stats:", e);
            } finally {
                setLoadingTeamStats(false);
            }
        };

        if (employee?._id) {
            fetchDashboardData();
            fetchTeamStats();
        }
    }, [employee?._id, selectedMonth, selectedYear, contextAttendance?.checkIn, contextAttendance?.checkOut, user?.hasReports]);

    if (authLoading || (user && loading)) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-[#F4F5F7]">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--color-primary)]"></div>
            </div>
        );
    }

    if (!user) {
        return null; //Layout or Middleware will handle redirect
    }

    return (
        <div className="min-h-screen bg-[#F4F5F7] p-6 md:p-8">
            <BirthdayPopup />
            <div className="max-w-7xl mx-auto space-y-6">

                {/* Profile Strip & Month Selector */}
                <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between">
                    <div className="bg-white flex-1 rounded-xl shadow-sm border border-gray-100 p-4 md:p-6">
                        <div className="flex items-center gap-4">
                            <div className="relative shrink-0 w-16 h-16">
                                <UserAvatar
                                    image={employee?.userId?.profileImage}
                                    name={user?.name}
                                    className="w-full h-full"
                                    ringClass="border-2 border-[var(--color-primary)] bg-white shadow-sm rounded-full"
                                />
                                <div className="absolute bottom-0 right-0 w-4 h-4 bg-green-400 border-2 border-white rounded-full z-10"></div>
                            </div>
                            <div className="flex-1">
                                <h2 className="text-lg font-bold text-[#212121] capitalize">{user?.name || ""}</h2>
                                <div className="flex flex-wrap items-center gap-2 mt-1 text-sm text-[#64748B]">
                                    <span className="font-medium">{employee?.designation || ""}</span>
                                    {employee?.department?.dep_name && (
                                        <>
                                            <span className="text-gray-300">•</span>
                                            <span>{employee.department.dep_name}</span>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Month Picker for Dashboard */}
                    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 md:p-6 flex items-center gap-3">
                        <div className="flex flex-col">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Select Period</span>
                            <div className="flex items-center gap-2">
                                <select
                                    value={selectedMonth}
                                    onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                                    className="bg-gray-50 border border-gray-100 rounded-lg text-sm font-bold text-[#212121] focus:ring-primary focus:border-primary cursor-pointer px-3 py-1.5"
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
                                <select
                                    value={selectedYear}
                                    onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                                    className="bg-gray-50 border border-gray-100 rounded-lg text-sm font-bold text-[#212121] focus:ring-primary focus:border-primary cursor-pointer px-3 py-1.5"
                                >
                                    {years.map(y => (
                                        <option key={y} value={y}>{y}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>
                </div>

                {/* KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
                    <KPICard
                        icon={<FaCalendarCheck className="text-2xl" />}
                        title="Attendance"
                        value={
                            loadingAttendance ? "..." : (
                                <div className="space-y-1 mt-2">
                                    <div className="flex items-center justify-between text-sm">
                                        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> Present Days</span>
                                        <span className="font-bold">{attendanceSummary?.present || 0}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-sm">
                                        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-500"></span> Late Marks</span>
                                        <span className="font-bold">{attendanceSummary?.late || 0}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-sm">
                                        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-rose-500"></span> Absent</span>
                                        <span className="font-bold">{attendanceSummary?.absent || 0}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-sm">
                                        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-sky-500"></span> Leave</span>
                                        <span className="font-bold">{attendanceSummary?.leave || 0}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-sm">
                                        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-action"></span> WFH</span>
                                        <span className="font-bold">{attendanceSummary?.wfh || 0}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-sm">
                                        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-red-500"></span> LOP</span>
                                        <span className="font-bold">{attendanceSummary?.lopDays || 0}</span>
                                    </div>
                                </div>
                            )
                        }
                        subtitle={loadingAttendance ? "This Month" : `Total: ${attendanceSummary?.totalWorkingDays || 0} / ${attendanceSummary?.monthTotalWorkingDays || 0} Days`}
                        color="emerald"
                        trend={dashboardData?.attendance?.trend || "+0%"}
                        href="/employee-dashboard/attendance"
                    />
                    <KPICard
                        icon={<FaCalendarCheck className="text-2xl" />}
                        title="Working Days"
                        value={(loadingDashboard || loadingAttendance) ? "..." : `${attendanceSummary?.workingDays ?? attendanceSummary?.workedDays ?? 0} / ${attendanceSummary?.monthTotalWorkingDays || 0}`}
                        subtitle="This Month Progress"
                        color="blue"
                        trend={`Updated ${months[selectedMonth - 1]}`}
                        href="/employee-dashboard/attendance"
                    />
                    <KPICard
                        icon={<FaBriefcase className="text-2xl" />}
                        title={null}
                        value={
                            loadingDashboard ? "..." : (
                                <div className="space-y-4">
                                    <h3 className="text-base font-semibold text-gray-800">
                                        Leave Balance
                                    </h3>

                                    <div className="flex items-baseline justify-between gap-2">
                                        <p className="text-sm text-gray-600 whitespace-nowrap">Sick Leave (SL)</p>
                                        <p className="text-lg font-semibold text-gray-900 whitespace-nowrap">
                                            {dashboardData?.leaveBalance?.sick?.remaining ?? 7} / {dashboardData?.leaveBalance?.sick?.total ?? 7}
                                        </p>
                                    </div>

                                    <div className="flex items-baseline justify-between gap-2">
                                        <p className="text-sm text-gray-600 whitespace-nowrap">Casual Leave (CL)</p>
                                        <p className="text-lg font-semibold text-gray-900 whitespace-nowrap">
                                            {dashboardData?.leaveBalance?.casual?.remaining ?? 2.5} / {dashboardData?.leaveBalance?.casual?.total ?? 2.5}
                                        </p>
                                    </div>

                                    <div className="flex items-baseline justify-between gap-2">
                                        <p className="text-sm text-gray-600 whitespace-nowrap">Earned Leave (EL)</p>
                                        <p className="text-lg font-semibold text-gray-900 whitespace-nowrap">
                                            {dashboardData?.leaveBalance?.earned?.remaining ?? 0} / {dashboardData?.leaveBalance?.earned?.total ?? 0}
                                        </p>
                                    </div>

                                    <div className="flex items-baseline justify-between gap-2 pt-2 border-t border-gray-100">
                                        <p className="text-sm font-medium text-gray-700 whitespace-nowrap">Total Remaining</p>
                                        <p className="text-lg font-bold text-primary whitespace-nowrap">
                                            {(() => {
                                                const lb = dashboardData?.leaveBalance;
                                                if (!lb) return 0;
                                                if (lb.total != null) return lb.total;
                                                return (lb.sick?.remaining ?? 0) + (lb.casual?.remaining ?? 0) + (lb.earned?.remaining ?? 0);
                                            })()}
                                        </p>
                                    </div>
                                </div>
                            )
                        }
                        color="purple"
                        trend="Yearly Summary"
                        href="/employee-dashboard/leaves"
                    />
                    <KPICard
                        icon={<FaChartLine className="text-2xl" />}
                        title="Performance"
                        value={loadingDashboard ? "..." : (dashboardData?.performance?.rating ? String(dashboardData.performance.rating) : "N/A")}
                        subtitle={dashboardData?.performance?.rating ? "Out of 5.0" : "Not Rated"}
                        color="amber"
                        trend={dashboardData?.performance?.status || "Pending"}
                        href="/employee-dashboard/performance"
                    />
                </div>

                {/* Today's Birthdays */}
                <BirthdayWidget />

                {/* Today's Attendance Panel */}
                <AttendancePanel />

                {/* Team Overview for Reporting Managers */}
                {user?.hasReports && (
                    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-lg font-bold text-[#212121] flex items-center gap-2">
                                <FaUsers className="text-primary" />
                                Team Overview ({months[selectedMonth - 1]})
                            </h2>
                            <a href="/employee-dashboard/team" className="text-sm font-bold text-primary hover:underline">
                                View Team List
                            </a>
                        </div>

                        {loadingTeamStats ? (
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                {[...Array(4)].map((_, i) => (
                                    <div key={i} className="h-24 bg-gray-50 animate-pulse rounded-xl"></div>
                                ))}
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                                <TeamStatCard icon={<FaCheckCircle className="text-emerald-500" />} label="Present" value={teamStats?.present ?? 0} />
                                <TeamStatCard icon={<FaTimesCircle className="text-rose-500" />} label="Absent" value={teamStats?.absent ?? 0} />
                                <TeamStatCard icon={<FaClock className="text-amber-500" />} label="Late" value={teamStats?.late ?? 0} />
                                <TeamStatCard icon={<FaUmbrellaBeach className="text-blue-500" />} label="Leave" value={teamStats?.leave ?? 0} />
                                <TeamStatCard icon={<FaUsers className="text-primary" />} label="Total Team" value={teamStats?.totalEmployees ?? 0} />
                            </div>
                        )}
                    </div>
                )}

                {/* Quick Actions */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                    <h2 className="text-lg font-bold text-[#212121] mb-4 flex items-center gap-2">
                        <FaClock className="text-primary" />
                        Quick Actions
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <ActionButton icon={<FaUmbrellaBeach />} label="Apply Leave" href="/employee-dashboard/leaves/add" />
                        <ActionButton icon={<FaFileAlt />} label="View Payslip" href="/employee-dashboard/payroll" />
                        <ActionButton icon={<FaCalendarCheck />} label="Check Attendance" href="/employee-dashboard/attendance" />
                        <ActionButton icon={<FaUser />} label="My Profile" href="/employee-dashboard/profile" />
                    </div>
                </div>

            </div>
        </div>
    );
}

function TeamStatCard({ icon, label, value }) {
    return (
        <div className="bg-gray-50 border border-gray-100 rounded-xl p-4 flex flex-col items-center justify-center text-center">
            <div className="text-lg mb-1">{icon}</div>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{label}</p>
            <p className="text-xl font-bold text-[#212121]">{value}</p>
        </div>
    );
}

function ActionButton({ icon, label, href }) {
    return (
        <a href={href} className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg border border-gray-200 hover:bg-primary/10 hover:border-primary transition-all duration-200 group">
            <div className="p-2 bg-white rounded-lg text-primary group-hover:bg-primary group-hover:text-white transition-all duration-200">
                {icon}
            </div>
            <span className="font-medium text-[#212121] group-hover:text-primary text-sm">{label}</span>
        </a>
    );
}


