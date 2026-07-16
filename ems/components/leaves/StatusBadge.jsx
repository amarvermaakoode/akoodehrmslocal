import React from 'react';

const StatusBadge = ({ status }) => {
    const s = status?.toLowerCase() || "";

    const statusStyles = {
        approved_hr: "bg-purple-100 text-purple-700 border-purple-200",
        approved: "bg-emerald-100 text-emerald-700 border-emerald-200",
        approved_manager: "bg-emerald-100 text-emerald-700 border-emerald-200",
        pending: "bg-amber-100 text-amber-700 border-amber-200",
        pending_reporting_manager: "bg-amber-100 text-amber-700 border-amber-200",
        pending_manager: "bg-amber-100 text-amber-700 border-amber-200",
        pending_hr: "bg-amber-100 text-amber-700 border-amber-200",
        pending_superadmin: "bg-amber-100 text-amber-700 border-amber-200",
        rejected_manager: "bg-red-100 text-red-700 border-red-200",
        rejected_by_rm: "bg-red-100 text-red-700 border-red-200",
        rejected_by_manager: "bg-red-100 text-red-700 border-red-200",
        rejected_final: "bg-red-100 text-red-700 border-red-200",
        rejected_hr: "bg-red-200 text-red-800 border-red-300",
        cancelled: "bg-gray-100 text-gray-500 border-gray-200",
    };

    const labels = {
        approved_hr: "Approved",
        approved: "Approved",
        approved_manager: "Approved",
        pending: "Pending",
        pending_reporting_manager: "Waiting for Reporting Manager",
        pending_manager: "Waiting for Manager Approval",
        pending_hr: "Waiting for HR Approval",
        pending_superadmin: "Waiting for Super Admin",
        rejected_manager: "Rejected",
        rejected_by_rm: "Rejected",
        rejected_by_manager: "Rejected",
        rejected_final: "Rejected",
        rejected_hr: "Rejected",
        cancelled: "Cancelled",
    };

    return (
        <span className={`inline-flex items-center px-3 py-1 rounded-full text-[9px] font-bold border ${statusStyles[s] || "bg-gray-100 text-gray-700 border-gray-200"} uppercase tracking-tight whitespace-nowrap`}>
            {labels[s] || s.replace(/_/g, ' ')}
        </span>
    );
};

export default StatusBadge;
