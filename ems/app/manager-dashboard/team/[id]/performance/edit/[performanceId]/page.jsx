"use client";
import logger from "@/utils/logger";

import { useAuth } from "@/context/AuthContext";
import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import axios from "@/utils/axios";
import { FaChartLine, FaArrowLeft, FaSave, FaPaperPlane, FaUndo } from "react-icons/fa";
import { showSuccess, showError } from "@/utils/toast";


export default function EditPerformancePage() {
    const { user } = useAuth();
    const params = useParams();
    const router = useRouter();
    const employeeId = params.id;
    const performanceId = params.performanceId;

    const [employee, setEmployee] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [systemMetrics, setSystemMetrics] = useState(null);
    const [returnReason, setReturnReason] = useState("");

    const [month, setMonth] = useState(new Date().getMonth() + 1);
    const [year, setYear] = useState(new Date().getFullYear());
    const [workQuality, setWorkQuality] = useState(3);
    const [communicationBehavior, setCommunicationBehavior] = useState(3);
    const [remarks, setRemarks] = useState("");
    const [strengths, setStrengths] = useState("");
    const [areasOfImprovement, setAreasOfImprovement] = useState("");
    const [currentStatus, setCurrentStatus] = useState("Draft");

    useEffect(() => {
        const fetchData = async () => {
            if (!user || !employeeId || !performanceId) return;

            try {
                setLoading(true);

                const empResponse = await axios.get(`/employee/${employeeId}`, {
                    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
                });
                setEmployee(empResponse.data.employee || empResponse.data);

                const perfResponse = await axios.get(`/performance/${employeeId}/all`, {
                    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
                });

                const performance = perfResponse.data.data.find((p) => p._id === performanceId);

                if (!performance) {
                    throw new Error("Performance record not found");
                }

                // Block editing locked reviews
                if (["Submitted", "Published", "Final"].includes(performance.status)) {
                    showError(`Cannot edit a review with status "${performance.status}"`);
                    router.back();
                    return;
                }

                setMonth(performance.month);
                setYear(performance.year);
                setWorkQuality(performance.workQuality);
                setCommunicationBehavior(performance.communicationBehavior);
                setRemarks(performance.remarks || "");
                setStrengths(performance.strengths || "");
                setAreasOfImprovement(performance.areasOfImprovement || "");
                setCurrentStatus(performance.status);
                setReturnReason(performance.returnReason || "");

                const metricsResponse = await axios.get(
                    `/performance/${employeeId}/metrics?month=${performance.month}&year=${performance.year}`,
                    { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
                );
                if (metricsResponse.data.success) {
                    setSystemMetrics(metricsResponse.data.metrics);
                }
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

            // Save current edits first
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
                                    Edit Performance Review
                                    {currentStatus === "Returned" && (
                                        <span className="ml-3 text-sm font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-md border border-orange-200">
                                            Returned for Correction
                                        </span>
                                    )}
                                </h1>
                                <p className="text-xs text-[#64748B] font-normal mt-0.5">
                                    {employee?.name} ({employee?.employeeId})
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Return reason banner */}
                {currentStatus === "Returned" && returnReason && (
                    <div className="mb-6 p-4 bg-orange-50 border-l-4 border-orange-500 rounded-r-lg flex items-start gap-3">
                        <FaUndo className="text-orange-500 mt-0.5 flex-shrink-0" />
                        <div>
                            <p className="text-sm font-bold text-orange-800">HR Return Reason</p>
                            <p className="text-sm text-orange-700 mt-0.5">{returnReason}</p>
                        </div>
                    </div>
                )}

                <div className="space-y-6">
                    {/* Period (Read-only) */}
                    <div className="bg-white rounded-lg shadow-sm border border-[#E5E7EB] p-6">
                        <h2 className="text-sm font-semibold text-[#212121] uppercase mb-4">Review Period</h2>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-[#64748B] mb-2">Month</label>
                                <input type="text" value={new Date(2000, month - 1).toLocaleString("default", { month: "long" })} disabled
                                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg bg-[#F8FAFC] text-sm text-[#64748B]" />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-[#64748B] mb-2">Year</label>
                                <input type="text" value={year} disabled
                                    className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg bg-[#F8FAFC] text-sm text-[#64748B]" />
                            </div>
                        </div>
                        <p className="text-xs text-[#F59E0B] mt-2">⚠️ Period cannot be changed after creation</p>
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
                                    <input type="range" min="1" max="5" value={workQuality}
                                        onChange={(e) => setWorkQuality(parseInt(e.target.value))}
                                        className="flex-1 h-2 bg-[#E5E7EB] rounded-lg appearance-none cursor-pointer accent-[var(--color-primary-hover)]" />
                                    <span className="text-2xl font-bold text-primary w-12 text-center">{workQuality}</span>
                                </div>
                                <p className="text-xs text-[#64748B] mt-1">1 = Poor, 5 = Excellent</p>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-[#212121] mb-2">
                                    Communication & Behavior <span className="text-red-500">*</span>
                                </label>
                                <div className="flex items-center gap-4">
                                    <input type="range" min="1" max="5" value={communicationBehavior}
                                        onChange={(e) => setCommunicationBehavior(parseInt(e.target.value))}
                                        className="flex-1 h-2 bg-[#E5E7EB] rounded-lg appearance-none cursor-pointer accent-[var(--color-primary-hover)]" />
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
                                <strong>Submit to HR:</strong> Send for HR approval — employee cannot see until HR publishes.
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
