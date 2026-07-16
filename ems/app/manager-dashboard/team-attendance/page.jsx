"use client";
import logger from '@/utils/logger';

import { useAuth } from "@/context/AuthContext";
import { useEffect, useState, useMemo } from "react";
import axios from "@/utils/axios";
import { FaCalendarAlt, FaSearch, FaFilter, FaUserCheck, FaUmbrellaBeach, FaUserTimes, FaClock, FaChevronLeft, FaChevronRight } from "react-icons/fa";
import StatCard from "@/components/dashboard/StatCard";
import dynamic from "next/dynamic";
import { formatDate } from "@/utils/dateUtils";
import UserAvatar from "@/components/ui/UserAvatar";
import { getStatusBadgeClasses, getStatusLabel, normalizeAttendanceStatus, STATUS } from "@/utils/attendanceStatusStyles";

const LateReasonModal = dynamic(() => import("@/components/attendance/LateReasonModal"), { ssr: false });

export default function TeamAttendancePage() {
    const { user } = useAuth();

    // States for Monthly Summary
    const today = new Date();
    const [selectedMonth, setSelectedMonth] = useState(today.getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState(today.getFullYear());
    const [summary, setSummary] = useState({
        present: 0,
        late: 0,
        absent: 0,
        leave: 0,
        wfh: 0,
    });
    const [summaryLoading, setSummaryLoading] = useState(true);

    // States for Daily Attendance
    const [selectedDate, setSelectedDate] = useState(today.toISOString().split("T")[0]);
    const [attendanceRecords, setAttendanceRecords] = useState([]);
    const [loading, setLoading] = useState(true);

    // Shared states
    const [teamEmployees, setTeamEmployees] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [selectedLateRecord, setSelectedLateRecord] = useState(null);

    const months = [
        { value: 1, label: "January" }, { value: 2, label: "February" }, { value: 3, label: "March" },
        { value: 4, label: "April" }, { value: 5, label: "May" }, { value: 6, label: "June" },
        { value: 7, label: "July" }, { value: 8, label: "August" }, { value: 9, label: "September" },
        { value: 10, label: "October" }, { value: 11, label: "November" }, { value: 12, label: "December" },
    ];

    const years = useMemo(() => {
        const current = new Date().getFullYear();
        return [current - 1, current, current + 1];
    }, []);

    // Fetch team employees once
    useEffect(() => {
        const fetchTeamEmployees = async () => {
            if (!user) return;
            try {
                const response = await axios.get(`/employee/manager/${user.id}`);
                if (response.data.success) {
                    setTeamEmployees(response.data.employees || []);
                }
            } catch (error) {
                logger.error("Error fetching team employees:", error);
            }
        };
        fetchTeamEmployees();
    }, [user]);

    // Fetch Monthly Summary
    useEffect(() => {
        const fetchSummary = async () => {
            if (!user) return;
            try {
                setSummaryLoading(true);
                const response = await axios.get("/attendance/summary", {
                    params: { month: selectedMonth, year: selectedYear }
                });
                if (response.data.success) {
                    setSummary(response.data.data);
                }
            } catch (error) {
                logger.error("Error fetching summary:", error);
            } finally {
                setSummaryLoading(false);
            }
        };
        fetchSummary();
    }, [selectedMonth, selectedYear, user]);

    // Fetch Daily Attendance
    useEffect(() => {
        const fetchDaily = async () => {
            if (!user) return;
            try {
                setLoading(true);
                const response = await axios.get(`/attendance/daily?date=${selectedDate}`);
                setAttendanceRecords(Array.isArray(response.data) ? response.data : []);
            } catch (error) {
                logger.error("Error fetching daily attendance:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchDaily();
    }, [selectedDate, user]);

    // Filter logic for the table
    const filteredRecords = useMemo(() => {
        let records = [...attendanceRecords];

        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            records = records.filter(r =>
                r.employee?.name?.toLowerCase().includes(q) ||
                r.employee?.employeeId?.toLowerCase().includes(q)
            );
        }

        if (statusFilter !== "ALL") {
            records = records.filter(r => {
                const s = r.status?.toLowerCase();
                if (statusFilter === "Present") return s === "present" || s === "late";
                if (statusFilter === "WFH") return s === "wfh";
                if (statusFilter === "Leave") return ["on leave", "leave", "half day", "half_day"].includes(s);
                if (statusFilter === "Absent") return s === "absent" || s === "not checked in";
                return true;
            });
        }

        return records;
    }, [attendanceRecords, searchQuery, statusFilter]);

    const StatusBadge = ({ status }) => {
        const classes = getStatusBadgeClasses(status);
        const label = getStatusLabel(status) || status;
        return (
            <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide border ${classes}`}>
                {label}
            </span>
        );
    };

    const LocationBadge = ({ location }) => {
        const l = location?.toLowerCase();
        if (!l || l === "--") return <span className="text-gray-400 font-bold text-[10px] uppercase">--</span>;

        let classes = "bg-gray-50 text-gray-600 border-gray-100";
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

    const LoadingSkeleton = () => (
        <div className="animate-pulse space-y-4">
            <div className="h-10 bg-gray-200 rounded w-full"></div>
            <div className="h-24 bg-gray-200 rounded w-full"></div>
            <div className="h-64 bg-gray-200 rounded w-full"></div>
        </div>
    );

    return (
        <div className="relative min-h-screen bg-[#F4F5F7] p-6 space-y-8">
            {/* Page Header */}
            <div className="flex items-center gap-3">
                <div className="w-1 h-8 bg-primary rounded-full"></div>
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-sm border border-primary/20">
                        <FaCalendarAlt className="text-xl" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-[#212121] tracking-tight">Team Attendance</h1>
                        <p className="text-sm text-[#64748B] font-normal">Monitor and manage your team's attendance status</p>
                    </div>
                </div>
            </div>

            {/* SECTION A: Monthly Summary */}
            <section className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200/60 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                    <FaUmbrellaBeach size={120} />
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 border-b border-gray-100 pb-4">
                    <div>
                        <h2 className="text-lg font-bold text-[#1E293B] flex items-center gap-2">
                            Monthly Attendance Summary
                            <span className="text-xs font-medium px-2 py-0.5 bg-accent/10 text-action rounded-full border border-accent/25">
                                {months.find(m => m.value === selectedMonth)?.label} {selectedYear}
                            </span>
                        </h2>
                        <p className="text-xs text-[#64748B] mt-1">Combined attendance metrics for all employees</p>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2 bg-gray-50 p-1.5 rounded-xl border border-gray-200">
                            <select
                                value={selectedMonth}
                                onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                                className="bg-white border-none rounded-lg text-sm font-semibold px-3 py-1.5 focus:ring-2 focus:ring-primary/20 outline-none shadow-sm cursor-pointer"
                            >
                                {months.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                            </select>
                            <select
                                value={selectedYear}
                                onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                                className="bg-white border-none rounded-lg text-sm font-semibold px-3 py-1.5 focus:ring-2 focus:ring-primary/20 outline-none shadow-sm cursor-pointer"
                            >
                                {years.map(y => <option key={y} value={y}>{y}</option>)}
                            </select>
                        </div>
                    </div>
                </div>

                {summaryLoading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        {[1, 2, 3, 4].map(i => <div key={i} className="h-32 bg-gray-50 rounded-2xl animate-pulse border border-gray-100"></div>)}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
                        <StatCard icon={<FaUserCheck />} title="Total Attendance" value={summary.present ?? 0} color="#7E57C2" gradient="linear-gradient(135deg, #7E57C2, #5E35B1)" />
                        <StatCard icon={<FaClock />} title="Total Late Entries" value={summary.late ?? 0} color="#7E57C2" gradient="linear-gradient(135deg, #7E57C2, #5E35B1)" />
                        <StatCard icon={<FaUmbrellaBeach />} title="Total Leave Days" value={summary.leave ?? 0} color="#7E57C2" gradient="linear-gradient(135deg, #7E57C2, #5E35B1)" />
                        <StatCard icon={<FaUserTimes />} title="Total Absent Days" value={summary.absent ?? 0} color="#7E57C2" gradient="linear-gradient(135deg, #7E57C2, #5E35B1)" />
                    </div>
                )}
            </section>

            <div className="h-px bg-gradient-to-r from-transparent via-gray-200 to-transparent my-4"></div>

            {/* SECTION B: Daily Attendance */}
            <section className="space-y-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div>
                        <h2 className="text-lg font-bold text-[#1E293B] flex items-center gap-2">
                            Daily Attendance
                        </h2>
                        <p className="text-xs text-[#64748B]">Real-time employee status for the selected date</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                        {/* Date Picker */}
                        <div className="flex items-center gap-3 bg-white px-4 py-2 rounded-xl border border-gray-200/80 shadow-sm">
                            <label className="text-xs font-bold text-[#64748B] uppercase tracking-wider">Date</label>
                            <input
                                type="date"
                                value={selectedDate}
                                onChange={(e) => setSelectedDate(e.target.value)}
                                className="bg-transparent border-none text-sm font-bold focus:ring-0 outline-none cursor-pointer"
                            />
                        </div>

                        {/* Search */}
                        <div className="relative group min-w-[300px]">
                            <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" />
                            <input
                                type="text"
                                placeholder="Search employee..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-11 pr-4 py-2.5 bg-white border border-gray-200/80 rounded-xl text-sm transition-all focus:ring-4 focus:ring-primary/10 focus:border-primary outline-none shadow-sm"
                            />
                        </div>
                    </div>
                </div>

                {/* Filters */}
                <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide">
                    <span className="text-xs font-bold text-[#64748B] uppercase tracking-wider mr-2 flex items-center gap-1">
                        <FaFilter size={10} /> Filter:
                    </span>
                    {["ALL", "Present", "WFH", "Leave", "Absent"].map(f => (
                        <button
                            key={f}
                            onClick={() => setStatusFilter(f)}
                            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ${statusFilter === f
                                ? "bg-primary text-white shadow-md shadow-primary/20 ring-2 ring-primary/10"
                                : "bg-white text-gray-500 border border-gray-200 hover:border-primary/40 hover:text-primary shadow-sm"
                                }`}
                        >
                            {f}
                        </button>
                    ))}
                </div>

                {/* Table */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200/60 overflow-hidden min-h-[400px]">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center h-[400px] gap-4">
                            <div className="relative w-12 h-12">
                                <div className="absolute inset-0 border-4 border-primary/20 rounded-full"></div>
                                <div className="absolute inset-0 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                            </div>
                            <p className="text-sm font-medium text-gray-500">Fetching records...</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="bg-gray-50/50 border-b border-gray-100">
                                    <tr>
                                        {["Employee", "Status", "Check-in", "Check-out", "Working Hours", "Location"].map(h => (
                                            <th key={h} className="px-6 py-4 text-[11px] font-bold text-gray-400 uppercase tracking-widest">{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50 font-medium">
                                    {filteredRecords.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-6 py-20 text-center">
                                                <div className="flex flex-col items-center gap-2 opacity-40">
                                                    <FaCalendarAlt size={48} className="text-gray-300" />
                                                    <p className="text-sm font-bold text-gray-400">No attendance found for this date</p>
                                                </div>
                                            </td>
                                        </tr>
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
                                                            <div className="text-[10px] font-bold text-gray-400 mt-1 uppercase tracking-wider">{r.employee?.employeeId}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex flex-col items-start gap-1">
                                                        <StatusBadge status={r.status} />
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
                                                <td className="px-6 py-4 text-sm font-bold text-gray-600">{r.checkIn || "--"}</td>
                                                <td className="px-6 py-4 text-sm font-bold text-gray-600">{r.checkOut || "--"}</td>
                                                <td className="px-6 py-4">
                                                    <div className="inline-flex items-center gap-2 px-2 py-1 bg-gray-50 border border-gray-100 rounded-md text-[11px] font-bold text-gray-500">
                                                        <FaClock className="text-gray-300" /> {r.workingHours || "--"}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <LocationBadge location={r.location} />
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </section>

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


