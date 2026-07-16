"use client";
import logger from '@/utils/logger';

import { useAuth } from "@/context/AuthContext";
import axios from "@/utils/axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FaUmbrellaBeach, FaSearch, FaPlus, FaCalendar, FaClock, FaEdit, FaTimesCircle, FaEye, FaHistory } from "react-icons/fa";
import RequestHistoryTimeline from "@/components/leaves/RequestHistoryTimeline";
import { formatDate } from "@/utils/dateUtils";
import StatusBadge from "@/components/leaves/StatusBadge";
import dynamic from "next/dynamic";

const DataTable = dynamic(() => import("react-data-table-component"), {
    ssr: false,
    loading: () => (
        <div className="bg-white rounded-lg shadow-sm border border-[#E5E7EB] p-8">
            <div className="animate-pulse space-y-4">
                <div className="h-4 bg-gray-200 rounded w-full"></div>
                <div className="h-4 bg-gray-200 rounded w-full"></div>
                <div className="h-4 bg-gray-200 rounded w-full"></div>
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            </div>
        </div>
    ),
});


export default function LeavesPage() {
    const { user } = useAuth() || {};
    const router = useRouter();
    const [leaves, setLeaves] = useState([]);
    const [filteredLeaves, setFilteredLeaves] = useState([]);
    const [search, setSearch] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [selectedLeave, setSelectedLeave] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [modalLoading, setModalLoading] = useState(false);

    const fetchLeaves = async () => {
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
                let sno = 1;
                const leavesData = (response.data.leaves || []).map(leave => ({
                    ...leave,
                    sno: sno++,
                    status: leave.hrStatus !== "pending" ? leave.hrStatus : leave.managerStatus
                }));
                setLeaves(leavesData);
                setFilteredLeaves(leavesData);
            } else {
                setError("Failed to fetch leave records");
            }
        } catch (error) {
            logger.error("Fetch leaves error:", error);
            setError(error.response?.data?.message || "Failed to fetch leave records");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (user) {
            fetchLeaves();
        }
    }, [user]);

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
            setError("Failed to load details.");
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

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-[#F4F5F7]">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
        );
    }



    const canEditRequest = (leave) => {
        const s = leave?.status?.toLowerCase() || "";
        if (!s.startsWith("pending")) return false;
        
        const currentTime = new Date();
        currentTime.setHours(0, 0, 0, 0);
        const requestDate = new Date(leave.startDate);
        requestDate.setHours(0, 0, 0, 0);
        return currentTime < requestDate;
    };

    const formatToCustomDate = (dateString) => {
        if (!dateString) return "—";
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return dateString;
        const day = date.getDate();
        const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
        const month = months[date.getMonth()];
        const year = date.getFullYear().toString().slice(-2);
        return `${day} ${month} ${year}`;
    };

    const columns = [
        {
            name: "S.No",
            selector: (row) => row.sno,
            width: "80px",
            cell: (row, index) => (
                <div className="font-semibold text-[#64748B] text-xs">{index + 1}</div>
            ),
        },
        {
            name: "Category",
            selector: (row) => row.leaveType,
            width: "160px",
            grow: 2,
            cell: (row) => (
                <div className="px-3 py-1 bg-gradient-to-r from-[#6366F1]/10 to-[#8B5CF6]/10 text-[#6366F1] rounded-lg text-[10px] font-bold inline-block border border-[#6366F1]/20 uppercase">
                    {row.leaveType}
                </div>
            ),
        },
        {
            name: "Dates",
            selector: (row) => row.startDate,
            width: "185px",
            grow: 2,
            cell: (row) => (
                <div className="flex flex-col gap-0.5">
                    <div className="font-medium text-[#64748B] text-[10px]">
                        {formatToCustomDate(row.startDate)} - {formatToCustomDate(row.endDate)}
                    </div>
                    <div className="text-[9px] font-bold text-[#F59E0B]">
                        {(() => {
                            const start = new Date(row.startDate);
                            const end = new Date(row.endDate);
                            const diffTime = Math.abs(end - start);
                            const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
                            return `${days} ${days === 1 ? "DAY" : "DAYS"}`;
                        })()}
                    </div>
                </div>
            ),
        },
        {
            name: "Mgr Status",
            width: "130px",
            grow: 1,
            cell: (row) => <StatusBadge status={row.managerStatus || "pending"} />,
        },
        {
            name: "HR Status",
            width: "130px",
            grow: 1,
            cell: (row) => <StatusBadge status={row.hrStatus || "pending"} />,
        },
        {
            name: "Actions",
            width: "165px",
            grow: 1,
            cell: (row) => (
                <div className="flex items-center gap-1.5 flex-nowrap whitespace-nowrap">
                    <button
                        onClick={() => handleViewDetail(row._id)}
                        className="group flex items-center gap-1 px-3 py-1.5 bg-primary hover:bg-primary-hover text-white rounded-lg text-[10px] font-bold shadow-sm hover:shadow-md transition-all duration-300 transform hover:scale-105 active:scale-95 whitespace-nowrap"
                    >
                        <FaEye className="text-[10px]" />
                        <span>VIEW</span>
                    </button>
                    {canEditRequest(row) && (
                        <button
                            onClick={() => router.push(`/employee-dashboard/leaves/edit/${row._id}`)}
                            className="group flex items-center gap-1 px-3 py-1.5 bg-gradient-to-r from-action to-primary hover:from-primary hover:to-action text-white rounded-lg text-[10px] font-bold shadow-sm hover:shadow-md transition-all duration-300 transform hover:scale-105 active:scale-95 whitespace-nowrap"
                        >
                            <FaEdit className="text-[10px]" />
                            <span>EDIT</span>
                        </button>
                    )}
                </div>
            ),
        },
    ];

    const customTheme = {
        table: {
            style: {
                width: "100%",
            },
        },
        tableWrapper: {
            style: {
                width: "100%",
                overflowX: "auto",
            },
        },
        headRow: {
            style: {
                width: "100%",
                minWidth: "100%",
                backgroundColor: "#F4F5F7",
                borderBottom: "1px solid #E5E7EB",
            },
        },
        rows: {
            style: {
                width: "100%",
                minWidth: "100%",
                minHeight: "56px",
                fontSize: "14px",
                "&:not(:last-of-type)": {
                    borderBottom: "1px solid #F1F5F9",
                },
                "&:hover": {
                    backgroundColor: "#F4F5F7",
                },
            },
        },
        headCells: {
            style: {
                fontSize: "11px",
                fontWeight: "700",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                color: "#212121",
                backgroundColor: "#F4F5F7",
                paddingTop: "12px",
                paddingBottom: "12px",
                paddingLeft: "8px",
                paddingRight: "8px",
            },
        },
        cells: {
            style: {
                paddingTop: "14px",
                paddingBottom: "14px",
                paddingLeft: "8px",
                paddingRight: "8px",
                color: "#212121",
            },
        },
        pagination: {
            style: {
                borderTop: "1px solid #E5E7EB",
                paddingTop: "12px",
                paddingBottom: "12px",
            },
        },
    };

    return (
        <div className="min-h-screen bg-[#F4F5F7] p-6 md:p-8">
            <div className="max-w-7xl mx-auto space-y-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-[#212121] flex items-center gap-3">
                            <FaUmbrellaBeach className="text-primary" />
                            Time & Attendance Requests
                        </h1>
                        <p className="text-gray-600 mt-1">Manage your leave, work-from-home, and attendance filings</p>
                    </div>

                    <Link
                        href="/employee-dashboard/leaves/add"
                        className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-xl font-semibold shadow-md hover:bg-primary/90 hover:shadow-lg transform transition-all duration-200 hover:scale-105 active:scale-95"
                    >
                        <FaPlus />
                        New Time Request
                    </Link>
                </div>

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
                        <DataTable
                            columns={columns}
                            data={filteredLeaves}
                            pagination
                            paginationPerPage={10}
                            paginationRowsPerPageOptions={[5, 10, 15, 20]}
                            customStyles={customTheme}
                            highlightOnHover
                            pointerOnHover
                            noDataComponent={
                                <div className="p-12 text-center">
                                    <FaCalendar className="mx-auto text-3xl text-[#D1C4E9] mb-3" />
                                    <p className="text-sm text-[#64748B] font-normal">No requests found</p>
                                </div>
                            }
                        />
                    </div>
                )}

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
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 font-mono">Mgr Status</p>
                                                <StatusBadge status={selectedLeave?.managerStatus} />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 font-mono">HR Status</p>
                                                <StatusBadge status={selectedLeave?.hrStatus} />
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
                                            currentStatus={selectedLeave?.hrStatus !== "pending" ? selectedLeave?.hrStatus : selectedLeave?.managerStatus}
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
        </div>
    );
}


