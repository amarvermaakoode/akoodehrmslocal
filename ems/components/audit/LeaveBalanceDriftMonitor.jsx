"use client";

import React, { useState, useEffect, useCallback } from "react";
import axios from "@/utils/axios";
import SeverityBadge from "./SeverityBadge";

function DriftRow({ label, data }) {
  if (!data) return null;
  const hasDrift = Math.abs(data.delta) > 0.01;
  return (
    <div className={`flex items-center justify-between text-xs py-1 px-2 rounded ${hasDrift ? "bg-yellow-50" : "bg-green-50"}`}>
      <span className="font-semibold w-8">{label}</span>
      <span>Stored: <strong>{data.stored}</strong></span>
      <span>Computed: <strong>{data.computed}</strong></span>
      <span className={hasDrift ? "text-red-600 font-bold" : "text-green-600"}>
        Δ {data.delta > 0 ? "+" : ""}{data.delta}
      </span>
      <SeverityBadge severity={data.severity} />
    </div>
  );
}

export default function LeaveBalanceDriftMonitor() {
  const [entries, setEntries] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [severityFilter, setSeverityFilter] = useState("");

  // Employee drill-down
  const [drillEmployeeId, setDrillEmployeeId] = useState("");
  const [drillData, setDrillData] = useState(null);
  const [drillLoading, setDrillLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 30, resolved: "false" });
      if (severityFilter) params.set("severity", severityFilter);
      const res = await axios.get(`/api/audit/leave-drift?${params}`);
      setEntries(res.data.entries || []);
      setTotal(res.data.total || 0);
    } catch {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [page, severityFilter]);

  useEffect(() => { load(); }, [load]);

  const handleResolve = async (id) => {
    try {
      await axios.patch(`/api/audit/${id}/resolve`, { note: "Acknowledged" });
      load();
    } catch {/* noop */}
  };

  const drillDown = async () => {
    if (!drillEmployeeId.trim()) return;
    setDrillLoading(true);
    setDrillData(null);
    try {
      const res = await axios.get(`/api/audit/leave-drift/${drillEmployeeId.trim()}?limit=10`);
      setDrillData(res.data.data);
    } catch {/* noop */} finally {
      setDrillLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Employee drill-down */}
      <div className="border rounded-lg p-4 bg-gray-50">
        <div className="font-semibold text-gray-700 text-sm mb-3">Employee Balance Drill-Down</div>
        <div className="flex gap-3 flex-wrap">
          <input
            value={drillEmployeeId}
            onChange={e => setDrillEmployeeId(e.target.value)}
            placeholder="Employee MongoDB ID"
            className="border rounded px-3 py-1.5 text-sm w-64 bg-white"
          />
          <button onClick={drillDown} disabled={drillLoading}
            className="bg-purple-600 text-white text-sm px-4 py-1.5 rounded hover:bg-purple-700 disabled:opacity-50">
            {drillLoading ? "Loading..." : "View Drift History"}
          </button>
        </div>

        {drillData && (
          <div className="mt-4">
            {drillData.employee && (
              <div className="text-sm font-medium text-gray-800 mb-2">
                {drillData.employee.name} ({drillData.employee.employeeId}) —
                Current Stored: CL={drillData.employee.storedBalances?.CL} SL={drillData.employee.storedBalances?.SL} EL={drillData.employee.storedBalances?.EL}
              </div>
            )}
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {drillData.driftHistory.map(entry => (
                <div key={entry._id} className="border rounded p-2 bg-white text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-gray-500">{entry.date || new Date(entry.createdAt).toLocaleDateString()}</span>
                    <SeverityBadge severity={entry.severity} />
                    <span className="text-gray-400 font-mono">{entry.auditType}</span>
                  </div>
                  <DriftRow label="CL" data={entry.payload?.casual} />
                  <DriftRow label="SL" data={entry.payload?.sick} />
                  <DriftRow label="EL" data={entry.payload?.earned} />
                </div>
              ))}
              {drillData.driftHistory.length === 0 && (
                <div className="text-green-600 text-sm py-2">No drift events found for this employee.</div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Global drift list */}
      <div>
        <div className="flex flex-wrap gap-3 mb-4">
          <select value={severityFilter} onChange={e => { setSeverityFilter(e.target.value); setPage(1); }}
            className="border rounded px-3 py-1.5 text-sm bg-white">
            <option value="">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
          </select>
          <button onClick={load} className="bg-action text-white text-sm px-4 py-1.5 rounded hover:bg-action-hover">Refresh</button>
        </div>

        {loading && <div className="text-gray-500 text-sm">Loading...</div>}

        {!loading && entries.length === 0 && (
          <div className="text-center py-10 text-gray-400">
            <div className="text-4xl mb-2">✓</div>
            <div>No unresolved leave balance drift events</div>
          </div>
        )}

        {!loading && entries.length > 0 && (
          <>
            <div className="text-sm text-gray-500 mb-2">{total} event(s)</div>
            <div className="space-y-2">
              {entries.map(entry => (
                <div key={entry._id} className={`border rounded-lg overflow-hidden ${
                  entry.severity === "CRITICAL" ? "border-red-300 bg-red-50" :
                  entry.severity === "HIGH"     ? "border-orange-300 bg-orange-50" :
                  "border-gray-200 bg-white"
                }`}>
                  <div className="flex items-center justify-between px-4 py-2.5 cursor-pointer"
                    onClick={() => setExpanded(expanded === entry._id ? null : entry._id)}>
                    <div className="flex items-center gap-3">
                      <SeverityBadge severity={entry.severity} />
                      <span className="text-sm font-medium">
                        {entry.employeeId?.name || "—"} ({entry.employeeCode || "—"})
                      </span>
                      {entry.date && <span className="text-xs text-gray-500">{entry.date}</span>}
                      <span className="text-xs text-gray-400 font-mono">{entry.auditType}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-400">{new Date(entry.createdAt).toLocaleDateString()}</span>
                      <button onClick={e => { e.stopPropagation(); handleResolve(entry._id); }}
                        className="text-xs bg-green-100 text-green-700 border border-green-300 px-2 py-0.5 rounded hover:bg-green-200">
                        Resolve
                      </button>
                    </div>
                  </div>

                  {expanded === entry._id && (
                    <div className="border-t px-4 py-3 bg-white space-y-1">
                      <DriftRow label="CL" data={entry.payload?.casual} />
                      <DriftRow label="SL" data={entry.payload?.sick} />
                      <DriftRow label="EL" data={entry.payload?.earned} />
                      {entry.payload?.risks && (
                        <div className="mt-2 text-xs text-red-600">
                          Risks: {entry.payload.risks.join(" | ")}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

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
    </div>
  );
}
