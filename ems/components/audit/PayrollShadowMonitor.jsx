"use client";

import React, { useState, useEffect, useCallback } from "react";
import axios from "@/utils/axios";
import SeverityBadge from "./SeverityBadge";

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

const FIELD_LABELS = {
  netSalary: "Net Salary",
  earnedSalary: "Earned Salary",
  lopDeduction: "LOP Deduction",
  lopDays: "LOP Days",
  paidDays: "Paid Days",
  payableDays: "Payable Days",
};

export default function PayrollShadowMonitor() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [entries, setEntries] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [severityFilter, setSeverityFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ month, year, page, limit: 30, resolved: "false" });
      if (severityFilter) params.set("severity", severityFilter);
      const res = await axios.get(`/api/audit/payroll-shadow?${params}`);
      setEntries(res.data.entries || []);
      setTotal(res.data.total || 0);
    } catch {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [month, year, page, severityFilter]);

  useEffect(() => { load(); }, [load]);

  const handleResolve = async (id) => {
    try {
      await axios.patch(`/api/audit/${id}/resolve`, { note: "Acknowledged via dashboard" });
      load();
    } catch {/* noop */}
  };

  return (
    <div>
      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-4">
        <select value={month} onChange={e => { setMonth(Number(e.target.value)); setPage(1); }}
          className="border rounded px-3 py-1.5 text-sm bg-white">
          {MONTHS.map((m, i) => <option key={i} value={i+1}>{m}</option>)}
        </select>
        <select value={year} onChange={e => { setYear(Number(e.target.value)); setPage(1); }}
          className="border rounded px-3 py-1.5 text-sm bg-white">
          {[2024,2025,2026,2027].map(y => <option key={y} value={y}>{y}</option>)}
        </select>
        <select value={severityFilter} onChange={e => { setSeverityFilter(e.target.value); setPage(1); }}
          className="border rounded px-3 py-1.5 text-sm bg-white">
          <option value="">All Severities</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
        </select>
        <button onClick={load} className="bg-action text-white text-sm px-4 py-1.5 rounded hover:bg-action-hover">
          Refresh
        </button>
      </div>

      {loading && <div className="text-gray-500 text-sm py-4">Loading...</div>}

      {!loading && entries.length === 0 && (
        <div className="text-center py-12 text-gray-400">
          <div className="text-4xl mb-2">✓</div>
          <div className="font-medium">No payroll shadow mismatches for this period</div>
        </div>
      )}

      {!loading && entries.length > 0 && (
        <>
          <div className="text-sm text-gray-500 mb-2">{total} mismatch(es) found</div>
          <div className="space-y-3">
            {entries.map(entry => (
              <div key={entry._id}
                className={`border rounded-lg overflow-hidden ${
                  entry.severity === "CRITICAL" ? "border-red-300 bg-red-50" :
                  entry.severity === "HIGH"     ? "border-orange-300 bg-orange-50" :
                  "border-gray-200 bg-white"
                }`}>
                <div className="flex items-center justify-between px-4 py-3 cursor-pointer"
                  onClick={() => setExpanded(expanded === entry._id ? null : entry._id)}>
                  <div className="flex items-center gap-3">
                    <SeverityBadge severity={entry.severity} />
                    <span className="font-medium text-sm">
                      {entry.employeeId?.name || "—"} ({entry.employeeId?.employeeId || "—"})
                    </span>
                    <span className="text-xs text-gray-500">
                      {MONTHS[(entry.month || 1) - 1]} {entry.year}
                    </span>
                    <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                      {entry.auditType.replace("_", " ")}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400">
                      {new Date(entry.createdAt).toLocaleDateString()}
                    </span>
                    <button onClick={e => { e.stopPropagation(); handleResolve(entry._id); }}
                      className="text-xs bg-green-100 text-green-700 border border-green-300 px-2 py-0.5 rounded hover:bg-green-200">
                      Resolve
                    </button>
                    <span className="text-gray-400">{expanded === entry._id ? "▲" : "▼"}</span>
                  </div>
                </div>

                {expanded === entry._id && (
                  <div className="border-t px-4 py-3 bg-white">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {Object.entries(entry.payload?.fields || {}).map(([field, diff]) => (
                        <div key={field} className={`rounded p-2 border text-xs ${
                          diff.severity === "CRITICAL" ? "border-red-200 bg-red-50" :
                          diff.severity === "HIGH"     ? "border-orange-200 bg-orange-50" :
                          "border-gray-200 bg-gray-50"
                        }`}>
                          <div className="font-semibold text-gray-700 mb-1">
                            {FIELD_LABELS[field] || field}
                          </div>
                          <div className="text-gray-600">Primary: <span className="font-mono font-bold">{diff.primary}</span></div>
                          <div className="text-gray-600">Legacy: <span className="font-mono">{diff.legacy}</span></div>
                          <div className="text-gray-500">Δ {diff.delta > 0 ? "+" : ""}{diff.delta}
                            {diff.pctDiff ? ` (${diff.pctDiff}%)` : ""}
                          </div>
                          <SeverityBadge severity={diff.severity} />
                        </div>
                      ))}
                    </div>
                    <div className="mt-2 text-xs text-gray-400">
                      Engine: {entry.payload?.primaryEngine} vs {entry.payload?.legacyEngine}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Pagination */}
          <div className="flex justify-between items-center mt-4 text-sm">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
              className="px-3 py-1 border rounded disabled:opacity-40 hover:bg-gray-50">← Prev</button>
            <span className="text-gray-500">Page {page}</span>
            <button disabled={entries.length < 30} onClick={() => setPage(p => p + 1)}
              className="px-3 py-1 border rounded disabled:opacity-40 hover:bg-gray-50">Next →</button>
          </div>
        </>
      )}
    </div>
  );
}
