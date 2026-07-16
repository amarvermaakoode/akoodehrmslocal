"use client";
import logger from "@/utils/logger";

import { useAuth } from "@/context/AuthContext";
import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import axios from "@/utils/axios";
import { FaChartLine, FaArrowLeft, FaCheckCircle, FaTimesCircle, FaClock, FaHourglassHalf } from "react-icons/fa";
import { showError } from "@/utils/toast";


export default function ViewPerformancePage() {
    const { user } = useAuth();
    const params = useParams();
    const router = useRouter();
    const employeeId = params.id;
    const performanceId = params.performanceId;

    const [employee, setEmployee] = useState(null);
    const [performance, setPerformance] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            if (!user || !employeeId || !performanceId) return;

            try {
                setLoading(true);

                // Fetch employee details
                const empResponse = await axios.get(`/employee/${employeeId}`, {
                    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
                });
                setEmployee(empResponse.data.employee || empResponse.data);

                // Fetch performance data
                const perfResponse = await axios.get(`/performance/${employeeId}/all`, {
                    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
                });

                const perf = perfResponse.data.data.find((p) => p._id === performanceId);

                if (!perf) {
                    throw new Error("Performance record not found");
                }

                setPerformance(perf);
            } catch (error) {
                logger.error("Error fetching data:", error);
                showError(error.response?.data?.message || error.message || "Failed to load performance data");
                router.back();
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [user, employeeId, performanceId]);

    const getMonthName = (month) => {
        const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        return months[month - 1];
    };

    if (loading) {
        return (
            <div className="relative min-h-screen bg-[#F4F5F7]">
                <div className="relative p-6">
                    <div className="p-12 text-center">
                        <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-[var(--color-primary-hover)] border-t-transparent"></div>
                        <p className="mt-3 text-sm text-[#64748B] font-normal">Loading...</p>
                    </div>
                </div>
            </div>
        );
    }

    if (!performance) {
        return null;
    }

    return (
        <div className="relative min-h-screen bg-[#F4F5F7]">
            <div className="relative p-6 max-w-6xl mx-auto">
                {/* Header */}
                <button
                    onClick={() => router.back()}
                    className="flex items-center gap-2 text-primary hover:text-primary transition-colors duration-200 mb-4 text-sm font-medium"
                >
                    <FaArrowLeft className="text-xs" />
                    Back to Performance List
                </button>

                <div className="mb-6">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-1 h-6 bg-[var(--color-primary)] rounded-full"></div>
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-lg bg-[var(--color-primary-hover)] flex items-center justify-center text-white">
                                    <FaChartLine className="text-base" />
                                </div>
                                <div>
                                    <h1 className="text-2xl font-semibold text-[#212121] tracking-tight">
                                        Performance Review
                                    </h1>
                                    <p className="text-xs text-[#64748B] font-normal mt-0.5">
                                        {employee?.name} - {getMonthName(performance.month)} {performance.year}
                                    </p>
                                </div>
                            </div>
                        </div>
                        <span className="px-3 py-1.5 bg-green-50 text-green-700 text-xs font-bold rounded-full uppercase">
                            {performance.status}
                        </span>
                    </div>
                </div>

                {/* Performance Summary */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
                    {/* Overall Score */}
                    <div className="bg-gradient-to-br from-[#FFF8E1] to-[#FFFDE7] rounded-lg p-6 shadow-sm border border-[#FFF9C4]">
                        <p className="text-xs text-[#A87E00] font-bold uppercase mb-3">Overall Score</p>
                        <div className="flex items-center justify-center mb-4">
                            <div className="relative w-24 h-24">
                                <svg className="w-full h-full transform -rotate-90">
                                    <circle
                                        cx="48"
                                        cy="48"
                                        r="42"
                                        stroke="rgba(168, 126, 0, 0.1)"
                                        strokeWidth="8"
                                        fill="transparent"
                                    />
                                    <circle
                                        cx="48"
                                        cy="48"
                                        r="42"
                                        stroke="#F59E0B"
                                        strokeWidth="8"
                                        fill="transparent"
                                        strokeDasharray={264}
                                        strokeDashoffset={264 - (264 * performance.overallScore) / 100}
                                        strokeLinecap="round"
                                    />
                                </svg>
                                <span className="absolute inset-0 flex items-center justify-center text-2xl font-black text-[#856404]">
                                    {performance.overallScore}%
                                </span>
                            </div>
                        </div>
                        <p className="text-sm font-bold text-[#856404] text-center">
                            {performance.overallScore >= 80 ? "Exceeding Expectations" : performance.overallScore >= 60 ? "Solid Performance" : "Needs Improvement"}
                        </p>
                    </div>

                    {/* Rating */}
                    <div className="bg-white rounded-lg p-6 shadow-sm border border-[#E5E7EB]">
                        <p className="text-xs text-[#64748B] font-bold uppercase mb-3">Performance Rating</p>
                        <p className="text-4xl font-black text-[#14B8A6] mb-2">{performance.rating.toFixed(1)}</p>
                        <p className="text-sm text-[#64748B]">out of 5.0</p>
                    </div>

                    {/* Reviewed By */}
                    <div className="bg-white rounded-lg p-6 shadow-sm border border-[#E5E7EB]">
                        <p className="text-xs text-[#64748B] font-bold uppercase mb-3">Reviewed By</p>
                        <p className="text-lg font-semibold text-[#212121]">{performance.reviewedBy?.name || "System"}</p>
                        <p className="text-xs text-[#64748B] mt-1">
                            {new Date(performance.lastReviewed).toLocaleDateString()}
                        </p>
                    </div>
                </div>

                {/* System Metrics */}
                <div className="bg-white rounded-lg shadow-sm border border-[#E5E7EB] p-6 mb-6">
                    <h2 className="text-sm font-semibold text-[#212121] uppercase mb-4">System Metrics</h2>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="p-4 bg-[#F0F9FF] rounded-lg border border-[#BAE6FD]">
                            <p className="text-xs text-[#0369A1] font-semibold mb-1">Attendance</p>
                            <p className="text-2xl font-bold text-[#0C4A6E]">{performance.attendanceConsistency}%</p>
                        </div>
                        <div className="p-4 bg-[#F0FDF4] rounded-lg border border-[#BBF7D0]">
                            <p className="text-xs text-[#15803D] font-semibold mb-1">Punctuality</p>
                            <p className="text-2xl font-bold text-[#166534]">{performance.punctuality}%</p>
                        </div>
                        <div className="p-4 bg-[#F0FDF4] rounded-lg border border-[#BBF7D0]">
                            <div className="flex items-center gap-2 mb-1">
                                <FaCheckCircle className="text-[#15803D] text-xs" />
                                <p className="text-xs text-[#15803D] font-semibold">Present</p>
                            </div>
                            <p className="text-2xl font-bold text-[#166534]">{performance.attendanceStats.present} days</p>
                        </div>
                        <div className="p-4 bg-[#FEF2F2] rounded-lg border border-[#FEE2E2]">
                            <div className="flex items-center gap-2 mb-1">
                                <FaTimesCircle className="text-[#B91C1C] text-xs" />
                                <p className="text-xs text-[#B91C1C] font-semibold">Absent</p>
                            </div>
                            <p className="text-2xl font-bold text-[#991B1B]">{performance.attendanceStats.absent} days</p>
                        </div>
                    </div>
                </div>

                {/* Manager Evaluation */}
                <div className="bg-white rounded-lg shadow-sm border border-[#E5E7EB] p-6 mb-6">
                    <h2 className="text-sm font-semibold text-[#212121] uppercase mb-4">Manager Evaluation</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-xs font-bold text-[#64748B] uppercase mb-2">Work Quality</label>
                            <div className="flex items-center gap-3">
                                <div className="flex-1 h-2 bg-[#E5E7EB] rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-[var(--color-primary-hover)] rounded-full"
                                        style={{ width: `${(performance.workQuality / 5) * 100}%` }}
                                    />
                                </div>
                                <span className="text-xl font-bold text-primary">{performance.workQuality}/5</span>
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-[#64748B] uppercase mb-2">Communication & Behavior</label>
                            <div className="flex items-center gap-3">
                                <div className="flex-1 h-2 bg-[#E5E7EB] rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-[var(--color-primary-hover)] rounded-full"
                                        style={{ width: `${(performance.communicationBehavior / 5) * 100}%` }}
                                    />
                                </div>
                                <span className="text-xl font-bold text-primary">{performance.communicationBehavior}/5</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Feedback */}
                <div className="bg-white rounded-lg shadow-sm border border-[#E5E7EB] p-6">
                    <h2 className="text-sm font-semibold text-[#212121] uppercase mb-4">Feedback & Remarks</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                        <div>
                            <label className="block text-xs font-bold text-[#64748B] uppercase mb-2">Key Strengths</label>
                            <div className="p-4 bg-[#F8FAFC] rounded-lg border border-[#E5E7EB] text-sm text-[#475569] min-h-[80px]">
                                {performance.strengths || "None noted."}
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-[#64748B] uppercase mb-2">Areas of Improvement</label>
                            <div className="p-4 bg-[#F8FAFC] rounded-lg border border-[#E5E7EB] text-sm text-[#475569] min-h-[80px]">
                                {performance.areasOfImprovement || "None noted."}
                            </div>
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-[#64748B] uppercase mb-2">Overall Remarks</label>
                        <div className="p-4 bg-[#F8FAFC] rounded-lg border border-[#E5E7EB] text-sm text-[#475569] italic">
                            "{performance.remarks || "No additional remarks."}"
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
