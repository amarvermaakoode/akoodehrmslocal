"use client";

import { useState, useEffect } from "react";
import { FaTimes, FaSave, FaEdit, FaClock } from "react-icons/fa";
import axios from "@/utils/axios";
import { showSuccess, showError } from "@/utils/toast";

/**
 * LateReasonModal - A reusable component for viewing and editing late reasons.
 * 
 * @param {boolean} isOpen - Controls visibility
 * @param {function} onClose - Closes the modal
 * @param {string} attendanceId - The ID of the attendance record
 * @param {string} initialReason - The starting reason text
 * @param {string} mode - "view" or "edit"
 * @param {function} onSaveSuccess - Callback with updated reason text
 * @param {boolean} isEmployee - If true, allows the Edit button in view mode
 */
export default function LateReasonModal({ 
    isOpen, 
    onClose, 
    attendanceId, 
    initialReason = "", 
    mode = "view", 
    onSaveSuccess,
    isEmployee = false,
    forceMode = false
}) {
    const [reason, setReason] = useState(initialReason);
    const [currentMode, setCurrentMode] = useState(mode);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        setReason(initialReason || "");
        setCurrentMode(mode || "view");
        setError("");
    }, [initialReason, mode, isOpen]);

    if (!isOpen) return null;

    const handleSave = async () => {
        const trimmedReason = reason?.trim() || "";
        if (trimmedReason.length < 10) {
            setError("Reason must be at least 10 characters long.");
            return;
        }

        setLoading(true);
        setError("");
        try {
            const res = await axios.put(`/attendance/late-reason/${attendanceId}`, { lateReason: trimmedReason });
            if (res.data.success) {
                showSuccess("Late reason submitted successfully.");
                if (onSaveSuccess) onSaveSuccess(trimmedReason);
                onClose();
            }
        } catch (err) {
            const msg = err.response?.data?.message || "Failed to save late reason.";
            showError(msg);
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm transition-opacity">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden transform transition-all animate-in fade-in zoom-in duration-200">
                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                            <FaClock size={16} />
                        </div>
                        <h3 className="text-lg font-bold text-gray-900 tracking-tight">
                            {forceMode ? "Late Check-In Reason Required" : "Late Reason"}
                        </h3>
                    </div>
                    {!forceMode && (
                        <button 
                            onClick={onClose}
                            className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-400 hover:text-gray-600"
                            title="Close"
                        >
                            <FaTimes size={18} />
                        </button>
                    )}
                </div>

                {/* Content */}
                <div className="p-6">
                    {currentMode === "view" ? (
                        <div className="space-y-5">
                            <div className="bg-gray-50 border border-gray-100 rounded-xl p-5 min-h-[120px] shadow-inner">
                                <p className="text-sm text-gray-700 leading-relaxed font-medium whitespace-pre-wrap italic">
                                    {reason ? `"${reason}"` : "No reason provided yet."}
                                </p>
                            </div>
                            {isEmployee && (
                                <button
                                    onClick={() => setCurrentMode("edit")}
                                    className="w-full flex items-center justify-center gap-2.5 px-4 py-3 bg-accent/15 text-secondary hover:bg-action hover:text-white rounded-xl text-sm font-bold transition-all group"
                                >
                                    <FaEdit size={14} className="group-hover:scale-110 transition-transform" />
                                    Edit My Reason
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-widest">
                                        Explain your late arrival
                                    </label>
                                    <span className={`text-[10px] font-bold ${reason.trim().length >= 10 ? 'text-emerald-500' : 'text-gray-300'}`}>
                                        {reason.trim().length} chars
                                    </span>
                                </div>
                                <textarea
                                    value={reason}
                                    onChange={(e) => {
                                        setReason(e.target.value);
                                        if (e.target.value.trim().length >= 10) setError("");
                                    }}
                                    placeholder="Briefly explain the reason (e.g., Heavy traffic, personal urgency, transport delay...)"
                                    className={`w-full min-h-[140px] p-4 bg-gray-50 border ${error ? 'border-rose-300 ring-rose-100' : 'border-gray-200 focus:ring-primary/10 focus:border-primary'} rounded-xl text-sm transition-all focus:ring-4 outline-none resize-none font-medium leading-relaxed shadow-inner`}
                                    autoFocus
                                />
                                {error && (
                                    <p className="text-rose-600 text-[11px] font-bold mt-2 ml-1 flex items-center gap-1.5 animate-pulse">
                                        ⚠️ {error}
                                    </p>
                                )}
                            </div>
                             <div className="flex gap-3 pt-2">
                                {!forceMode && (
                                    <button
                                        onClick={() => {
                                            if (initialReason) {
                                                setReason(initialReason);
                                                setCurrentMode("view");
                                            } else {
                                                onClose();
                                            }
                                        }}
                                        className="flex-1 px-4 py-3 border border-gray-200 text-gray-500 rounded-xl text-sm font-bold hover:bg-gray-50 transition-all active:scale-95"
                                        disabled={loading}
                                    >
                                        Cancel
                                    </button>
                                )}
                                <button
                                    onClick={handleSave}
                                    disabled={loading || reason.trim().length < 10}
                                    className={`${forceMode ? "w-full" : "flex-[1.5]"} flex items-center justify-center gap-2.5 px-4 py-3 bg-action text-white rounded-xl text-sm font-bold hover:bg-action-hover shadow-lg shadow-accent/20 transition-all active:scale-95 disabled:opacity-50 disabled:bg-gray-300 disabled:shadow-none disabled:cursor-not-allowed`}
                                >
                                    {loading ? (
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    ) : (
                                        <FaSave size={14} />
                                    )}
                                    Submit Reason
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Info Text */}
                <div className="px-6 py-4 bg-gray-50 border-t border-gray-100">
                    <div className="flex items-start gap-2.5">
                        <div className={`mt-1 w-1.5 h-1.5 rounded-full ${forceMode ? "bg-amber-500 animate-pulse" : "bg-indigo-400"}`} />
                        <p className="text-[10px] text-gray-500 font-medium leading-normal italic">
                            {forceMode 
                                ? "You checked in late. Please provide a mandatory reason to continue and update your status." 
                                : "Adding a reason helps accurately record attendance. Your submission will be visible only to administrative users."}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
