"use client";

import { FaCheckCircle, FaTimesCircle, FaSyncAlt, FaExclamationTriangle, FaTimes } from "react-icons/fa";
import { createPortal } from "react-dom";
import { useState, useEffect } from "react";

const RequestDecisionModal = ({ isOpen, onClose, onConfirm, action, loading }) => {
    const [remarks, setRemarks] = useState("");
    const [error, setError] = useState("");

    // Reset remarks when modal opens
    useEffect(() => {
        if (isOpen) {
            setRemarks("");
            setError("");
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const config = {
        approve: {
            title: "Approve Request",
            message: "Are you sure you want to approve this request? This action is final.",
            confirmText: "Approve",
            confirmColor: "bg-emerald-600 hover:bg-emerald-700",
            icon: <FaCheckCircle className="text-emerald-600" />,
            warning: "Manager approval is final and cannot be undone except by HR override.",
            placeholder: "Enter approval remarks (optional)..."
        },
        reject: {
            title: "Reject Request",
            message: "Please provide a reason for rejecting this request.",
            confirmText: "Reject",
            confirmColor: "bg-red-600 hover:bg-red-700",
            icon: <FaTimesCircle className="text-red-600" />,
            warning: "The employee will be notified of this rejection.",
            placeholder: "Reason for rejection (Required)...",
            required: true
        },
        revise: {
            title: "Revise & Approve Decision",
            message: "You are revising a previously rejected decision to 'Approved'.",
            confirmText: "Revise & Approve",
            confirmColor: "bg-action hover:bg-action-hover",
            icon: <FaSyncAlt className="text-action" />,
            warning: "This will immediately mark the request as Approved.",
            placeholder: "Enter revision remarks (Required)...",
            required: true
        },
        hr_approve: {
            title: "HR Final Approval",
            message: "You are providing the final HR approval/override for this request.",
            confirmText: "Approve (Final)",
            confirmColor: "bg-purple-600 hover:bg-purple-700",
            icon: <FaCheckCircle className="text-purple-600" />,
            warning: "This will override any previous manager decision.",
            placeholder: "Enter HR remarks (Required)...",
            required: true
        },
        hr_reject: {
            title: "HR Final Rejection",
            message: "You are providing the final HR rejection/override for this request.",
            confirmText: "Reject (Final)",
            confirmColor: "bg-slate-700 hover:bg-slate-800",
            icon: <FaTimesCircle className="text-slate-600" />,
            warning: "This decision is final and terminal.",
            placeholder: "Enter rejection remarks (Required)...",
            required: true
        }
    }[action];

    if (!config) return null;

    const handleSubmit = () => {
        if (config.required && !remarks.trim()) {
            setError("Remarks are required for this action.");
            return;
        }
        onConfirm(remarks);
    };

    return createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div 
                className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
                onClick={onClose}
            />
            
            {/* Modal Content */}
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden transform transition-all animate-in fade-in zoom-in duration-200">
                <div className="p-6">
                    {/* Header */}
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-xl">
                                {config.icon}
                            </div>
                            <h3 className="text-xl font-bold text-slate-900">{config.title}</h3>
                        </div>
                        <button 
                            onClick={onClose}
                            className="p-2 hover:bg-slate-50 rounded-lg transition-colors text-slate-400 hover:text-slate-600"
                        >
                            <FaTimes />
                        </button>
                    </div>

                    {/* Body */}
                    <div className="space-y-4">
                        <p className="text-slate-600 leading-relaxed text-sm">
                            {config.message}
                        </p>
                        
                        <div className="space-y-2">
                            <textarea
                                value={remarks}
                                onChange={(e) => {
                                    setRemarks(e.target.value);
                                    if (e.target.value.trim()) setError("");
                                }}
                                placeholder={config.placeholder}
                                className={`w-full min-h-[100px] p-3 text-sm border ${error ? 'border-red-500' : 'border-slate-200'} rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all outline-none resize-none`}
                            />
                            {error && (
                                <p className="text-xs text-red-500 font-medium ml-1">{error}</p>
                            )}
                        </div>

                        <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 flex gap-3">
                            <FaExclamationTriangle className="text-amber-500 mt-1 flex-shrink-0" />
                            <p className="text-xs font-medium text-slate-700">
                                {config.warning}
                            </p>
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="mt-8 flex gap-3">
                        <button
                            disabled={loading}
                            onClick={onClose}
                            className="flex-1 px-4 py-3 bg-white border border-slate-200 text-slate-600 font-semibold rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            disabled={loading}
                            onClick={handleSubmit}
                            className={`flex-1 px-4 py-3 text-white font-semibold rounded-xl transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2 ${config.confirmColor} disabled:opacity-50`}
                        >
                            {loading ? (
                                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                config.confirmText
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default RequestDecisionModal;
