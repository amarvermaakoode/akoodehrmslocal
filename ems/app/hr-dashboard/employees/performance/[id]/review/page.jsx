"use client";
import logger from "@/utils/logger";

import axios from "@/utils/axios";
import { useParams, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import {
    FaArrowLeft, FaSave, FaCheckCircle, FaExclamationTriangle,
    FaStar, FaInfoCircle, FaChartLine, FaShieldAlt,
    FaLock, FaCalculator, FaUndo
} from "react-icons/fa";
import Link from "next/link";
import { showSuccess, showError } from "@/utils/toast";

const months = [
    "January","February","March","April","May","June",
    "July","August","September","October","November","December"
];

export default function HRReviewEditPage() {
    const { id } = useParams();
    const router = useRouter();
    const { user } = useAuth();

    const [employee, setEmployee] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [publishing, setPublishing] = useState(false);
    const [returning, setReturning] = useState(false);
    const [existingReview, setExistingReview] = useState(null);

    const [formData, setFormData] = useState({
        month: new Date().getMonth() + 1,
        year: new Date().getFullYear(),
        workQuality: 3,
        communicationBehavior: 3,
        remarks: "",
        strengths: "",
        areasOfImprovement: "",
    });

    const [systemMetrics, setSystemMetrics] = useState({
        attendanceConsistency: 0,
        punctuality: 0,
        attendanceStats: { present: 0, absent: 0, late: 0, leave: 0 }
    });

    const [returnModal, setReturnModal] = useState(false);
    const [returnReason, setReturnReason] = useState("");

    const isPublished = existingReview?.status === "Published" || existingReview?.status === "Final";
    const isSubmitted = existingReview?.status === "Submitted";

    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);
                const token = localStorage.getItem("token");
                const headers = { Authorization: `Bearer ${token}` };

                const [empRes, metricsRes, perfRes] = await Promise.all([
                    axios.get(`/employee/${id}`, { headers }),
                    axios.get(`/performance/${id}/metrics?month=${formData.month}&year=${formData.year}`, { headers }),
                    axios.get(`/performance/${id}?month=${formData.month}&year=${formData.year}`, { headers })
                ]);

                if (empRes.data.success) setEmployee(empRes.data.employee);
                if (metricsRes.data.success) setSystemMetrics(metricsRes.data.metrics);

                if (perfRes.data.success && perfRes.data.data) {
                    const existing = perfRes.data.data;
                    setExistingReview(existing);
                    setFormData({
                        month: existing.month,
                        year: existing.year,
                        workQuality: existing.workQuality,
                        communicationBehavior: existing.communicationBehavior,
                        remarks: existing.remarks || "",
                        strengths: existing.strengths || "",
                        areasOfImprovement: existing.areasOfImprovement || "",
                    });
                } else {
                    setExistingReview(null);
                }
            } catch (err) {
                logger.error("Error fetching data:", err);
                showError("Failed to load performance data");
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [id]);

    // Redirect if not HR/admin
    useEffect(() => {
        if (user && !["hr", "superadmin", "admin"].includes(user.role)) {
            showError("Access denied: HR role required");
            router.back();
        }
    }, [user, router]);

    const handleChange = (e) => {
        if (isPublished) return;
        setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleRatingChange = (name, value) => {
        if (isPublished) return;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSaveEdits = async () => {
        if (!isSubmitted) { showError("Only Submitted reviews can be edited by HR"); return; }

        try {
            setSaving(true);
            const res = await axios.put(`/performance/${id}/hr-edit`, {
                month: formData.month,
                year: formData.year,
                workQuality: formData.workQuality,
                communicationBehavior: formData.communicationBehavior,
                remarks: formData.remarks,
                strengths: formData.strengths,
                areasOfImprovement: formData.areasOfImprovement,
            }, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });

            if (res.data.success) {
                showSuccess("Review edits saved");
                setExistingReview(res.data.data);
            }
        } catch (err) {
            showError(err.response?.data?.message || "Failed to save edits");
        } finally {
            setSaving(false);
        }
    };

    const handlePublish = async () => {
        if (!confirm(`Publish this review for ${employee?.name}? The employee will be able to see it immediately and it cannot be undone.`)) return;

        try {
            setPublishing(true);
            const res = await axios.post(
                `/performance/${id}/publish`,
                { month: formData.month, year: formData.year },
                { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
            );
            if (res.data.success) {
                showSuccess("Review published — employee can now view it");
                router.push(`/hr-dashboard/employees/performance/queue`);
            }
        } catch (err) {
            showError(err.response?.data?.message || "Failed to publish review");
        } finally {
            setPublishing(false);
        }
    };

    const handleReturn = async () => {
        if (!returnReason.trim() || returnReason.trim().length < 5) {
            showError("Please provide a return reason (minimum 5 characters)");
            return;
        }
        try {
            setReturning(true);
            const res = await axios.post(
                `/performance/${id}/return`,
                { month: formData.month, year: formData.year, returnReason: returnReason.trim() },
                { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
            );
            if (res.data.success) {
                showSuccess("Review returned to Manager for correction");
                router.push(`/hr-dashboard/employees/performance/queue`);
            }
        } catch (err) {
            showError(err.response?.data?.message || "Failed to return review");
        } finally {
            setReturning(false);
        }
    };

    const calculateOverallScore = () => {
        const qualityScore = (formData.workQuality / 5) * 100;
        const commScore = (formData.communicationBehavior / 5) * 100;
        return Math.round(
            (0.3 * systemMetrics.attendanceConsistency) +
            (0.2 * systemMetrics.punctuality) +
            (0.3 * qualityScore) +
            (0.2 * commScore)
        );
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[#F4F5F7] flex items-center justify-center">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-[var(--color-primary)] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-[#64748B] font-medium">Loading Performance Review...</p>
                </div>
            </div>
        );
    }

    if (!existingReview) {
        return (
            <div className="min-h-screen bg-[#F4F5F7] flex items-center justify-center">
                <div className="text-center bg-white rounded-2xl p-10 shadow-sm border border-[#E5E7EB] max-w-sm">
                    <FaChartLine className="mx-auto text-4xl text-gray-300 mb-4" />
                    <h2 className="text-lg font-bold text-[#212121] mb-2">No Submitted Review Found</h2>
                    <p className="text-sm text-[#64748B] mb-6">There is no submitted review for this employee for the selected period.</p>
                    <Link
                        href="/hr-dashboard/employees/performance/queue"
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl text-sm font-bold"
                    >
                        Back to Queue
                    </Link>
                </div>
            </div>
        );
    }

    const overallScore = calculateOverallScore();

    return (
        <div className="min-h-screen bg-[#F4F5F7] p-6">
            <div className="max-w-6xl mx-auto">

                {/* Navigation */}
                <Link
                    href="/hr-dashboard/employees/performance/queue"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-[#5E35B1] mb-4 transition-colors"
                >
                    <FaArrowLeft className="text-[10px]" />
                    Back to Approval Queue
                </Link>

                {/* Page Header */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#E5E7EB] mb-6">
                    <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-4">
                            <div className="w-14 h-14 bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-primary-hover)] rounded-xl flex items-center justify-center flex-shrink-0">
                                <FaShieldAlt className="text-white text-2xl" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-bold text-[#212121] mb-1">HR Review — Edit & Publish</h1>
                                <p className="text-sm text-[#64748B]">
                                    Reviewing submission for <span className="font-semibold text-primary">{employee?.name}</span> ({employee?.employeeId})
                                </p>
                            </div>
                        </div>
                        {isPublished && (
                            <div className="flex items-center gap-2 px-4 py-2 bg-[#D1FAE5] border border-[#86EFAC] rounded-xl">
                                <FaLock className="text-[#065F46] text-sm" />
                                <span className="text-sm font-bold text-[#065F46]">Published & Locked</span>
                            </div>
                        )}
                        {isSubmitted && (
                            <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 border border-blue-200 rounded-xl">
                                <span className="text-sm font-bold text-blue-700">Awaiting Approval</span>
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-4 gap-4 pt-4 border-t border-[#F1F5F9]">
                        <div>
                            <p className="text-[10px] text-[#94A3B8] uppercase font-bold tracking-wider mb-1">Review Period</p>
                            <p className="text-sm font-semibold text-[#212121]">
                                {months[formData.month - 1]} {formData.year}
                            </p>
                        </div>
                        <div>
                            <p className="text-[10px] text-[#94A3B8] uppercase font-bold tracking-wider mb-1">Submitted By</p>
                            <p className="text-sm font-semibold text-[#212121]">
                                {existingReview.submittedBy?.name || existingReview.reviewedBy?.name || "Manager"}
                            </p>
                        </div>
                        <div>
                            <p className="text-[10px] text-[#94A3B8] uppercase font-bold tracking-wider mb-1">Submitted At</p>
                            <p className="text-sm font-semibold text-[#212121]">
                                {existingReview.submittedAt
                                    ? new Date(existingReview.submittedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
                                    : "—"}
                            </p>
                        </div>
                        <div>
                            <p className="text-[10px] text-[#94A3B8] uppercase font-bold tracking-wider mb-1">HR Reviewer</p>
                            <p className="text-sm font-semibold text-[#212121]">{user?.name || "HR"}</p>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                    {/* Main Content */}
                    <div className="lg:col-span-2 space-y-6">

                        {/* Section A: System Metrics */}
                        <div className="bg-white rounded-2xl shadow-sm border border-[#E5E7EB] overflow-hidden">
                            <div className="bg-gradient-to-r from-[#F8FAFC] to-white px-6 py-4 border-b border-[#E5E7EB]">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <FaShieldAlt className="text-primary" />
                                        <h2 className="text-base font-bold text-[#212121]">Section A: System-Derived Data</h2>
                                    </div>
                                    <span className="px-3 py-1 bg-[#E0F2FE] text-[#0369A1] text-[9px] font-bold uppercase tracking-wider rounded-full">Auto-Calculated</span>
                                </div>
                                <p className="text-xs text-[#64748B] mt-2 flex items-center gap-1">
                                    <FaInfoCircle className="text-[10px]" />
                                    Derived from attendance records — cannot be edited
                                </p>
                            </div>
                            <div className="p-6">
                                <div className="grid grid-cols-4 gap-4">
                                    <div className="text-center p-4 bg-gradient-to-br from-[#F0F9FF] to-[#E0F2FE] rounded-xl border border-[#BAE6FD]">
                                        <p className="text-[9px] text-[#0369A1] uppercase font-bold tracking-wider mb-1">Attendance %</p>
                                        <p className="text-2xl font-black text-[#0C4A6E]">{systemMetrics.attendanceConsistency}%</p>
                                    </div>
                                    <div className="text-center p-4 bg-gradient-to-br from-[#F0FDF4] to-[#DCFCE7] rounded-xl border border-[#BBF7D0]">
                                        <p className="text-[9px] text-[#15803D] uppercase font-bold tracking-wider mb-1">Punctuality %</p>
                                        <p className="text-2xl font-black text-[#166534]">{systemMetrics.punctuality}%</p>
                                    </div>
                                    <div className="text-center p-4 bg-gradient-to-br from-[#FEF3C7] to-[#FDE68A] rounded-xl border border-[#FDE047]">
                                        <p className="text-[9px] text-[#92400E] uppercase font-bold tracking-wider mb-1">Present Days</p>
                                        <p className="text-2xl font-black text-[#78350F]">{systemMetrics.attendanceStats.present}</p>
                                    </div>
                                    <div className="text-center p-4 bg-gradient-to-br from-[#FEE2E2] to-[#FECACA] rounded-xl border border-[#FCA5A5]">
                                        <p className="text-[9px] text-[#991B1B] uppercase font-bold tracking-wider mb-1">Absent Days</p>
                                        <p className="text-2xl font-black text-[#7F1D1D]">{systemMetrics.attendanceStats.absent}</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Section B: Evaluation */}
                        <div className="bg-white rounded-2xl shadow-sm border border-[#E5E7EB] overflow-hidden">
                            <div className="bg-gradient-to-r from-[#F8FAFC] to-white px-6 py-4 border-b border-[#E5E7EB]">
                                <div className="flex items-center justify-between">
                                    <h2 className="text-base font-bold text-[#212121]">Section B: Manager Evaluation</h2>
                                    {isPublished && (
                                        <span className="px-3 py-1 bg-[#FEE2E2] text-[#991B1B] text-[9px] font-bold uppercase tracking-wider rounded-full flex items-center gap-1">
                                            <FaLock className="text-[8px]" /> Read-Only
                                        </span>
                                    )}
                                    {isSubmitted && (
                                        <span className="px-3 py-1 bg-blue-50 text-blue-700 text-[9px] font-bold uppercase tracking-wider rounded-full">
                                            HR Editable
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-[#64748B] mt-2">
                                    {isSubmitted ? "HR can adjust ratings and feedback before publishing" : "Manager's evaluation — read-only after publishing"}
                                </p>
                            </div>

                            <div className="p-6 space-y-6">
                                <div className="grid grid-cols-2 gap-6">
                                    <div>
                                        <label className="text-xs font-bold text-[#475569] uppercase tracking-wider mb-2 block">Work Quality Rating</label>
                                        <div className="flex gap-1.5 mb-2">
                                            {[1,2,3,4,5].map((star) => (
                                                <button key={star} onClick={() => handleRatingChange("workQuality", star)}
                                                    disabled={isPublished}
                                                    className={`transition-all ${!isPublished ? 'hover:scale-110 active:scale-95 cursor-pointer' : 'cursor-not-allowed opacity-60'}`}
                                                >
                                                    <FaStar className={`text-2xl ${star <= formData.workQuality ? 'text-[#F59E0B]' : 'text-[#E5E7EB]'}`} />
                                                </button>
                                            ))}
                                        </div>
                                        <p className="text-[10px] text-[#64748B]">Output quality, accuracy, and attention to detail</p>
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-[#475569] uppercase tracking-wider mb-2 block">Communication & Behavior</label>
                                        <div className="flex gap-1.5 mb-2">
                                            {[1,2,3,4,5].map((star) => (
                                                <button key={star} onClick={() => handleRatingChange("communicationBehavior", star)}
                                                    disabled={isPublished}
                                                    className={`transition-all ${!isPublished ? 'hover:scale-110 active:scale-95 cursor-pointer' : 'cursor-not-allowed opacity-60'}`}
                                                >
                                                    <FaStar className={`text-2xl ${star <= formData.communicationBehavior ? 'text-primary' : 'text-[#E5E7EB]'}`} />
                                                </button>
                                            ))}
                                        </div>
                                        <p className="text-[10px] text-[#64748B]">Team collaboration and professional conduct</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-xs font-bold text-[#475569] uppercase tracking-wider mb-2 block">Key Strengths</label>
                                        <textarea name="strengths" value={formData.strengths} onChange={handleChange}
                                            disabled={isPublished} rows={3}
                                            className={`w-full p-3 bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl text-sm resize-none focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none ${isPublished ? 'opacity-60 cursor-not-allowed' : ''}`}
                                            placeholder="Notable achievements and positive attributes..." />
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-[#475569] uppercase tracking-wider mb-2 block">Areas of Improvement</label>
                                        <textarea name="areasOfImprovement" value={formData.areasOfImprovement} onChange={handleChange}
                                            disabled={isPublished} rows={3}
                                            className={`w-full p-3 bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl text-sm resize-none focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none ${isPublished ? 'opacity-60 cursor-not-allowed' : ''}`}
                                            placeholder="Growth opportunities and skill gaps..." />
                                    </div>
                                </div>

                                <div>
                                    <label className="text-xs font-bold text-[#475569] uppercase tracking-wider mb-2 block">Remarks</label>
                                    <textarea name="remarks" value={formData.remarks} onChange={handleChange}
                                        disabled={isPublished} rows={3}
                                        className={`w-full p-3 bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl text-sm resize-none focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none ${isPublished ? 'opacity-60 cursor-not-allowed' : ''}`}
                                        placeholder="Summary and action plan..." />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right Sidebar */}
                    <div className="space-y-6">
                        {/* Score Summary */}
                        <div className="bg-gradient-to-br from-[#FFF8E1] via-[#FFFDE7] to-[#FFF9C4] rounded-2xl p-6 shadow-sm border border-[#FFF176]">
                            <div className="text-center">
                                <div className="flex items-center justify-center gap-2 mb-3">
                                    <FaCalculator className="text-[#A87E00] text-sm" />
                                    <p className="text-[10px] text-[#A87E00] uppercase font-bold tracking-widest">Overall Score</p>
                                </div>
                                <div className="relative w-28 h-28 mx-auto mb-4">
                                    <svg className="w-full h-full transform -rotate-90">
                                        <circle cx="56" cy="56" r="50" stroke="rgba(168,126,0,0.1)" strokeWidth="8" fill="transparent" />
                                        <circle cx="56" cy="56" r="50" stroke="#F59E0B" strokeWidth="8" fill="transparent"
                                            strokeDasharray={314} strokeDashoffset={314 - (314 * overallScore) / 100}
                                            strokeLinecap="round" className="transition-all duration-500" />
                                    </svg>
                                    <span className="absolute inset-0 flex items-center justify-center text-3xl font-black text-[#856404]">
                                        {overallScore}%
                                    </span>
                                </div>
                                <p className="text-sm font-bold text-[#856404]">
                                    {overallScore >= 80 ? "Exceeding Expectations" : overallScore >= 60 ? "Meeting Expectations" : "Needs Improvement"}
                                </p>
                            </div>
                        </div>

                        {/* HR Action Controls */}
                        <div className="bg-white rounded-2xl p-5 shadow-sm border border-[#E5E7EB]">
                            <p className="text-xs font-bold text-[#475569] uppercase tracking-wider mb-4">HR Actions</p>

                            {isPublished ? (
                                <div className="flex items-center gap-2 p-3 bg-[#D1FAE5] rounded-xl">
                                    <FaLock className="text-[#065F46] flex-shrink-0" />
                                    <p className="text-[10px] text-[#065F46] leading-tight">
                                        Published and permanently locked. Employee can view this review.
                                    </p>
                                </div>
                            ) : isSubmitted ? (
                                <div className="space-y-2">
                                    <button onClick={handleSaveEdits} disabled={saving || publishing || returning}
                                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-white border-2 border-[#E5E7EB] text-[#475569] hover:border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-xl text-sm font-bold transition-all disabled:opacity-50"
                                    >
                                        <FaSave className="text-xs" />
                                        {saving ? "Saving..." : "Save Edits"}
                                    </button>
                                    <button onClick={() => { setReturnModal(true); setReturnReason(""); }}
                                        disabled={saving || publishing || returning}
                                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-orange-50 border border-orange-200 text-orange-700 hover:bg-orange-100 rounded-xl text-sm font-bold transition-all disabled:opacity-50"
                                    >
                                        <FaUndo className="text-xs" />
                                        Return to Manager
                                    </button>
                                    <button onClick={handlePublish} disabled={saving || publishing || returning}
                                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white rounded-xl text-sm font-bold shadow-lg hover:shadow-xl transition-all disabled:opacity-50"
                                    >
                                        <FaCheckCircle className="text-xs" />
                                        {publishing ? "Publishing..." : "Publish Review"}
                                    </button>
                                </div>
                            ) : (
                                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl">
                                    <p className="text-xs text-amber-700 font-medium">
                                        This review has not been submitted by the Manager yet. Only Submitted reviews can be published by HR.
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Workflow reminder */}
                        {isSubmitted && (
                            <div className="bg-gradient-to-br from-[#FFFBEB] to-[#FEF3C7] rounded-2xl p-5 border border-[#FDE047]">
                                <div className="flex gap-3">
                                    <FaExclamationTriangle className="text-[#B45309] text-lg mt-0.5 flex-shrink-0" />
                                    <div>
                                        <p className="text-xs font-bold text-[#92400E] mb-2">Publishing Checklist</p>
                                        <ul className="text-[10px] text-[#B45309] space-y-1.5 leading-relaxed">
                                            <li>• Ratings are fair and consistent</li>
                                            <li>• Strengths and improvements are documented</li>
                                            <li>• Remarks are professional and complete</li>
                                            <li>• Once published, employee will see this review immediately</li>
                                            <li>• Publishing is permanent and cannot be undone</li>
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Return Modal */}
            {returnModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center">
                                <FaExclamationTriangle className="text-orange-500" />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-[#212121]">Return to Manager</h2>
                                <p className="text-xs text-[#64748B]">{employee?.name} — {months[formData.month - 1]} {formData.year}</p>
                            </div>
                        </div>

                        <div className="mb-6">
                            <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2">
                                Return Reason <span className="text-red-500">*</span>
                            </label>
                            <textarea value={returnReason} onChange={(e) => setReturnReason(e.target.value)} rows={4}
                                placeholder="Explain what needs to be corrected before publishing..."
                                className="w-full px-4 py-3 bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 resize-none"
                            />
                            <p className="text-[10px] text-[#64748B] mt-1">{returnReason.length} characters (minimum 5)</p>
                        </div>

                        <div className="flex items-center gap-3 justify-end">
                            <button onClick={() => setReturnModal(false)}
                                className="px-5 py-2.5 text-sm font-bold text-[#475569] bg-[#F1F5F9] rounded-xl hover:bg-[#E2E8F0] transition-colors"
                            >
                                Cancel
                            </button>
                            <button disabled={returning || returnReason.trim().length < 5} onClick={handleReturn}
                                className="px-5 py-2.5 text-sm font-bold text-white bg-orange-500 rounded-xl hover:bg-orange-600 transition-colors disabled:opacity-50 flex items-center gap-2"
                            >
                                <FaUndo className="text-xs" />
                                {returning ? "Returning..." : "Return to Manager"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
