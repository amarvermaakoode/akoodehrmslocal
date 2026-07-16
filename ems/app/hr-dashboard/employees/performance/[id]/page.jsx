"use client";
import logger from "@/utils/logger";

import axios from "@/utils/axios";
import { useParams } from "next/navigation";
import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import Link from "next/link";
import UserAvatar from "@/components/ui/UserAvatar";
import {
    FaChartLine, FaClock, FaCheckCircle, FaTimesCircle,
    FaHourglassHalf, FaArrowLeft, FaLock, FaPaperPlane,
    FaUndo, FaExclamationTriangle, FaEdit, FaSave, FaTimes, FaStar
} from "react-icons/fa";
import ProgressBar from "@/components/performance/ProgressBar";
import { showSuccess, showError } from "@/utils/toast";

const STATUS_CONFIG = {
    Draft:      { label: "Draft",       className: "bg-amber-50 text-amber-700 border border-amber-200" },
    Returned:   { label: "Returned",    className: "bg-orange-50 text-orange-700 border border-orange-200" },
    Submitted:  { label: "Submitted — Awaiting HR Approval", className: "bg-blue-50 text-blue-700 border border-blue-200" },
    Published:  { label: "Published",   className: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
    Final:      { label: "Published",   className: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
};

export default function PerformanceSummaryPage() {
    const { id } = useParams();
    const { user: currentUser } = useAuth();
    const [employee, setEmployee] = useState(null);
    const [performanceData, setPerformanceData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [actionLoading, setActionLoading] = useState(false);

    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

    // Inline edit mode
    const [isEditMode, setIsEditMode] = useState(false);
    const [editForm, setEditForm] = useState({
        workQuality: 3,
        communicationBehavior: 3,
        strengths: "",
        areasOfImprovement: "",
        remarks: "",
    });

    // Return modal
    const [returnModal, setReturnModal] = useState(false);
    const [returnReason, setReturnReason] = useState("");

    const getMonthName = (m) => {
        const months = [
            "January", "February", "March", "April", "May", "June",
            "July", "August", "September", "October", "November", "December"
        ];
        return months[m - 1];
    };

    const years = [2024, 2025, 2026, 2027];
    const basePath = currentUser?.role === "superadmin" ? "/super-admin-dashboard" : "/hr-dashboard";

    useEffect(() => {
        const fetchAllData = async () => {
            try {
                setLoading(true);
                setIsEditMode(false);
                const [empRes, perfRes] = await Promise.all([
                    axios.get(`/employee/${id}`),
                    axios.get(`/performance/${id}?month=${selectedMonth}&year=${selectedYear}`)
                ]);

                if (empRes.data.success) setEmployee(empRes.data.employee);
                const perf = perfRes.data.success ? (perfRes.data.data || null) : null;
                setPerformanceData(perf);
                if (perf) {
                    setEditForm({
                        workQuality: perf.workQuality,
                        communicationBehavior: perf.communicationBehavior,
                        strengths: perf.strengths || "",
                        areasOfImprovement: perf.areasOfImprovement || "",
                        remarks: perf.remarks || "",
                    });
                }
            } catch (err) {
                logger.error(err);
                setError("Failed to load performance data");
            } finally {
                setLoading(false);
            }
        };
        fetchAllData();
    }, [id, selectedMonth, selectedYear]);

    useEffect(() => {
        const now = new Date();
        if (selectedYear === now.getFullYear() && selectedMonth > now.getMonth() + 1) {
            setSelectedMonth(now.getMonth() + 1);
        }
    }, [selectedYear, selectedMonth]);

    const enterEditMode = () => {
        setEditForm({
            workQuality: performanceData.workQuality,
            communicationBehavior: performanceData.communicationBehavior,
            strengths: performanceData.strengths || "",
            areasOfImprovement: performanceData.areasOfImprovement || "",
            remarks: performanceData.remarks || "",
        });
        setIsEditMode(true);
    };

    const cancelEditMode = () => {
        setIsEditMode(false);
        setEditForm({
            workQuality: performanceData.workQuality,
            communicationBehavior: performanceData.communicationBehavior,
            strengths: performanceData.strengths || "",
            areasOfImprovement: performanceData.areasOfImprovement || "",
            remarks: performanceData.remarks || "",
        });
    };

    // Live score preview while editing
    const computeScore = (wq, cb) => {
        if (!performanceData) return 0;
        return Math.round(
            (0.3 * performanceData.attendanceConsistency) +
            (0.2 * performanceData.punctuality) +
            (0.3 * (wq / 5) * 100) +
            (0.2 * (cb / 5) * 100)
        );
    };
    const displayScore = isEditMode
        ? computeScore(editForm.workQuality, editForm.communicationBehavior)
        : performanceData?.overallScore ?? 0;
    const displayRating = isEditMode
        ? Math.round((displayScore / 100) * 5 * 10) / 10
        : performanceData?.rating ?? 0;

    const handleSaveEdits = async () => {
        try {
            setActionLoading(true);
            const res = await axios.put(`/performance/${id}/hr-edit`, {
                month: selectedMonth,
                year: selectedYear,
                ...editForm,
            }, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });

            if (res.data.success) {
                showSuccess("Changes saved successfully");
                setPerformanceData(res.data.data);
                setIsEditMode(false);
            }
        } catch (err) {
            showError(err.response?.data?.message || "Failed to save changes");
        } finally {
            setActionLoading(false);
        }
    };

    const handlePublish = async () => {
        // If there are unsaved edits in edit mode, save first then publish
        if (isEditMode) {
            if (!confirm(`Save your edits and publish this review for ${employee?.name}? The employee will be able to see it immediately and this cannot be undone.`)) return;
        } else {
            if (!confirm(`Publish this review for ${employee?.name}? The employee will be able to see it immediately.`)) return;
        }

        try {
            setActionLoading(true);

            // Save any pending edits first
            if (isEditMode) {
                const saveRes = await axios.put(`/performance/${id}/hr-edit`, {
                    month: selectedMonth,
                    year: selectedYear,
                    ...editForm,
                }, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
                if (!saveRes.data.success) {
                    showError("Failed to save edits before publishing");
                    return;
                }
            }

            const res = await axios.post(
                `/performance/${id}/publish`,
                { month: selectedMonth, year: selectedYear },
                { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
            );
            if (res.data.success) {
                showSuccess("Review published — employee can now view it");
                setPerformanceData(res.data.data);
                setIsEditMode(false);
            }
        } catch (err) {
            showError(err.response?.data?.message || "Failed to publish review");
        } finally {
            setActionLoading(false);
        }
    };

    const handleReturn = async () => {
        if (!returnReason.trim() || returnReason.trim().length < 5) {
            showError("Please provide a return reason (minimum 5 characters)");
            return;
        }
        try {
            setActionLoading(true);
            const res = await axios.post(
                `/performance/${id}/return`,
                { month: selectedMonth, year: selectedYear, returnReason: returnReason.trim() },
                { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
            );
            if (res.data.success) {
                showSuccess("Review returned to Manager for correction");
                setPerformanceData(res.data.data);
                setReturnModal(false);
                setReturnReason("");
                setIsEditMode(false);
            }
        } catch (err) {
            showError(err.response?.data?.message || "Failed to return review");
        } finally {
            setActionLoading(false);
        }
    };

    if (loading) return <div className="p-8 text-center text-[#64748B]">Loading Performance Data...</div>;
    if (error || !employee) return <div className="p-8 text-center text-[#EF4444] font-semibold">{error || "Employee not found"}</div>;

    const statusCfg = performanceData ? (STATUS_CONFIG[performanceData.status] || STATUS_CONFIG.Draft) : null;
    const isSubmitted = performanceData?.status === "Submitted";
    const isPublished = performanceData?.status === "Published" || performanceData?.status === "Final";

    return (
        <div className="relative min-h-screen bg-[#F4F5F7] p-8">
            <div className="max-w-6xl mx-auto">

                <Link
                    href={`${basePath}/employees`}
                    className="inline-flex items-center gap-2 text-xs font-bold text-primary hover:text-primary-hover mb-6 transition-colors uppercase tracking-wider"
                >
                    <FaArrowLeft className="text-xs" />
                    Back to Employees
                </Link>

                {/* Employee Profile & Month/Year Selectors */}
                <div className="bg-white rounded-[32px] p-6 md:p-8 shadow-sm border border-[#E5E7EB] mb-8">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                        <div className="flex items-center gap-4 flex-col md:flex-row">
                            <UserAvatar
                                image={employee.userId?.profileImage}
                                name={employee.name}
                                className="w-16 h-16"
                                ringClass="border-2 border-[var(--color-primary)] bg-white shadow-sm rounded-full"
                            />
                            <div>
                                <h1 className="text-xl font-bold text-[#212121] capitalize mb-1">{employee.name}</h1>
                                <p className="text-xs text-[#64748B] font-semibold">{employee.designation || "Employee"} • {employee.departmentName || "General Department"}</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            <div className="flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Month</label>
                                <select value={selectedMonth} onChange={(e) => setSelectedMonth(Number(e.target.value))}
                                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-[#212121] outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all cursor-pointer min-w-[120px]"
                                >
                                    {[1,2,3,4,5,6,7,8,9,10,11,12].map((m) => (
                                        <option key={m} value={m}>{getMonthName(m)}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider">Year</label>
                                <select value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))}
                                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-[#212121] outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all cursor-pointer min-w-[90px]"
                                >
                                    {years.map((y) => <option key={y} value={y}>{y}</option>)}
                                </select>
                            </div>
                        </div>
                    </div>
                </div>

                {!performanceData ? (
                    <div className="bg-white rounded-3xl p-12 text-center shadow-sm border border-[#E5E7EB]">
                        <FaChartLine className="mx-auto text-4xl text-gray-200 mb-4" />
                        <h2 className="text-lg font-bold text-[#212121] mb-2">No Review for This Period</h2>
                        <p className="text-sm text-[#64748B]">No performance review has been submitted for {getMonthName(selectedMonth)} {selectedYear}.</p>
                    </div>
                ) : (
                    <>
                        {/* ── Status + Action Bar ── */}
                        <div className={`bg-white rounded-2xl p-5 shadow-sm mb-8 flex flex-wrap items-center justify-between gap-4 transition-all ${isEditMode ? "border-2 border-blue-400" : "border border-[#E5E7EB]"}`}>
                            <div className="flex items-center gap-3">
                                <span className={`px-3 py-1.5 rounded-lg text-xs font-bold ${statusCfg?.className}`}>
                                    {statusCfg?.label}
                                </span>
                                {isEditMode && (
                                    <span className="px-3 py-1.5 bg-blue-100 text-blue-700 rounded-lg text-xs font-bold animate-pulse">
                                        Editing Mode Active
                                    </span>
                                )}
                                {isPublished && !isEditMode && (
                                    <div className="flex items-center gap-1.5 text-xs text-emerald-700">
                                        <FaLock className="text-[10px]" />
                                        <span>Locked — visible to employee</span>
                                    </div>
                                )}
                            </div>

                            {isSubmitted && (
                                <div className="flex items-center gap-2 flex-wrap">
                                    {isEditMode ? (
                                        <>
                                            <button disabled={actionLoading} onClick={cancelEditMode}
                                                className="flex items-center gap-2 px-4 py-2 text-sm font-bold bg-[#F1F5F9] text-[#475569] rounded-xl hover:bg-[#E2E8F0] transition-colors disabled:opacity-50"
                                            >
                                                <FaTimes className="text-xs" />
                                                Cancel
                                            </button>
                                            <button disabled={actionLoading} onClick={handleSaveEdits}
                                                className="flex items-center gap-2 px-4 py-2 text-sm font-bold bg-blue-500 text-white rounded-xl hover:bg-blue-600 transition-colors disabled:opacity-50 shadow-sm"
                                            >
                                                <FaSave className="text-xs" />
                                                {actionLoading ? "Saving..." : "Save Changes"}
                                            </button>
                                        </>
                                    ) : (
                                        <button disabled={actionLoading} onClick={enterEditMode}
                                            className="flex items-center gap-2 px-4 py-2 text-sm font-bold bg-[#F1F5F9] text-[#475569] rounded-xl hover:bg-[#E2E8F0] transition-colors disabled:opacity-50"
                                        >
                                            <FaEdit className="text-xs" />
                                            Edit Before Publishing
                                        </button>
                                    )}
                                    <button disabled={actionLoading} onClick={() => { setReturnModal(true); setReturnReason(""); }}
                                        className="flex items-center gap-2 px-4 py-2 text-sm font-bold bg-orange-50 text-orange-700 border border-orange-200 rounded-xl hover:bg-orange-100 transition-colors disabled:opacity-50"
                                    >
                                        <FaUndo className="text-xs" />
                                        Return to Manager
                                    </button>
                                    <button disabled={actionLoading} onClick={handlePublish}
                                        className="flex items-center gap-2 px-4 py-2 text-sm font-bold bg-emerald-500 text-white rounded-xl hover:bg-emerald-600 transition-colors disabled:opacity-50 shadow-sm"
                                    >
                                        <FaCheckCircle className="text-xs" />
                                        {actionLoading ? "Publishing..." : "Publish Review"}
                                    </button>
                                </div>
                            )}

                            {!isSubmitted && !isPublished && (
                                <p className="text-xs text-[#64748B]">
                                    {performanceData.status === "Returned"
                                        ? "Returned to Manager — awaiting resubmission"
                                        : "Draft — not yet submitted by Manager"}
                                </p>
                            )}
                        </div>

                        {/* Submission banner */}
                        {isSubmitted && !isEditMode && (
                            <div className="mb-6 p-4 bg-blue-50 border-l-4 border-blue-500 rounded-r-2xl flex items-start gap-3">
                                <FaPaperPlane className="text-blue-500 mt-0.5 flex-shrink-0" />
                                <div>
                                    <p className="text-sm font-bold text-blue-800">Awaiting HR Approval</p>
                                    <p className="text-xs text-blue-600 mt-0.5">
                                        Submitted by {performanceData.submittedBy?.name || performanceData.reviewedBy?.name || "Manager"}
                                        {performanceData.submittedAt && (
                                            <> on {new Date(performanceData.submittedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</>
                                        )}
                                        . Review and publish or return for corrections.
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Edit mode info banner */}
                        {isEditMode && (
                            <div className="mb-6 p-4 bg-blue-50 border-l-4 border-blue-400 rounded-r-2xl flex items-start gap-3">
                                <FaEdit className="text-blue-500 mt-0.5 flex-shrink-0" />
                                <div>
                                    <p className="text-sm font-bold text-blue-800">Edit Mode — Changes are not saved yet</p>
                                    <p className="text-xs text-blue-600 mt-0.5">Modify the ratings and feedback below. Click <strong>Save Changes</strong> to save, or <strong>Publish Review</strong> to save and publish in one step.</p>
                                </div>
                            </div>
                        )}

                        {/* ── LAYER 1: Progress + Score ── */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-10">
                            <div className="lg:col-span-2 bg-white rounded-3xl p-8 shadow-sm border border-[#E5E7EB]">
                                <div className="flex justify-between items-center mb-8">
                                    <h2 className="text-xl font-bold text-[#212121]">Progress Overall</h2>
                                    <span className="px-3 py-1 bg-[var(--color-primary)] text-white text-xs font-bold rounded-full uppercase">Monthly Snapshot</span>
                                </div>
                                {/* Attendance metrics — always read-only */}
                                <ProgressBar label="Attendance Consistency" value={performanceData.attendanceConsistency} color="var(--color-primary-hover)" />
                                <ProgressBar label="Punctuality" value={performanceData.punctuality} color="#14B8A6" />
                                {/* Work Quality — live if editing */}
                                <ProgressBar
                                    label={isEditMode ? "Work Quality (editing)" : "Work Quality"}
                                    value={isEditMode ? editForm.workQuality * 20 : performanceData.workQuality * 20}
                                    color="#F59E0B"
                                />
                                {/* Communication — live if editing */}
                                <ProgressBar
                                    label={isEditMode ? "Communication & Behavior (editing)" : "Communication & Behavior"}
                                    value={isEditMode ? editForm.communicationBehavior * 20 : performanceData.communicationBehavior * 20}
                                    color="var(--color-primary)"
                                />
                            </div>

                            <div className="flex flex-col gap-6">
                                {/* Score card — live preview when editing */}
                                <div className="bg-gradient-to-br from-[#FFF8E1] to-[#FFFDE7] rounded-3xl p-8 shadow-sm border border-[#FFF9C4] relative overflow-hidden">
                                    <div className="relative z-10">
                                        <p className="text-[#A87E00] text-xs font-bold uppercase tracking-widest mb-6">
                                            {isEditMode ? "Live Score Preview" : "Monthly Performance Score"}
                                        </p>
                                        <div className="flex items-center justify-center mb-6">
                                            <div className="relative w-32 h-32 flex items-center justify-center">
                                                <svg className="w-full h-full transform -rotate-90">
                                                    <circle cx="64" cy="64" r="58" stroke="rgba(168,126,0,0.1)" strokeWidth="10" fill="transparent" />
                                                    <circle cx="64" cy="64" r="58" stroke="#F59E0B" strokeWidth="10" fill="transparent"
                                                        strokeDasharray={364} strokeDashoffset={364 - (364 * displayScore) / 100}
                                                        strokeLinecap="round" className="transition-all duration-300 ease-in-out" />
                                                </svg>
                                                <span className="absolute text-3xl font-black text-[#856404]">{displayScore}%</span>
                                            </div>
                                        </div>
                                        <h3 className="text-lg font-bold text-[#856404] uppercase">
                                            {displayScore >= 80 ? "Exceeding Expectations" : displayScore >= 60 ? "Solid Performance" : "Needs Improvement"}
                                        </h3>
                                    </div>
                                    <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/30 rounded-full blur-3xl"></div>
                                </div>

                                <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#E5E7EB]">
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="p-3 bg-[#F4F5F7] rounded-xl text-center">
                                            <p className="text-[10px] text-[#64748B] uppercase font-bold mb-1">Rating</p>
                                            <p className="text-lg font-black text-[#14B8A6]">{displayRating.toFixed(1)}/5.0</p>
                                        </div>
                                        <div className="p-3 bg-[#F4F5F7] rounded-xl text-center">
                                            <p className="text-[10px] text-[#64748B] uppercase font-bold mb-1">Status</p>
                                            <p className={`text-xs font-bold uppercase ${isPublished ? "text-[#10B981]" : isSubmitted ? "text-blue-600" : "text-[#F59E0B]"}`}>
                                                {isPublished ? "Published" : isSubmitted ? "Submitted" : performanceData.status}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* ── LAYER 2: Attendance Stats + Feedback ── */}
                        <div className="bg-white rounded-3xl shadow-sm border border-[#E5E7EB] overflow-hidden mb-10">
                            <div className="p-8 border-b border-[#F1F5F9] bg-[#F8FAFC] flex justify-between items-center flex-wrap gap-4">
                                <div>
                                    <h2 className="text-xl font-bold text-[#212121]">
                                        Performance Indicators & Feedback
                                        {isEditMode && <span className="ml-3 text-sm font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md">Editing</span>}
                                    </h2>
                                    <p className="text-sm text-[#64748B] mt-1 font-semibold">Snapshot: {getMonthName(selectedMonth)} {selectedYear}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-[10px] text-[#64748B] uppercase font-bold">Manager</p>
                                    <p className="text-sm font-bold text-[#212121]">{performanceData.reviewedBy?.name || "—"}</p>
                                </div>
                            </div>

                            {/* Attendance stats — always read-only */}
                            <div className="p-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                <div className="p-5 bg-[#F0FDF4] rounded-2xl border border-[#DCFCE7]">
                                    <div className="flex items-center gap-3 mb-2">
                                        <FaCheckCircle className="text-[#15803D]" />
                                        <span className="text-xs font-bold text-[#15803D] uppercase">Present</span>
                                    </div>
                                    <p className="text-2xl font-black text-[#166534]">{performanceData.attendanceStats?.present || 0} Days</p>
                                </div>
                                <div className="p-5 bg-[#FEF2F2] rounded-2xl border border-[#FEE2E2]">
                                    <div className="flex items-center gap-3 mb-2">
                                        <FaTimesCircle className="text-[#B91C1C]" />
                                        <span className="text-xs font-bold text-[#B91C1C] uppercase">Absent</span>
                                    </div>
                                    <p className="text-2xl font-black text-[#991B1B]">{performanceData.attendanceStats?.absent || 0} Days</p>
                                </div>
                                <div className="p-5 bg-[#FFFBEB] rounded-2xl border border-[#FEF3C7]">
                                    <div className="flex items-center gap-3 mb-2">
                                        <FaClock className="text-[#B45309]" />
                                        <span className="text-xs font-bold text-[#B45309] uppercase">Late</span>
                                    </div>
                                    <p className="text-2xl font-black text-[#92400E]">{performanceData.attendanceStats?.late || 0} Days</p>
                                </div>
                                <div className="p-5 bg-[#F0F9FF] rounded-2xl border border-[#E0F2FE]">
                                    <div className="flex items-center gap-3 mb-2">
                                        <FaHourglassHalf className="text-[#0369A1]" />
                                        <span className="text-xs font-bold text-[#0369A1] uppercase">On Leave</span>
                                    </div>
                                    <p className="text-2xl font-black text-[#075985]">{performanceData.attendanceStats?.leave || 0} Days</p>
                                </div>
                            </div>

                            {/* Star ratings — editable in edit mode */}
                            {isEditMode && (
                                <div className="px-8 pb-4 grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-[#F1F5F9] pt-6">
                                    <div>
                                        <label className="text-xs font-bold text-[#475569] uppercase tracking-wider mb-3 block">
                                            Work Quality Rating
                                        </label>
                                        <div className="flex items-center gap-2">
                                            {[1,2,3,4,5].map((star) => (
                                                <button key={star} onClick={() => setEditForm(f => ({ ...f, workQuality: star }))}
                                                    className="transition-all hover:scale-110 active:scale-95"
                                                >
                                                    <FaStar className={`text-2xl ${star <= editForm.workQuality ? "text-[#F59E0B]" : "text-[#E5E7EB]"}`} />
                                                </button>
                                            ))}
                                            <span className="ml-2 text-sm font-bold text-[#856404]">{editForm.workQuality} / 5</span>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-xs font-bold text-[#475569] uppercase tracking-wider mb-3 block">
                                            Communication & Behavior
                                        </label>
                                        <div className="flex items-center gap-2">
                                            {[1,2,3,4,5].map((star) => (
                                                <button key={star} onClick={() => setEditForm(f => ({ ...f, communicationBehavior: star }))}
                                                    className="transition-all hover:scale-110 active:scale-95"
                                                >
                                                    <FaStar className={`text-2xl ${star <= editForm.communicationBehavior ? "text-primary" : "text-[#E5E7EB]"}`} />
                                                </button>
                                            ))}
                                            <span className="ml-2 text-sm font-bold text-primary">{editForm.communicationBehavior} / 5</span>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Feedback fields */}
                            <div className="px-8 pb-8 space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-3">
                                        <label className="text-xs font-bold text-[#64748B] uppercase tracking-wider">Key Strengths</label>
                                        {isEditMode ? (
                                            <textarea value={editForm.strengths}
                                                onChange={(e) => setEditForm(f => ({ ...f, strengths: e.target.value }))}
                                                rows={4} placeholder="Notable achievements and positive attributes..."
                                                className="w-full p-3 bg-white border-2 border-blue-300 rounded-xl text-sm resize-none focus:ring-2 focus:ring-blue-400/30 focus:border-blue-400 outline-none transition-all"
                                            />
                                        ) : (
                                            <div className="p-4 bg-[#F8FAFC] rounded-xl border border-[#E5E7EB] text-sm text-[#475569] min-h-[80px]">
                                                {performanceData.strengths || "None noted."}
                                            </div>
                                        )}
                                    </div>
                                    <div className="space-y-3">
                                        <label className="text-xs font-bold text-[#64748B] uppercase tracking-wider">Areas of Improvement</label>
                                        {isEditMode ? (
                                            <textarea value={editForm.areasOfImprovement}
                                                onChange={(e) => setEditForm(f => ({ ...f, areasOfImprovement: e.target.value }))}
                                                rows={4} placeholder="Growth opportunities and skill gaps..."
                                                className="w-full p-3 bg-white border-2 border-blue-300 rounded-xl text-sm resize-none focus:ring-2 focus:ring-blue-400/30 focus:border-blue-400 outline-none transition-all"
                                            />
                                        ) : (
                                            <div className="p-4 bg-[#F8FAFC] rounded-xl border border-[#E5E7EB] text-sm text-[#475569] min-h-[80px]">
                                                {performanceData.areasOfImprovement || "None noted."}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="space-y-3">
                                    <label className="text-xs font-bold text-[#64748B] uppercase tracking-wider">Remarks</label>
                                    {isEditMode ? (
                                        <textarea value={editForm.remarks}
                                            onChange={(e) => setEditForm(f => ({ ...f, remarks: e.target.value }))}
                                            rows={3} placeholder="Summary remarks and action items..."
                                            className="w-full p-3 bg-white border-2 border-blue-300 rounded-xl text-sm resize-none focus:ring-2 focus:ring-blue-400/30 focus:border-blue-400 outline-none transition-all"
                                        />
                                    ) : (
                                        <div className="p-4 bg-[#F8FAFC] rounded-xl border border-[#E5E7EB] text-sm text-[#475569] italic">
                                            "{performanceData.remarks || "No additional remarks."}"
                                        </div>
                                    )}
                                </div>

                                {/* Bottom edit action buttons (duplicate for convenience when scrolled down) */}
                                {isEditMode && (
                                    <div className="flex items-center gap-3 pt-2 border-t border-[#F1F5F9]">
                                        <button disabled={actionLoading} onClick={cancelEditMode}
                                            className="flex items-center gap-2 px-5 py-2.5 bg-[#F1F5F9] text-[#475569] rounded-xl text-sm font-bold hover:bg-[#E2E8F0] transition-colors disabled:opacity-50"
                                        >
                                            <FaTimes className="text-xs" />
                                            Cancel
                                        </button>
                                        <button disabled={actionLoading} onClick={handleSaveEdits}
                                            className="flex items-center gap-2 px-5 py-2.5 bg-blue-500 text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors disabled:opacity-50 shadow-sm"
                                        >
                                            <FaSave className="text-xs" />
                                            {actionLoading ? "Saving..." : "Save Changes"}
                                        </button>
                                        <button disabled={actionLoading} onClick={handlePublish}
                                            className="flex items-center gap-2 px-5 py-2.5 bg-emerald-500 text-white rounded-xl text-sm font-bold hover:bg-emerald-600 transition-colors disabled:opacity-50 shadow-sm"
                                        >
                                            <FaCheckCircle className="text-xs" />
                                            {actionLoading ? "Publishing..." : "Save & Publish"}
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </>
                )}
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
                                <h2 className="text-lg font-bold text-[#212121]">Return Review to Manager</h2>
                                <p className="text-xs text-[#64748B]">{employee?.name} — {getMonthName(selectedMonth)} {selectedYear}</p>
                            </div>
                        </div>

                        <div className="mb-6">
                            <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2">
                                Return Reason <span className="text-red-500">*</span>
                            </label>
                            <textarea value={returnReason} onChange={(e) => setReturnReason(e.target.value)} rows={4}
                                placeholder="Explain what needs to be corrected before this review can be published..."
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
                            <button disabled={actionLoading || returnReason.trim().length < 5} onClick={handleReturn}
                                className="px-5 py-2.5 text-sm font-bold text-white bg-orange-500 rounded-xl hover:bg-orange-600 transition-colors disabled:opacity-50 flex items-center gap-2"
                            >
                                <FaUndo className="text-xs" />
                                {actionLoading ? "Returning..." : "Return to Manager"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
