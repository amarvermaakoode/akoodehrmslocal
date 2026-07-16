"use client";
import logger from "@/utils/logger";

import axios from "@/utils/axios";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import Link from "next/link";
import {
    FaChartLine, FaArrowLeft, FaCheckCircle, FaUndo,
    FaEye, FaClock, FaExclamationTriangle
} from "react-icons/fa";
import { showSuccess, showError } from "@/utils/toast";

const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
];

export default function HRReviewQueuePage() {
    const { user } = useAuth();
    const [queue, setQueue] = useState([]);
    const [loading, setLoading] = useState(true);

    // Return modal state
    const [returnModal, setReturnModal] = useState({ open: false, employeeId: null, month: null, year: null, employeeName: "" });
    const [returnReason, setReturnReason] = useState("");
    const [actionLoading, setActionLoading] = useState(false);

    const fetchQueue = useCallback(async () => {
        if (!user) return;
        try {
            setLoading(true);
            const res = await axios.get("/performance/hr/queue", {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });
            if (res.data.success) {
                setQueue(res.data.data || []);
            }
        } catch (err) {
            logger.error("Error fetching HR queue:", err);
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        fetchQueue();
    }, [fetchQueue]);

    const handlePublish = async (employeeId, month, year, employeeName) => {
        if (!confirm(`Publish performance review for ${employeeName} (${months[month - 1]} ${year})? This will make it visible to the employee and cannot be undone.`)) return;

        try {
            setActionLoading(true);
            const res = await axios.post(
                `/performance/${employeeId}/publish`,
                { month, year },
                { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
            );
            if (res.data.success) {
                showSuccess(`Review published — ${employeeName} can now view it`);
                fetchQueue();
            }
        } catch (err) {
            showError(err.response?.data?.message || "Failed to publish review");
        } finally {
            setActionLoading(false);
        }
    };

    const openReturnModal = (employeeId, month, year, employeeName) => {
        setReturnModal({ open: true, employeeId, month, year, employeeName });
        setReturnReason("");
    };

    const handleReturn = async () => {
        if (!returnReason.trim() || returnReason.trim().length < 5) {
            showError("Please provide a return reason (minimum 5 characters)");
            return;
        }

        try {
            setActionLoading(true);
            const { employeeId, month, year } = returnModal;
            const res = await axios.post(
                `/performance/${employeeId}/return`,
                { month, year, returnReason: returnReason.trim() },
                { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
            );
            if (res.data.success) {
                showSuccess("Review returned to Manager for correction");
                setReturnModal({ open: false, employeeId: null, month: null, year: null, employeeName: "" });
                fetchQueue();
            }
        } catch (err) {
            showError(err.response?.data?.message || "Failed to return review");
        } finally {
            setActionLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#F4F5F7] p-8">
            <div className="max-w-6xl mx-auto">
                {/* Header */}
                <div className="mb-8">
                    <Link
                        href="/hr-dashboard/employees/performance"
                        className="inline-flex items-center gap-2 text-xs font-bold text-primary hover:text-primary-hover mb-4 transition-colors uppercase tracking-wider"
                    >
                        <FaArrowLeft className="text-xs" />
                        Back to Performance Overview
                    </Link>

                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-1.5 h-10 bg-primary rounded-full"></div>
                            <div>
                                <h1 className="text-2xl font-bold text-[#212121]">Performance Review Approval Queue</h1>
                                <p className="text-sm text-[#64748B] mt-0.5">Reviews submitted by Managers awaiting HR approval</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 border border-blue-200 rounded-xl">
                            <FaClock className="text-blue-500" />
                            <span className="text-sm font-bold text-blue-700">{queue.length} Pending</span>
                        </div>
                    </div>
                </div>

                {loading ? (
                    <div className="bg-white rounded-2xl p-20 text-center shadow-sm border border-[#E5E7EB]">
                        <div className="animate-spin rounded-full h-10 w-10 border-4 border-primary border-t-transparent mx-auto"></div>
                        <p className="mt-4 text-[#64748B] font-medium">Loading review queue...</p>
                    </div>
                ) : queue.length === 0 ? (
                    <div className="bg-white rounded-2xl p-20 text-center shadow-sm border border-[#E5E7EB]">
                        <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mx-auto mb-4">
                            <FaCheckCircle className="text-2xl text-green-500" />
                        </div>
                        <h2 className="text-xl font-bold text-[#212121] mb-2">Queue is Empty</h2>
                        <p className="text-[#64748B] max-w-sm mx-auto">All performance reviews have been processed. No reviews are awaiting approval.</p>
                    </div>
                ) : (
                    <div className="bg-white rounded-2xl shadow-sm border border-[#E5E7EB] overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB]">
                                    <tr>
                                        <th className="px-6 py-4 text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Employee</th>
                                        <th className="px-6 py-4 text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Review Period</th>
                                        <th className="px-6 py-4 text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Score / Rating</th>
                                        <th className="px-6 py-4 text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Submitted By</th>
                                        <th className="px-6 py-4 text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Submitted At</th>
                                        <th className="px-6 py-4 text-[10px] font-bold text-[#64748B] uppercase tracking-widest text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#F1F5F9]">
                                    {queue.map((item) => (
                                        <tr key={item._id} className="hover:bg-[#F8FAFC] transition-colors">
                                            <td className="px-6 py-5">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
                                                        {item.employee?.name?.charAt(0)}
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-bold text-[#212121]">{item.employee?.name}</p>
                                                        <p className="text-[11px] text-[#64748B]">#{item.employee?.employeeId}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-5">
                                                <span className="text-xs font-bold text-[#475569] bg-[#F1F5F9] px-2.5 py-1 rounded-lg">
                                                    {months[item.month - 1]} {item.year}
                                                </span>
                                            </td>
                                            <td className="px-6 py-5">
                                                <div>
                                                    <p className="text-sm font-bold text-[#212121]">{item.overallScore}%</p>
                                                    <p className="text-xs text-[#64748B]">Rating: {item.rating?.toFixed(1)} / 5.0</p>
                                                </div>
                                            </td>
                                            <td className="px-6 py-5">
                                                <p className="text-sm text-[#475569] font-medium">{item.submittedBy?.name || item.reviewedBy?.name || "—"}</p>
                                            </td>
                                            <td className="px-6 py-5">
                                                <p className="text-xs text-[#64748B]">
                                                    {item.submittedAt
                                                        ? new Date(item.submittedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
                                                        : "—"}
                                                </p>
                                            </td>
                                            <td className="px-6 py-5">
                                                <div className="flex items-center justify-center gap-2">
                                                    <Link
                                                        href={`/hr-dashboard/employees/performance/${item.employee?._id}/review`}
                                                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#F1F5F9] text-[#475569] rounded-lg hover:bg-[#E2E8F0] transition-colors"
                                                        title="View & Edit Review"
                                                    >
                                                        <FaEye className="text-[10px]" />
                                                        Review
                                                    </Link>
                                                    <button
                                                        disabled={actionLoading}
                                                        onClick={() => handlePublish(item.employee?._id, item.month, item.year, item.employee?.name)}
                                                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors disabled:opacity-50"
                                                        title="Publish Review"
                                                    >
                                                        <FaCheckCircle className="text-[10px]" />
                                                        Publish
                                                    </button>
                                                    <button
                                                        disabled={actionLoading}
                                                        onClick={() => openReturnModal(item.employee?._id, item.month, item.year, item.employee?.name)}
                                                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-orange-50 text-orange-700 border border-orange-200 rounded-lg hover:bg-orange-100 transition-colors disabled:opacity-50"
                                                        title="Return to Manager"
                                                    >
                                                        <FaUndo className="text-[10px]" />
                                                        Return
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>

            {/* Return Reason Modal */}
            {returnModal.open && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center">
                                <FaExclamationTriangle className="text-orange-500" />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-[#212121]">Return Review to Manager</h2>
                                <p className="text-xs text-[#64748B]">
                                    {returnModal.employeeName} — {months[returnModal.month - 1]} {returnModal.year}
                                </p>
                            </div>
                        </div>

                        <div className="mb-6">
                            <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2">
                                Return Reason <span className="text-red-500">*</span>
                            </label>
                            <textarea
                                value={returnReason}
                                onChange={(e) => setReturnReason(e.target.value)}
                                rows={4}
                                placeholder="Explain what needs to be corrected or improved before this review can be published..."
                                className="w-full px-4 py-3 bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 resize-none"
                            />
                            <p className="text-[10px] text-[#64748B] mt-1">{returnReason.length} characters (minimum 5)</p>
                        </div>

                        <div className="flex items-center gap-3 justify-end">
                            <button
                                onClick={() => setReturnModal({ open: false, employeeId: null, month: null, year: null, employeeName: "" })}
                                className="px-5 py-2.5 text-sm font-bold text-[#475569] bg-[#F1F5F9] rounded-xl hover:bg-[#E2E8F0] transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                disabled={actionLoading || returnReason.trim().length < 5}
                                onClick={handleReturn}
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
