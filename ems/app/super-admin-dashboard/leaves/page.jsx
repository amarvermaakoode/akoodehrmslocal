"use client";
import logger from '@/utils/logger';

import { superAdminColumns, SuperAdminLeaveButtons } from "@/utils/LeaveHelper";
import axios from "@/utils/axios";
import { useEffect, useState } from "react";
import { FaSearch, FaCalendarAlt, FaFilter } from "react-icons/fa";
import dynamic from "next/dynamic";
import { useNotification } from "@/context/NotificationContext";

const DataTable = dynamic(() => import("react-data-table-component"), {
    ssr: false,
    loading: () => (
        <div className="bg-white rounded-xl shadow-sm border border-[#E5E7EB] p-8">
            <div className="animate-pulse space-y-4">
                <div className="h-4 bg-gray-200 rounded w-full"></div>
                <div className="h-4 bg-gray-200 rounded w-full"></div>
                <div className="h-4 bg-gray-200 rounded w-full"></div>
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            </div>
        </div>
    ),
});

export default function SuperAdminLeaveMonitoring() {
    const { refreshTrigger } = useNotification();
    const [leaves, setLeaves] = useState([]);
    const [filteredLeaves, setFilteredLeaves] = useState([]);
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("ACTIONABLE");
    const [selectedDate, setSelectedDate] = useState("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchLeaves();
    }, [selectedDate, refreshTrigger]);

    const fetchLeaves = async () => {
        try {
            setLoading(true);
            const token = localStorage.getItem("token");
            let url = "/leave";
            if (selectedDate) {
                url += `?date=${selectedDate}`;
            }

            const response = await axios.get(url, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (response.data.success) {
                let sno = 1;
                const data = response.data.leaves.map((leave) => {
                    // Robust day calculation: difference between dates + 1
                    const start = new Date(leave.startDate);
                    const end = new Date(leave.endDate);
                    // Use UTC to avoid timezone issues with DST
                    const diffTime = Math.abs(end - start);
                    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

                    return {
                        _id: leave._id,
                        sno: sno++,
                        employeeId: leave.employeeId?.employeeId || "N/A",
                        name: leave.employeeId?.name || leave.employeeId?.userId?.name || "N/A",
                        leaveType: leave.leaveType,
                        department: leave.employeeId?.department?.dep_name || "N/A",
                        days: diffDays,
                        status: leave.hrStatus !== "pending" ? leave.hrStatus : leave.managerStatus,
                        isFinalized: leave.isFinalized,
                        action: <SuperAdminLeaveButtons id={leave._id} leave={leave} />,
                        originalData: leave,
                    };
                });

                setLeaves(data);
                setFilteredLeaves(data);
            }
        } catch (error) {
            logger.error("Fetch Leaves Error:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let data = leaves;

        if (search) {
            const searchLower = search.toLowerCase();
            data = data.filter((item) => {
                return (
                    item.department?.toLowerCase().includes(searchLower) ||
                    item.name?.toLowerCase().includes(searchLower) ||
                    item.employeeId?.toLowerCase().includes(searchLower) ||
                    item.leaveType?.toLowerCase().includes(searchLower)
                );
            });
        }

        if (status === "ACTIONABLE") {
            data = data.filter((item) => !item.originalData?.isFinalized);
        } else if (status === "APPROVED_ALL") {
            data = data.filter((item) => item.status?.startsWith("approved"));
        } else if (status === "REJECTED_ALL") {
            data = data.filter((item) => item.status?.startsWith("rejected"));
        } else if (status !== "ALL") {
            data = data.filter((item) => item.status?.toLowerCase() === status.toLowerCase());
        }

        setFilteredLeaves(data);
    }, [search, status, leaves]);

    const customTheme = {
        table: {
            style: {
                width: "100%",
                minWidth: "100%",
            },
        },
        tableWrapper: {
            style: {
                width: "100%",
                minWidth: "100%",
            },
        },
        headRow: {
            style: {
                width: "100%",
                minWidth: "100%",
            },
        },
        rows: {
            style: {
                minHeight: "56px",
                fontSize: "14px",
                "&:not(:last-of-type)": {
                    borderBottom: "1px solid #F1F5F9",
                },
                "&:hover": {
                    backgroundColor: "#F8FAFC",
                },
            },
        },
        headCells: {
            style: {
                fontSize: "11px",
                fontWeight: "700",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                color: "#474972",
                backgroundColor: "#F8FAFC",
                paddingTop: "16px",
                paddingBottom: "16px",
                paddingLeft: "8px",
                paddingRight: "8px",
                borderBottom: "1px solid #E5E7EB",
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

    const filterButtons = [
        { label: "Actionable", value: "ACTIONABLE" },
        { label: "All", value: "ALL" },
        { label: "Pending", value: "pending" },
        { label: "Approved (All)", value: "APPROVED_ALL" },
        { label: "Rejected (All)", value: "REJECTED_ALL" },
    ];

    return (
        <div className="relative min-h-screen bg-gray-50 p-6 md:p-8">
            <div className="max-w-7xl mx-auto">
                <div className="mb-8">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-1 h-6 bg-[#4A148C] rounded-full"></div>
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-xl bg-[#4A148C] flex items-center justify-center text-white shadow-sm">
                                <FaCalendarAlt className="text-xl" />
                            </div>
                            <div>
                                <h1 className="text-3xl font-bold text-[#212121] tracking-tight">
                                    Leave Monitoring
                                </h1>
                                <p className="text-sm text-[#64748B] font-normal mt-0.5">
                                    Global overview of all employee leave and time requests
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="mb-8 space-y-4">
                    <div className="flex flex-col md:flex-row gap-4 items-stretch">
                        <div className="relative flex-1 max-w-md">
                            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#94A3B8]">
                                <FaSearch className="text-sm" />
                            </div>
                            <input
                                type="text"
                                placeholder="Search by name, department, or request..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="w-full pl-12 pr-4 py-3 bg-white border border-[#E5E7EB] rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#4A148C]/10 focus:border-[#4A148C] transition-all duration-200 text-sm font-normal text-[#212121] placeholder:text-[#94A3B8]"
                            />
                        </div>

                        <div className="flex items-center gap-3">
                            <input
                                type="date"
                                value={selectedDate}
                                onChange={(e) => setSelectedDate(e.target.value)}
                                className="px-4 py-3 bg-white border border-[#E5E7EB] rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#4A148C]/10 focus:border-[#4A148C] transition-all duration-200 text-sm font-normal text-[#212121]"
                            />
                            {selectedDate && (
                                <button
                                    onClick={() => setSelectedDate("")}
                                    className="px-4 py-3 bg-gray-100 hover:bg-gray-200 text-[#64748B] text-sm font-semibold rounded-xl transition-all"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-3 flex-wrap">
                        <div className="flex items-center gap-2 text-[#64748B] font-semibold text-sm mr-2">
                            <FaFilter className="text-sm text-primary" />
                            <span>Quick Filter:</span>
                        </div>
                        <div className="flex items-center gap-2">
                            {filterButtons.map((btn) => (
                                <button
                                    key={btn.value}
                                    onClick={() => setStatus(btn.value)}
                                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 ${status === btn.value
                                        ? "bg-[#4A148C] text-white shadow-md shadow-purple-200"
                                        : "bg-white text-[#64748B] border border-[#E5E7EB] hover:border-[#4A148C] hover:text-[#4A148C]"
                                        }`}
                                >
                                    {btn.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-[#E5E7EB] overflow-hidden">
                    {loading ? (
                        <div className="p-20 text-center">
                            <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-[#4A148C] border-t-transparent"></div>
                            <p className="mt-4 text-sm text-[#64748B] font-medium tracking-wide">Fetching requests...</p>
                        </div>
                    ) : (
                        <DataTable
                            columns={superAdminColumns}
                            data={filteredLeaves}
                            pagination
                            paginationPerPage={10}
                            paginationRowsPerPageOptions={[10, 20, 30]}
                            customStyles={customTheme}
                            highlightOnHover
                            pointerOnHover
                            noDataComponent={
                                <div className="p-20 text-center">
                                    <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
                                        <FaCalendarAlt className="text-3xl text-[#D1C4E9]" />
                                    </div>
                                    <p className="text-base font-semibold text-[#212121]">No leave requests found</p>
                                    <p className="text-sm text-[#64748B] mt-1">Try adjusting your filters</p>
                                </div>
                            }
                        />
                    )}
                </div>
            </div>
        </div>
    );
}


