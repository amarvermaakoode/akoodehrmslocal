"use client";
import logger from "@/utils/logger";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import axios from "@/utils/axios";
import { SERVER_BASE_URL } from "@/config/apiConfig";
import {
    FaUser,
    FaIdCard,
    FaCalendarAlt,
    FaBuilding,
    FaFileAlt,
    FaCheckCircle,
    FaTimesCircle,
    FaClock,
    FaCalendarCheck,
    FaCalendarTimes,
    FaArrowLeft,
    FaSyncAlt,
    FaCheckDouble
} from "react-icons/fa";
import { StatusBadge } from "@/utils/LeaveHelper";
import UserAvatar from "@/components/ui/UserAvatar";
import RequestHistoryTimeline from "@/components/leaves/RequestHistoryTimeline";
import RequestDecisionModal from "@/components/leaves/RequestDecisionModal";
import { showSuccess, showError } from "@/utils/toast";
import { formatDate } from "@/utils/dateUtils";
import { useAuth } from "@/context/AuthContext";
import { useNotification } from "@/context/NotificationContext";

export default function ViewTeamTimeRequestPage() {
    const { id } = useParams(); // leaveId
    const router = useRouter();
    const { user } = useAuth();
    const { refreshTrigger, fetchNotificationCount } = useNotification();

    const [leave, setLeave] = useState(null);
    const [loading, setLoading] = useState(false);
    const [pageLoading, setPageLoading] = useState(true);
    const [modalAction, setModalAction] = useState(null);
    const [isModalOpen, setIsModalOpen] = useState(false);

    const fetchLeave = useCallback(async () => {
        if (!id || id === "id") return;
        try {
            const res = await axios.get(`/leave/detail/${id}`);
            if (res.data.success) {
                setLeave(res.data.leave);
            }
        } catch (error) {
            logger.error("Fetch Leave Error:", error);
            showError("Failed to fetch request details.");
        } finally {
            setPageLoading(false);
        }
    }, [id]);

    useEffect(() => {
        fetchLeave();
    }, [fetchLeave, refreshTrigger]);

    const handleDecisionClick = (action) => {
        setModalAction(action);
        setIsModalOpen(true);
    };

    const handleDecisionConfirm = async (remarks) => {
        try {
            setLoading(true);
            const action = modalAction === "approve" ? "approved" : "rejected";
            const res = await axios.patch(`/leave/${id}/manager-action`, { status: action, remarks });

            if (res.data.success) {
                setLeave(res.data.leave);
                fetchNotificationCount();
                showSuccess(res.data.message || "Decision recorded successfully");
                setIsModalOpen(false);
            }
        } catch (error) {
            logger.error("Decision Error:", error);
            const errorMsg = error.response?.data?.message || "Failed to process decision";
            showError(errorMsg);
            
            // Refresh data even on error to ensure UI is in sync
            if (error.response?.status === 400) {
                const fetchLeave = async () => {
                    const res = await axios.get(`/leave/detail/${id}`);
                    if (res.data.success) setLeave(res.data.leave);
                };
                fetchLeave();
            }
        } finally {
            setLoading(false);
        }
    };

    const calculateDays = (startDate, endDate) => {
        const start = new Date(startDate);
        const end = new Date(endDate);
        const diffTime = Math.abs(end.getTime() - start.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
        return diffDays;
    };

    const getStatusConfig = (status) => {
        const configs = {
            pending: {
                bg: "from-[#F59E0B]/10 to-[#D97706]/10",
                text: "text-[#F59E0B]",
                border: "border-[#F59E0B]/20",
                icon: FaClock,
                label: "PENDING"
            },
            pending_reporting_manager: {
                bg: "from-[#F59E0B]/10 to-[#D97706]/10",
                text: "text-[#F59E0B]",
                border: "border-[#F59E0B]/20",
                icon: FaClock,
                label: "Awaiting Reporting Manager"
            },
            pending_manager: {
                bg: "from-[#F59E0B]/10 to-[#D97706]/10",
                text: "text-[#F59E0B]",
                border: "border-[#F59E0B]/20",
                icon: FaClock,
                label: "Awaiting Manager"
            },
            pending_hr: {
                bg: "from-[#F59E0B]/10 to-[#D97706]/10",
                text: "text-[#F59E0B]",
                border: "border-[#F59E0B]/20",
                icon: FaClock,
                label: "Awaiting HR Final Sign-off"
            },
            rejected_by_rm: {
                bg: "from-[#EF4444]/10 to-[#DC2626]/10",
                text: "text-[#EF4444]",
                border: "border-[#EF4444]/20",
                icon: FaTimesCircle,
                label: "REJECTED BY RM"
            },
            rejected_by_manager: {
                bg: "from-[#EF4444]/10 to-[#DC2626]/10",
                text: "text-[#EF4444]",
                border: "border-[#EF4444]/20",
                icon: FaTimesCircle,
                label: "REJECTED BY MANAGER"
            },
            approved: {
                bg: "from-[#22C55E]/10 to-[#16A34A]/10",
                text: "text-[#22C55E]",
                border: "border-[#22C55E]/20",
                icon: FaCheckDouble,
                label: "FINAL APPROVED"
            },
            rejected_final: {
                bg: "from-[#B91C1C]/10 to-[#991B1B]/10",
                text: "text-[#B91C1C]",
                border: "border-[#B91C1C]/20",
                icon: FaTimesCircle,
                label: "REJECTED (FINAL)"
            },
            approved_manager: {
                bg: "from-[#22C55E]/10 to-[#16A34A]/10",
                text: "text-[#22C55E]",
                border: "border-[#22C55E]/20",
                icon: FaCheckCircle,
                label: "APPROVED BY MANAGER"
            },
            rejected_manager: {
                bg: "from-[#EF4444]/10 to-[#DC2626]/10",
                text: "text-[#EF4444]",
                border: "border-[#EF4444]/20",
                icon: FaTimesCircle,
                label: "REJECTED"
            },
            approved_hr: {
                bg: "from-[#8B5CF6]/10 to-[#7C3AED]/10",
                text: "text-[#8B5CF6]",
                border: "border-[#8B5CF6]/20",
                icon: FaCheckDouble,
                label: "APPROVED (HR)"
            },
            rejected_hr: {
                bg: "from-[#B91C1C]/10 to-[#991B1B]/10",
                text: "text-[#B91C1C]",
                border: "border-[#B91C1C]/20",
                icon: FaTimesCircle,
                label: "REJECTED (HR)"
            },
        };
        return configs[status] || configs.pending;
    };

    if (pageLoading) {
        return (
            <div className="relative min-h-screen bg-[#F4F5F7] flex items-center justify-center">
                <div className="text-center">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-indigo-500 border-t-transparent"></div>
                    <p className="mt-4 text-[#64748B] font-medium">Loading details...</p>
                </div>
            </div>
        );
    }

    if (!leave) {
        return (
            <div className="relative min-h-screen bg-[#F4F5F7] flex items-center justify-center">
                <div className="text-center">
                    <FaTimesCircle className="mx-auto text-4xl text-[#EF4444] mb-3" />
                    <p className="text-[#EF4444] font-semibold">Request not found</p>
                </div>
            </div>
        );
    }

    const statusConfig = getStatusConfig(leave.status);
    const StatusIcon = statusConfig.icon;
    const days = calculateDays(leave.startDate, leave.endDate);

    return (
        <div className="relative min-h-screen bg-[#F4F5F7]">
            <div className="relative p-6">
                <div className="max-w-5xl mx-auto">
                    {/* Header */}
                    <div className="mb-8 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => router.push("/manager-dashboard/time-requests")}
                                className="p-2.5 bg-white rounded-xl shadow-sm border border-[#E5E7EB] text-[#64748B] hover:text-action transition-all"
                            >
                                <FaArrowLeft className="text-sm" />
                            </button>
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-action flex items-center justify-center text-white shadow-lg">
                                    <FaCalendarAlt className="text-lg" />
                                </div>
                                <div>
                                    <h1 className="text-2xl font-bold text-[#212121] tracking-tight flex items-center gap-2">
                                        {leave.requestType} Request
                                    </h1>
                                    <p className="text-xs text-[#64748B] font-medium mt-1">
                                        Manage team member's time request
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-[#E5E7EB] p-8">
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                            {/* Profile Section */}
                            <div className="flex flex-col items-center lg:items-start">
                                <div className="relative">
                                    <div className="absolute inset-0 bg-indigo-500/20 blur-xl rounded-full"></div>
                                    <UserAvatar
                                        image={leave.employeeId?.userId?.profileImage || leave.employeeId?.image}
                                        name={leave.employeeId?.name || leave.employeeId?.userId?.name}
                                        className="w-40 h-40"
                                        ringClass="ring-4 ring-white shadow-md rounded-full"
                                        fallbackText="text-primary text-5xl"
                                    />
                                </div>
                                    <div className="flex flex-col gap-3 mt-6 w-full">
                                        <div className="flex flex-col gap-1">
                                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest ml-1">Mgr Status</span>
                                            <StatusBadge status={leave.managerStatus} />
                                        </div>
                                        <div className="flex flex-col gap-1">
                                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest ml-1">HR Status</span>
                                            <StatusBadge status={leave.hrStatus} />
                                        </div>
                                    </div>
                            </div>

                            {/* Details Section */}
                            <div className="lg:col-span-2 space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="p-4 bg-[#F8FAFC] rounded-xl border border-[#E5E7EB]">
                                        <span className="text-[10px] font-bold text-[#64748B] uppercase block mb-1">Employee</span>
                                        <p className="text-base font-bold text-[#0F172A]">{leave.employeeId?.name || leave.employeeId?.userId?.name || 'N/A'}</p>
                                    </div>
                                    <div className="p-4 bg-[#F8FAFC] rounded-xl border border-[#E5E7EB]">
                                        <span className="text-[10px] font-bold text-[#64748B] uppercase block mb-1">Emp ID</span>
                                        <p className="text-base font-bold text-[#0F172A]">{leave.employeeId?.employeeId || 'N/A'}</p>
                                    </div>
                                    <div className="p-4 bg-[#F8FAFC] rounded-xl border border-[#E5E7EB]">
                                        <span className="text-[10px] font-bold text-[#64748B] uppercase block mb-1">Category</span>
                                        <p className="text-base font-bold text-[#0F172A]">{leave.leaveType}</p>
                                    </div>
                                    <div className="p-4 bg-[#F8FAFC] rounded-xl border border-[#E5E7EB]">
                                        <span className="text-[10px] font-bold text-[#64748B] uppercase block mb-1">Department</span>
                                        <p className="text-base font-bold text-[#0F172A]">{leave.employeeId?.department?.dep_name || 'N/A'}</p>
                                    </div>
                                </div>

                                <div className="p-6 bg-indigo-50/30 rounded-xl border border-indigo-100">
                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                        <div>
                                            <span className="text-[10px] font-bold text-[#64748B] uppercase block">Start</span>
                                            <p className="text-sm font-bold text-indigo-900">{formatDate(leave.startDate)}</p>
                                        </div>
                                        <div>
                                            <span className="text-[10px] font-bold text-[#64748B] uppercase block">End</span>
                                            <p className="text-sm font-bold text-indigo-900">{formatDate(leave.endDate)}</p>
                                        </div>
                                        <div>
                                            <span className="text-[10px] font-bold text-[#64748B] uppercase block">Days</span>
                                            <p className="text-sm font-bold text-indigo-900">{days}</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="p-6 bg-white rounded-xl border border-[#E5E7EB]">
                                    <span className="text-[10px] font-bold text-[#64748B] uppercase block mb-2">Reason</span>
                                    <p className="text-sm text-[#475569] leading-relaxed">{leave.reason || 'No reason provided'}</p>
                                </div>

                                {/* Timeline Section */}
                                <div className="mt-4 pt-4 border-t border-slate-100">
                                    <h4 className="text-[10px] font-bold text-[#64748B] uppercase mb-4">Approval Timeline</h4>
                                    <RequestHistoryTimeline 
                                        history={leave.statusHistory} 
                                        currentStatus={leave.hrStatus !== "pending" ? leave.hrStatus : leave.managerStatus} 
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Action Decision Section */}
                        <div className="mt-8 pt-8 border-t border-[#E5E7EB]">
                           {loading ? (
                               <div className="flex justify-center p-4">
                                   <div className="animate-spin rounded-full h-8 w-8 border-4 border-indigo-500 border-t-transparent"></div>
                               </div>
                           ) : (
                                <div className="flex flex-col gap-4">
                                   {(() => {
                                        const isFinalizedByHR = leave.hrStatus === "approved" || leave.hrStatus === "rejected" || leave.isFinalized;
                                        
                                        if (leave.payrollLocked) {
                                            return (
                                                <div className="space-y-4 w-full">
                                                    <div className="p-6 bg-slate-50 rounded-2xl border border-dashed border-slate-200 flex flex-col items-center justify-center text-center gap-3">
                                                        <div className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest shadow-sm border bg-slate-100 text-slate-600 border-slate-200">
                                                            🔒 Frozen
                                                        </div>
                                                        <p className="text-sm text-slate-500 font-medium">
                                                            Approval window expired. This request is locked.
                                                        </p>
                                                    </div>
                                                </div>
                                            );
                                        }
                                        
                                        if (isFinalizedByHR) {
                                            return (
                                                <div className="space-y-4 w-full">
                                                    <div className="p-6 bg-slate-50 rounded-2xl border border-dashed border-slate-200 flex flex-col items-center justify-center text-center gap-3">
                                                        <div className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest shadow-sm border ${leave.hrStatus === "approved" ? "bg-emerald-50 text-emerald-600 border-emerald-100" : "bg-rose-50 text-rose-600 border-rose-100"}`}>
                                                            Final {leave.hrStatus === "approved" ? "Approved" : "Rejected"} by HR
                                                        </div>
                                                        <p className="text-sm text-slate-500 font-medium">
                                                            This request has been finalized. No further action is required.
                                                        </p>
                                                    </div>
                                                </div>
                                            );
                                        }

                                        if (leave.managerStatus !== "pending") {
                                            return (
                                                <p className="text-center text-xs text-slate-400 font-medium bg-slate-50 py-3 rounded-lg border border-dashed border-slate-200">
                                                    You have already recorded your decision for this request.
                                                </p>
                                            );
                                        }

                                        return (
                                            <div className="space-y-4 w-full">
                                                {leave.pendingPastDate && (
                                                    <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-center">
                                                        <p className="text-xs text-amber-700 font-bold uppercase tracking-wider">
                                                            ⚠️ Leave date has passed — Attendance marked as Absent.
                                                        </p>
                                                    </div>
                                                )}
                                                <div className="flex gap-4">
                                                    <button
                                                        onClick={() => handleDecisionClick("approve")}
                                                        className="flex-1 py-4 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white rounded-xl font-bold shadow-lg shadow-emerald-100 hover:scale-[1.02] transition-all active:scale-95"
                                                    >
                                                        APPROVE REQUEST
                                                    </button>
                                                    <button
                                                        onClick={() => handleDecisionClick("reject")}
                                                        className="flex-1 py-4 bg-white border-2 border-red-500 text-red-500 rounded-xl font-bold hover:bg-red-50 transition-all active:scale-95"
                                                    >
                                                        REJECT REQUEST
                                                    </button>
                                                </div>
                                                <div className="p-3 bg-amber-50 rounded-lg border border-amber-100 text-center">
                                                    <p className="text-[10px] text-amber-700 font-bold uppercase tracking-wider leading-relaxed">
                                                        Manager Review: You can approve or reject this request independently.
                                                    </p>
                                                </div>
                                            </div>
                                        );
                                   })()}
                                </div>
                           )}
                        </div>
                    </div>
                </div>
            </div>

            <RequestDecisionModal 
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onConfirm={handleDecisionConfirm}
                action={modalAction}
                loading={loading}
            />
        </div>
    );
}
