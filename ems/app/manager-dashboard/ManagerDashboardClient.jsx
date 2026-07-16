"use client";
import logger from '@/utils/logger';

import { useAuth } from "@/context/AuthContext";
import { useEffect, useState, useRef } from "react";
import axios from "@/utils/axios";
import { SERVER_BASE_URL } from "@/config/apiConfig";
import { isFutureMonth, formatDate } from "@/utils/dateUtils";
import {
    FaUsers,
    FaClipboardList,
    FaExclamationCircle,
    FaChartLine,
    FaCheckCircle,
    FaTimesCircle,
    FaUserClock,
    FaHome,
    FaCalendarCheck,
    FaInfoCircle
} from "react-icons/fa";
import { useRouter } from "next/navigation";
import Link from "next/link";
import StatCard from "@/components/dashboard/StatCard";
import { AttendancePanel } from "@/components/attendance";
import { showSuccess, showError } from "@/utils/toast";
import UserAvatar from "@/components/ui/UserAvatar";
import { useNotification } from "@/context/NotificationContext";
import dynamic from "next/dynamic";

const BirthdayWidget = dynamic(
    () => import("@/components/birthday").then((m) => ({ default: m.BirthdayWidget })),
    { ssr: false }
);

const BirthdayPopup = dynamic(
    () => import("@/components/birthday").then((m) => ({ default: m.BirthdayPopup })),
    { ssr: false }
);

