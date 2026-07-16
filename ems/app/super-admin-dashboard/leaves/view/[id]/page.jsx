"use client";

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
  FaCheckDouble
} from "react-icons/fa";
import { showSuccess, showError } from "@/utils/toast";
import RequestDecisionModal from "@/components/leaves/RequestDecisionModal";
import { formatDate } from "@/utils/dateUtils";
import { StatusBadge } from "@/utils/LeaveHelper";
import UserAvatar from "@/components/ui/UserAvatar";
import logger from "@/utils/logger";
import { useNotification } from "@/context/NotificationContext";


export default function ViewLeavePage() {
  const { id } = useParams(); // leaveId
  const router = useRouter();
  const { refreshTrigger } = useNotification();

  const [leave, setLeave] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isDecisionModalOpen, setIsDecisionModalOpen] = useState(false);
  const [modalAction, setModalAction] = useState("hr_approve");

  const [pageLoading, setPageLoading] = useState(true);

  // 🔹 Fetch leave detail
  const fetchLeave = useCallback(async () => {
    try {
      const res = await axios.get(`/leave/detail/${id}`);
      if (res.data.success) {
        setLeave(res.data.leave);
      }
    } catch (error) {
      logger.error("Fetch Leave Error:", error);
      showError("Failed to fetch leave details.");
    } finally {
      setPageLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchLeave();
  }, [fetchLeave, refreshTrigger]);

  // 🔹 Approve / Reject handler
  const handleStatusUpdate = async (statusArg, remarks = "") => {
    try {
      setLoading(true);
      const status = modalAction === "hr_approve" ? "approved" : "rejected";
      const res = await axios.patch(
        `/leave/${id}/hr-action`,
        { status, remarks },
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }
      );

      if (res.data.success) {
        setLeave(res.data.leave);
        showSuccess(`Leave ${status.replace('_', ' ')} successfully`);
        setIsDecisionModalOpen(false);
      }
    } catch (error) {
      logger.error("Update Leave Error:", error);
      showError(error.response?.data?.error || "Failed to update leave status");
    } finally {
      setLoading(false);
    }
  };

  const openDecisionModal = (action) => {
    setModalAction(action);
    setIsDecisionModalOpen(true);
  };


  // Calculate days (robust version)
  const calculateDays = (startDate, endDate) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = Math.abs(end - start);
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
  };

  // Get status mapping (Parallel model)
  const getStatusConfig = (status) => {
    const configs = {
      pending: {
        bg: "from-[#F59E0B]/10 to-[#D97706]/10",
        text: "text-[#F59E0B]",
        border: "border-[#F59E0B]/20",
        icon: FaClock,
        label: "PENDING"
      },
      approved: {
        bg: "from-[#22C55E]/10 to-[#16A34A]/10",
        text: "text-[#22C55E]",
        border: "border-[#22C55E]/20",
        icon: FaCheckDouble,
        label: "APPROVED (FINAL)"
      },
      rejected_final: {
        bg: "from-[#B91C1C]/10 to-[#991B1B]/10",
        text: "text-[#B91C1C]",
        border: "border-[#B91C1C]/20",
        icon: FaTimesCircle,
        label: "REJECTED (FINAL)"
      }
    };
    return configs[status] || configs.pending;
  };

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

  const statusConfig = getStatusConfig(leave.status);
  const StatusIcon = statusConfig.icon;
  const days = calculateDays(leave.startDate, leave.endDate);

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#F0F9FF] via-[#F8FAFC] to-[#F1F5F9]"></div>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 -left-4 w-96 h-96 bg-gradient-to-br from-[#6366F1]/3 to-transparent rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 -right-4 w-96 h-96 bg-gradient-to-tl from-[#F59E0B]/3 to-transparent rounded-full blur-3xl"></div>
      </div>

      <div className="relative p-6 z-10">
        <div className="max-w-5xl mx-auto">
          <div className="mb-8 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => router.push("/super-admin-dashboard/leaves")}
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
                  </h1>
                  <p className="text-sm text-[#64748B] font-medium mt-1">
                    Super Admin View: Review and manage {leave.requestType?.toLowerCase() || 'leave'} request details
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-lg border border-[#E5E7EB]/60 p-8">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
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

                  {leave.approvalType !== "ADMIN_ONLY" && (
                    <div className="flex flex-col gap-3 mt-6 w-full">
                      <div className="flex flex-col gap-1">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest ml-1">
                          Mgr Status {(leave.managerId?.name || leave.reportingManagerId?.userId?.name) && <span className="text-slate-600 lowercase ml-1">({leave.managerId?.name || leave.reportingManagerId?.userId?.name})</span>}
                        </span>
                        <StatusBadge status={leave.managerStatus} />
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest ml-1">HR Status</span>
                        <StatusBadge status={leave.hrStatus} />
                      </div>
                    </div>
                  )}
              </div>

              <div className="lg:col-span-2 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 bg-gradient-to-br from-[#F8FAFC] to-white rounded-xl border border-[#E5E7EB]/60">
                    <div className="flex items-center gap-2 mb-2">
                      <FaUser className="text-[#6366F1] text-sm" />
                      <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wide">Name</span>
                    </div>
                    <p className="text-lg font-bold text-[#0F172A]">{leave.employeeId?.userId?.name || "N/A"}</p>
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

                <div className="p-6 bg-gradient-to-br from-[#F8FAFC] to-white rounded-xl border border-[#E5E7EB]/60">
                  <div className="flex items-center gap-2 mb-3">
                    <FaFileAlt className="text-[#6366F1] text-sm" />
                    <span className="text-sm font-semibold text-[#64748B] uppercase tracking-wide">Reason</span>
                  </div>
                  <p className="text-base text-[#475569] leading-relaxed">{leave.reason || "No reason provided"}</p>
                </div>

                {(leave.approvedByRole || leave.overrideReason) && (
                  <div className="p-6 bg-slate-50 rounded-xl border border-slate-200">
                    <div className="flex items-center gap-2 mb-3">
                      <FaCheckCircle className="text-slate-500 text-sm" />
                      <span className="text-sm font-semibold text-[#64748B] uppercase tracking-wide">Approval Trail</span>
                    </div>
                    <div className="space-y-3">
                      {leave.approvedByRole && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-[#64748B]">Action by {leave.approvedByRole}:</span>
                          <span className="font-semibold text-[#0F172A]">
                            {formatDate(leave.approvedAt)} {new Date(leave.approvedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      )}
                      {leave.overrideReason && (
                        <div className="pt-2 border-t border-slate-200">
                          <div className="text-xs font-semibold text-[#64748B] uppercase mb-1">HR Override Reason</div>
                          <p className="text-sm text-[#475569] italic">"{leave.overrideReason}"</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* ACTION BUTTONS — Super Admin has Global Authority */}
            {!leave.isFinalized && !leave.payrollLocked && (leave.hrStatus === 'pending' || (leave.approvalType === 'ADMIN_ONLY' && leave.adminStatus === 'pending')) ? (
              <div className="space-y-4 mt-8 pt-8 border-t border-[#E5E7EB]/60">
                {leave.pendingPastDate && (
                  <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-center">
                    <p className="text-xs text-amber-700 font-bold uppercase tracking-wider">
                      ⚠️ Leave date has passed — Attendance marked as Absent. You can still approve/reject.
                    </p>
                  </div>
                )}
                <div className="flex gap-4">
                  <button
                    disabled={loading}
                    onClick={() => openDecisionModal("hr_approve")}
                    className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-[1.02] active:scale-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                    ) : (
                      <>
                        <FaCheckCircle className="text-lg" />
                        <span>{leave.approvalType === "ADMIN_ONLY" ? "APPROVE (ADMIN ACTION)" : "APPROVE (HR ACTION)"}</span>
                      </>
                    )}
                  </button>

                  <button
                    disabled={loading}
                    onClick={() => openDecisionModal("hr_reject")}
                    className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-white border-2 border-red-500 text-red-500 rounded-xl font-bold hover:bg-red-50 transition-all duration-300 transform hover:scale-[1.02] active:scale-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <div className="animate-spin rounded-full h-5 w-5 border-2 border-red-500 border-t-transparent"></div>
                    ) : (
                      <>
                        <FaTimesCircle className="text-lg" />
                        <span>{leave.approvalType === "ADMIN_ONLY" ? "REJECT (ADMIN ACTION)" : "REJECT (HR ACTION)"}</span>
                      </>
                    )}
                  </button>
                </div>
                
                <div className="p-3 bg-indigo-50 rounded-lg border border-indigo-100 text-center">
                   <p className="text-[10px] text-indigo-700 font-bold uppercase tracking-wider leading-relaxed">
                       Admin Control: You can act as HR at any time to move this request forward.
                   </p>
                </div>
              </div>
            ) : leave.payrollLocked ? (
              <div className="mt-8 pt-8 border-t border-slate-100 text-center">
                  <p className="text-xs text-slate-400 font-medium bg-slate-50 py-3 rounded-lg border border-dashed border-slate-200">
                      🔒 Frozen — Approval window expired.
                  </p>
              </div>
            ) : leave.isFinalized ? (
                <div className="mt-8 pt-8 border-t border-slate-100 text-center">
                    <p className="text-xs text-slate-400 font-medium bg-slate-50 py-3 rounded-lg border border-dashed border-slate-200">
                        This request has been finalized. No further actions required.
                    </p>
                </div>
            ) : null}
          </div>
        </div>
      </div>

      <RequestDecisionModal 
        isOpen={isDecisionModalOpen}
        onClose={() => setIsDecisionModalOpen(false)}
        onConfirm={(remarks) => handleStatusUpdate(modalAction === "hr_approve" ? "approved_hr" : "rejected_hr", remarks)}
        action={modalAction}
        loading={loading}
      />
    </div>
  );
}

