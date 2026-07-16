"use client";
import logger from '@/utils/logger';

import axios from "@/utils/axios";
import { useEffect, useState, useRef, useCallback } from "react";
import {
    FaCalendarAlt,
    FaCloudUploadAlt,
    FaPlus,
    FaTrash,
    FaTimes,
    FaFileExcel,
    FaCheckCircle,
    FaExclamationTriangle,
} from "react-icons/fa";
import LeavePolicySettings from "./LeavePolicySettings";

export default function OfficeCalendarClient() {
    const [holidays, setHolidays] = useState([]);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [uploadResult, setUploadResult] = useState(null);
    const [showAddModal, setShowAddModal] = useState(false);
    const [addForm, setAddForm] = useState({ date: "", name: "", type: "NATIONAL" });
    const [addLoading, setAddLoading] = useState(false);
    const [addError, setAddError] = useState("");
    const [dragActive, setDragActive] = useState(false);
    const [deleteConfirm, setDeleteConfirm] = useState(null);
    const fileInputRef = useRef(null);

    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    const headers = { Authorization: `Bearer ${token}` };

    // Fetch holidays for selected year
    const fetchHolidays = useCallback(async () => {
        try {
            setLoading(true);
            const res = await axios.get(`/holiday-calendar/year/${selectedYear}`, { headers });
            if (res.data.success) {
                setHolidays(res.data.holidays);
            }
        } catch (err) {
            logger.error("Fetch holidays error:", err);
        } finally {
            setLoading(false);
        }
    }, [selectedYear]);

    useEffect(() => {
        fetchHolidays();
    }, [fetchHolidays]);

    // Upload Excel file
    const handleFileUpload = async (file) => {
        if (!file) return;

        if (!file.name.endsWith(".xlsx")) {
            setUploadResult({ type: "error", message: "Only .xlsx files are accepted." });
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setUploadResult({ type: "error", message: "File size must be less than 5MB." });
            return;
        }

        const formData = new FormData();
        formData.append("file", file);

        try {
            setUploading(true);
            setUploadResult(null);

            const res = await axios.post("/holiday-calendar/import", formData);

            if (res.data.success) {
                setUploadResult({
                    type: "success",
                    message: res.data.message,
                    inserted: res.data.inserted,
                    skipped: res.data.skipped,
                });
                fetchHolidays();
            }
        } catch (err) {
            setUploadResult({
                type: "error",
                message: err.response?.data?.message || "Upload failed. Please try again.",
            });
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    // Drag and drop handlers
    const handleDrag = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dragenter" || e.type === "dragover") {
            setDragActive(true);
        } else if (e.type === "dragleave") {
            setDragActive(false);
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            handleFileUpload(e.dataTransfer.files[0]);
        }
    };

    // Add holiday manually
    const handleAddHoliday = async (e) => {
        e.preventDefault();
        setAddError("");

        if (!addForm.date || !addForm.name.trim()) {
            setAddError("Date and Holiday Name are required.");
            return;
        }

        try {
            setAddLoading(true);
            const res = await axios.post("/holiday-calendar/add", addForm, { headers });

            if (res.data.success) {
                setShowAddModal(false);
                setAddForm({ date: "", name: "", type: "NATIONAL" });
                fetchHolidays();
                setUploadResult({
                    type: "success",
                    message: `Holiday "${addForm.name}" added successfully.`,
                });
            }
        } catch (err) {
            setAddError(err.response?.data?.message || "Failed to add holiday.");
        } finally {
            setAddLoading(false);
        }
    };

    // Delete holiday
    const handleDelete = async (id) => {
        try {
            const res = await axios.delete(`/holiday-calendar/${id}`, { headers });
            if (res.data.success) {
                setDeleteConfirm(null);
                fetchHolidays();
                setUploadResult({ type: "success", message: res.data.message });
            }
        } catch (err) {
            setUploadResult({
                type: "error",
                message: err.response?.data?.message || "Failed to delete holiday.",
            });
            setDeleteConfirm(null);
        }
    };

    // Format date for display
    const formatDate = (dateStr) => {
        const d = new Date(dateStr);
        return d.toLocaleDateString("en-IN", {
            weekday: "short",
            year: "numeric",
            month: "short",
            day: "numeric",
            timeZone: "UTC",
        });
    };

    // Generate year options
    const currentYear = new Date().getFullYear();
    const yearOptions = [];
    for (let y = currentYear - 2; y <= currentYear + 5; y++) {
        yearOptions.push(y);
    }

    // Type badge colors
    const typeBadge = (type) => {
        const styles = {
            NATIONAL: "bg-accent/10 text-secondary border-accent/25",
            COMPANY: "bg-emerald-50 text-emerald-700 border-emerald-200",
            OPTIONAL: "bg-amber-50 text-amber-700 border-amber-200",
        };
        return styles[type] || styles.NATIONAL;
    };

    return (
        <div className="relative min-h-screen bg-[#F4F5F7]">
            <div className="relative p-6">
                {/* Header */}
                <div className="mb-6">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-1 h-6 bg-primary rounded-full"></div>
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-[var(--color-primary-hover)] flex items-center justify-center text-white">
                                <FaCalendarAlt className="text-base" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-semibold text-[#212121] tracking-tight">
                                    Office Holiday Calendar
                                </h1>
                                <p className="text-xs text-[#64748B] font-normal mt-0.5">
                                    Upload and manage company holidays for leave policy calculations
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Upload Section + Add Button */}
                <div className="mb-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Drag & Drop Upload Zone */}
                    <div
                        className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200 cursor-pointer ${dragActive
                            ? "border-[var(--color-primary-hover)] bg-[var(--color-primary-hover)]/5"
                            : "border-[#D1D5DB] bg-white hover:border-[var(--color-primary-hover)] hover:bg-gray-50"
                            }`}
                        onDragEnter={handleDrag}
                        onDragLeave={handleDrag}
                        onDragOver={handleDrag}
                        onDrop={handleDrop}
                        onClick={() => fileInputRef.current?.click()}
                    >
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".xlsx"
                            className="hidden"
                            onChange={(e) => handleFileUpload(e.target.files[0])}
                        />

                        {uploading ? (
                            <div className="flex flex-col items-center gap-3">
                                <div className="inline-block animate-spin rounded-full h-10 w-10 border-3 border-[var(--color-primary-hover)] border-t-transparent"></div>
                                <p className="text-sm text-[#64748B] font-medium">Uploading & processing...</p>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center gap-3">
                                <div className="w-14 h-14 rounded-full bg-[var(--color-primary-hover)]/10 flex items-center justify-center">
                                    <FaCloudUploadAlt className="text-2xl text-[var(--color-primary-hover)]" />
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-[#212121]">
                                        Drop your Excel file here or click to browse
                                    </p>
                                    <p className="text-xs text-[#94A3B8] mt-1">
                                        Only .xlsx files, max 5MB
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 px-4 py-2 bg-[var(--color-primary-hover)]/10 rounded-lg">
                                    <FaFileExcel className="text-sm text-emerald-600" />
                                    <span className="text-xs text-[#64748B]">
                                        Expected: Date | Holiday Name | Type
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Quick Actions Card */}
                    <div className="bg-white border border-[#E5E7EB] rounded-xl p-8 flex flex-col justify-center items-center gap-4">
                        <div className="text-center">
                            <h3 className="text-base font-semibold text-[#212121] mb-1">
                                Quick Add Holiday
                            </h3>
                            <p className="text-xs text-[#94A3B8]">
                                Add a single holiday without uploading an Excel file
                            </p>
                        </div>
                        <button
                            onClick={() => setShowAddModal(true)}
                            className="flex items-center gap-2 px-6 py-2.5 bg-primary hover:bg-primary-hover text-white text-sm font-medium rounded-lg transition-colors duration-200 shadow-sm"
                        >
                            <FaPlus className="text-xs" />
                            Add Holiday
                        </button>
                    </div>
                </div>

                {/* Upload Result Toast */}
                {uploadResult && (
                    <div
                        className={`mb-6 flex items-start gap-3 p-4 rounded-xl border ${uploadResult.type === "success"
                            ? "bg-emerald-50 border-emerald-200"
                            : "bg-red-50 border-red-200"
                            }`}
                    >
                        {uploadResult.type === "success" ? (
                            <FaCheckCircle className="text-emerald-600 mt-0.5 flex-shrink-0" />
                        ) : (
                            <FaExclamationTriangle className="text-red-600 mt-0.5 flex-shrink-0" />
                        )}
                        <div className="flex-1">
                            <p
                                className={`text-sm font-medium ${uploadResult.type === "success" ? "text-emerald-800" : "text-red-800"
                                    }`}
                            >
                                {uploadResult.message}
                            </p>
                            {uploadResult.inserted !== undefined && (
                                <p className="text-xs text-emerald-600 mt-1">
                                    {uploadResult.inserted} inserted Â· {uploadResult.skipped} skipped
                                </p>
                            )}
                        </div>
                        <button
                            onClick={() => setUploadResult(null)}
                            className="text-gray-400 hover:text-gray-600 transition-colors"
                        >
                            <FaTimes className="text-sm" />
                        </button>
                    </div>
                )}

                {/* Year Selector + Table */}
                <div className="bg-white rounded-xl shadow-sm border border-[#E5E7EB] overflow-hidden">
                    {/* Table Header */}
                    <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
                        <div className="flex items-center gap-3">
                            <h2 className="text-base font-semibold text-[#212121]">
                                Holiday List
                            </h2>
                            <span className="px-2.5 py-0.5 bg-[var(--color-primary-hover)]/10 text-[var(--color-primary-hover)] text-xs font-semibold rounded-full">
                                {holidays.length} {holidays.length === 1 ? "holiday" : "holidays"}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <label className="text-xs text-[#64748B] font-medium">Year:</label>
                            <select
                                value={selectedYear}
                                onChange={(e) => setSelectedYear(Number(e.target.value))}
                                className="px-3 py-1.5 bg-white border border-[#E5E7EB] rounded-lg text-sm text-[#212121] font-medium focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] cursor-pointer"
                            >
                                {yearOptions.map((y) => (
                                    <option key={y} value={y}>
                                        {y}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Table Content */}
                    {loading ? (
                        <div className="p-12 text-center">
                            <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-[var(--color-primary-hover)] border-t-transparent"></div>
                            <p className="mt-3 text-sm text-[#64748B] font-normal">Loading holidays...</p>
                        </div>
                    ) : holidays.length === 0 ? (
                        <div className="p-12 text-center">
                            <FaCalendarAlt className="mx-auto text-3xl text-[#D1C4E9] mb-3" />
                            <p className="text-sm text-[#64748B] font-normal">
                                No holidays found for {selectedYear}
                            </p>
                            <p className="text-xs text-[#94A3B8] mt-1">
                                Upload an Excel file or add holidays manually
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="bg-[#F4F5F7] border-b border-[#E5E7EB]">
                                        <th className="text-left text-xs font-semibold text-[#212121] uppercase tracking-wider px-6 py-3">
                                            #
                                        </th>
                                        <th className="text-left text-xs font-semibold text-[#212121] uppercase tracking-wider px-6 py-3">
                                            Date
                                        </th>
                                        <th className="text-left text-xs font-semibold text-[#212121] uppercase tracking-wider px-6 py-3">
                                            Holiday Name
                                        </th>
                                        <th className="text-left text-xs font-semibold text-[#212121] uppercase tracking-wider px-6 py-3">
                                            Type
                                        </th>
                                        <th className="text-center text-xs font-semibold text-[#212121] uppercase tracking-wider px-6 py-3">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {holidays.map((h, idx) => (
                                        <tr
                                            key={h._id}
                                            className="border-b border-[#F1F5F9] hover:bg-[#F4F5F7] transition-colors"
                                        >
                                            <td className="px-6 py-4 text-sm text-[#64748B]">
                                                {idx + 1}
                                            </td>
                                            <td className="px-6 py-4 text-sm text-[#212121] font-medium">
                                                {formatDate(h.date)}
                                            </td>
                                            <td className="px-6 py-4 text-sm text-[#212121]">
                                                {h.name}
                                            </td>
                                            <td className="px-6 py-4">
                                                <span
                                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${typeBadge(
                                                        h.type
                                                    )}`}
                                                >
                                                    {h.type}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                {deleteConfirm === h._id ? (
                                                    <div className="flex items-center justify-center gap-2">
                                                        <button
                                                            onClick={() => handleDelete(h._id)}
                                                            className="px-3 py-1 bg-red-500 text-white text-xs font-medium rounded-md hover:bg-red-600 transition-colors"
                                                        >
                                                            Confirm
                                                        </button>
                                                        <button
                                                            onClick={() => setDeleteConfirm(null)}
                                                            className="px-3 py-1 bg-gray-100 text-[#64748B] text-xs font-medium rounded-md hover:bg-gray-200 transition-colors"
                                                        >
                                                            Cancel
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <button
                                                        onClick={() => setDeleteConfirm(h._id)}
                                                        className="p-2 text-[#94A3B8] hover:text-red-500 hover:bg-red-50 rounded-lg transition-all duration-200"
                                                        title="Delete holiday"
                                                    >
                                                        <FaTrash className="text-xs" />
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Leave Policy Settings */}
                <div className="mt-6">
                    <LeavePolicySettings />
                </div>
            </div>

            {/* Add Holiday Modal */}
            {showAddModal && (
                <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-[var(--color-primary-hover)]/10 flex items-center justify-center">
                                    <FaPlus className="text-sm text-[var(--color-primary-hover)]" />
                                </div>
                                <h3 className="text-lg font-semibold text-[#212121]">Add Holiday</h3>
                            </div>
                            <button
                                onClick={() => {
                                    setShowAddModal(false);
                                    setAddError("");
                                    setAddForm({ date: "", name: "", type: "NATIONAL" });
                                }}
                                className="p-2 text-[#94A3B8] hover:text-[#212121] hover:bg-gray-100 rounded-lg transition-all"
                            >
                                <FaTimes />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <form onSubmit={handleAddHoliday} className="p-6 space-y-4">
                            {addError && (
                                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                                    <FaExclamationTriangle className="text-red-500 text-sm flex-shrink-0" />
                                    <p className="text-sm text-red-700">{addError}</p>
                                </div>
                            )}

                            <div>
                                <label className="block text-sm font-medium text-[#212121] mb-1.5">
                                    Date <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="date"
                                    value={addForm.date}
                                    onChange={(e) => setAddForm({ ...addForm, date: e.target.value })}
                                    className="w-full px-4 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm text-[#212121] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] transition-all"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-[#212121] mb-1.5">
                                    Holiday Name <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    value={addForm.name}
                                    onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                                    placeholder="e.g., Republic Day"
                                    className="w-full px-4 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm text-[#212121] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] transition-all"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-[#212121] mb-1.5">
                                    Type
                                </label>
                                <select
                                    value={addForm.type}
                                    onChange={(e) => setAddForm({ ...addForm, type: e.target.value })}
                                    className="w-full px-4 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm text-[#212121] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] transition-all cursor-pointer"
                                >
                                    <option value="NATIONAL">National</option>
                                    <option value="COMPANY">Company</option>
                                    <option value="OPTIONAL">Optional</option>
                                </select>
                            </div>

                            {/* Modal Footer */}
                            <div className="flex items-center justify-end gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowAddModal(false);
                                        setAddError("");
                                        setAddForm({ date: "", name: "", type: "NATIONAL" });
                                    }}
                                    className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-[#64748B] text-sm font-medium rounded-lg transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={addLoading}
                                    className="flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary-hover text-white text-sm font-medium rounded-lg transition-colors shadow-sm disabled:opacity-50"
                                >
                                    {addLoading ? (
                                        <>
                                            <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                                            Adding...
                                        </>
                                    ) : (
                                        <>
                                            <FaPlus className="text-xs" />
                                            Add Holiday
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}


