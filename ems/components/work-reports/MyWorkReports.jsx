"use client";

import { useAuth } from "@/context/AuthContext";
import axios from "@/utils/axios";
import { useEffect, useState } from "react";
import { FaClipboardList, FaSearch, FaEye, FaTimesCircle, FaCalendarAlt } from "react-icons/fa";
import dynamic from "next/dynamic";
import logger from "@/utils/logger";

const DataTable = dynamic(() => import("react-data-table-component"), {
  ssr: false,
  loading: () => (
    <div className="bg-white rounded-lg shadow-sm border border-[#E5E7EB] p-8">
      <div className="animate-pulse space-y-4">
        <div className="h-4 bg-gray-200 rounded w-full"></div>
        <div className="h-4 bg-gray-200 rounded w-full"></div>
        <div className="h-4 bg-gray-200 rounded w-full"></div>
      </div>
    </div>
  ),
});

function formatDateDMY(dateStr) {
  if (!dateStr) return "—";
  const parts = dateStr.split("-");
  if (parts.length === 3) {
    const [year, month, day] = parts;
    return `${day}/${month}/${year}`;
  }
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    const d = String(date.getDate()).padStart(2, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
  } catch {
    return dateStr;
  }
}

export default function MyWorkReports() {
  const { user } = useAuth() || {};
  const [reports, setReports] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedReport, setSelectedReport] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");

  useEffect(() => {
    let active = true;
    if (user) {
      const fetchReports = async () => {
        try {
          await Promise.resolve(); // Defer to avoid synchronous setState inside useEffect body
          if (!active) return;
          setLoading(true);
          setError("");
          const res = await axios.get("/work-report/my-reports", {
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
          });
          if (!active) return;
          if (res.data.success) {
            setReports(res.data.reports || []);
          } else {
            setError("Failed to load work reports.");
          }
        } catch (err) {
          if (!active) return;
          logger.error("Error fetching work reports:", err);
          setError(err.response?.data?.message || "Failed to load work reports.");
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      };
      fetchReports();
    }
    return () => {
      active = false;
    };
  }, [user]);

  const filteredReports = reports.filter((r) => {
    let matchesSearch = true;
    if (search) {
      const searchLower = search.toLowerCase();
      matchesSearch =
        r.reportDate?.toLowerCase().includes(searchLower) ||
        r.tasksCompleted?.toLowerCase().includes(searchLower) ||
        r.workStatus?.toLowerCase().includes(searchLower);
    }

    let matchesDate = true;
    if (selectedDate) {
      matchesDate = r.reportDate === selectedDate;
    }

    return matchesSearch && matchesDate;
  });

  const columns = [
    {
      name: "S.No",
      width: "80px",
      cell: (row, index) => <div className="font-semibold text-slate-500 text-xs">{index + 1}</div>,
    },
    {
      name: "Date",
      selector: (row) => row.reportDate,
      sortable: true,
      width: "140px",
      cell: (row) => (
        <div className="font-medium text-slate-800 text-xs">
          {formatDateDMY(row.reportDate)}
        </div>
      ),
    },
    {
      name: "Summary",
      selector: (row) => row.tasksCompleted,
      cell: (row) => (
        <div className="text-slate-600 text-xs truncate max-w-[300px]">
          {row.tasksCompleted}
        </div>
      ),
    },
    {
      name: "Status",
      selector: (row) => row.workStatus,
      width: "160px",
      cell: (row) => {
        const colors = {
          "On Time": "bg-emerald-50 text-emerald-700 border-emerald-200",
          Delay: "bg-amber-50 text-amber-700 border-amber-200",
          Ongoing: "bg-blue-50 text-blue-700 border-blue-200",
          Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
          "Partially Completed": "bg-accent/10 text-secondary border-accent/30",
          Pending: "bg-amber-50 text-amber-700 border-amber-200",
          "On Hold": "bg-rose-50 text-rose-700 border-rose-200",
        };
        const colorClass = colors[row.workStatus] || "bg-slate-50 text-slate-700 border-slate-200";
        return (
          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${colorClass} uppercase`}>
            {row.workStatus}
          </span>
        );
      },
    },
    {
      name: "Checkout Completed",
      width: "180px",
      cell: (row) => (
        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
          row.checkoutCompleted
            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
            : "bg-amber-50 text-amber-700 border-amber-200"
        } uppercase`}>
          {row.checkoutCompleted ? "YES" : "NO / AUTO-CHECKOUT"}
        </span>
      ),
    },
    {
      name: "Actions",
      width: "120px",
      cell: (row) => (
        <button
          onClick={() => {
            setSelectedReport(row);
            setShowModal(true);
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-action hover:bg-action-hover text-white rounded-lg text-[10px] font-bold shadow-sm hover:shadow transition-all duration-200"
        >
          <FaEye size={10} />
          VIEW
        </button>
      ),
    },
  ];

  const customTheme = {
    headRow: {
      style: {
        backgroundColor: "#F8FAFC",
        borderBottom: "1px solid #E2E8F0",
      },
    },
    headCells: {
      style: {
        fontSize: "11px",
        fontWeight: "700",
        textTransform: "uppercase",
        letterSpacing: "0.5px",
        color: "#475569",
      },
    },
    rows: {
      style: {
        minHeight: "56px",
        fontSize: "13px",
        "&:not(:last-of-type)": {
          borderBottom: "1px solid #F1F5F9",
        },
        "&:hover": {
          backgroundColor: "#F8FAFC",
        },
      },
    },
    cells: {
      style: {
        paddingLeft: "12px",
        paddingRight: "12px",
      },
    },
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
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-[#212121] flex items-center gap-3">
              <FaClipboardList className="text-action" />
              My Work Reports
            </h1>
            <p className="text-gray-600 mt-1">Review your submitted daily work summaries and statuses</p>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="relative w-full md:flex-1">
            <FaSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search reports by date, status, or keyword..."
              className="pl-11 pr-4 py-2.5 w-full border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all duration-200"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto shrink-0">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="date"
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary w-full sm:w-auto font-medium text-slate-700"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </div>
            {(selectedDate || search) && (
              <button
                onClick={() => {
                  setSelectedDate("");
                  setSearch("");
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold rounded-lg shadow-sm transition-colors w-full sm:w-auto text-center"
              >
                Clear Filters
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-xl">
            {error}
          </div>
        )}

        {filteredReports.length === 0 && !error ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center">
            <FaClipboardList className="text-6xl text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-700 mb-2">No Reports Found</h3>
            <p className="text-gray-500">
              {selectedDate || search
                ? "No work reports match the selected search or date filter."
                : "You haven't submitted any work reports yet."}
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <DataTable
              columns={columns}
              data={filteredReports}
              pagination
              paginationPerPage={10}
              paginationRowsPerPageOptions={[5, 10, 15, 20]}
              customStyles={customTheme}
              highlightOnHover
              pointerOnHover
            />
          </div>
        )}

        {/* View Modal */}
        {showModal && selectedReport && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in duration-300">
              <div className="bg-gradient-to-r from-primary to-action p-6 text-white flex justify-between items-center">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <FaCalendarAlt /> Report Details
                </h3>
                <button
                  onClick={() => setShowModal(false)}
                  className="p-2 hover:bg-white/20 rounded-full transition-colors"
                >
                  <FaTimesCircle className="text-xl" />
                </button>
              </div>

              <div className="p-8 max-h-[70vh] overflow-y-auto space-y-6">
                <div className="grid grid-cols-2 gap-4 bg-slate-50 p-6 rounded-2xl border border-slate-100">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Report Date</span>
                    <span className="text-sm font-bold text-slate-800">
                      {formatDateDMY(selectedReport.reportDate)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Work Status</span>
                    <span className="text-sm font-bold text-slate-800">{selectedReport.workStatus}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Check-in Time</span>
                    <span className="text-sm font-bold text-slate-800">{selectedReport.checkInTime}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Check-out Time</span>
                    <span className="text-sm font-bold text-slate-800">{selectedReport.checkOutTime}</span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Today&apos;s Work Summary</h4>
                    <p className="text-sm text-slate-700 bg-slate-50 border border-slate-100 p-4 rounded-xl whitespace-pre-wrap leading-relaxed">
                      {selectedReport.tasksCompleted}
                    </p>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1 font-semibold">Tomorrow&apos;s Plan</h4>
                    <p className="text-sm text-slate-700 bg-slate-50 border border-slate-100 p-4 rounded-xl whitespace-pre-wrap leading-relaxed">
                      {selectedReport.tomorrowPlan}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 p-6 flex justify-end border-t border-slate-100">
                <button
                  onClick={() => setShowModal(false)}
                  className="px-6 py-2.5 bg-slate-200 text-slate-700 font-bold rounded-xl hover:bg-slate-300 transition-all active:scale-95 shadow-sm"
                >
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
