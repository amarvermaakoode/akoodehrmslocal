"use client";
import logger from "@/utils/logger";

import { useAuth } from "@/context/AuthContext";
import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import axios from "@/utils/axios";
import { FaChartLine, FaArrowLeft, FaSave, FaPaperPlane } from "react-icons/fa";
import { showSuccess, showError } from "@/utils/toast";


export default function AddPerformancePage() {
    const { user } = useAuth();
    const params = useParams();
    const router = useRouter();
    const employeeId = params.id;

    const [employee, setEmployee] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [systemMetrics, setSystemMetrics] = useState(null);

    const [month, setMonth] = useState(new Date().getMonth() + 1);
    const [year, setYear] = useState(new Date().getFullYear());
    const [workQuality, setWorkQuality] = useState(3);
    const [communicationBehavior, setCommunicationBehavior] = useState(3);
    const [remarks, setRemarks] = useState("");
    const [strengths, setStrengths] = useState("");
    const [areasOfImprovement, setAreasOfImprovement] = useState("");

    useEffect(() => {
        const fetchData = async () => {
            if (!user || !employeeId) return;

            try {
                setLoading(true);
                const empResponse = await axios.get(`/employee/${employeeId}`, {
                    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
                });
                setEmployee(empResponse.data.employee || empResponse.data);
                fetchSystemMetrics(month, year);
            } catch (error) {
                logger.error("Error fetching data:", error);
                showError(error.response?.data?.message || "Failed to load employee data");
                router.back();
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [user, employeeId]);

    const fetchSystemMetrics = async (selectedMonth, selectedYear) => {
        try {
            const response = await axios.get(
                `/performance/${employeeId}/metrics?month=${selectedMonth}&year=${selectedYear}`,
                { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
            );
            if (response.data.success) {
                setSystemMetrics(response.data.metrics);
            }
        } catch (error) {
            logger.error("Error fetching system metrics:", error);
        }
    };

    const handleMonthYearChange = (newMonth, newYear) => {
        setMonth(newMonth);
        setYear(newYear);
        fetchSystemMetrics(newMonth, newYear);
    };

    const buildPayload = () => ({
        month, year, workQuality, communicationBehavior,
        remarks, strengths, areasOfImprovement, systemMetrics,
    });

    const handleSaveDraft = async () => {
        if (!systemMetrics) { showError("System metrics are still loading. Please wait."); return; }
        if (!workQuality || !communicationBehavior) { showError("Please provide ratings for Work Quality and Communication."); return; }

        try {
            setSaving(true);
            const response = await axios.post(`/performance/${employeeId}`, buildPayload(), {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });
            if (response.data.success) {
                showSuccess("Performance review saved as Draft!");
                router.push(`/manager-dashboard/team/${employeeId}/performance`);
            }
        } catch (error) {
            logger.error("Error saving performance:", error);
            showError(error.response?.data?.message || "Failed to save performance review");
        } finally {
            setSaving(false);
        }
    };

    const handleSubmitToHR = async () => {
        if (!systemMetrics) { showError("System metrics are still loading. Please wait."); return; }
        if (!workQuality || !communicationBehavior) { showError("Please provide ratings for Work Quality and Communication."); return; }

        try {
            setSubmitting(true);

            // Save draft first
            const saveRes = await axios.post(`/performance/${employeeId}`, buildPayload(), {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });
            if (!saveRes.data.success) {
                showError(saveRes.data.message || "Failed to save before submitting");
                return;
            }

            // Then submit to HR
            const submitRes = await axios.post(
                `/performance/${employeeId}/submit`,
                { month, year },
                { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
            );
            if (submitRes.data.success) {
                showSuccess("Review submitted to HR for approval!");
                router.push(`/manager-dashboard/team/${employeeId}/performance`);
            }
        } catch (error) {
            logger.error("Error submitting performance:", error);
            showError(error.response?.data?.message || "Failed to submit performance review");
        } finally {
            setSubmitting(false);
        }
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

    return (
        <div className="relative min-h-screen bg-[#F4F5F7]">
            <div className="relative p-6 max-w-5xl mx-auto">
                <button
                    onClick={() => router.back()}
                    className="flex items-center gap-2 text-primary hover:text-primary transition-colors duration-200 mb-4 text-sm font-medium"
                >
                    <FaArrowLeft className="text-xs" />
                    Back to Performance List
                </button>

                <div className="mb-6">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-1 h-6 bg-[var(--color-primary)] rounded-full"></div>
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-[var(--color-primary-hover)] flex items-center justify-center text-white">
                                <FaChartLine className="text-base" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-semibold text-[#212121] tracking-tight">
                                    Create Performance Review
                                </h1>
                                <p className="text-xs text-[#64748B] font-normal mt-0.5">
                                    {employee?.name} ({employee?.employeeId})
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="space-y-6">
                    {/* Period Selection */}
                    <div className="bg-white rounded-lg shadow-sm border border-[#E5E7EB] p-6">
                        <h2 className="text-sm font-semibold text-[#212121] uppercase mb-4">Review Period</h2>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-[#64748B] mb-2">Month</label>
                                <select
                                    value={month}
                                    onChange={(e) => handleMonthYearChange(parseInt(e.target.value), year)}
                                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] text-sm"
                                >
                                    {[...Array(12)].map((_, i) => (
                                        <option key={i + 1} value={i + 1}>
                                            {new Date(2000, i).toLocaleString("default", { month: "long" })}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-[#64748B] mb-2">Year</label>
                                <select
                                    value={year}
                                    onChange={(e) => handleMonthYearChange(month, parseInt(e.target.value))}
                                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] text-sm"
                                >
                                    {[...Array(5)].map((_, i) => {
                                        const y = new Date().getFullYear() - 2 + i;
                                        return <option key={y} value={y}>{y}</option>;
                                    })}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* System Metrics */}
                    <div className="bg-white rounded-lg shadow-sm border border-[#E5E7EB] p-6">
                        <h2 className="text-sm font-semibold text-[#212121] uppercase mb-4">System Metrics (Auto-calculated)</h2>
                        {systemMetrics ? (
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div className="p-4 bg-[#F0F9FF] rounded-lg border border-[#BAE6FD]">
                                    <p className="text-xs text-[#0369A1] font-semibold mb-1">Attendance</p>
                                    <p className="text-2xl font-bold text-[#0C4A6E]">{systemMetrics.attendanceConsistency}%</p>
                                </div>
                                <div className="p-4 bg-[#F0FDF4] rounded-lg border border-[#BBF7D0]">
                                    <p className="text-xs text-[#15803D] font-semibold mb-1">Punctuality</p>
                                    <p className="text-2xl font-bold text-[#166534]">{systemMetrics.punctuality}%</p>
                                </div>
                                <div className="p-4 bg-[#F0FDF4] rounded-lg border border-[#BBF7D0]">
                                    <p className="text-xs text-[#15803D] font-semibold mb-1">Present</p>
                                    <p className="text-2xl font-bold text-[#166534]">{systemMetrics.attendanceStats.present}</p>
                                </div>
                                <div className="p-4 bg-[#FEF2F2] rounded-lg border border-[#FEE2E2]">
                                    <p className="text-xs text-[#B91C1C] font-semibold mb-1">Absent</p>
                                    <p className="text-2xl font-bold text-[#991B1B]">{systemMetrics.attendanceStats.absent}</p>
                                </div>
                            </div>
                        ) : (
                            <p className="text-sm text-[#64748B]">Loading metrics...</p>
                        )}
                    </div>

                    {/* Manual Evaluation */}
                    <div className="bg-white rounded-lg shadow-sm border border-[#E5E7EB] p-6">
                        <h2 className="text-sm font-semibold text-[#212121] uppercase mb-4">Manager Evaluation</h2>
                        <div className="space-y-6">
                            <div>
                                <label className="block text-sm font-medium text-[#212121] mb-2">
                                    Work Quality <span className="text-red-500">*</span>
                                </label>
                                <div className="flex items-center gap-4">
                                    <input
                                        type="range" min="1" max="5" value={workQuality}
                                        onChange={(e) => setWorkQuality(parseInt(e.target.value))}
                                        className="flex-1 h-2 bg-[#E5E7EB] rounded-lg appearance-none cursor-pointer accent-[var(--color-primary-hover)]"
                                    />
                                    <span className="text-2xl font-bold text-primary w-12 text-center">{workQuality}</span>
                                </div>
                                <p className="text-xs text-[#64748B] mt-1">1 = Poor, 5 = Excellent</p>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-[#212121] mb-2">
                                    Communication & Behavior <span className="text-red-500">*</span>
                                </label>
                                <div className="flex items-center gap-4">
                                    <input
                                        type="range" min="1" max="5" value={communicationBehavior}
                                        onChange={(e) => setCommunicationBehavior(parseInt(e.target.value))}
                                        className="flex-1 h-2 bg-[#E5E7EB] rounded-lg appearance-none cursor-pointer accent-[var(--color-primary-hover)]"
                                    />
                                    <span className="text-2xl font-bold text-primary w-12 text-center">{communicationBehavior}</span>
                                </div>
                                <p className="text-xs text-[#64748B] mt-1">1 = Needs Improvement, 5 = Outstanding</p>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-[#212121] mb-2">Key Strengths</label>
                                <textarea value={strengths} onChange={(e) => setStrengths(e.target.value)} rows={3}
                                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] text-sm resize-none"
                                    placeholder="What does this employee do particularly well?" />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-[#212121] mb-2">Areas of Improvement</label>
                                <textarea value={areasOfImprovement} onChange={(e) => setAreasOfImprovement(e.target.value)} rows={3}
                                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] text-sm resize-none"
                                    placeholder="What areas could benefit from development?" />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-[#212121] mb-2">Overall Remarks</label>
                                <textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={4}
                                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] text-sm resize-none"
                                    placeholder="Additional comments or observations..." />
                            </div>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="bg-white rounded-lg shadow-sm border border-[#E5E7EB] p-6">
                        <div className="flex items-center justify-between gap-4">
                            <p className="text-xs text-[#64748B]">
                                <strong>Draft:</strong> Save for later editing.{" "}
                                <strong>Submit to HR:</strong> Lock review and send for HR approval before employee can see it.
                            </p>
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={handleSaveDraft}
                                    disabled={saving || submitting}
                                    className="flex items-center gap-2 px-4 py-2.5 bg-white border-2 border-[var(--color-primary-hover)] text-primary rounded-lg text-sm font-semibold hover:bg-[#F8F7FF] transition-all duration-200 disabled:opacity-50"
                                >
                                    <FaSave className="text-xs" />
                                    Save as Draft
                                </button>
                                <button
                                    onClick={handleSubmitToHR}
                                    disabled={saving || submitting}
                                    className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[var(--color-primary-hover)] to-[#9575CD] text-white rounded-lg text-sm font-semibold shadow-sm hover:shadow-md transition-all duration-300 disabled:opacity-50"
                                >
                                    <FaPaperPlane className="text-xs" />
                                    {submitting ? "Submitting..." : "Submit to HR"}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
