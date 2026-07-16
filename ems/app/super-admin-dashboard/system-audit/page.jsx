"use client";

import React, { useState, useEffect } from "react";
import axios from "@/utils/axios";
import dynamic from "next/dynamic";
import { FaShieldAlt } from "react-icons/fa";

const AuditKpiCards = dynamic(() => import("@/components/audit/AuditKpiCards"), {
  ssr: false,
  loading: () => <div className="p-4 bg-gray-50 animate-pulse rounded-xl h-24">Loading KPI Cards...</div>
});
const PayrollShadowMonitor = dynamic(() => import("@/components/audit/PayrollShadowMonitor"), {
  ssr: false,
  loading: () => <div className="p-8 text-center text-gray-500 animate-pulse">Loading Shadow Payroll Monitor...</div>
});
const AttendanceResolutionInspector = dynamic(() => import("@/components/audit/AttendanceResolutionInspector"), {
  ssr: false,
  loading: () => <div className="p-8 text-center text-gray-500 animate-pulse">Loading Attendance Inspector...</div>
});
const LeaveBalanceDriftMonitor = dynamic(() => import("@/components/audit/LeaveBalanceDriftMonitor"), {
  ssr: false,
  loading: () => <div className="p-8 text-center text-gray-500 animate-pulse">Loading Leave Balance Drift Monitor...</div>
});

const TABS = [
  { id: "payroll",    label: "Payroll Shadow" },
  { id: "attendance", label: "Attendance Inspector" },
  { id: "leave",      label: "Leave Drift" },
];

export default function SystemAuditPage() {
  const [tab, setTab] = useState("payroll");
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    axios.get("/api/audit/summary")
      .then(res => setSummary(res.data.data))
      .catch(() => {});
  }, []);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-lg bg-action flex items-center justify-center text-white">
          <FaShieldAlt />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">System Audit Monitor</h1>
          <p className="text-sm text-gray-500">
            Shadow validation dashboard — Phase 6 production observation
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <AuditKpiCards summary={summary} />

      {/* Tabs */}
      <div className="flex gap-1 border-b mb-6">
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === t.id
                ? "border-action text-action"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="bg-white border rounded-xl p-5 shadow-sm">
        {tab === "payroll"    && <PayrollShadowMonitor />}
        {tab === "attendance" && <AttendanceResolutionInspector />}
        {tab === "leave"      && <LeaveBalanceDriftMonitor />}
      </div>

      {/* Footer */}
      <div className="mt-6 text-xs text-gray-400 text-center">
        Shadow validation — read-only observation mode. Production payroll is not affected.
        Activate with <span className="font-mono bg-gray-100 px-1 rounded">ATTENDANCE_SHADOW_AUDIT=true</span>
      </div>
    </div>
  );
}
