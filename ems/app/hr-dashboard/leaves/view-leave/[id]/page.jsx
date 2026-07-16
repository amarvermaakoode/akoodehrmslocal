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
  FaCheckDouble,
  FaSyncAlt,
  FaInfoCircle
} from "react-icons/fa";
import { StatusBadge } from "@/utils/LeaveHelper";
import UserAvatar from "@/components/ui/UserAvatar";
import RequestHistoryTimeline from "@/components/leaves/RequestHistoryTimeline";
import RequestDecisionModal from "@/components/leaves/RequestDecisionModal";
import { showSuccess, showError } from "@/utils/toast";
import { formatDate } from "@/utils/dateUtils";
import { useNotification } from "@/context/NotificationContext";

export default function ViewEmployeeLeavePage() {
  const { id } = useParams(); // leaveId
  const router = useRouter();
  const { refreshTrigger, fetchNotificationCount } = useNotification();

  const [leave, setLeave] = useState(null);
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [modalAction, setModalAction] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // 🔹 Fetch leave detail (SAFE VERSION)
  const fetchLeave = useCallback(async () => {
    try {
      const res = await axios.get(`/leave/detail/${id}`);
      if (res.data.success) {
        setLeave(res.data.leave);
      }
    } catch (error) {
      logger.error("Fetch Leave Error:", error);
      showError("Failed to fetch leave details. Please login again.");
      router.push("/login");
    } finally {
      setPageLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    fetchLeave();
  }, [fetchLeave]);

  // Real-time socket listener — refresh detail when any leave event fires
  useEffect(() => {
    fetchLeave();
  }, [refreshTrigger, fetchLeave]);

  // 🔹 Decision Handlers
  const handleDecisionClick = (status) => {
    const action = status === "approved" ? "hr_approve" : "hr_reject";
    setModalAction(action);
    setIsModalOpen(true);
  };

  const handleDecisionConfirm = async (remarks) => {
    try {
      setLoading(true);
      const status = modalAction === "hr_approve" ? "approved" : "rejected";

      const res = await axios.patch(
        `/leave/${id}/hr-action`,
        { status, remarks }
      );

      if (res.data.success) {
        setLeave(res.data.leave);
        fetchNotificationCount();
        showSuccess(`Final decision recorded as ${status.replace('_', ' ')}`);
        setIsModalOpen(false);
      }
    } catch (error) {
      logger.error("Update Leave Error:", error);
      showError(error.response?.data?.message || "Failed to update leave status");
    } finally {
      setLoading(false);
    }
  };

  // Calculate days
  const calculateDays = (startDate, endDate) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    return diffDays;
  };

  // Get status config
  const getStatusConfig = (status) => {
    const configs = {
      pending: {
        bg: "from-amber-50 to-orange-50",
        text: "text-amber-600",
        border: "border-amber-200",
        icon: FaClock,
        label: "PENDING"
      },
      pending_reporting_manager: {
        bg: "from-amber-50 to-orange-50",
        text: "text-amber-600",
        border: "border-amber-200",
        icon: FaClock,
        label: "Waiting for RM"
      },
      pending_manager: {
        bg: "from-amber-50 to-orange-50",
        text: "text-amber-600",
        border: "border-amber-200",
        icon: FaClock,
        label: "Waiting for Manager"
      },
      pending_hr: {
        bg: "from-indigo-50 to-blue-50",
        text: "text-action",
        border: "border-indigo-200",
        icon: FaClock,
        label: "Waiting for HR"
      },
      pending_superadmin: {
        bg: "from-purple-50 to-fuchsia-50",
        text: "text-purple-600",
        border: "border-purple-200",
        icon: FaClock,
        label: "Waiting for Super Admin"
      },
      approved: {
        bg: "from-emerald-50 to-green-50",
        text: "text-emerald-600",
        border: "border-emerald-200",
        icon: FaCheckCircle,
        label: "Approved"
      },
      approved_hr: {
          bg: "from-emerald-50 to-green-50",
          text: "text-emerald-600",
          border: "border-emerald-200",
          icon: FaCheckCircle,
          label: "Approved"
        },
      rejected_final: {
        bg: "from-rose-50 to-red-50",
        text: "text-rose-600",
        border: "border-rose-200",
        icon: FaTimesCircle,
        label: "Rejected"
      },
      rejected_hr: {
        bg: "from-rose-50 to-red-50",
        text: "text-rose-600",
        border: "border-rose-200",
        icon: FaTimesCircle,
        label: "Rejected"
      },
    };
    return configs[status] || configs.pending;
  };

  // 🔹 Loading states
  if (pageLoading) {
    return (
      <div className="relative min-h-screen overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#F0F9FF] via-[#F8FAFC] to-[#F1F5F9]"></div>
        <div className="relative p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-[#6366F1] border-t-transparent"></div>
            <p className="mt-4 text-[#64748B] font-medium">Loading leave details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!leave) {
    return (
      <div className="relative min-h-screen overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#F0F9FF] via-[#F8FAFC] to-[#F1F5F9]"></div>
        <div className="relative p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <FaTimesCircle className="mx-auto text-4xl text-[#EF4444] mb-3" />
            <p className="text-[#EF4444] font-semibold">No leave found</p>
          </div>
        </div>
      </div>
    );
  }

  const currentStatus = leave.hrStatus !== "pending" ? leave.hrStatus : leave.managerStatus;
  const statusConfig = getStatusConfig(currentStatus);
  const StatusIcon = statusConfig.icon;
  const days = calculateDays(leave.startDate, leave.endDate);

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Background pattern */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#F0F9FF] via-[#F8FAFC] to-[#F1F5F9]"></div>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 -left-4 w-96 h-96 bg-gradient-to-br from-[#6366F1]/3 to-transparent rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 -right-4 w-96 h-96 bg-gradient-to-tl from-[#F59E0B]/3 to-transparent rounded-full blur-3xl"></div>
      </div>

      <div className="relative p-6 z-10">
        <div className="max-w-5xl mx-auto">
          {/* Header Section */}
          <div className="mb-8 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => router.push("/hr-dashboard/leaves")}
                className="p-2.5 bg-white rounded-xl shadow-sm border border-[#E5E7EB] text-[#64748B] hover:text-[#6366F1] hover:border-[#6366F1] transition-all"
                title="Back to Leaves"
              >
                <FaArrowLeft className="text-sm" />
              </button>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white shadow-lg">
                  <FaCalendarAlt className="text-lg" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-[#0F172A] tracking-tight">
                    {leave.requestType === "LEAVE" ? "Leave Request" :
                      leave.requestType === "WFH" ? "WFH Request" : "Half Day Request"}
                    {leave.isRewritten && (
                      <span className="ml-3 px-2 py-1 bg-accent/10 text-action text-[10px] font-bold rounded-lg uppercase tracking-wider flex items-center gap-1 inline-flex transform -translate-y-1">
                        <FaSyncAlt className="text-[8px]" /> Rewritten
                      </span>
                    )}
                  </h1>
                  <p className="text-sm text-[#64748B] font-medium mt-1">
                    Review and manage {leave.requestType?.toLowerCase() || 'leave'} request details
                  </p>
                </div>
              </div>
            </div>

            {/* Header Status Badge */}
            <div className={`flex items-center gap-2 px-4 py-2 bg-gradient-to-r ${statusConfig.bg} ${statusConfig.text} rounded-xl border ${statusConfig.border} shadow-sm`}>
              <StatusIcon className="text-sm" />
              <span className="text-xs font-bold uppercase tracking-wider">{statusConfig.label}</span>
            </div>
          </div>

          {/* Main Content Card */}
          <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-lg border border-[#E5E7EB]/60 p-8">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* LEFT — PROFILE IMAGE */}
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

                {/* Status Badges */}
                <div className="flex flex-col gap-3 mt-6 w-full">
                  {leave.approvalType === "ADMIN_ONLY" ? (
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">
                        Admin Status
                      </span>
                      <StatusBadge status={leave.adminStatus} />
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">
                          Mgr Status {(leave.managerId?.name || leave.reportingManagerId?.userId?.name) && <span className="text-slate-600 lowercase ml-1">({leave.managerId?.name || leave.reportingManagerId?.userId?.name})</span>}
                        </span>
                        <StatusBadge status={leave.managerStatus} />
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">HR Status</span>
                        <StatusBadge status={leave.hrStatus} />
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* RIGHT — DETAILS */}
              <div className="lg:col-span-2 space-y-4">
                {/* Employee Info Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 bg-gradient-to-br from-[#F8FAFC] to-white rounded-xl border border-[#E5E7EB]/60">
                    <div className="flex items-center gap-2 mb-2">
                      <FaUser className="text-[#6366F1] text-sm" />
                      <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wide">Name</span>
                    </div>
                    <p className="text-lg font-bold text-[#0F172A]">{leave.employeeId?.name || leave.employeeId?.userId?.name || "N/A"}</p>
                  </div>

                  <div className="p-4 bg-gradient-to-br from-[#F8FAFC] to-white rounded-xl border border-[#E5E7EB]/60">
                    <div className="flex items-center gap-2 mb-2">
                      <FaIdCard className="text-[#14B8A6] text-sm" />
                      <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wide">Employee ID</span>
                    </div>
                    <p className="text-lg font-bold text-[#0F172A]">{leave.employeeId?.employeeId || "N/A"}</p>
                  </div>

                  <div className="p-4 bg-gradient-to-br from-[#F8FAFC] to-white rounded-xl border border-[#E5E7EB]/60">
                    <div className="flex items-center gap-2 mb-2">
                      <FaFileAlt className="text-[#F59E0B] text-sm" />
                      <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wide">
                        {leave.requestType === "HALF_DAY" ? "Session" : "Request Type"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <div className="px-3 py-1 bg-gradient-to-r from-[#6366F1]/10 to-[#8B5CF6]/10 text-[#6366F1] rounded-lg text-sm font-semibold inline-block border border-[#6366F1]/20">
                        {leave.requestType === "LEAVE" ? `Leave (${leave.leaveCategory})` :
                          leave.requestType === "WFH" ? "Work From Home" :
                            `Half Day (${leave.halfDaySession === "FIRST_HALF" ? "1st Half" : "2nd Half"})`}
                      </div>
                    </div>
                  </div>

                  <div className="p-4 bg-gradient-to-br from-[#F8FAFC] to-white rounded-xl border border-[#E5E7EB]/60">
                    <div className="flex items-center gap-2 mb-2">
                      <FaBuilding className="text-[#14B8A6] text-sm" />
                      <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wide">Department</span>
                    </div>
                    <div className="px-3 py-1 bg-gradient-to-r from-[#14B8A6]/10 to-[#10B981]/10 text-[#14B8A6] rounded-lg text-sm font-semibold inline-block border border-[#14B8A6]/20">
                      {leave.employeeId?.department?.dep_name || "N/A"}
                    </div>
                  </div>
                </div>

                {/* Date Range Card */}
                <div className="p-6 bg-gradient-to-br from-[#6366F1]/5 to-[#8B5CF6]/5 rounded-xl border border-[#6366F1]/20">
                  <div className="flex items-center gap-2 mb-4">
                    <FaCalendarAlt className="text-[#6366F1] text-lg" />
                    <span className="text-sm font-semibold text-[#64748B] uppercase tracking-wide">Leave Period</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <FaCalendarCheck className="text-[#22C55E] text-sm" />
                        <span className="text-xs font-semibold text-[#64748B]">Start Date</span>
                      </div>
                      <p className="text-base font-bold text-[#0F172A]">
                        {formatDate(leave.startDate)}
                      </p>
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <FaCalendarTimes className="text-[#EF4444] text-sm" />
                        <span className="text-xs font-semibold text-[#64748B]">End Date</span>
                      </div>
                      <p className="text-base font-bold text-[#0F172A]">
                        {formatDate(leave.endDate)}
                      </p>
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <FaClock className="text-[#F59E0B] text-sm" />
                        <span className="text-xs font-semibold text-[#64748B]">Duration</span>
                      </div>
                      <p className="text-base font-bold text-[#0F172A]">
                        {days} {days === 1 ? "day" : "days"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Reason Card */}
                <div className="p-6 bg-gradient-to-br from-[#F8FAFC] to-white rounded-xl border border-[#E5E7EB]/60">
                  <div className="flex items-center gap-2 mb-3">
                    <FaFileAlt className="text-[#6366F1] text-sm" />
                    <span className="text-sm font-semibold text-[#64748B] uppercase tracking-wide">Reason</span>
                  </div>
                  <p className="text-base text-[#475569] leading-relaxed">{leave.reason || "No reason provided"}</p>
                </div>

                {/* Timeline Section */}
                <div className="mt-4">
                  <RequestHistoryTimeline 
                    history={leave.statusHistory} 
                    currentStatus={leave.hrStatus !== "pending" ? leave.hrStatus : leave.managerStatus} 
                    isRewritten={leave.isRewritten} 
                  />
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-4 mt-8 pt-8 border-t border-[#E5E7EB]/60">
              {/* HR Action Stage */}
              {!leave.isFinalized && !leave.payrollLocked && leave.hrStatus === 'pending' ? (
                <div className="space-y-4">
                  {leave.pendingPastDate && (
                    <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-center">
                      <p className="text-xs text-amber-700 font-bold uppercase tracking-wider">
                        ⚠️ Leave date has passed — Attendance marked as Absent. You can still approve/reject.
                      </p>
                    </div>
                  )}
                  <div className="flex gap-4 w-full">
                    <button
                      disabled={loading}
                      onClick={() => handleDecisionClick("approved")}
                      className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-gradient-to-r from-[#22C55E] to-[#16A34A] text-white rounded-xl font-bold shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-[1.02] active:scale-100 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {loading && modalAction === 'hr_approve' ? "Processing..." : <><FaCheckCircle /> APPROVE REQUEST</>}
                    </button>

                    <button
                      disabled={loading}
                      onClick={() => handleDecisionClick("rejected_final")}
                      className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-gradient-to-r from-[#EF4444] to-[#DC2626] text-white rounded-xl font-bold shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-[1.02] active:scale-100 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {loading && modalAction === 'hr_reject' ? "Processing..." : <><FaTimesCircle /> REJECT REQUEST</>}
                    </button>
                  </div>
                  
                  <p className="text-center text-[10px] text-[#64748B] mt-2 font-bold bg-accent/10 py-2 rounded-lg border border-accent/25 uppercase tracking-widest">
                    <FaInfoCircle className="inline mr-1 text-action" />
                    HR Department: You can act on this request at any time.
                  </p>
                </div>
              ) : (
                <div className="p-4 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center">
                   <p className="text-xs text-slate-400 font-medium italic uppercase tracking-wider">
                      {leave.payrollLocked
                        ? '🔒 Frozen — Approval window expired'
                        : leave.isFinalized
                        ? 'Request Finalized' 
                        : 'Review Complete'}
                   </p>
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
