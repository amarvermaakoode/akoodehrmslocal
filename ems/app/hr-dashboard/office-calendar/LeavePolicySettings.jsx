"use client";
import logger from '@/utils/logger';

import { useEffect, useState, useCallback } from "react";
import axios from "@/utils/axios";
import { FaCogs, FaCheckCircle, FaExclamationTriangle } from "react-icons/fa";

const ALL_DAYS = [
    "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"
];

export default function LeavePolicySettings({ initialPolicy = null }) {
    const [policy, setPolicy] = useState(initialPolicy);
    const [loading, setLoading] = useState(!initialPolicy);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState(null);

    const fetchPolicy = useCallback(async () => {
        try {
            setLoading(true);
            const res = await axios.get("/leave-policy");
            if (res.data.success) {
                setPolicy(res.data.policy);
            }
        } catch (err) {
            logger.error("Fetch leave policy error:", err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchPolicy();
    }, [fetchPolicy]);

    const handleToggleSandwich = () => {
        setPolicy(prev => ({ ...prev, sandwichRuleEnabled: !prev.sandwichRuleEnabled }));
    };

    const handleToggleDay = (day) => {
        setPolicy(prev => {
            const current = prev.weeklyOffDays || [];
            const updated = current.includes(day)
                ? current.filter(d => d !== day)
                : [...current, day];
            return { ...prev, weeklyOffDays: updated };
        });
    };

    const handleSave = async () => {
        try {
            setSaving(true);
            setMessage(null);
            const res = await axios.put("/leave-policy", {
                sandwichRuleEnabled: policy.sandwichRuleEnabled,
                weeklyOffDays: policy.weeklyOffDays,
            });

            if (res.data.success) {
                setMessage({ type: "success", text: "Leave policy updated successfully." });
                setPolicy(res.data.policy);
            }
        } catch (err) {
            setMessage({
                type: "error",
                text: err.response?.data?.message || "Failed to save policy.",
            });
        } finally {
            setSaving(false);
            setTimeout(() => setMessage(null), 4000);
        }
    };

    if (loading) {
        return (
            <div className="bg-white rounded-xl shadow-sm border border-[#E5E7EB] p-8 text-center">
                <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-[var(--color-primary-hover)] border-t-transparent"></div>
                <p className="mt-3 text-sm text-[#64748B]">Loading policy settings...</p>
            </div>
        );
    }

    if (!policy) {
        return (
            <div className="bg-white rounded-xl shadow-sm border border-red-100 p-8 text-center animate-fade-in">
                <FaExclamationTriangle className="mx-auto text-3xl text-red-500 mb-3 animate-bounce" />
                <h3 className="text-sm font-semibold text-red-800">Failed to Load Leave Policy Settings</h3>
                <p className="text-xs text-[#64748B] mt-1">
                    An error occurred while fetching the leave policy settings. Please try again.
                </p>
                <button
                    onClick={fetchPolicy}
                    className="mt-4 px-4 py-2 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold rounded-lg border border-red-200 transition-colors shadow-sm"
                >
                    Retry Loading Settings
                </button>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl shadow-sm border border-[#E5E7EB] overflow-hidden">
            {/* Header */}
            <div className="flex items-center gap-3 px-6 py-4 border-b border-[#E5E7EB]">
                <div className="w-8 h-8 rounded-lg bg-[var(--color-primary-hover)]/10 flex items-center justify-center">
                    <FaCogs className="text-sm text-[var(--color-primary-hover)]" />
                </div>
                <div>
                    <h2 className="text-base font-semibold text-[#212121]">Leave Policy Settings</h2>
                    <p className="text-xs text-[#94A3B8]">Configure sandwich rule and weekly off days</p>
                </div>
            </div>

            <div className="p-6 space-y-6">
                {/* Sandwich Rule Toggle */}
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-sm font-semibold text-[#212121]">Sandwich Leave Rule</h3>
                        <p className="text-xs text-[#94A3B8] mt-0.5">
                            When enabled, holidays and weekly offs between leave days are counted as leave
                        </p>
                    </div>
                    <button
                        onClick={handleToggleSandwich}
                        aria-label={`${policy.sandwichRuleEnabled ? "Disable" : "Enable"} sandwich leave rule`}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none ${policy.sandwichRuleEnabled ? "bg-primary" : "bg-gray-300"
                            }`}
                    >
                        <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200 shadow-sm ${policy.sandwichRuleEnabled ? "translate-x-6" : "translate-x-1"
                                }`}
                        />
                    </button>
                </div>

                {/* Weekly Off Days */}
                <div>
                    <h3 className="text-sm font-semibold text-[#212121] mb-2">Weekly Off Days</h3>
                    <p className="text-xs text-[#94A3B8] mb-3">
                        Select days that are weekly holidays for the company
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {ALL_DAYS.map(day => (
                            <button
                                key={day}
                                onClick={() => handleToggleDay(day)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all duration-200 ${policy.weeklyOffDays?.includes(day)
                                        ? "bg-primary text-white border-primary"
                                        : "bg-white text-[#64748B] border-[#E5E7EB] hover:border-[var(--color-primary-hover)]"
                                    }`}
                            >
                                {day.charAt(0) + day.slice(1).toLowerCase()}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Message */}
                {message && (
                    <div className={`flex items-center gap-2 p-3 rounded-lg border ${message.type === "success"
                            ? "bg-emerald-50 border-emerald-200"
                            : "bg-red-50 border-red-200"
                        }`}>
                        {message.type === "success" ? (
                            <FaCheckCircle className="text-emerald-600 text-sm" />
                        ) : (
                            <FaExclamationTriangle className="text-red-600 text-sm" />
                        )}
                        <p className={`text-sm font-medium ${message.type === "success" ? "text-emerald-800" : "text-red-800"
                            }`}>{message.text}</p>
                    </div>
                )}

                {/* Save Button */}
                <div className="flex justify-end">
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary-hover text-white text-sm font-medium rounded-lg transition-colors shadow-sm disabled:opacity-50"
                    >
                        {saving ? (
                            <>
                                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                                Saving...
                            </>
                        ) : (
                            "Save Settings"
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}


