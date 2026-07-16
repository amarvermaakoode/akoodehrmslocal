"use client";
import logger from "@/utils/logger";
import React, { useState, useEffect } from "react";
import { X, Save, TrendingUp, TrendingDown, Calculator } from "lucide-react";
import axios from "@/utils/axios";
import { toast } from "react-toastify";

const AdjustmentModal = ({ record, onClose, onSave }) => {
    const [incentive, setIncentive] = useState(record.incentive || 0);
    const [extraDeduction, setExtraDeduction] = useState(record.extraDeduction || 0);
    const [saving, setSaving] = useState(false);

    // Calculation properties
    const fixedSalary = record.fixedSalary || record.grossSalary || 0;
    const lopAmount = record.deductionAmount || record.lopAmount || 0;
    const earnedSalary = fixedSalary - lopAmount;
    
    // Real-time preview
    const [previewNetSalary, setPreviewNetSalary] = useState(record.netSalary);

    useEffect(() => {
        const net = Math.max(0, earnedSalary - Number(extraDeduction || 0) + Number(incentive || 0));
        setPreviewNetSalary(net);
    }, [incentive, extraDeduction, earnedSalary]);

    const handleSave = async () => {
        if (incentive < 0 || extraDeduction < 0) {
            toast.error("Values cannot be negative");
            return;
        }

        setSaving(true);
        try {
            const response = await axios.patch(`/payroll/${record._id}/edit`, {
                incentive: Number(incentive),
                extraDeduction: Number(extraDeduction)
            });

            if (response.data.success) {
                toast.success("Adjustments saved successfully");
                onSave();
                onClose();
            }
        } catch (error) {
            logger.error("Error saving adjustments:", error);
            toast.error(error.response?.data?.message || "Failed to save adjustments");
        } finally {
            setSaving(false);
        }
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            minimumFractionDigits: 2,
        }).format(amount);
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-gray-100 transform animate-in slide-in-from-bottom-4 duration-300">
                {/* Header */}
                <div className="bg-[#4A148C] p-6 text-white flex justify-between items-center">
                    <div>
                        <h3 className="text-xl font-bold">Salary Adjustments</h3>
                        <p className="text-white/70 text-xs mt-1">Editing payroll for {record.employeeId?.name}</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-6 space-y-6">
                    {/* Summary Card */}
                    <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 flex justify-between items-center">
                        <div>
                            <p className="text-[10px] uppercase tracking-wider text-gray-500 font-bold">Earned Salary</p>
                            <p className="text-lg font-bold text-gray-800">{formatCurrency(earnedSalary)}</p>
                            <p className="text-[10px] text-gray-400">(Fixed: {formatCurrency(fixedSalary)} - LOP: {formatCurrency(lopAmount)})</p>
                        </div>
                        <Calculator className="text-gray-300" size={32} />
                    </div>

                    {/* Inputs */}
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1.5 flex items-center gap-2">
                                <TrendingUp className="text-emerald-500" size={16} />
                                Monthly Incentive (Bonus)
                            </label>
                            <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-medium">₹</span>
                                <input
                                    type="number"
                                    value={incentive}
                                    onChange={(e) => setIncentive(e.target.value)}
                                    placeholder="Enter amount"
                                    className="w-full pl-8 pr-4 py-2.5 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#4A148C] focus:border-transparent outline-none transition-all font-medium text-gray-800"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1.5 flex items-center gap-2">
                                <TrendingDown className="text-rose-500" size={16} />
                                Extra Deduction
                            </label>
                            <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-medium">₹</span>
                                <input
                                    type="number"
                                    value={extraDeduction}
                                    onChange={(e) => setExtraDeduction(e.target.value)}
                                    placeholder="Enter amount"
                                    className="w-full pl-8 pr-4 py-2.5 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#4A148C] focus:border-transparent outline-none transition-all font-medium text-gray-800"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Net Salary Preview */}
                    <div className="pt-4 border-t border-dashed border-gray-200">
                        <div className="flex justify-between items-center bg-[#4A148C]/5 p-4 rounded-xl border border-[#4A148C]/10">
                            <div>
                                <p className="text-xs font-bold text-[#4A148C] uppercase tracking-wider">New Net Payable</p>
                                <p className="text-2xl font-black text-[#4A148C]">{formatCurrency(previewNetSalary)}</p>
                            </div>
                            <div className="text-right">
                                <span className="inline-block px-2 py-1 rounded bg-white text-[10px] font-bold text-gray-500 shadow-sm border border-gray-100">
                                    LIVE PREVIEW
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="flex gap-3 pt-2">
                        <button
                            onClick={onClose}
                            className="flex-1 px-4 py-3 border border-gray-200 text-gray-600 font-bold rounded-xl hover:bg-gray-50 transition-all"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={saving}
                            className="flex-1 px-4 py-3 bg-[#4A148C] text-white font-bold rounded-xl hover:bg-[#380e6b] shadow-lg shadow-[#4A148C]/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            {saving ? (
                                <>
                                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                    Saving...
                                </>
                            ) : (
                                <>
                                    <Save size={18} />
                                    Save Adjustments
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AdjustmentModal;
