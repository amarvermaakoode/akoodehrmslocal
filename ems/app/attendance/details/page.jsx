"use client";
import logger from '@/utils/logger';

import { useAuth } from "@/context/AuthContext";
import { useEffect, useState, Suspense } from "react";
import axios from "@/utils/axios";
import { useSearchParams, useRouter } from "next/navigation";
import { FaCalendarAlt, FaSearch, FaFilter, FaArrowLeft, FaUserCheck, FaClock, FaUserTimes, FaChevronLeft, FaChevronRight } from "react-icons/fa";
import UserAvatar from "@/components/ui/UserAvatar";
import SuperAdminSidebar from "@/components/dashboard/SuperAdminSidebar";
import HRSidebar from "@/components/dashboard/HRSidebar";
import EmployeeSidebar from "@/components/dashboard/EmployeeSidebar"; // For managers maybe?
import Navbar from "@/components/layout/Navbar";
import { showError } from "@/utils/toast";
import { formatDate } from "@/utils/dateUtils";
import { getStatusBadgeClasses, getStatusLabel } from "@/utils/attendanceStatusStyles";

function DetailsContent() {
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();
    
    const initialStatus = searchParams.get("status") || "present";
    const initialMonth = parseInt(searchParams.get("month")) || new Date().getMonth() + 1;
    const initialYear = parseInt(searchParams.get("year")) || new Date().getFullYear();

    const [status, setStatus] = useState(initialStatus);
    const [month, setMonth] = useState(initialMonth);
    const [year, setYear] = useState(initialYear);
    const [search, setSearch] = useState("");
    const [department, setDepartment] = useState("all");
    const [departments, setDepartments] = useState([]);
    
    const [records, setRecords] = useState([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const limit = 20;

    const [sidebarOpen, setSidebarOpen] = useState(false);
    
    // Modal states for Late Reasons
    const [isReasonModalOpen, setIsReasonModalOpen] = useState(false);
    const [reasonsData, setReasonsData] = useState([]);
    const [modalLoading, setModalLoading] = useState(false);
    const [selectedEmpName, setSelectedEmpName] = useState("");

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

    const fetchDetails = async () => {
        try {
            setLoading(true);
            const response = await axios.get("/attendance/details/summary", {
                params: { month, year, status, search, department, page, limit }
            });
            if (response.data.success) {
                setRecords(response.data.data);
                setTotal(response.data.total);
            }
        } catch (error) {
            logger.error(error);
            showError("Failed to fetch attendance details");
        } finally {
            setLoading(false);
        }
    };

    const fetchLateReasons = async (empId, name) => {
        try {
            setSelectedEmpName(name);
            setIsReasonModalOpen(true);
            setModalLoading(true);
            const response = await axios.get("/attendance/late-reasons", {
                params: { employeeId: empId, month, year }
            });
            if (response.data.success) {
                setReasonsData(response.data.data);
            }
        } catch (error) {
            logger.error(error);
            showError("Failed to fetch late reasons");
        } finally {
            setModalLoading(false);
        }
    };

    useEffect(() => {
        if (user) fetchDetails();
    }, [user, month, year, status, department, page]);

    // Delayed search handle
    useEffect(() => {
        const timer = setTimeout(() => {
            if (user) {
                setPage(1);
                fetchDetails();
            }
        }, 500);
        return () => clearTimeout(timer);
    }, [search]);

    if (authLoading) return <div className="p-10 text-center font-bold">Verifying Session...</div>;
    if (!user) return null;

    // Determine Sidebar based on role
    let SidebarComponent = SuperAdminSidebar;
    if (user.role === "hr") SidebarComponent = HRSidebar;
    else if (user.role === "manager") SidebarComponent = HRSidebar; // Or specific Manager sidebar if exists

    const getStatusInfo = (s) => {
        switch(s.toLowerCase()) {
            case 'present': return { title: 'Total Attendance', icon: <FaUserCheck className="text-green-500" />, color: 'bg-green-50', countLabel: 'Present Days' };
            case 'late': return { title: 'Total Late Entries', icon: <FaClock className="text-yellow-500" />, color: 'bg-yellow-50', countLabel: 'Late Marks' };
            case 'absent': return { title: 'Total Absent Days', icon: <FaUserTimes className="text-red-500" />, color: 'bg-red-50', countLabel: 'Absent Days' };
            case 'leave': return { title: 'Total Leave Days', icon: <FaCalendarAlt className="text-purple-500" />, color: 'bg-purple-50', countLabel: 'Leave Days' };
            default: return { title: 'Attendance Details', icon: <FaCalendarAlt className="text-purple-500" />, color: 'bg-purple-50', countLabel: 'Count' };
        }
    };

    const info = getStatusInfo(status);

    const totalPages = Math.ceil(total / limit);

    return (
        <div className="flex min-h-screen bg-[#F8FAFC]">
            <SidebarComponent isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
            
            <div className="flex-1 md:ml-64 flex flex-col h-screen overflow-hidden">
                <Navbar onMenuToggle={() => setSidebarOpen(true)} />
                
                <main className="flex-1 overflow-y-scroll p-6 md:p-8 space-y-6" style={{ scrollbarGutter: 'stable' }}>
                    {/* Header & Back Button */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <button 
                                onClick={() => router.back()}
                                className="p-2.5 bg-white border border-gray-200 rounded-xl text-gray-500 hover:text-purple-600 hover:border-purple-200 shadow-sm transition-all"
                            >
                                <FaArrowLeft size={16} />
                            </button>
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    <div className={`p-1.5 rounded-lg ${info.color}`}>
                                        {info.icon}
                                    </div>
                                    <h1 className="text-2xl font-bold text-gray-900">{info.title}</h1>
                                </div>
                                <p className="text-sm text-gray-500 font-medium">
                                    {months.find(m => m.value === month)?.label} {year} • monthly summary
                                </p>
                            </div>
                        </div>

                        {/* Filters in Header */}
                        <div className="flex items-center gap-3 bg-white p-1.5 rounded-xl border border-gray-200 shadow-sm">
                            <select 
                                value={month} 
                                onChange={(e) => { setMonth(parseInt(e.target.value)); setPage(1); }} 
                                className="bg-transparent border-none text-sm font-bold px-3 py-1 cursor-pointer focus:ring-0"
                            >
                                {months.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                            </select>
                            <div className="w-px h-4 bg-gray-200" />
                            <select 
                                value={year} 
                                onChange={(e) => { setYear(parseInt(e.target.value)); setPage(1); }} 
                                className="bg-transparent border-none text-sm font-bold px-3 py-1 cursor-pointer focus:ring-0"
                            >
                                {years.map(y => <option key={y} value={y}>{y}</option>)}
                            </select>
                        </div>
                    </div>

                    {/* Filter Bar */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
                        {/* Search */}
                        <div className="relative group">
                            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-purple-500 transition-colors">
                                <FaSearch size={14} />
                            </div>
                            <input 
                                type="text"
                                placeholder="Search Name or ID..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border border-transparent rounded-xl text-sm focus:bg-white focus:border-purple-400 focus:ring-4 focus:ring-purple-50/50 transition-all outline-none"
                            />
                        </div>

                        {/* Department Filter */}
                        <div className="relative">
                            <select 
                                value={department}
                                onChange={(e) => { setDepartment(e.target.value); setPage(1); }}
                                className="w-full pl-4 pr-10 py-2.5 bg-gray-50 border border-transparent rounded-xl text-sm focus:bg-white focus:border-purple-400 outline-none appearance-none cursor-pointer"
                            >
                                <option value="all">All Departments</option>
                                {departments.map(d => <option key={d._id} value={d._id}>{d.dep_name}</option>)}
                            </select>
                            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                                <FaFilter size={12} />
                            </div>
                        </div>

                        {/* Status Filter */}
                        <div className="relative">
                            <select 
                                value={status}
                                onChange={(e) => { setStatus(e.target.value); setPage(1); }}
                                className="w-full pl-4 pr-10 py-2.5 bg-gray-50 border border-transparent rounded-xl text-sm font-bold focus:bg-white focus:border-purple-400 outline-none appearance-none cursor-pointer text-purple-700"
                            >
                                <option value="present">Status: Present</option>
                                <option value="late">Status: Late Only</option>
                                <option value="absent">Status: Absent</option>
                                <option value="leave">Status: Leave</option>
                            </select>
                            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-purple-400">
                                <FaFilter size={12} />
                            </div>
                        </div>

                        {/* Records Counter */}
                        <div className="flex items-center justify-end px-4">
                            <div className="text-right">
                                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-none mb-1 text-right">TOTAL EMPLOYEES</div>
                                <div className="text-xl font-bold text-gray-900 leading-none">{total}</div>
                            </div>
                        </div>
                    </div>

                    {/* Table Section */}
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden flex flex-col flex-1">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="bg-gray-50/50 border-b border-gray-100">
                                    <tr>
                                        {["Employee", "Emp ID", "Department", info.countLabel, "Action"].map(h => (
                                            <th key={h} className="px-6 py-4 text-[11px] font-bold text-gray-400 uppercase tracking-widest">{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50 font-medium text-sm">
                                    {loading ? (
                                        <tr><td colSpan={5} className="px-6 py-20 text-center text-gray-400">Loading details...</td></tr>
                                    ) : records.length === 0 ? (
                                        <tr><td colSpan={5} className="px-6 py-24 text-center text-gray-400">No matching employees found for this period</td></tr>
                                    ) : (
                                        records.map((r, idx) => (
                                            <tr key={r.employee?._id || idx} className="hover:bg-gray-50/80 transition-colors group">
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <UserAvatar 
                                                            image={r.employee?.profileImage || r.employee?.image}
                                                            name={r.employee?.name}
                                                            className="w-10 h-10"
                                                            ringClass="ring-2 ring-white shadow-md"
                                                        />
                                                        <div>
                                                            <div className="text-sm font-bold text-gray-900 leading-tight group-hover:text-purple-600 transition-colors">{r.employee?.name}</div>
                                                            <div className="text-[10px] text-gray-400 font-medium mt-0.5">{r.employee?.email}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 font-bold text-gray-600 uppercase tracking-wider">
                                                    {r.employee?.employeeId}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className="px-2.5 py-1 bg-gray-50 border border-gray-100 rounded-lg text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                                                        {r.employee?.department}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-purple-50 text-purple-700 rounded-xl text-sm font-bold">
                                                        {status === "present" ? r.presentDays : status === "late" ? r.lateMarks : status === "absent" ? r.absentDays : r.leaveDays}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 flex items-center gap-2">
                                                    <button 
                                                        onClick={() => {
                                                            const basePath = user.role === 'hr' ? '/hr-dashboard' : '/super-admin-dashboard';
                                                            router.push(`${basePath}/attendance/${r.employee?._id}`);
                                                        }}
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-purple-600 hover:text-white hover:bg-purple-600 border border-purple-200 hover:border-purple-600 rounded-lg transition-all"
                                                    >
                                                        👁️ View
                                                    </button>
                                                    {status === "late" && (
                                                        <button 
                                                            onClick={() => fetchLateReasons(r.employee?._id, r.employee?.name)}
                                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-action hover:text-white hover:bg-action border border-accent/30 hover:border-action rounded-lg transition-all"
                                                        >
                                                            📄 Reasons
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination */}
                        {totalPages > 1 && (
                            <div className="mt-auto px-6 py-4 border-t border-gray-100 bg-gray-50/50 flex items-center justify-between">
                                <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                                    PAGE {page} OF {totalPages}
                                </div>
                                <div className="flex items-center gap-2">
                                    <button 
                                        disabled={page === 1}
                                        onClick={() => setPage(p => p - 1)}
                                        className="p-2 rounded-lg border border-gray-200 bg-white text-gray-500 hover:text-purple-600 disabled:opacity-50 transition-all"
                                    >
                                        <FaChevronLeft size={12} />
                                    </button>
                                    <button 
                                        disabled={page === totalPages}
                                        onClick={() => setPage(p => p + 1)}
                                        className="p-2 rounded-lg border border-gray-200 bg-white text-gray-500 hover:text-purple-600 disabled:opacity-50 transition-all"
                                    >
                                        <FaChevronRight size={12} />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </main>
            </div>

            {/* Late Reasons Modal */}
            {isReasonModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm transition-all">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden border border-gray-100 animate-in fade-in zoom-in duration-200">
                        {/* Modal Header */}
                        <div className="px-8 py-6 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-white to-gray-50/50">
                            <div>
                                <h3 className="text-xl font-bold text-gray-900 leading-none mb-1.5">Late Reasons</h3>
                                <div className="flex items-center gap-2 text-sm text-gray-500 font-medium">
                                    <span className="text-purple-600">@{selectedEmpName}</span>
                                    <span>•</span>
                                    <span>{months.find(m => m.value === month)?.label} {year}</span>
                                </div>
                            </div>
                            <button 
                                onClick={() => setIsReasonModalOpen(false)}
                                className="w-10 h-10 flex items-center justify-center rounded-xl bg-gray-100 text-gray-400 hover:bg-red-50 hover:text-red-500 transition-all shadow-sm"
                            >
                                <FaUserTimes size={18} />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="max-h-[60vh] overflow-y-auto px-8 py-6">
                            {modalLoading ? (
                                <div className="py-20 text-center text-gray-400 font-bold uppercase tracking-widest text-xs animate-pulse">Fetching details...</div>
                            ) : reasonsData.length === 0 ? (
                                <div className="py-20 text-center">
                                    <div className="w-16 h-16 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-gray-200">
                                        <FaClock size={24} />
                                    </div>
                                    <p className="text-gray-500 font-medium">No late records found with reasons for this month.</p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <table className="w-full text-left">
                                        <thead>
                                            <tr>
                                                <th className="pb-4 text-[11px] font-bold text-gray-400 uppercase tracking-widest">Date</th>
                                                <th className="pb-4 text-[11px] font-bold text-gray-400 uppercase tracking-widest">Check-in</th>
                                                <th className="pb-4 text-[11px] font-bold text-gray-400 uppercase tracking-widest">Reason</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-50 border-t border-gray-50">
                                            {reasonsData.map((r, i) => (
                                                <tr key={i} className="group">
                                                    <td className="py-4 text-sm font-bold text-gray-700">
                                                        {formatDate(r.date)}
                                                    </td>
                                                    <td className="py-4">
                                                        <span className="px-2.5 py-1 bg-yellow-50 text-yellow-700 border border-yellow-100 rounded-lg text-xs font-bold">
                                                            {r.checkIn}
                                                        </span>
                                                    </td>
                                                    <td className="py-4 text-sm text-gray-600 font-medium italic leading-relaxed">
                                                        {r.reason}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="px-8 py-5 border-t border-gray-100 bg-gray-50/50 flex justify-end items-center gap-3">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mr-auto">
                                Total {reasonsData.length} records
                            </span>
                            <button 
                                onClick={() => setIsReasonModalOpen(false)}
                                className="px-6 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50 transition-all shadow-sm active:scale-95"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

const StatusBadge = ({ status }) => {
    const classes = getStatusBadgeClasses(status);
    const label = getStatusLabel(status) || status;
    return (
        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${classes}`}>
            {label}
        </span>
    );
};

export default function AttendanceDetailsPage() {
    return (
        <Suspense fallback={<div className="p-20 text-center font-bold text-gray-400 tracking-widest uppercase">Initializing Details...</div>}>
            <DetailsContent />
        </Suspense>
    );
}


