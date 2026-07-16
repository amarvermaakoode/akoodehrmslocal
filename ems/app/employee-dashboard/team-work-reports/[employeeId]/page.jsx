"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import axios from "@/utils/axios";
import {
  FaArrowLeft,
  FaClipboardList,
  FaCalendarAlt,
  FaEye,
  FaTimesCircle,
  FaUser,
  FaBuilding,
  FaBriefcase,
  FaClock,
} from "react-icons/fa";
import dynamic from "next/dynamic";
import logger from "@/utils/logger";

const DataTable = dynamic(() => import("react-data-table-component"), {
  ssr: false,
  loading: () => (
    <div className="bg-white rounded-lg shadow-sm border p-8">
      <div className="animate-pulse space-y-4">
        <div className="h-4 bg-gray-200 rounded w-full"></div>
        <div className="h-4 bg-gray-200 rounded w-full"></div>
        <div className="h-4 bg-gray-200 rounded w-full"></div>
      </div>
    </div>
  ),
});

const STATUS_COLORS = {
  "On Time": "bg-emerald-50 text-emerald-700 border-emerald-200",
  Delay: "bg-amber-50 text-amber-700 border-amber-200",
  Ongoing: "bg-blue-50 text-blue-700 border-blue-200",
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Partially Completed": "bg-accent/10 text-secondary border-accent/30",
  Pending: "bg-amber-50 text-amber-700 border-amber-200",
  "On Hold": "bg-rose-50 text-rose-700 border-rose-200",
};

