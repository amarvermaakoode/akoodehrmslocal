"use client";
import logger from '@/utils/logger';

import { hrColumns, LeaveButtons } from "@/utils/LeaveHelper";
import axios from "@/utils/axios";
import { useEffect, useState } from "react";
import { FaSearch, FaCalendarAlt, FaFilter } from "react-icons/fa";
import dynamic from "next/dynamic";
import { useNotification } from "@/context/NotificationContext";

// Lazy load DataTable component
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

export default function LeavesClient() {
    const { refreshTrigger } = useNotification();
    const [leaves, setLeaves] = useState([]);
    const [filteredLeaves, setFilteredLeaves] = useState([]);
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("ACTIONABLE");
    const [selectedDate, setSelectedDate] = useState("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchLeaves(selectedDate);
    }, [selectedDate, refreshTrigger]); // Refetch when date or socket notification updates

    const fetchLeaves = async (dateFilter = "") => {
        try {
            const token = localStorage.getItem("token");
            let url = "/leave?all=true";
            if (dateFilter) {
                url += `&date=${dateFilter}`;
            }

            const response = await axios.get(
                url,
                {
                    headers: { Authorization: `Bearer ${token}` },
                }
            );

            if (response.data.success) {
                let sno = 1;

                const data = response.data.leaves.map((leave) => ({
                    _id: leave._id,
                    sno: sno++,
                    employeeId: leave.employeeId?.employeeId || "N/A",
                    name: leave.employeeId?.name || leave.employeeId?.userId?.name || "N/A",
                    leaveType: leave.leaveType,
                    department: leave.employeeId?.department?.dep_name || "N/A",
                    days: (() => {
                        const start = new Date(leave.startDate);
                        const end = new Date(leave.endDate);
                        const diffTime = Math.abs(end - start);
                        return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
                    })(),
                    status: leave.hrStatus !== "pending" ? leave.hrStatus : leave.managerStatus,
                    isFinalized: leave.isFinalized,
                    action: <LeaveButtons id={leave._id} leave={leave} />,
                    originalData: leave,
                }));

                setLeaves(data);
                setFilteredLeaves(data);
            }
        } catch (error) {
            logger.error("Fetch Leaves Error:", error);
        } finally {
            setLoading(false);
        }
    };

    // 🔍 Search + Status Filter
    useEffect(() => {
        let data = leaves;

        if (search) {
            const searchLower = search.toLowerCase();
            data = data.filter((item) => {
                const departmentMatch = item.department?.toLowerCase().includes(searchLower);
                const nameMatch = item.name?.toLowerCase().includes(searchLower);
                const employeeIdMatch = item.employeeId?.toLowerCase().includes(searchLower);
                const leaveTypeMatch = item.leaveType?.toLowerCase().includes(searchLower);

                return departmentMatch || nameMatch || employeeIdMatch || leaveTypeMatch;
            });
        }

        if (status === "ACTIONABLE") {
            data = data.filter((item) => !item.isFinalized);
        } else if (status === "PAST_PENDING") {
            data = data.filter((item) => item.originalData?.pendingPastDate === true && !item.isFinalized);
        } else if (status === "APPROVED") {
            data = data.filter((item) => item.status?.toLowerCase() === status.toLowerCase());
        } else if (status === "REJECTED") {
            data = data.filter((item) => item.status === "rejected");
        } else if (status !== "ALL") {
            data = data.filter((item) => item.status?.toLowerCase() === status.toLowerCase());
        }

        setFilteredLeaves(data);
    }, [search, status, leaves]);

    // Custom theme for DataTable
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
        { label: "Needs Review", value: "ACTIONABLE" },
        { label: "Past Date Pending", value: "PAST_PENDING" },
        { label: "All", value: "ALL" },
        { label: "Approved", value: "APPROVED" },
        { label: "Rejected", value: "REJECTED" },
    ];

    return (
        <div className="relative min-h-screen bg-[#F4F5F7]">
            <div className="relative p-6">
                {/* Header Section */}
                <div className="mb-6">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-1 h-6 bg-primary rounded-full"></div>
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-[var(--color-primary-hover)] flex items-center justify-center text-white">
                                <FaCalendarAlt className="text-base" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-semibold text-[#212121] tracking-tight">
                                    Attendance & Time Requests
                                </h1>
                                <p className="text-xs text-[#64748B] font-normal mt-0.5">
                                    Manage employee leave, work-from-home, and attendance adjustment filings
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Search and Filter Section */}
                <div className="mb-6 space-y-4">
                    {/* Search and Date Picker Group */}
                    <div className="flex flex-col md:flex-row gap-4">
                        {/* Search Bar */}
                        <div className="relative flex-1 max-w-md">
                            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]">
                                <FaSearch className="text-sm" />
                            </div>
                            <input
                                type="text"
                                placeholder="Search by name, department, ID, or request category..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#E5E7EB] rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] transition-all duration-200 text-sm font-normal text-[#212121] placeholder:text-[#94A3B8]"
                            />
                        </div>

                        {/* Date Picker Filter */}
                        <div className="flex items-center gap-3 shrink-0">
                            <div className="relative">
                                <input
                                    type="date"
                                    value={selectedDate}
                                    onChange={(e) => setSelectedDate(e.target.value)}
                                    className="pl-4 pr-4 py-2.5 bg-white border border-[#E5E7EB] rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] transition-all duration-200 text-sm font-normal text-[#212121] cursor-pointer"
                                />
                            </div>

                            {selectedDate && (
                                <button
                                    onClick={() => setSelectedDate("")}
                                    className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-[#64748B] text-sm font-medium rounded-lg transition-colors duration-200"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Filter Buttons */}
                    <div className="flex items-center gap-3 flex-wrap">
                        <div className="flex items-center gap-2 text-[#64748B] font-normal text-sm">
                            <FaFilter className="text-sm" />
                            <span>Filter by Status:</span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                            {filterButtons.map((btn) => (
                                <button
                                    key={btn.value}
                                    onClick={() => setStatus(btn.value)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors duration-200 ${status === btn.value
                                        ? "bg-primary text-white"
                                        : "bg-white text-[#64748B] border border-[#E5E7EB] hover:border-[var(--color-primary-hover)]"
                                        }`}
                                >
                                    {btn.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Data Table Section */}
                <div className="bg-white rounded-lg shadow-sm border border-[#E5E7EB] overflow-hidden">
                    {loading ? (
                        <div className="p-12 text-center">
                            <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-[var(--color-primary-hover)] border-t-transparent"></div>
                            <p className="mt-3 text-sm text-[#64748B] font-normal">Loading requests...</p>
                        </div>
                    ) : (
                        <DataTable
                            columns={hrColumns}
                            data={filteredLeaves}
                            pagination
                            paginationPerPage={10}
                            paginationRowsPerPageOptions={[5, 10, 15, 20]}
                            customStyles={customTheme}
                            highlightOnHover
                            pointerOnHover
                            noDataComponent={
                                <div className="p-12 text-center">
                                    <FaCalendarAlt className="mx-auto text-3xl text-[#D1C4E9] mb-3" />
                                    <p className="text-sm text-[#64748B] font-normal">No requests found</p>
                                </div>
                            }
                        />
                    )}
                </div>
            </div>
        </div>
    );
}


