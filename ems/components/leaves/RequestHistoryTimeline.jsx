"use client";

import { FaCheckCircle, FaTimesCircle, FaClock, FaHistory, FaUserShield, FaUserEdit, FaSyncAlt } from "react-icons/fa";
import { formatDate, formatDateIST } from "@/utils/dateUtils";

const RequestHistoryTimeline = ({ history = [], currentStatus }) => {
    if (!history || history.length === 0) return null;

    const getStatusIcon = (status) => {
        switch (status) {
            case "approved_hr":
            case "approved_manager":
                return <FaCheckCircle className="text-emerald-500" />;
            case "rejected_hr":
            case "rejected_manager":
                return <FaTimesCircle className="text-red-500" />;
            case "pending":
                return <FaClock className="text-amber-500" />;
            case "cancelled":
                return <FaHistory className="text-slate-400" />;
            default:
                return <FaHistory className="text-slate-400" />;
        }
    };

    const getActionColor = (action) => {
        switch (action) {
            case 'approved': return 'text-emerald-600 bg-emerald-50 border-emerald-100';
            case 'rejected': return 'text-red-600 bg-red-50 border-red-100';
            case 'revised': return 'text-action bg-accent/10 border-accent/25';
            case 'overridden': return 'text-purple-600 bg-purple-50 border-purple-100';
            case 'cancelled': return 'text-slate-500 bg-slate-50 border-slate-100';
            default: return 'text-amber-600 bg-amber-50 border-amber-100';
        }
    };

    const getRoleIcon = (role) => {
        switch (role?.toUpperCase()) {
            case "HR":
            case "SUPERADMIN":
                return <FaUserShield className="text-purple-500" />;
            case "MANAGER":
                return <FaUserEdit className="text-indigo-500" />;
            default:
                return <FaClock className="text-slate-400" />;
        }
    };

    return (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 overflow-hidden">
            <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                    <FaHistory className="text-slate-400" />
                    Request Audit Trail
                </h3>
            </div>

            <div className="relative space-y-8 before:absolute before:inset-0 before:ml-4 before:-translate-x-px before:h-full before:w-0.5 before:bg-gradient-to-b before:from-slate-200 before:via-slate-200 before:to-transparent">
                {history.slice().reverse().map((item, index) => (
                    <div key={index} className="relative flex items-start gap-6 group">
                        {/* Dot/Icon */}
                        <div className="absolute left-4 -translate-x-1/2 mt-1.5 flex items-center justify-center">
                            <div className="w-8 h-8 rounded-full bg-white border-2 border-slate-100 flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
                                {getStatusIcon(item.status)}
                            </div>
                        </div>

                        {/* Content */}
                        <div className="pl-12 flex-1">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-1 mb-1">
                                <div className="flex items-center gap-2">
                                    <span className={`px-2 py-0.5 rounded border text-[9px] font-bold uppercase tracking-tight ${getActionColor(item.action)}`}>
                                        {item.action || (item.status ? item.status.replace(/_/g, ' ') : 'Action')}
                                    </span>
                                    <span className="text-xs text-slate-400">•</span>
                                    <span className="text-xs font-medium text-slate-500 flex items-center gap-1 uppercase tracking-tighter">
                                        {getRoleIcon(item.changedByRole)}
                                        {item.changedByRole || 'System'}
                                    </span>
                                </div>
                                <time className="text-[11px] font-semibold text-slate-400 bg-slate-50 px-2 py-0.5 rounded-full">
                                    {item.changedAt ? formatDateIST(item.changedAt) : 'Recent'}
                                </time>
                            </div>
                            
                            {(item.remarks || item.reason) && (
                                <div className="mt-2 text-xs text-slate-600 bg-slate-50/50 p-3 rounded-xl border border-slate-100/50 italic leading-relaxed">
                                    "{item.remarks || item.reason}"
                                </div>
                            )}
                        </div>
                    </div>
                ))}
            </div>
            
            <div className="mt-8 pt-6 border-t border-slate-50 flex items-center justify-center">
                <div className="text-[9px] font-bold text-slate-400 uppercase tracking-[0.2em]">
                    End of Audit History
                </div>
            </div>
        </div>
    );
};

export default RequestHistoryTimeline;
