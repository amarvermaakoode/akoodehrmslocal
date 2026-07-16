"use client";
import logger from '@/utils/logger';

import { useAuth } from "@/context/AuthContext";
import { useEffect, useState } from "react";
import axios from "@/utils/axios";
import { FaClipboardList, FaCheckCircle, FaTimesCircle } from "react-icons/fa";
import { showSuccess, showError } from "@/utils/toast";
import RequestDecisionModal from "@/components/leaves/RequestDecisionModal";
import { formatDate } from "@/utils/dateUtils";


export default function ManagerLeavesPage() {
    const { user } = useAuth();
    const [leaves, setLeaves] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [actionLoading, setActionLoading] = useState(null);
    const [isDecisionModalOpen, setIsDecisionModalOpen] = useState(false);
    const [selectedRequest, setSelectedRequest] = useState(null);
    const [modalAction, setModalAction] = useState("approve");


    useEffect(() => {
        fetchTeamLeaves();
    }, [user]);

    const fetchTeamLeaves = async () => {
        if (!user) return;

        try {
            setLoading(true);
            const response = await axios.get(`/leave/manager/${user.id}`, {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem("token")}`,
                },
            });

            if (response.data.success) {
                setLeaves(response.data.leaves || []);
            }
        } catch (error) {
            logger.error("Error fetching leaves:", error);
            setError(error.response?.data?.message || "Failed to fetch time requests");
        } finally {
            setLoading(false);
        }
    };

    const handleLeaveAction = async (leaveId, action, comment = "") => {
        try {
            setActionLoading(leaveId);
            const response = await axios.put(
                `/leave/manager/${leaveId}`,
                { status: action, managerComment: comment },
                {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem("token")}`,
                    },
                }
            );

            if (response.data.success) {
                fetchTeamLeaves();
                showSuccess(`Request ${action.toLowerCase()} successfully`);
                setIsDecisionModalOpen(false);
            }
        } catch (error) {
            logger.error("Error updating request:", error);
            showError(error.response?.data?.message || "Failed to update request");
        } finally {
            setActionLoading(null);
        }
    };

    const openDecisionModal = (leave, action) => {
        setSelectedRequest(leave);
        setModalAction(action);
        setIsDecisionModalOpen(true);
    };


    const getStatusBadge = (status) => {
        const styles = {
            Pending: "bg-yellow-100 text-yellow-800",
            Approved: "bg-green-100 text-green-800",
            Rejected: "bg-red-100 text-red-800",
        };
        return styles[status] || "bg-gray-100 text-gray-800";
    };

    if (loading) {
        return (
            <div className="relative min-h-screen bg-[#F4F5F7]">
                <div className="relative p-6">
                    <div className="p-12 text-center">
                        <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-[var(--color-primary-hover)] border-t-transparent"></div>
                        <p className="mt-3 text-sm text-[#64748B] font-normal">Loading time requests...</p>
                    </div>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="relative min-h-screen bg-[#F4F5F7]">
                <div className="relative p-6">
                    <div className="bg-white border-l-4 border-[var(--color-primary-hover)] p-4 rounded-lg shadow-sm">
                        <p className="text-[#212121] font-medium text-sm">{error}</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="relative min-h-screen bg-[#F4F5F7]">
            <div className="relative p-6">
                {/* Header Section */}
                <div className="mb-6">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-1 h-6 bg-primary rounded-full"></div>
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-[var(--color-primary-hover)] flex items-center justify-center text-white">
                                <FaClipboardList className="text-base" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-semibold text-[#212121] tracking-tight">
                                    Team Time Requests
                                </h1>
                                <p className="text-xs text-[#64748B] font-normal mt-0.5">
                                    Manage leave, work-from-home, and attendance filings from your team
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {leaves.filter(l => l.currentApprover === "Manager").length === 0 ? (
                    <div className="bg-white border-l-4 border-[var(--color-primary-hover)] p-4 rounded-lg shadow-sm">
                        <p className="text-[#212121] font-medium text-sm">
                            No time requests awaiting your approval at the moment.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {leaves.filter(l => l.currentApprover === "Manager").map((leave) => (
                            <div
                                key={leave._id}
                                className="bg-white rounded-xl shadow-sm border border-[#E5E7EB] p-6 hover:shadow-md transition-shadow duration-200"
                            >
                                <div className="flex justify-between items-start mb-4">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-3 mb-2">
                                            <h3 className="text-lg font-semibold text-[#212121]">
                                                {leave.employeeId?.name || "Unknown Employee"}
                                            </h3>
                                            <span
                                                className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadge(
                                                    leave.status
                                                )}`}
                                            >
                                                {leave.status}
                                            </span>
                                        </div>
                                        <p className="text-sm text-[#64748B] font-normal">
                                            {leave.employeeId?.employeeId} • {leave.employeeId?.designation}
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div>
                                        <p className="text-xs text-[#64748B] font-medium mb-1">Request Category</p>
                                        <p className="font-medium text-[#212121] text-sm">{leave.leaveType}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-[#64748B] font-medium mb-1">Duration</p>
                                        <p className="font-medium text-[#212121] text-sm">
                                            {formatDate(leave.startDate)} -{" "}
                                            {formatDate(leave.endDate)}
                                        </p>
                                    </div>
                                </div>

                                <div className="mb-4">
                                    <p className="text-xs text-[#64748B] font-medium mb-1">Reason</p>
                                    <p className="text-[#212121] text-sm font-normal">{leave.reason}</p>
                                </div>

                                {leave.status === "Pending" && (
                                    <div className="flex gap-3 pt-4 border-t border-[#E5E7EB]">
                                        <button
                                            onClick={() => openDecisionModal(leave, "approve")}
                                            disabled={actionLoading === leave._id}
                                            className="flex-1 flex items-center justify-center gap-2 bg-primary text-white px-4 py-2.5 rounded-lg hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 text-sm font-medium"
                                        >
                                            <FaCheckCircle className="text-sm" />
                                            {actionLoading === leave._id ? "Processing..." : "Approve"}
                                        </button>
                                        <button
                                            onClick={() => openDecisionModal(leave, "reject")}
                                            disabled={actionLoading === leave._id}
                                            className="flex-1 flex items-center justify-center gap-2 bg-white border border-[#E5E7EB] text-[#212121] px-4 py-2.5 rounded-lg hover:bg-[#F4F5F7] disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 text-sm font-medium"
                                        >
                                            <FaTimesCircle className="text-sm" />
                                            {actionLoading === leave._id ? "Processing..." : "Reject"}
                                        </button>

                                    </div>
                                )}

                                {leave.status !== "Pending" && (
                                    <div className="pt-4 border-t border-[#E5E7EB]">
                                        <div className="flex justify-between items-center">
                                            <p className="text-xs text-[#64748B] font-normal">
                                                {leave.status === "Approved" ? "Approved" : "Rejected"} on{" "}
                                                {formatDate(leave.updatedAt)}
                                            </p>
                                            {leave.hrOverrideBy && (
                                                <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary uppercase tracking-tighter">
                                                    HR Action
                                                </span>
                                            )}
                                        </div>
                                        {leave.overrideReason && (
                                            <p className="mt-2 text-xs text-red-500 italic bg-red-50 p-2 rounded border border-red-100 leading-tight">
                                                Note: {leave.overrideReason}
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <RequestDecisionModal 
                isOpen={isDecisionModalOpen}
                onClose={() => setIsDecisionModalOpen(false)}
                onConfirm={(remarks) => handleLeaveAction(selectedRequest?._id, modalAction === "approve" ? "Approved" : "Rejected", remarks)}
                action={modalAction}
                loading={actionLoading === selectedRequest?._id}
            />
        </div>

    );
}


