"use client";
import logger from '@/utils/logger';

import { useAuth } from "@/context/AuthContext";
import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import axios from "@/utils/axios";
import { FaCalendarAlt, FaSearch, FaFilter, FaUserCheck, FaUmbrellaBeach, FaUserTimes, FaClock, FaEdit } from "react-icons/fa";
import StatCard from "@/components/dashboard/StatCard";
import UserAvatar from "@/components/ui/UserAvatar";
import dynamic from "next/dynamic";
import { showError } from "@/utils/toast";
import { formatDate } from "@/utils/dateUtils";
import dayjs from "dayjs";
import { getStatusBadgeClasses, getStatusLabel, normalizeAttendanceStatus, STATUS } from "@/utils/attendanceStatusStyles";

const EditAttendanceModal = dynamic(
    () => import("@/components/attendance").then((mod) => mod.EditAttendanceModal),
    { ssr: false }
);

const LateReasonModal = dynamic(
    () => import("@/components/attendance/LateReasonModal"),
    { ssr: false }
);

export default function AttendanceClient() {
    const { user } = useAuth();
    const router = useRouter();

    // States for Monthly Summary
    const today = new Date();
    const [selectedMonth, setSelectedMonth] = useState(today.getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState(today.getFullYear());
    const [summary, setSummary] = useState({ present: 0, late: 0, absent: 0, leave: 0, wfh: 0 });
    const [summaryLoading, setSummaryLoading] = useState(true);

    // States for Daily Attendance
    const [selectedDate, setSelectedDate] = useState(today.toISOString().split("T")[0]);
    const [attendanceRecords, setAttendanceRecords] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [departmentFilter, setDepartmentFilter] = useState("all");
    const [departments, setDepartments] = useState([]);

    const [editingRecord, setEditingRecord] = useState(null);
    const [selectedLateRecord, setSelectedLateRecord] = useState(null);

    const months = [
        { value: 1, label: "January" }, { value: 2, label: "February" }, { value: 3, label: "March" },
        { value: 4, label: "April" }, { value: 5, label: "May" }, { value: 6, label: "June" },
        { value: 7, label: "July" }, { value: 8, label: "August" }, { value: 9, label: "September" },
        { value: 10, label: "October" }, { value: 11, label: "November" }, { value: 12, label: "December" },
    ];

    const currentYear = new Date().getFullYear();
    const years = [currentYear - 1, currentYear, currentYear + 1];

    useEffect(() => {
        const fetchDeps = async () => {
            try {
                const res = await axios.get("/department");
                if (res.data.success) setDepartments(res.data.departments || []);
            } catch (err) { logger.error(err); }
        }
        fetchDeps();
    }, []);

    useEffect(() => {
        const fetchSummary = async () => {
            try {
                setSummaryLoading(true);
                const response = await axios.get("/attendance/summary", {
                    params: { month: selectedMonth, year: selectedYear }
                });
                if (response.data.success) setSummary(response.data.data);
            } catch (error) { logger.error(error); }
            finally { setSummaryLoading(false); }
        };
        fetchSummary();
    }, [selectedMonth, selectedYear]);

    const fetchDaily = async () => {
        try {
            setLoading(true);
            const response = await axios.get(`/attendance/daily?date=${selectedDate}`);
            setAttendanceRecords(Array.isArray(response.data) ? response.data : []);
        } catch (error) { logger.error(error); }
        finally { setLoading(false); }
    };

    useEffect(() => { fetchDaily(); }, [selectedDate]);

    const filteredRecords = useMemo(() => {
        return attendanceRecords.filter(r => {
            const matchesSearch = !searchQuery ||
                r.employee?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                r.employee?.employeeId?.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesDept = departmentFilter === "all" || r.employee?.department?._id === departmentFilter;
            let matchesStatus = true;
            if (statusFilter !== "ALL") {
                const token = normalizeAttendanceStatus(r.resolvedStatus || r.status);
                if (statusFilter === "Present") matchesStatus = token === STATUS.PRESENT || token === STATUS.LATE;
                else if (statusFilter === "WFH") matchesStatus = token === STATUS.WFH;
                else if (statusFilter === "Leave") matchesStatus = token === STATUS.APPROVED_LEAVE || token === STATUS.LEAVE || token === STATUS.HALF_DAY;
                else if (statusFilter === "Absent") matchesStatus = token === STATUS.ABSENT || token === STATUS.LOP || token === STATUS.AUTO_ADJUSTED || token === STATUS.PENDING;
            }
            return matchesSearch && matchesDept && matchesStatus;
        });
    }, [attendanceRecords, searchQuery, statusFilter, departmentFilter]);

    const handleSave = async () => {
        // EditAttendanceModal now owns the preview→confirm→PUT flow and handles
        // its own error toasts. We just refresh the list on completion.
        fetchDaily();
        setEditingRecord(null);
    };

    const StatusBadgeRow = ({ status }) => {
        const classes = getStatusBadgeClasses(status);
        const label = getStatusLabel(status) || status || "--";
        return (
            <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${classes}`}>
                {label}
            </span>
        );
    };

    const LocationBadge = ({ location }) => {
        const l = location?.toLowerCase();
        if (!l || l === "--") return <span className="text-gray-400 font-bold">--</span>;

        let classes = "bg-gray-100 text-gray-600 border-gray-200";
        let label = "Outside";

        if (l === "office") {
            classes = "bg-green-50 text-green-700 border-green-100";
            label = "Office";
        } else if (l === "outside") {
            classes = "bg-accent/10 text-secondary border-accent/25";
            label = "Outside";
        }

        return (
            <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${classes}`}>
                {label}
            </span>
        );
    };

    return (
        <div className="p-6 md:p-8 space-y-8 bg-[#F4F5F7] min-h-screen">
            {/* Header */}
            <div className="flex items-center gap-3">
                <div className="w-1 h-8 bg-primary rounded-full"></div>
                <div>
                    <h1 className="text-2xl font-bold text-[#212121]">Attendance Overview</h1>
                    <p className="text-sm text-[#64748B]">Managing organization-wide attendance records</p>
                </div>
            </div>

            {/* Monthly Summary */}
            <section className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 relative overflow-hidden">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 border-b border-gray-100 pb-4">
                    <div>
                        <h2 className="text-lg font-bold text-[#1E293B] flex items-center gap-2">
                            Monthly Attendance Summary
                            <span className="text-xs font-medium px-2 py-0.5 bg-accent/10 text-action rounded-full">
                                {months.find(m => m.value === selectedMonth)?.label} {selectedYear}
                            </span>
                        </h2>
                        <p className="text-xs text-[#64748B] mt-1">Combined attendance metrics for all employees</p>
                    </div>
                    <div className="flex items-center gap-2 bg-gray-50 p-1 rounded-xl border border-gray-200">
                        <select value={selectedMonth} onChange={(e) => setSelectedMonth(parseInt(e.target.value))} className="bg-white border-none rounded-lg text-sm font-semibold px-3 py-1 cursor-pointer">
                            {months.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                        </select>
                        <select value={selectedYear} onChange={(e) => setSelectedYear(parseInt(e.target.value))} className="bg-white border-none rounded-lg text-sm font-semibold px-3 py-1 cursor-pointer">
                            {years.map(y => <option key={y} value={y}>{y}</option>)}
                        </select>
                    </div>
                </div>
                {summaryLoading ? (
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6 animate-pulse">
                        {[1, 2, 3, 4].map(i => <div key={i} className="h-28 bg-gray-50 rounded-xl"></div>)}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                        <StatCard
                            icon={<FaUserCheck />}
                            title="Total Attendance"
                            value={summary.present ?? 0}
                            color="#7E57C2"
                            gradient="linear-gradient(135deg, #7E57C2, #5E35B1)"
                            actionText="View"
                            onClick={() => router.push(`/attendance/details?status=present&month=${selectedMonth}&year=${selectedYear}`)}
                        />
                        <StatCard
                            icon={<FaClock />}
                            title="Total Late Entries"
                            value={summary.late ?? 0}
                            color="#7E57C2"
                            gradient="linear-gradient(135deg, #7E57C2, #5E35B1)"
                            actionText="View"
                            onClick={() => router.push(`/attendance/details?status=late&month=${selectedMonth}&year=${selectedYear}`)}
                        />
                        <StatCard
                            icon={<FaUmbrellaBeach />}
                            title="Total Leave Days"
                            value={summary.leave ?? 0}
                            color="#7E57C2"
                            gradient="linear-gradient(135deg, #7E57C2, #5E35B1)"
                            actionText="View"
                            onClick={() => router.push(`/hr-dashboard/leaves`)}
                        />
                        <StatCard
                            icon={<FaUserTimes />}
                            title="Total Absent Days"
                            value={summary.absent ?? 0}
                            color="#7E57C2"
                            gradient="linear-gradient(135deg, #7E57C2, #5E35B1)"
                            actionText="View"
                            onClick={() => router.push(`/attendance/details?status=absent&month=${selectedMonth}&year=${selectedYear}`)}
                        />
                    </div>
                )}
            </section>

            {/* Daily Attendance Section - REFINED STYLE */}
            <section className="space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div>
                        <h2 className="text-2xl font-semibold text-[#1E293B]">Daily Attendance</h2>
                        <p className="text-sm text-gray-400 mt-2">Real-time employee status for the selected date</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 md:ml-auto">
                        {/* DATE Input - Refined Style */}
                        <div className="relative group min-w-[180px]">
                            <div className="flex items-center justify-between w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 shadow-sm transition-all focus-within:ring-2 focus-within:ring-purple-600/10 focus-within:border-purple-600">
                                <span className="text-sm font-medium text-[#1E293B]">{formatDate(selectedDate)}</span>
                                <FaCalendarAlt className="text-gray-400 text-sm" />
                                <input
                                    type="date"
                                    value={selectedDate}
                                    onChange={(e) => setSelectedDate(e.target.value)}
                                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                                />
                            </div>
                        </div>

                        {/* DEPT Input - Refined Style */}
                        <div className="relative min-w-[200px]">
                            <div className="relative flex items-center bg-white border border-gray-200 rounded-xl px-4 py-2.5 shadow-sm transition-all focus-within:ring-2 focus-within:ring-purple-600/10 focus-within:border-purple-600">
                                <select
                                    value={departmentFilter}
                                    onChange={(e) => setDepartmentFilter(e.target.value)}
                                    className="w-full bg-transparent border-none text-sm font-medium text-[#1E293B] focus:ring-0 outline-none cursor-pointer pr-8 appearance-none"
                                >
                                    <option value="all">All Departments</option>
                                    {departments.map(d => <option key={d._id} value={d._id}>{d.dep_name}</option>)}
                                </select>
                                <div className="absolute right-4 pointer-events-none text-gray-400">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="mt-4 flex flex-col gap-4">
                    {/* Status Filters - Refined Pills */}
                    <div className="flex items-center gap-4">
                        <span className="text-sm font-medium text-gray-400 tracking-wide whitespace-nowrap">STATUS:</span>
                        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
                            {["ALL", "Present", "WFH", "Leave", "Absent"].map(f => (
                                <button
                                    key={f}
                                    onClick={() => setStatusFilter(f)}
                                    className={`px-6 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${statusFilter === f
                                            ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md border-none"
                                            : "bg-gray-100 text-gray-600 border border-gray-200 hover:bg-gray-200"
                                        }`}
                                >
                                    {f}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* TABLE - Redesigned matching Manager Dashboard */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200/60 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-gray-50/50 border-b border-gray-100">
                                <tr>
                                    {["Employee", "Dept", "Status", "Check-in", "Check-out", "Working Hours", "Location", "Actions"].map(h => (
                                        <th key={h} className="px-6 py-4 text-[11px] font-bold text-gray-400 uppercase tracking-widest">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50 font-medium text-sm">
                                {loading ? (
                                    <tr><td colSpan={8} className="px-6 py-20 text-center text-gray-400">Loading records...</td></tr>
                                ) : filteredRecords.length === 0 ? (
                                    <tr><td colSpan={8} className="px-6 py-24 text-center text-gray-400 whitespace-nowrap">No attendance records found</td></tr>
                                ) : (
                                    filteredRecords.map((r) => (
                                        <tr key={r._id} className="hover:bg-gray-50/80 transition-colors group">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <UserAvatar
                                                        image={r.employee?.userId?.profileImage || r.employee?.image}
                                                        name={r.employee?.name}
                                                        className="w-10 h-10"
                                                        ringClass="ring-2 ring-white shadow-md"
                                                    />
                                                    <div>
                                                        <div className="text-sm font-bold text-gray-900 leading-none">{r.employee?.name}</div>
                                                        <div className="text-[10px] font-bold text-gray-400 mt-1.5 uppercase tracking-wider">{r.employee?.employeeId}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="px-2 py-1 bg-gray-50 text-[#64748B] text-[10px] font-bold rounded uppercase tracking-wider border border-gray-100/50">
                                                    {r.employee?.department?.dep_name || "N/A"}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col items-start gap-1">
                                                    <StatusBadgeRow status={r.status} />
                                                    {normalizeAttendanceStatus(r.resolvedStatus || r.status) === STATUS.LATE && r.lateReason && (
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setSelectedLateRecord(r);
                                                            }}
                                                            className="text-[10px] font-bold text-gray-400 border border-gray-100 px-2 py-0.5 rounded hover:bg-gray-50 transition-all mt-1"
                                                        >
                                                            Reason
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 font-bold text-gray-600">
                                                {r.checkIn || "--"}
                                            </td>
                                            <td className="px-6 py-4 font-bold text-gray-600">
                                                {r.checkOut || "--"}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="inline-flex items-center gap-2 px-2 py-1 bg-gray-50 border border-gray-100 rounded-md text-[11px] font-bold text-gray-500">
                                                    <FaClock className="text-gray-300" /> {r.workingHours || "--"}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <LocationBadge location={r.location} />
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <button
                                                    onClick={() => setEditingRecord(r)}
                                                    className="p-2 text-gray-400 hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                                                    title="Edit Attendance"
                                                >
                                                    <FaEdit size={16} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </section>

            {editingRecord && (
                <EditAttendanceModal
                    record={editingRecord}
                    onClose={() => setEditingRecord(null)}
                    onSave={handleSave}
                />
            )}
            {selectedLateRecord && (
                <LateReasonModal
                    isOpen={!!selectedLateRecord}
                    onClose={() => setSelectedLateRecord(null)}
                    attendanceId={selectedLateRecord._id}
                    initialReason={selectedLateRecord.lateReason}
                    mode="view"
                    isEmployee={false}
                />
            )}
        </div>
    );
}


