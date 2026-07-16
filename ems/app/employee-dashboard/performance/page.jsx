"use client";
import logger from '@/utils/logger';

import axios from "@/utils/axios";
import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import {
    FaChartLine,
    FaStar,
    FaCheckCircle,
    FaTimesCircle,
    FaClock,
    FaHourglassHalf,
    FaInfoCircle,
    FaArrowLeft
} from "react-icons/fa";
import { useRouter } from "next/navigation";
import ProgressBar from "@/components/performance/ProgressBar";

export default function EmployeePerformancePage() {
    const { user } = useAuth();
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [performanceData, setPerformanceData] = useState(null);
    const [history, setHistory] = useState([]);

    // State for selectors
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

    // Month name utility
    const getMonthName = (m) => {
        const months = [
            "January", "February", "March", "April", "May", "June",
            "July", "August", "September", "October", "November", "December"
        ];
        return months[m - 1];
    };

    // Generate years for selector (current year and 2 years back)
    const currentYear = new Date().getFullYear();
    const years = [currentYear, currentYear - 1, currentYear - 2];

    const fetchPerformance = async () => {
        try {
            setLoading(true);
            const res = await axios.get(`/performance/me/view?month=${selectedMonth}&year=${selectedYear}`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });

            if (res.data.success) {
                setPerformanceData(res.data.data || null);
            } else {
                setPerformanceData(null);
            }
        } catch (err) {
            logger.error("Error fetching performance:", err);
            setError("Failed to load your performance summary.");
            setPerformanceData(null);
        } finally {
            setLoading(false);
        }
    };

    const fetchHistory = async () => {
        try {
            const res = await axios.get(`/performance/me/history`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });
            if (res.data.success) {
                setHistory(res.data.data);
            }
        } catch (err) {
            logger.error("Error fetching history:", err);
        }
    };

    useEffect(() => {
        if (user) {
            fetchPerformance();
        }
    }, [user, selectedMonth, selectedYear]);

    // Validation: Reset month if year change makes it a future month
    useEffect(() => {
        const now = new Date();
        const curMonth = now.getMonth() + 1;
        const curYear = now.getFullYear();
        if (selectedYear === curYear && selectedMonth > curMonth) {
            setSelectedMonth(curMonth);
        }
    }, [selectedYear, selectedMonth]);

    useEffect(() => {
        if (user) {
            fetchHistory();
        }
    }, [user]);

    const handleRowClick = (item) => {
        setSelectedMonth(item.month);
        setSelectedYear(item.year);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    if (loading && !performanceData) return <div className="p-8 text-center text-[#64748B]">Loading Your Performance...</div>;
    if (error && !performanceData) return <div className="p-8 text-center text-[#EF4444] font-semibold">{error}</div>;

    return (
        <div className="relative min-h-screen bg-[#F4F5F7] p-8">
            <div className="max-w-6xl mx-auto">

                {/* Header */}
                <div className="mb-10">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
                        <div className="flex items-center gap-4">
                            <button
                                onClick={() => router.push("/employee-dashboard")}
                                className="p-2.5 bg-white rounded-xl shadow-sm border border-[#E5E7EB] text-[#64748B] hover:text-primary hover:border-[var(--color-primary)] transition-all"
                                title="Back to Dashboard"
                            >
                                <FaArrowLeft className="text-sm" />
                            </button>
                            <div className="flex items-center gap-3">
                                <div className="w-1 h-8 bg-primary rounded-full"></div>
                                <h1 className="text-3xl font-bold text-[#212121] tracking-tight">
                                    My Performance
                                </h1>
                            </div>
                        </div>

                        {/* Month Selector */}
                        <div className="flex items-center gap-2 bg-white p-2 rounded-xl shadow-sm border border-[#E5E7EB]">
                            <select
                                value={selectedMonth}
                                onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                                className="bg-transparent border-none text-sm font-bold text-[#212121] focus:ring-0 cursor-pointer px-2"
                            >
                                {[...Array(12)].map((_, i) => {
                                    const monthVal = i + 1;
                                    const isFuture = selectedYear === currentYear && monthVal > (new Date().getMonth() + 1);
                                    return (
                                        <option key={monthVal} value={monthVal} disabled={isFuture}>
                                            {getMonthName(monthVal)}
                                        </option>
                                    );
                                })}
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

                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-[#E5E7EB] flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary">
                                <FaChartLine className="text-xl" />
                            </div>
                            <div>
                                <p className="text-lg font-bold text-[#212121]">Hello, {user?.name}!</p>
                                <p className="text-sm text-[#64748B]">
                                    {performanceData
                                        ? `Your published performance review for ${getMonthName(selectedMonth)} ${selectedYear}.`
                                        : `No published review available for ${getMonthName(selectedMonth)} ${selectedYear} yet.`
                                    }
                                </p>
                            </div>
                        </div>
                        {performanceData && (
                            <div className="text-right">
                                <p className="text-xs text-[#64748B] uppercase font-bold mb-1">Evaluation Status</p>
                                <span className="px-3 py-1 bg-[#10B981]/10 text-[#10B981] ring-[#10B981]/20 rounded-full text-xs font-bold uppercase ring-1">
                                    Published
                                </span>
                            </div>
                        )}
                    </div>
                </div>

                {!performanceData ? (
                    <div className="bg-white rounded-3xl p-12 text-center shadow-sm border border-[#E5E7EB] mb-10">
                        <div className="w-16 h-16 bg-[var(--color-primary-hover)]/10 rounded-full flex items-center justify-center mx-auto mb-4">
                            <FaChartLine className="text-2xl text-primary" />
                        </div>
                        <h2 className="text-xl font-bold text-[#212121] mb-2">Review Not Yet Published</h2>
                        <p className="text-[#64748B] mb-8 max-w-md mx-auto">
                            Your performance review for this period is either not yet created or is pending HR approval. Please check back later.
                        </p>
                    </div>
                ) : (
                    <>
                        {/* LAYER 1: Visual Summary */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-10">

                            <div className="lg:col-span-2 bg-white rounded-3xl p-8 shadow-sm border border-[#E5E7EB]">
                                <ProgressBar label="Attendance Consistency (KPI)" value={performanceData.attendanceConsistency} color="var(--color-primary-hover)" />
                                <ProgressBar label="Punctuality (KPI)" value={performanceData.punctuality} color="#14B8A6" />
                                <ProgressBar label="Work Quality (KPI)" value={performanceData.workQuality * 20} color="#F59E0B" />
                                <ProgressBar label="Communication & Behavior (KPI)" value={performanceData.communicationBehavior * 20} color="var(--color-primary)" />
                            </div>

                            <div className="bg-gradient-to-br from-[var(--color-primary)] to-[#5E35B1] rounded-3xl p-8 text-white shadow-xl relative overflow-hidden flex flex-col justify-between">
                                <div className="relative z-10">
                                    <p className="text-white/60 text-xs font-bold uppercase tracking-widest mb-6">Monthly Performance Score</p>
                                    <div className="text-5xl font-black mb-4">{performanceData.overallScore}%</div>
                                    <p className="text-sm text-white/80 leading-relaxed font-medium">
                                        "{performanceData.overallScore >= 80 ? "You are doing an excellent job!" : "You are maintaining solid standards across key metrics."}"
                                    </p>
                                </div>

                                <div className="relative z-10 mt-12 grid grid-cols-2 gap-4">
                                    <div className="p-4 bg-white/10 rounded-2xl backdrop-blur-sm">
                                        <p className="text-[10px] text-white/60 uppercase font-bold mb-1">Rating</p>
                                        <p className="text-lg font-black">{performanceData.rating}/5.0</p>
                                    </div>
                                    <div className="p-4 bg-white/10 rounded-2xl backdrop-blur-sm">
                                        <p className="text-[10px] text-white/60 uppercase font-bold mb-1">Status</p>
                                        <p className="text-lg font-black">{performanceData.status}</p>
                                    </div>
                                </div>

                                <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/2 w-64 h-64 bg-white/10 rounded-full blur-3xl"></div>
                            </div>
                        </div>

                        {/* LAYER 2: Details */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10">

                            {/* Attendance Grid */}
                            <div className="bg-white rounded-3xl p-8 shadow-sm border border-[#E5E7EB]">
                                <h2 className="text-xl font-bold text-[#212121] mb-6">Attendance Metrics</h2>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="p-4 bg-[#F0FDF4] rounded-2xl border border-[#DCFCE7] flex items-center gap-4">
                                        <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-[#15803D] shadow-sm">
                                            <FaCheckCircle />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-[#15803D] uppercase">Present</p>
                                            <p className="text-xl font-black text-[#166534]">{performanceData.attendanceStats.present} Days</p>
                                        </div>
                                    </div>
                                    <div className="p-4 bg-[#FFFBEB] rounded-2xl border border-[#FEF3C7] flex items-center gap-4">
                                        <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-[#B45309] shadow-sm">
                                            <FaClock />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-[#B45309] uppercase">Late</p>
                                            <p className="text-xl font-black text-[#92400E]">{performanceData.attendanceStats.late} Days</p>
                                        </div>
                                    </div>
                                    <div className="p-4 bg-[#FEF2F2] rounded-2xl border border-[#FEE2E2] flex items-center gap-4">
                                        <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-[#B91C1C] shadow-sm">
                                            <FaTimesCircle />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-[#B91C1C] uppercase">Absent</p>
                                            <p className="text-xl font-black text-[#991B1B]">{performanceData.attendanceStats.absent} Days</p>
                                        </div>
                                    </div>
                                    <div className="p-4 bg-[#F0F9FF] rounded-2xl border border-[#E0F2FE] flex items-center gap-4">
                                        <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-[#0369A1] shadow-sm">
                                            <FaHourglassHalf />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-[#0369A1] uppercase">On Leave</p>
                                            <p className="text-xl font-black text-[#075985]">{performanceData.attendanceStats.leave} Days</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* HR Feedback */}
                            <div className="bg-white rounded-3xl p-8 shadow-sm border border-[#E5E7EB]">
                                <h2 className="text-xl font-bold text-[#212121] mb-6">HR Feedback & Evaluation</h2>
                                <div className="space-y-6">
                                    <div className="p-5 bg-[#F8FAFC] rounded-2xl border border-[#E5E7EB]">
                                        <p className="text-[10px] text-[#64748B] uppercase font-bold mb-2 tracking-wider">Remarks</p>
                                        <p className="text-sm text-[#475569] leading-relaxed italic">"{performanceData.remarks || "No remarks provided."}"</p>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <p className="text-[10px] text-[#64748B] uppercase font-bold mb-1">Reviewer</p>
                                            <p className="text-sm font-bold text-[#212121]">{performanceData.reviewedBy?.name || "HR Manager"}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[10px] text-[#64748B] uppercase font-bold mb-1">Last Performance Review</p>
                                            <p className="text-sm font-bold text-[#212121]">{new Date(performanceData.updatedAt).toLocaleDateString()}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </>
                )}

                {/* Performance History Section */}
                <div className="bg-white rounded-3xl p-8 shadow-sm border border-[#E5E7EB]">
                    <h2 className="text-xl font-bold text-[#212121] mb-6">Performance History</h2>
                    {history.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead>
                                    <tr className="border-b border-[#F1F5F9]">
                                        <th className="pb-4 text-xs font-bold text-[#64748B] uppercase tracking-wider">Month</th>
                                        <th className="pb-4 text-xs font-bold text-[#64748B] uppercase tracking-wider">Score</th>
                                        <th className="pb-4 text-xs font-bold text-[#64748B] uppercase tracking-wider">Rating</th>
                                        <th className="pb-4 text-xs font-bold text-[#64748B] uppercase tracking-wider">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {history.map((item) => (
                                        <tr
                                            key={item._id}
                                            onClick={() => handleRowClick(item)}
                                            className="border-b border-[#F8FAFC] last:border-0 hover:bg-[#F8FAFC] transition-colors cursor-pointer group"
                                        >
                                            <td className="py-4">
                                                <p className="text-sm font-bold text-[#212121] group-hover:text-primary transition-colors">
                                                    {getMonthName(item.month)} {item.year}
                                                </p>
                                            </td>
                                            <td className="py-4">
                                                <p className="text-sm font-black text-[#475569]">{item.overallScore}%</p>
                                            </td>
                                            <td className="py-4">
                                                <div className="flex items-center gap-1.5">
                                                    <FaStar className="text-amber-400 text-xs" />
                                                    <p className="text-sm font-bold text-[#475569]">{item.rating}/5.0</p>
                                                </div>
                                            </td>
                                            <td className="py-4">
                                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-600 border border-emerald-100">
                                                    Published
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="text-center py-8">
                            <p className="text-[#64748B] text-sm italic">No performance history records found.</p>
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
}