function fmt(dateStr) {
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

export default function EmployeeTeamMemberReportDetailPage() {
  const { employeeId } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const month = searchParams.get("month") || "";

  const [employeeInfo, setEmployeeInfo] = useState(null);
  const [reports, setReports] = useState([]);
  const [totalRows, setTotalRows] = useState(0);
  const [perPage, setPerPage] = useState(15);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedReport, setSelectedReport] = useState(null);
  const [showModal, setShowModal] = useState(false);

  const fetchReports = useCallback(
    async (page = 1, size = perPage) => {
      try {
        setLoading(true);
        setError("");
        const params = { page, limit: size };
        if (month) params.month = month;
        const res = await axios.get(
          `/work-report/team-employee/${encodeURIComponent(employeeId)}`,
          { params }
        );
        if (res.data.success) {
          setReports(res.data.reports || []);
          setTotalRows(res.data.total || 0);
          if (res.data.employeeInfo) setEmployeeInfo(res.data.employeeInfo);
        } else {
          setError("Failed to load reports.");
        }
      } catch (err) {
        logger.error("Error fetching team member reports:", err);
        setError(err.response?.data?.message || "Failed to load reports.");
      } finally {
        setLoading(false);
      }
    },
    [employeeId, perPage, month]
  );

  useEffect(() => {
    const t = setTimeout(() => {
      fetchReports(currentPage, perPage);
    }, 0);
    return () => clearTimeout(t);
  }, [currentPage, perPage, fetchReports]);

  const columns = [
    {
      name: "S.No",
      width: "70px",
      cell: (_, index) => (
        <div className="font-semibold text-slate-500 text-xs">
          {(currentPage - 1) * perPage + index + 1}
        </div>
      ),
    },
    {
      name: "Date",
      selector: (row) => row.reportDate,
      sortable: true,
      grow: 2,
      cell: (row) => (
        <div className="font-semibold text-slate-800 text-sm">{fmt(row.reportDate, "long")}</div>
      ),
    },
    {
      name: "Work Status",
      grow: 2,
      cell: (row) => {
        const colorClass =
          STATUS_COLORS[row.workStatus] || "bg-slate-50 text-slate-700 border-slate-200";
        return (
          <span className={`px-3 py-1 rounded-full text-xs font-bold border ${colorClass} uppercase`}>
            {row.workStatus}
          </span>
        );
      },
    },
    {
      name: "Submission Time",
      grow: 2,
      cell: (row) => (
        <div className="text-sm text-slate-600 flex items-center gap-1.5">
          <FaClock size={11} className="text-slate-400 shrink-0" />
          {row.checkOutTime && row.checkOutTime !== "--"
            ? row.checkOutTime
            : row.checkInTime && row.checkInTime !== "--"
            ? row.checkInTime
            : "—"}
        </div>
      ),
    },
    {
      name: "Action",
      width: "110px",
      cell: (row) => (
        <button
          onClick={() => {
            setSelectedReport(row);
            setShowModal(true);
          }}
          className="flex items-center gap-1 px-3 py-1.5 bg-action hover:bg-action-hover text-white rounded-lg text-[10px] font-bold shadow-sm hover:shadow transition-all duration-200"
        >
          <FaEye size={10} />
          VIEW
        </button>
      ),
    },
  ];

  const customStyles = {
    headRow: {
      style: { backgroundColor: "#F8FAFC", borderBottom: "1px solid #E2E8F0" },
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
        "&:not(:last-of-type)": { borderBottom: "1px solid #F1F5F9" },
        "&:hover": { backgroundColor: "#F8FAFC" },
      },
    },
    cells: { style: { paddingLeft: "8px", paddingRight: "8px" } },
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 text-sm text-slate-600 hover:text-action font-medium transition-colors"
          >
            <FaArrowLeft size={13} />
            Back
          </button>
          <div>
            <h1 className="text-2xl font-bold text-[#212121] flex items-center gap-2">
              <FaClipboardList className="text-action" />
              Work Report History
            </h1>
          </div>
        </div>

        {employeeInfo && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex flex-wrap gap-6 items-center">
            <div className="h-12 w-12 rounded-full bg-accent/20 flex items-center justify-center text-action shrink-0">
              <FaUser size={20} />
            </div>
            <div className="flex flex-wrap gap-x-8 gap-y-2">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Employee
                </p>
                <p className="text-sm font-bold text-slate-800">
                  {employeeInfo.employeeName}{" "}
                  <span className="text-slate-500 font-medium">({employeeInfo.employeeId})</span>
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Department
                </p>
                <p className="text-sm font-semibold text-slate-700 flex items-center gap-1">
                  <FaBuilding size={11} className="text-slate-400" />
                  {employeeInfo.departmentName || "—"}
                </p>
              </div>
              {employeeInfo.designation && (
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Designation
                  </p>
                  <p className="text-sm font-semibold text-slate-700 flex items-center gap-1">
                    <FaBriefcase size={11} className="text-slate-400" />
                    {employeeInfo.designation}
                  </p>
                </div>
              )}
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Total Reports
                </p>
                <p className="text-sm font-bold text-action">{totalRows}</p>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-xl">
            {error}
          </div>
        )}

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
            <FaCalendarAlt className="text-blue-500" size={14} />
            <span className="font-bold text-slate-700 text-sm">All Submitted Reports</span>
            <span className="ml-auto text-xs text-slate-400">Sorted by latest date first</span>
          </div>
          <DataTable
            columns={columns}
            data={reports}
            pagination
            paginationServer
            paginationTotalRows={totalRows}
            paginationPerPage={perPage}
            onChangePage={(page) => setCurrentPage(page)}
            onChangeRowsPerPage={(size, page) => {
              setPerPage(size);
              setCurrentPage(page);
            }}
            customStyles={customStyles}
            progressPending={loading}
            highlightOnHover
            pointerOnHover
            noDataComponent={
              <div className="py-16 text-center text-slate-500 text-sm">
                No reports found for this employee.
              </div>
            }
          />
        </div>
      </div>

      {showModal && selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in duration-300">
            <div className="bg-gradient-to-r from-primary to-action p-6 text-white flex justify-between items-center">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <FaCalendarAlt />
                Report — {fmt(selectedReport.reportDate, "long")}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 hover:bg-white/20 rounded-full transition-colors"
              >
                <FaTimesCircle className="text-xl" />
              </button>
            </div>

            <div className="p-6 max-h-[70vh] overflow-y-auto space-y-5">
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-5 rounded-2xl border border-slate-100">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Employee
                  </span>
                  <span className="text-sm font-bold text-slate-800">
                    {selectedReport.employeeName} ({selectedReport.employeeId})
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Department
                  </span>
                  <span className="text-sm font-bold text-slate-800">
                    {selectedReport.departmentName || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Work Status
                  </span>
                  <span
                    className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase ${
                      STATUS_COLORS[selectedReport.workStatus] ||
                      "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    {selectedReport.workStatus}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Submission Time
                  </span>
                  <span className="text-sm font-bold text-slate-800">
                    {selectedReport.checkOutTime && selectedReport.checkOutTime !== "--"
                      ? selectedReport.checkOutTime
                      : selectedReport.checkInTime || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Check-in / Check-out
                  </span>
                  <span className="text-sm font-bold text-slate-800">
                    {selectedReport.checkInTime} — {selectedReport.checkOutTime}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Checkout Completed
                  </span>
                  <span className="text-sm font-bold text-slate-800">
                    {selectedReport.checkoutCompleted ? "YES" : "NO / AUTO-CHECKOUT"}
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Work Summary
                  </h4>
                  <p className="text-sm text-slate-700 bg-slate-50 border border-slate-100 p-4 rounded-xl whitespace-pre-wrap leading-relaxed">
                    {selectedReport.tasksCompleted}
                  </p>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Pending Tasks
                  </h4>
                  <p className="text-sm text-slate-700 bg-slate-50 border border-slate-100 p-4 rounded-xl whitespace-pre-wrap leading-relaxed">
                    {selectedReport.pendingTasks}
                  </p>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Next Working Day Plan
                  </h4>
                  <p className="text-sm text-slate-700 bg-slate-50 border border-slate-100 p-4 rounded-xl whitespace-pre-wrap leading-relaxed">
                    {selectedReport.tomorrowPlan}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-slate-50 p-5 flex justify-end border-t border-slate-100">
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
  );
}
