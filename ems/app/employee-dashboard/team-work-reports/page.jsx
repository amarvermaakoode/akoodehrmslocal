"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import axios from "@/utils/axios";
import {
  FaClipboardList,
  FaSearch,
  FaEye,
  FaUser,
  FaBuilding,
  FaFileAlt,
  FaBriefcase,
} from "react-icons/fa";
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

export default function EmployeeTeamWorkReportsPage() {
  const router = useRouter();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [month, setMonth] = useState(() => {
    return new Date().toISOString().slice(0, 7); // e.g. "2026-06"
  });

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchEmployees = useCallback(async (searchVal, monthVal) => {
    try {
      await Promise.resolve(); // Defer to avoid synchronous setState inside useEffect body
      setLoading(true);
      setError("");
      const params = {};
      if (searchVal) params.search = searchVal;
      if (monthVal) params.month = monthVal;
      const res = await axios.get("/work-report/team-employees", { params });
      if (res.data.success) {
        setEmployees(res.data.employees || []);
      } else {
        setError("Failed to load team report data.");
      }
    } catch (err) {
      logger.error("Error fetching team employee report summary:", err);
      setError(err.response?.data?.message || "Failed to load team report data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchEmployees(debouncedSearch, month);
    }, 0);
    return () => clearTimeout(t);
  }, [debouncedSearch, month, fetchEmployees]);

  const columns = [
    {
      name: "S.No",
      width: "70px",
      cell: (_, index) => (
        <div className="w-full text-center font-semibold text-slate-500 text-xs">{index + 1}</div>
      ),
    },
    {
      name: "Emp ID",
      selector: (row) => row.employeeId,
      sortable: true,
      width: "120px",
      cell: (row) => (
        <div className="font-semibold text-slate-600 text-xs">{row.employeeId}</div>
      ),
    },
    {
      name: "Employee Name",
      selector: (row) => row.employeeName,
      sortable: true,
      width: "200px",
      cell: (row) => (
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-full bg-accent/15 flex items-center justify-center text-action shrink-0">
            <FaUser size={11} />
          </div>
          <span className="font-medium text-slate-800 text-xs">{row.employeeName}</span>
        </div>
      ),
    },
    {
      name: "Department",
      selector: (row) => row.departmentName,
      sortable: true,
      grow: 1,
      cell: (row) => (
        <div className="text-slate-600 text-xs flex items-center gap-1.5">
          <FaBuilding size={10} className="text-slate-400 shrink-0" />
          {row.departmentName || "—"}
        </div>
      ),
    },
    {
      name: "Designation",
      selector: (row) => row.designation,
      sortable: true,
      grow: 1,
      cell: (row) => (
        <div className="text-slate-600 text-xs flex items-center gap-1.5">
          <FaBriefcase size={10} className="text-slate-400 shrink-0" />
          {row.designation || "—"}
        </div>
      ),
    },
    {
      name: "Total Reports",
      selector: (row) => row.totalReports,
      sortable: true,
      width: "140px",
      cell: (row) => (
        <div className="w-full flex items-center justify-center gap-1.5">
          <FaFileAlt size={10} className="text-blue-400 shrink-0" />
          <span className="font-bold text-slate-700 text-xs">{row.totalReports}</span>
        </div>
      ),
    },
    {
      name: "Action",
      width: "120px",
      cell: (row) => (
        <div className="w-full flex items-center justify-center">
          <button
            onClick={() =>
              router.push(
                `/employee-dashboard/team-work-reports/${encodeURIComponent(row._id || row.employeeId)}${month ? `?month=${month}` : ""}`
              )
            }
            className="flex items-center gap-1.5 px-3 py-1.5 bg-action hover:bg-action-hover text-white rounded-lg text-[11px] font-bold shadow-sm hover:shadow transition-all duration-200"
          >
            <FaEye size={11} />
            VIEW
          </button>
        </div>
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
        minHeight: "60px",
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
        <div>
          <h1 className="text-3xl font-bold text-[#212121] flex items-center gap-3">
            <FaClipboardList className="text-action" />
            Team Work Reports
          </h1>
          <p className="text-gray-600 mt-1">
            View work report history for each team member
          </p>
        </div>

        {/* Search & Filter */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-col sm:flex-row gap-4 items-center justify-between">
          <div className="relative w-full sm:max-w-md">
            <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search by name, ID or department..."
              className="pl-11 pr-4 py-2 w-full border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
            <input
              type="month"
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-full sm:w-auto font-medium text-slate-700"
              value={month}
              onChange={(e) => {
                const val = e.target.value;
                if (val) {
                  setMonth(val);
                } else {
                  setMonth(new Date().toISOString().slice(0, 7));
                }
              }}
            />
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-xl">
            {error}
          </div>
        )}

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <DataTable
            columns={columns}
            data={employees}
            pagination
            paginationPerPage={15}
            paginationRowsPerPageOptions={[10, 15, 25, 50]}
            customStyles={customStyles}
            progressPending={loading}
            highlightOnHover
            pointerOnHover
            noDataComponent={
              <div className="py-16 text-center text-slate-500 text-sm">
                No team members with work reports found.
              </div>
            }
          />
        </div>
      </div>
    </div>
  );
}