export default function ManagerDashboardClient() {
    const { user } = useAuth();
    const { refreshTrigger } = useNotification();
    const router = useRouter();
    const [stats, setStats] = useState({
        teamMembers: 0,
        pendingRequests: 0,
        actionRequired: 0,
    });
    const [pendingRequests, setPendingRequests] = useState([]);
    const [todayStatus, setTodayStatus] = useState({
        present: 0,
        wfh: 0,
        leave: 0
    });
    const [monthlyStats, setMonthlyStats] = useState({
        present: 0,
        absent: 0,
        late: 0,
        leave: 0,
        wfh: 0
    });
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [personalStats, setPersonalStats] = useState({
        sickLeave: 0,
        earnedLeave: 0,
        casualLeave: { total: 0, remaining: 0 }
    });


    const months = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];

    const [loading, setLoading] = useState(true);
    const actionRequiredRef = useRef(null);

    useEffect(() => {
        if (user) {
            fetchDashboardData();
        }
    }, [user, selectedMonth, selectedYear, refreshTrigger]);

    const fetchDashboardData = async () => {
        try {
            setLoading(true);
            const token = localStorage.getItem("token");
            const headers = { Authorization: `Bearer ${token}` };

            const [empRes, leaveRes, todayRes, monthlyRes] = await Promise.all([
                axios.get(`/employee/manager/${user.id}`, { headers }),
                axios.get(`/leave/manager/${user.id}`, { headers }),
                axios.get(`/manager/today-status`, { headers }),
                axios.get(`/attendance/summary/organization?month=${selectedMonth}&year=${selectedYear}&managerId=${user.id}`, { headers }),
            ]);

            if (empRes.data.success && leaveRes.data.success) {
                const team = empRes.data.employees || [];
                const leaves = leaveRes.data.leaves || [];

                // Filter for requests that actually require manager action:
                // 1. Overall status is "pending"
                // 2. managerStatus is "pending" (this manager hasn't acted yet)
                const pending = leaves.filter(l =>
                    l.status?.toLowerCase() === "pending" &&
                    l.managerStatus === "pending"
                );

                setStats(prev => ({
                    ...prev,
                    teamMembers: team.length,
                    pendingRequests: pending.length,
                    actionRequired: pending.length,
                }));

                setPendingRequests(pending.slice(0, 5));
            }

            // Fetch manager's personal leave balances
            try {
                const profileRes = await axios.get(`/employee/user/${user.id}`, { headers });
                if (profileRes.data.success) {
                    const empId = profileRes.data.employee._id;
                    const summaryRes = await axios.get(`/employee/dashboard-summary/${empId}?month=${selectedMonth}&year=${selectedYear}`, { headers });
                    if (summaryRes.data.success) {
                        setPersonalStats({
                            sickLeave: summaryRes.data.data.leaveBalance.sick,
                            earnedLeave: summaryRes.data.data.leaveBalance.earned,
                            progress: summaryRes.data.data.leaveBalance.progress,
                            casualLeave: summaryRes.data.data.leaveBalance.casual
                        });
                    }
                }
            } catch (err) {
                // Ignore 404 errors as some managers may not have an employee profile
                if (err.response?.status !== 404) {
                    logger.error("Personal Stats Error:", err);
                }
            }

            if (todayRes.data.success) {
                setTodayStatus({
                    present: todayRes.data.present,
                    wfh: todayRes.data.wfh,
                    leave: todayRes.data.leave
                });
            }

            if (monthlyRes.data.success) {
                setMonthlyStats(monthlyRes.data.data);
            }
        } catch (error) {
            logger.error("Dashboard Data Fetch Error:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleAction = async (id, status) => {
        try {
            const token = localStorage.getItem("token");
            const res = await axios.put(
                `/leave/manager/${id}`,
                { status },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            if (res.data.success) {
                showSuccess(res.data.message || `Request ${status.toLowerCase()} successfully`);
                fetchDashboardData();
            } else {
                showError(res.data.message || "Failed to process action");
            }
        } catch (error) {
            logger.error("Action error:", error);
            const errorMsg = error.response?.data?.message || "An error occurred while processing the action";
            showError(errorMsg);
            // Refresh data even on error to ensure UI is in sync with server state
            fetchDashboardData();
        }
    };

    const scrollToActions = () => {
        actionRequiredRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    return (
        <div className="relative min-h-screen bg-[#F4F5F7]">
            <BirthdayPopup />
            <div
                className="absolute inset-0 opacity-[0.015] pointer-events-none"
                style={{
                    backgroundImage: 'linear-gradient(to right, #212121 1px, transparent 1px), linear-gradient(to bottom, #212121 1px, transparent 1px)',
                    backgroundSize: '40px 40px'
                }}
            ></div>

            <div className="relative p-8 z-10 max-w-7xl mx-auto">
                {/* Header Section */}
                <div className="mb-8 relative">
                    <div className="flex justify-between items-start">
                        <div>
                            <div className="flex items-center gap-3 mb-2">
                                <div className="w-1 h-6 bg-primary rounded-full"></div>
                                <p className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">Operational Overview</p>
                            </div>
                            <h1 className="text-3xl font-bold text-[#212121] tracking-tight">
                                Manager Dashboard
                            </h1>
                            <p className="text-sm text-[#64748B] font-normal mt-1 leading-relaxed">
                                Monitoring team efficiency and processing urgent approvals.
                            </p>
                        </div>

                        <div className="flex items-center gap-6">
                            <div className="text-right hidden md:block">
                                <p className="text-sm font-semibold text-[#212121]">{new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                                <p className="text-[10px] text-[#94A3B8] font-medium tracking-wide flex items-center justify-end gap-1.5 grayscale opacity-70">
                                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                                    System Status: Online
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                    <div className="flex items-center gap-3">
                        <div className="w-1 h-6 bg-primary rounded-full"></div>
                        <div>
                            <h2 className="text-xl font-bold text-[#212121]">Monthly Summary</h2>
                            <p className="text-xs text-[#64748B]">Combined attendance metrics for all employees</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-xl shadow-sm border border-gray-100 self-start md:self-auto">
                        <select
                            value={selectedMonth}
                            onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                            className="bg-transparent text-sm font-bold text-[#212121] outline-none cursor-pointer"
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
                            className="bg-transparent text-sm font-bold text-[#212121] outline-none cursor-pointer"
                        >
                            {[2024, 2025, 2026].map(y => (
                                <option key={y} value={y}>{y}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* KPI Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-10">
                    <StatCard
                        icon={<FaUsers />}
                        title="Team Members"
                        value={stats.teamMembers}
                        color="#2563EB"
                        hoverColor="linear-gradient(135deg, rgb(126, 87, 194), rgb(94, 53, 177))"
                        gradient="linear-gradient(135deg, #3B82F6, #2563EB)"
                        statusText={stats.teamMembers === 1 ? "1 direct report" : `${stats.teamMembers} direct reports`}
                    />
                    <StatCard
                        icon={<FaClipboardList />}
                        title="Pending Requests"
                        value={stats.pendingRequests > 0 ? stats.pendingRequests : "All Caught Up"}
                        color="#F59E0B"
                        hoverColor="linear-gradient(135deg, rgb(126, 87, 194), rgb(94, 53, 177))"
                        gradient="linear-gradient(135deg, #F59E0B, #D97706)"
                        onClick={() => router.push('/manager-dashboard/time-requests?status=Pending')}
                        statusText={stats.pendingRequests > 0 ? "Requires review" : "No pending approvals"}
                    />

                    {/* New My Time Request Card */}
                    <div
                        className="bg-white rounded-xl shadow-sm border border-[#E5E7EB] overflow-hidden flex flex-col h-[140px] group hover:shadow-lg transition-all duration-300 cursor-pointer"
                        onMouseEnter={(e) => e.currentTarget.style.borderColor = "#7E57C2"}
                        onMouseLeave={(e) => e.currentTarget.style.borderColor = "#E5E7EB"}
                        onClick={() => router.push('/manager-dashboard/my-time-requests')}
                    >
                        <div className="h-1 relative overflow-hidden transition-all duration-300 group-hover:h-1.5 bg-purple-50">
                            <div className="absolute inset-0 w-full h-full transition-transform duration-500 transform -translate-x-full group-hover:translate-x-0" style={{ background: "linear-gradient(135deg, rgb(126, 87, 194), rgb(94, 53, 177))" }} />
                        </div>
                        <div className="p-5 flex flex-col h-full justify-between">
                            <div className="flex items-center justify-between mb-4">
                                <p
                                    className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest group-hover:text-[#4c4e81] transition-colors"
                                    title="View My Requests"
                                >
                                    My Time Request
                                </p>
                                <div
                                    className="text-action p-1.5 bg-gray-50 rounded-lg group-hover:bg-accent/10 transition-all active:scale-95 shadow-sm"
                                    title="View My Requests"
                                >
                                    <FaCalendarCheck className="text-base" />
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2 text-center items-center">
                                {/* Sick Leave */}
                                <div className="flex flex-col items-center justify-center min-w-0 overflow-hidden">
                                    <h2 className="text-xl font-semibold text-gray-900 truncate w-full">
                                        {personalStats.sickLeave?.remaining ?? 0}
                                        <span className="text-sm text-gray-400 font-medium mx-1">/</span>
                                        <span className="text-sm text-gray-500">{personalStats.sickLeave?.total ?? 0}</span>
                                    </h2>
                                    <p className="text-xs text-gray-500 mt-1 uppercase font-medium">SL</p>
                                </div>

                                {/* Earned Leave */}
                                <div className="flex flex-col items-center justify-center min-w-0 overflow-hidden border-x border-gray-100 px-2">
                                    <h2 className="text-xl font-semibold text-gray-900 truncate w-full">
                                        {personalStats.earnedLeave?.remaining ?? 0}
                                        <span className="text-sm text-gray-400 font-medium mx-1">/</span>
                                        <span className="text-sm text-gray-500">{personalStats.earnedLeave?.total ?? 0}</span>
                                    </h2>
                                    <p
                                        className="text-xs text-gray-500 mt-1 uppercase font-medium cursor-help"
                                        title="Earned Leave is accrued after every 20 working days. Leave and absences do not count toward this total."
                                    >
                                        EL
                                    </p>
                                </div>

                                {/* Casual Leave */}
                                <div className="flex flex-col items-center justify-center min-w-0 overflow-hidden">
                                    <h2 className="text-xl font-semibold text-gray-900 truncate w-full">
                                        {personalStats.casualLeave?.remaining ?? 0}
                                        <span className="text-sm text-gray-400 font-medium mx-1">/</span>
                                        <span className="text-sm text-gray-500">{personalStats.casualLeave?.total ?? 0}</span>
                                    </h2>
                                    <p
                                        className="text-xs text-gray-500 mt-1 uppercase font-medium cursor-help"
                                        title="Casual Leave is credited quarterly (2.5 days every 3 months) based on your joining date and expires at year-end."
                                    >
                                        CL
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Team Monthly Attendance Section */}
                <div className="mb-10">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        <StatCard
                            icon={<FaCheckCircle />}
                            title="Total Attendance"
                            value={monthlyStats.present ?? 0}
                            color="#7E57C2"
                            gradient="linear-gradient(135deg, #7E57C2, #5E35B1)"
                        />
                        <StatCard
                            icon={<FaTimesCircle />}
                            title="Total Absent Days"
                            value={monthlyStats.absent ?? 0}
                            color="#7E57C2"
                            gradient="linear-gradient(135deg, #7E57C2, #5E35B1)"
                        />
                        <StatCard
                            icon={<FaUserClock />}
                            title="Total Late Entries"
                            value={monthlyStats.late ?? 0}
                            color="#7E57C2"
                            gradient="linear-gradient(135deg, #7E57C2, #5E35B1)"
                        />
                        <StatCard
                            icon={<FaCalendarCheck />}
                            title="Total Leave Days"
                            value={monthlyStats.leave ?? 0}
                            color="#7E57C2"
                            gradient="linear-gradient(135deg, #7E57C2, #5E35B1)"
                        />
                    </div>
                </div>

                {/* Today's Birthdays */}
                <div className="mb-10">
                    <BirthdayWidget />
                </div>

                {/* Today's Attendance Panel */}
                <div className="mb-10">
                    <AttendancePanel />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
                    {/* Action Required Section */}
                    <div className="lg:col-span-2 flex" ref={actionRequiredRef}>
                        <div className="bg-white rounded-xl shadow-sm border border-[#E5E7EB] w-full flex flex-col h-full overflow-hidden">
                            <div className="p-6 border-b border-[#E5E7EB] flex items-center justify-between bg-white shrink-0">
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center text-red-600">
                                        <FaExclamationCircle />
                                    </div>
                                    <h2 className="text-lg font-bold text-[#212121]">Action Required</h2>
                                </div>
                                {stats.actionRequired > 0 && (
                                    <span className="bg-red-100 text-red-700 px-3 py-1 rounded-full text-xs font-bold">
                                        {stats.actionRequired} Pending
                                    </span>
                                )}
                            </div>

                            <div className="flex-1 flex flex-col overflow-hidden">
                                {pendingRequests.length > 0 ? (
                                    <div className="flex-1 overflow-y-auto divide-y divide-[#E5E7EB]">
                                        {pendingRequests.map((req) => (
                                            <div key={req._id} className="p-6 hover:bg-gray-50 transition-colors flex items-center justify-between">
                                                <div className="flex items-center gap-4">
                                                    <UserAvatar
                                                        image={req.employeeId?.userId?.profileImage}
                                                        name={req.employeeId?.userId?.name}
                                                        className="w-10 h-10"
                                                    />
                                                    <div>
                                                        <p className="text-sm font-bold text-[#212121]">{req.employeeId?.userId?.name}</p>
                                                        <p className="text-xs text-[#64748B]">{req.leaveType} • {formatDate(req.startDate)}</p>
                                                    </div>
                                                </div>
                                                {(() => {
                                                    const isFinalizedByHR = req.hrStatus === "approved" || req.hrStatus === "rejected" || req.isFinalized;

                                                    if (isFinalizedByHR) {
                                                        return (
                                                            <div className="flex flex-col items-end gap-1 shrink-0">
                                                                <div className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${req.hrStatus === "approved" ? "bg-emerald-50 text-emerald-600 border border-emerald-100" : "bg-rose-50 text-rose-600 border border-rose-100"}`}>
                                                                    Final {req.hrStatus === "approved" ? "Approved" : "Rejected"} by HR
                                                                </div>
                                                                <span className="text-[10px] text-slate-400 font-medium italic">No Action Required</span>
                                                            </div>
                                                        );
                                                    }

                                                    return (
                                                        <div className="flex gap-2">
                                                            <button
                                                                onClick={() => handleAction(req._id, "Approved")}
                                                                className="p-2 bg-green-50 text-green-600 rounded-lg hover:bg-green-100 transition-all active:scale-95"
                                                                title="Approve"
                                                            >
                                                                <FaCheckCircle />
                                                            </button>
                                                            <button
                                                                onClick={() => handleAction(req._id, "Rejected")}
                                                                className="p-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-all active:scale-95"
                                                                title="Reject"
                                                            >
                                                                <FaTimesCircle />
                                                            </button>
                                                        </div>
                                                    );
                                                })()}

                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex-1 flex flex-col items-center justify-center p-16 text-center">
                                        <div className="w-20 h-20 bg-green-50 rounded-full flex items-center justify-center mb-6 border border-green-100 shadow-inner">
                                            <FaCheckCircle className="text-green-500 text-3xl animate-bounce" />
                                        </div>
                                        <h3 className="text-lg font-bold text-[#212121] mb-1">No pending actions</h3>
                                        <p className="text-[#64748B] text-sm">You're all caught up with your team's requests.</p>
                                    </div>
                                )}
                                {stats.pendingRequests > 5 && (
                                    <div className="p-4 bg-gray-50 text-center border-t border-[#E5E7EB] shrink-0">
                                        <Link href="/manager-dashboard/time-requests" className="text-sm font-bold text-primary hover:underline">
                                            View all {stats.pendingRequests} requests
                                        </Link>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Today's Team Status Section */}
                    <div className="flex">
                        <div className="bg-white rounded-xl shadow-sm border border-[#E5E7EB] w-full flex flex-col h-full overflow-hidden">
                            <div className="p-6 border-b border-[#E5E7EB] bg-white shrink-0">
                                <h2 className="text-lg font-bold text-[#212121]">Today's Status</h2>
                                <p className="text-[10px] text-[#94A3B8] font-normal flex items-center gap-1.5 mt-1.5">
                                    <FaInfoCircle className="text-[12px]" />
                                    Based on attendance marked so far
                                </p>
                            </div>
                            <div className="px-6 py-8 space-y-6 flex-1 flex flex-col justify-center">
                                <Link href="/manager-dashboard/attendance" className="flex items-center justify-between p-2 -mx-2 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer group">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-green-600 group-hover:bg-green-100 transition-colors">
                                            <FaCalendarCheck />
                                        </div>
                                        <span className="text-sm font-medium text-[#64748B] group-hover:text-[#212121] transition-colors">Present</span>
                                    </div>
                                    <span className="text-lg font-bold text-[#212121] mr-2">{todayStatus.present}</span>
                                </Link>
                                <Link href="/manager-dashboard/attendance" className="flex items-center justify-between p-2 -mx-2 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer group">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center text-action group-hover:bg-accent/20 transition-colors">
                                            <FaHome />
                                        </div>
                                        <span className="text-sm font-medium text-[#64748B] group-hover:text-[#212121] transition-colors">WFH</span>
                                    </div>
                                    <span className="text-lg font-bold text-[#212121] mr-2">{todayStatus.wfh}</span>
                                </Link>
                                <Link href="/manager-dashboard/attendance" className="flex items-center justify-between p-2 -mx-2 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer group">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-orange-600 group-hover:bg-orange-100 transition-colors">
                                            <FaUserClock />
                                        </div>
                                        <span className="text-sm font-medium text-[#64748B] group-hover:text-[#212121] transition-colors">Leave</span>
                                    </div>
                                    <span className="text-lg font-bold text-[#212121] mr-2">{todayStatus.leave}</span>
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}


