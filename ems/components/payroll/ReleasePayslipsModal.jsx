"use client";
import logger from "@/utils/logger";
import React, { useState, useEffect } from "react";
import { X, Search, Check, AlertCircle, FileText, Users } from "lucide-react";
import axios from "@/utils/axios";
import { toast } from "react-toastify";

const ReleasePayslipsModal = ({ pendingRecords, onClose, onSuccess, monthLabel, year }) => {
    const [selectedIds, setSelectedIds] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [showConfirm, setShowConfirm] = useState(false);
    const [releasing, setReleasing] = useState(false);

    // Initialize with all pending records selected
    useEffect(() => {
        if (pendingRecords) {
            setSelectedIds(pendingRecords.map((r) => r._id));
        }
    }, [pendingRecords]);

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0,
        }).format(Math.round(amount || 0));
    };

    // Filter by search query
    const filteredRecords = pendingRecords.filter((record) => {
        const empName = record.employeeId?.name || "";
        const empId = record.employeeId?.employeeId || "";
        return (
            empName.toLowerCase().includes(searchQuery.toLowerCase()) ||
            empId.toLowerCase().includes(searchQuery.toLowerCase())
        );
    });

    const handleToggleSelect = (id) => {
        if (selectedIds.includes(id)) {
            setSelectedIds(selectedIds.filter((item) => item !== id));
        } else {
            setSelectedIds([...selectedIds, id]);
        }
    };

    const handleSelectAll = () => {
        setSelectedIds(pendingRecords.map((r) => r._id));
    };

    const handleClearAll = () => {
        setSelectedIds([]);
    };

    const handleReleaseSubmit = async () => {
        if (selectedIds.length === 0) {
            toast.error("Please select at least one payslip to release");
            return;
        }
        setShowConfirm(true);
    };

    const handleConfirmRelease = async () => {
        setReleasing(true);
        try {
            const response = await axios.patch("/payroll/bulk-approve", {
                ids: selectedIds,
            });

            if (response.data.success) {
                toast.success(response.data.message || "Payslips released successfully!");
                onSuccess();
                onClose();
            }
        } catch (error) {
            logger.error("Error bulk releasing payslips:", error);
            toast.error(error.response?.data?.message || "Failed to release payslips");
        } finally {
            setReleasing(false);
            setShowConfirm(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden border border-gray-100 transform animate-in slide-in-from-bottom-4 duration-300 flex flex-col max-h-[85vh]">
                
                {/* Header */}
                <div className="bg-[#474972] p-6 text-white flex justify-between items-center shrink-0">
                    <div>
                        <h3 className="text-xl font-bold flex items-center gap-2">
                            <FileText className="h-5 w-5" />
                            Release Payslips
                        </h3>
                        <p className="text-white/70 text-xs mt-1">
                            Releasing pending slips for {monthLabel} {year}
                        </p>
                    </div>
                    <button 
                        onClick={onClose} 
                        disabled={releasing}
                        className="p-2 hover:bg-white/10 rounded-full transition-colors disabled:opacity-50"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Confirm Overlay Screen */}
                {showConfirm ? (
                    <div className="p-8 flex-1 flex flex-col items-center justify-center text-center space-y-6 overflow-y-auto">
                        <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center text-3xl animate-bounce">
                            ✓
                        </div>
                        <div className="space-y-2 max-w-md">
                            <h4 className="text-xl font-bold text-gray-900">Confirm Release</h4>
                            <p className="text-sm text-gray-500">
                                Are you sure you want to release the selected <span className="font-semibold text-[#474972]">{selectedIds.length}</span> payslip{selectedIds.length > 1 ? "s" : ""}?
                            </p>
                            <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 p-3 rounded-lg flex gap-2 text-left mt-4">
                                <AlertCircle className="shrink-0 text-amber-500" size={16} />
                                Releasing these payslips will make them instantly visible and accessible to the respective employees in their personal dashboards.
                            </p>
                        </div>

                        <div className="flex gap-3 w-full max-w-sm pt-4">
                            <button
                                onClick={() => setShowConfirm(false)}
                                disabled={releasing}
                                className="flex-1 px-4 py-3 border border-gray-200 text-gray-600 font-bold rounded-xl hover:bg-gray-50 transition-all disabled:opacity-50"
                            >
                                Back
                            </button>
                            <button
                                onClick={handleConfirmRelease}
                                disabled={releasing}
                                className="flex-1 px-4 py-3 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {releasing ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                        Releasing...
                                    </>
                                ) : (
                                    <>Releasing Now</>
                                )}
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        {/* Search and Selection Helpers */}
                        <div className="p-6 pb-2 border-b border-gray-100 flex flex-col md:flex-row gap-4 justify-between items-center shrink-0 bg-gray-50/50">
                            {/* Search bar */}
                            <div className="relative w-full md:max-w-sm">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                <input
                                    type="text"
                                    placeholder="Search by name or Employee ID..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg outline-none text-sm focus:ring-2 focus:ring-[#474972] focus:border-transparent transition-all"
                                />
                            </div>

                            {/* Select All / Clear All Links */}
                            <div className="flex items-center gap-4 text-xs font-semibold text-gray-600">
                                <button
                                    onClick={handleSelectAll}
                                    className="text-[#474972] hover:underline transition-all"
                                >
                                    Select All ({pendingRecords.length})
                                </button>
                                <span className="text-gray-300">|</span>
                                <button
                                    onClick={handleClearAll}
                                    className="text-rose-600 hover:underline transition-all"
                                >
                                    Clear All
                                </button>
                            </div>
                        </div>

                        {/* List of Pending Employees */}
                        <div className="flex-1 overflow-y-auto divide-y divide-gray-100 px-6">
                            {filteredRecords.length === 0 ? (
                                <div className="py-12 text-center text-gray-500 flex flex-col items-center gap-2">
                                    <Users className="h-10 w-10 text-gray-300" />
                                    <p className="font-semibold text-sm">No matching pending records found</p>
                                    <p className="text-xs text-gray-400">All generated slips for search query are already released or rejected.</p>
                                </div>
                            ) : (
                                filteredRecords.map((record) => {
                                    const isChecked = selectedIds.includes(record._id);
                                    return (
                                        <div
                                            key={record._id}
                                            onClick={() => handleToggleSelect(record._id)}
                                            className="py-3.5 flex items-center justify-between cursor-pointer hover:bg-[#474972]/5 -mx-6 px-6 transition-colors group"
                                        >
                                            <div className="flex items-center gap-3">
                                                {/* Checkbox */}
                                                <div 
                                                    className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all ${
                                                        isChecked 
                                                            ? "bg-emerald-600 border-emerald-600 text-white" 
                                                            : "border-gray-300 bg-white group-hover:border-[#474972]"
                                                    }`}
                                                >
                                                    {isChecked && <Check size={14} strokeWidth={3} />}
                                                </div>

                                                {/* Avatar & Employee Info */}
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-8 rounded-full bg-[#474972]/10 text-[#474972] flex items-center justify-center text-xs font-bold shrink-0">
                                                        {(record.employeeId?.name || "?").charAt(0)}
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-semibold text-gray-800">{record.employeeId?.name}</p>
                                                        <p className="text-[11px] text-gray-500">ID: {record.employeeId?.employeeId}</p>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Net Salary Info */}
                                            <div className="text-right">
                                                <p className="text-sm font-bold text-gray-900">{formatCurrency(record.netSalary)}</p>
                                                <p className="text-[10px] text-gray-400">Net Payable</p>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        {/* Footer Summary & Actions */}
                        <div className="p-6 border-t border-gray-100 bg-gray-50/50 flex flex-col sm:flex-row gap-4 justify-between items-center shrink-0">
                            <div className="text-xs text-gray-600 font-semibold">
                                Selected: <span className="text-[#474972] font-bold">{selectedIds.length}</span> of <span className="text-gray-800 font-bold">{pendingRecords.length}</span> pending records
                            </div>

                            <div className="flex gap-3 w-full sm:w-auto">
                                <button
                                    onClick={onClose}
                                    className="flex-1 sm:flex-initial px-5 py-2.5 border border-gray-200 text-gray-600 text-sm font-bold rounded-xl hover:bg-gray-50 transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleReleaseSubmit}
                                    disabled={selectedIds.length === 0}
                                    className="flex-1 sm:flex-initial px-6 py-2.5 bg-[#474972] text-white text-sm font-bold rounded-xl hover:bg-[#4C4E81] shadow-lg shadow-[#474972]/15 transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    ✓ Release Selected
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default ReleasePayslipsModal;
