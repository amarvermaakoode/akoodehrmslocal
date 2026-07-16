"use client";
import logger from '@/utils/logger';

import { useAuth } from "@/context/AuthContext";
import axios from "@/utils/axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { 
    FaUmbrellaBeach, 
    FaSearch, 
    FaPlus, 
    FaCalendarAlt, 
    FaClock, 
    FaEdit, 
    FaTimesCircle, 
    FaEye, 
    FaHistory,
    FaInfoCircle
} from "react-icons/fa";
import RequestHistoryTimeline from "@/components/leaves/RequestHistoryTimeline";
import { toast } from "react-toastify";
import { formatDate } from "@/utils/dateUtils";

export default function HRMyTimeRequestPage() {
    const { user } = useAuth() || {};
    const router = useRouter();
    const [leaves, setLeaves] = useState([]);
    const [filteredLeaves, setFilteredLeaves] = useState([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    
    // Detail Modal State
    const [selectedLeave, setSelectedLeave] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [modalLoading, setModalLoading] = useState(false);

    useEffect(() => {
        if (user) {
            fetchMyRequests();
        }
    }, [user]);

    const fetchMyRequests = async () => {
        const userId = user?._id || user?.id;
        if (!userId) {
            setError("User not found. Please login again.");
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError("");
            const response = await axios.get(`/leave/${userId}`);
            if (response.data.success) {
                setLeaves(response.data.leaves || []);
                setFilteredLeaves(response.data.leaves || []);
            } else {
                setError("Failed to fetch leave records");
            }
        } catch (error) {
            logger.error("Fetch HR requests error:", error);
            setError(error.response?.data?.message || "Failed to fetch leave records");
        } finally {
            setLoading(false);
        }
    };

    const handleViewDetail = async (id) => {
        try {
            setModalLoading(true);
            setShowModal(true);
            const response = await axios.get(`/leave/detail/${id}`);
            if (response.data.success) {
                setSelectedLeave(response.data.leave);
            }
        } catch (error) {
            logger.error("Fetch detail error:", error);
            toast.error("Failed to load request details");
        } finally {
            setModalLoading(false);
        }
    };

    useEffect(() => {
        if (!search) {
            setFilteredLeaves(leaves);
            return;
        }

        const searchLower = search.toLowerCase();
        const filtered = leaves.filter((leave) => {
            const leaveTypeMatch = leave.leaveType?.toLowerCase().includes(searchLower);
            const reasonMatch = leave.reason?.toLowerCase().includes(searchLower);
            const statusMatch = leave.status?.toLowerCase().includes(searchLower);
            return leaveTypeMatch || reasonMatch || statusMatch;
        });
        setFilteredLeaves(filtered);
    }, [search, leaves]);

    const StatusBadge = ({ status }) => {
        const statusStyles = {
            approved_hr: "bg-emerald-100 text-emerald-700 border-emerald-200",
            pending: "bg-amber-100 text-amber-700 border-amber-200",
            rejected_hr: "bg-red-100 text-red-700 border-red-200",
        };
        const labels = {
            approved_hr: "Approved",
            pending: "Pending",
            rejected_hr: "Rejected",
        };
        
        const normalizedStatus = status?.toLowerCase();
        const style = statusStyles[normalizedStatus] || "bg-gray-100 text-gray-700 border-gray-200";
        const label = labels[normalizedStatus] || status?.replace(/_/g, ' ');

        return (
            <span className={`inline-flex items-center px-3 py-1 rounded-full text-[9px] font-bold border ${style} uppercase tracking-tight`}>
                {label}
            </span>
        );
    };

    const canEditRequest = (leave) => {
        const normalizedStatus = leave.status?.toLowerCase();
        if (normalizedStatus !== "pending") return false;
        const currentTime = new Date();
        currentTime.setHours(0, 0, 0, 0);
        const requestDate = new Date(leave.startDate);
        requestDate.setHours(0, 0, 0, 0);
        return currentTime < requestDate;
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-[#F4F5F7]">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#F4F5F7] p-6 md:p-8">
            <div className="max-w-7xl mx-auto space-y-6">
                {/* Header Section */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-[#212121] flex items-center gap-3">
                            <FaUmbrellaBeach className="text-primary" />
                            My Time & Attendance Requests
                        </h1>
                        <p className="text-gray-600 mt-1">Apply and track your personal time requests (Handled by Super Admin)</p>
                    </div>

                    <Link
                        href="/hr-dashboard/my-time-request/add"
                        className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-xl font-semibold shadow-md hover:bg-primary/90 hover:shadow-lg transform transition-all duration-200 hover:scale-105 active:scale-95"
                    >
                        <FaPlus />
                        New Time Request
                    </Link>
                </div>

                {/* Search Section */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
                    <div className="relative">
                        <FaSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search by request category, reason, or status..."
                            className="pl-11 pr-4 py-3 w-full border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all duration-200"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                </div>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-xl">
                        {error}
                    </div>
                )}

                {/* History Table */}
                {filteredLeaves.length === 0 && !error ? (
                    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center">
                        <FaUmbrellaBeach className="text-6xl text-gray-300 mx-auto mb-4" />
                        <h3 className="text-xl font-semibold text-gray-700 mb-2">
                            {search ? "No Requests Found" : "No Request Records"}
                        </h3>
                        <p className="text-gray-500 mb-6">
                            {search ? "No matching requests found" : "You haven't filed any requests yet"}
                        </p>
                    </div>
                ) : (
                    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-gradient-to-r from-primary via-primary-hover to-primary text-white">
                                    <tr>
                                        <th className="px-6 py-4 text-left text-xs font-bold uppercase whitespace-nowrap">S.No</th>
                                        <th className="px-6 py-4 text-left text-xs font-bold uppercase whitespace-nowrap">Category</th>
                                        <th className="px-6 py-4 text-left text-xs font-bold uppercase whitespace-nowrap">From Date</th>
                                        <th className="px-6 py-4 text-left text-xs font-bold uppercase whitespace-nowrap">To Date</th>
                                        <th className="px-6 py-4 text-left text-xs font-bold uppercase whitespace-nowrap">Reason</th>
                                        <th className="px-6 py-4 text-left text-xs font-bold uppercase whitespace-nowrap">Status</th>
                                        <th className="px-6 py-4 text-left text-xs font-bold uppercase whitespace-nowrap">Reviewed By</th>
                                        <th className="px-6 py-4 text-left text-xs font-bold uppercase whitespace-nowrap">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {filteredLeaves.map((leave, index) => (
                                        <tr key={leave._id} className="hover:bg-primary/5 transition-colors">
                                            <td className="px-6 py-4 text-sm font-medium">{index + 1}</td>
                                            <td className="px-6 py-4 text-sm font-bold">{leave.leaveType}</td>
                                            <td className="px-6 py-4 text-sm text-gray-600">{formatDate(leave.startDate)}</td>
                                            <td className="px-6 py-4 text-sm text-gray-600">{formatDate(leave.endDate)}</td>
                                            <td className="px-6 py-4 text-sm text-gray-700 max-w-xs truncate">{leave.reason}</td>
                                            <td className="px-6 py-4"><StatusBadge status={leave.approvalType === "ADMIN_ONLY" ? leave.adminStatus : leave.status} /></td>
                                            <td className="px-6 py-4 text-[10px] font-bold text-gray-700 uppercase">
                                                Super Admin
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        onClick={() => handleViewDetail(leave._id)}
                                                        className="px-3 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 text-[10px] font-bold flex items-center gap-1.5 shadow-sm transition-all active:scale-95"
                                                    >
                                                        <FaEye className="text-[10px]" /> VIEW
                                                    </button>
                                                    {canEditRequest(leave) && (
                                                        <button
                                                            onClick={() => router.push(`/hr-dashboard/my-time-request/edit/${leave._id}`)}
                                                            className="px-3 py-1.5 border border-accent/30 rounded-lg hover:bg-accent/10 text-action text-[10px] font-bold flex items-center gap-1.5 shadow-sm transition-all active:scale-95"
                                                        >
                                                            <FaEdit className="text-[10px]" /> EDIT
                                                        </button>
                                                    )}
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

            {/* Detail Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in duration-300">
                        <div className="bg-gradient-to-r from-primary to-primary-hover p-6 text-white flex justify-between items-center">
                            <h3 className="text-xl font-bold flex items-center gap-2">
                                <FaHistory /> Request Details & History
                            </h3>
                            <button onClick={() => setShowModal(false)} className="p-2 hover:bg-white/20 rounded-full transition-colors">
                                <FaTimesCircle className="text-xl" />
                            </button>
                        </div>

                        <div className="p-8 max-h-[70vh] overflow-y-auto">
                            {modalLoading ? (
                                <div className="flex flex-col items-center justify-center py-12 text-center">
                                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
                                    <p className="text-gray-500 font-medium tracking-wide">Retrieving request history...</p>
                                </div>
                            ) : (
                                <div className="space-y-8">
                                    <div className="grid grid-cols-2 gap-6 bg-slate-50 p-6 rounded-2xl border border-slate-100 shadow-inner">
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 font-mono">Type</p>
                                            <p className="text-sm font-bold text-slate-800">{selectedLeave?.leaveType}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 font-mono">
                                                {selectedLeave?.approvalType === "ADMIN_ONLY" ? "Admin Status" : "Status"}
                                            </p>
                                            <StatusBadge status={selectedLeave?.approvalType === "ADMIN_ONLY" ? selectedLeave?.adminStatus : selectedLeave?.status} />
                                        </div>
                                            <div>
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 font-mono">Period</p>
                                                <p className="text-sm font-bold text-slate-800">
                                                    {formatDate(selectedLeave?.startDate)} - {formatDate(selectedLeave?.endDate)}
                                                </p>
                                            </div>
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 font-mono">Reason</p>
                                            <p className="text-sm text-slate-600 italic">"{selectedLeave?.reason || 'No reason specified'}"</p>
                                        </div>
                                    </div>

                                    <RequestHistoryTimeline 
                                        history={selectedLeave?.statusHistory} 
                                        currentStatus={selectedLeave?.status}
                                    />
                                </div>
                            )}
                        </div>
                        
                        <div className="bg-slate-50 p-6 flex justify-end">
                            <button onClick={() => setShowModal(false)} className="px-8 py-3 bg-slate-200 text-slate-700 font-bold rounded-xl hover:bg-slate-300 transition-all active:scale-95 shadow-sm">
                                CLOSE
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}


