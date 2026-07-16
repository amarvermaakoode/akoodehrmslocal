"use client";

import React, { useState } from "react";
import axios from "@/utils/axios";
import SeverityBadge from "./SeverityBadge";

const STATUS_COLOR = {
  PRESENT: "text-green-700 bg-green-50",
  LATE:    "text-yellow-700 bg-yellow-50",
  WFH:     "text-blue-700 bg-blue-50",
  ABSENT:  "text-red-700 bg-red-50",
  LOP:     "text-red-900 bg-red-100",
  APPROVED_LEAVE: "text-purple-700 bg-purple-50",
  HALF_DAY: "text-orange-700 bg-orange-50",
  HOLIDAY: "text-teal-700 bg-teal-50",
  WEEK_OFF: "text-gray-600 bg-gray-100",
};

function StatusPill({ status }) {
  const cls = STATUS_COLOR[status] || "text-gray-700 bg-gray-100";
  return <span className={`px-2 py-0.5 rounded text-xs font-semibold ${cls}`}>{status || "—"}</span>;
}

function InfoRow({ label, children }) {
  return (
    <div className="flex items-start gap-2 py-1.5 border-b border-gray-100 last:border-0 text-sm">
      <span className="text-gray-500 w-44 shrink-0">{label}</span>
      <span className="font-medium text-gray-900">{children}</span>
    </div>
  );
}

export default function AttendanceResolutionInspector() {
  const [employeeId, setEmployeeId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const inspect = async () => {
    if (!employeeId.trim() || !date) return;
    setLoading(true);
    setError("");
    setData(null);
    try {
      const res = await axios.get(`/api/audit/attendance-inspect/${employeeId.trim()}/${date}`);
      setData(res.data.data);
    } catch (e) {
      setError(e?.response?.data?.message || "Failed to fetch inspection data");
    } finally {
      setLoading(false);
    }
  };

  const r = data?.record;

  return (
    <div>
      {/* Search bar */}
      <div className="flex flex-wrap gap-3 mb-6">
        <input
          value={employeeId}
          onChange={e => setEmployeeId(e.target.value)}
          placeholder="Employee MongoDB ID"
          className="border rounded px-3 py-1.5 text-sm w-72 bg-white"
        />
        <input
          type="date"
          value={date}
          onChange={e => setDate(e.target.value)}
          className="border rounded px-3 py-1.5 text-sm bg-white"
        />
        <button onClick={inspect}
          className="bg-action text-white text-sm px-4 py-1.5 rounded hover:bg-action-hover disabled:opacity-50"
          disabled={loading}>
          {loading ? "Loading..." : "Inspect"}
        </button>
      </div>

      {error && <div className="text-red-600 text-sm bg-red-50 border border-red-200 rounded px-4 py-2 mb-4">{error}</div>}

      {data && (
        <div className="space-y-4">
          {/* Employee summary */}
          <div className="bg-gray-50 border rounded-lg px-4 py-3">
            <div className="font-semibold text-gray-800 mb-1">
              {data.employee.name} <span className="text-gray-500 font-normal text-sm">({data.employee.employeeId})</span>
            </div>
            <div className="flex gap-6 text-sm text-gray-600">
              <span>CL: <strong>{data.employee.storedBalances?.CL ?? "—"}</strong></span>
              <span>SL: <strong>{data.employee.storedBalances?.SL ?? "—"}</strong></span>
              <span>EL: <strong>{data.employee.storedBalances?.EL ?? "—"}</strong></span>
            </div>
          </div>

          {/* Warnings */}
          {data.warnings.length > 0 && (
            <div className="space-y-2">
              {data.warnings.map((w, i) => (
                <div key={i} className="flex items-start gap-2 bg-yellow-50 border border-yellow-200 rounded px-4 py-2 text-sm">
                  <span className="text-yellow-600 font-bold shrink-0">⚠</span>
                  <span><span className="font-mono font-semibold text-yellow-800">{w.code}</span> — {w.message}</span>
                </div>
              ))}
            </div>
          )}

          {!r ? (
            <div className="text-gray-400 text-sm py-4">No attendance record for {data.date}</div>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <div className="bg-gray-100 px-4 py-2 text-xs font-semibold text-gray-600 uppercase tracking-wide">
                Record Detail — {data.date}
              </div>
              <div className="px-4 py-3">
                <InfoRow label="Raw Status">{r.rawStatus || "—"}</InfoRow>
                <InfoRow label="status (DB field)"><StatusPill status={r.status} /></InfoRow>
                <InfoRow label="resolvedStatus"><StatusPill status={r.resolvedStatus} /></InfoRow>
                <InfoRow label="normalizedStatus"><StatusPill status={r.normalizedStatus} /></InfoRow>
                <InfoRow label="attendanceType">
                  <span className="font-mono text-xs bg-gray-100 px-1 rounded">{r.attendanceType || "—"}</span>
                </InfoRow>
                <InfoRow label="locationType">
                  <span className="font-mono text-xs bg-gray-100 px-1 rounded">{r.locationType || "—"}</span>
                </InfoRow>
                <InfoRow label="checkIn / checkOut">{r.checkIn} → {r.checkOut} ({r.workingHours})</InfoRow>
                <InfoRow label="isPaid">
                  <span className={r.isPaid ? "text-green-700 font-semibold" : "text-red-700 font-semibold"}>
                    {r.isPaid ? "Yes (Paid)" : "No (Unpaid)"}
                  </span>
                </InfoRow>
                <InfoRow label="lopApplied">{r.lopApplied ?? 0}</InfoRow>
                <InfoRow label="leaveType">{r.leaveType || "—"}</InfoRow>
                <InfoRow label="isAutoDeducted">{String(r.isAutoDeducted)}</InfoRow>
                <InfoRow label="autoLeaveProcessed">{String(r.autoLeaveProcessed)}</InfoRow>
                <InfoRow label="isManualEdit">{String(r.isManualEdit)}</InfoRow>
                {r.editReason && <InfoRow label="editReason">{r.editReason}</InfoRow>}
                <InfoRow label="source">{r.source || "—"}</InfoRow>
                {r.halfDaySession && <InfoRow label="halfDaySession">{r.halfDaySession}</InfoRow>}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
