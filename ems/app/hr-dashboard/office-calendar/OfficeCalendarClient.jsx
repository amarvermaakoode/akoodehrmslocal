"use client";

import logger from '@/utils/logger';
import { useState, useRef, useCallback, useEffect, memo } from "react";
import axios from "@/utils/axios";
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
import dynamic from "next/dynamic";

// ─── Lazy-load LeavePolicySettings — it's a heavy independent section ───────
const LeavePolicySettings = dynamic(() => import("./LeavePolicySettings"), {
    loading: () => (
        <div className="bg-white rounded-xl shadow-sm border border-[#E5E7EB] p-8 text-center">
            <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-[var(--color-primary-hover)] border-t-transparent"></div>
            <p className="mt-3 text-sm text-[#64748B]">Loading policy settings...</p>
        </div>
    ),
    ssr: false,
});

// ─── Module-scope constants — never recreated on render ──────────────────────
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

const currentYear = new Date().getFullYear();
const yearOptions = Array.from({ length: 8 }, (_, i) => currentYear - 2 + i);

const TYPE_BADGE = {
    NATIONAL: "bg-accent/10 text-secondary border-accent/25",
    COMPANY: "bg-emerald-50 text-emerald-700 border-emerald-200",
    OPTIONAL: "bg-amber-50 text-amber-700 border-amber-200",
};

// ─── Memoised table row — prevents full table re-render ──────────────────────
const HolidayRow = memo(function HolidayRow({ h, idx }) {
    return (
        <tr className="border-b border-[#F1F5F9] hover:bg-[#F4F5F7] transition-colors">
            <td className="px-6 py-4 text-sm text-[#64748B]">{idx + 1}</td>
            <td className="px-6 py-4 text-sm text-[#212121] font-medium">{formatDate(h.date)}</td>
            <td className="px-6 py-4 text-sm text-[#212121]">{h.name}</td>
            <td className="px-6 py-4">
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${TYPE_BADGE[h.type] || TYPE_BADGE.NATIONAL}`}>
                    {h.type}
                </span>
            </td>
        </tr>
    );
});

// ─── Main component ───────────────────────────────────────────────────────────
export default function OfficeCalendarClient({ initialHolidays = [], initialYear = currentYear, initialPolicy = null }) {
    // ── Holiday table state ──
    const [holidays, setHolidays] = useState(initialHolidays);
    const [selectedYear, setSelectedYear] = useState(initialYear);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState("");
    const [deleteConfirm, setDeleteConfirm] = useState(null);

    // ── Upload state ──
    const [uploading, setUploading] = useState(false);
    const [uploadResult, setUploadResult] = useState(null);
    const [dragActive, setDragActive] = useState(false);
    const fileInputRef = useRef(null);

    // ── Add modal state ──
    const [showAddModal, setShowAddModal] = useState(false);
    const [addForm, setAddForm] = useState({ date: "", name: "", type: "NATIONAL" });
    const [addLoading, setAddLoading] = useState(false);
    const [addError, setAddError] = useState("");

    // ── Stable fetch (axios interceptor injects auth token — no manual headers needed) ──
    const fetchHolidays = useCallback(async (year) => {
        const y = year ?? selectedYear;
        try {
            setLoading(true);
            setFetchError("");
            const res = await axios.get(`/holiday-calendar/year/${y}`);
            if (res.data.success) {
                setHolidays(res.data.holidays || []);
            } else {
                setFetchError(res.data.message || "Failed to load holiday calendar.");
            }
        } catch (err) {
            logger.error("Fetch holidays error:", err);
            setFetchError(err.response?.data?.message || "Failed to fetch office holiday calendar.");
        } finally {
            setLoading(false);
        }
    }, [selectedYear]);

    useEffect(() => {
        fetchHolidays(selectedYear);
    }, [selectedYear, fetchHolidays]);

    // ── Upload handlers ──
    const handleFileUpload = useCallback(async (file) => {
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
            const res = await axios.post("/holiday-calendar/upload", formData);
            if (res.data.success) {
                setUploadResult({
                    type: "success",
                    message: res.data.message,
                    inserted: res.data.inserted,
                    skipped: res.data.skipped,
                });
                fetchHolidays(selectedYear);
            }
        } catch (err) {
            setUploadResult({ type: "error", message: err.response?.data?.message || "Upload failed. Please try again." });
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    }, [fetchHolidays, selectedYear]);

    const handleDrag = useCallback((e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(e.type === "dragenter" || e.type === "dragover");
    }, []);

    const handleDrop = useCallback((e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files?.[0]) handleFileUpload(e.dataTransfer.files[0]);
    }, [handleFileUpload]);

    // ── Add holiday handlers ──
    const handleCloseModal = useCallback(() => {
        setShowAddModal(false);
        setAddError("");
        setAddForm({ date: "", name: "", type: "NATIONAL" });
    }, []);

    const handleAddHoliday = useCallback(async (e) => {
        e.preventDefault();
        setAddError("");
        if (!addForm.date || !addForm.name.trim()) {
            setAddError("Date and Holiday Name are required.");
            return;
        }
        try {
            setAddLoading(true);
            const res = await axios.post("/holiday-calendar/add", addForm);
            if (res.data.success) {
                handleCloseModal();
                fetchHolidays(selectedYear);
                setUploadResult({ type: "success", message: `Holiday "${addForm.name}" added successfully.` });
            }
        } catch (err) {
            setAddError(err.response?.data?.message || "Failed to add holiday.");
        } finally {
            setAddLoading(false);
        }
    }, [addForm, handleCloseModal, fetchHolidays, selectedYear]);

    // ── Delete handler ──
    const handleDelete = useCallback(async (id) => {
        try {
            const res = await axios.delete(`/holiday-calendar/${id}`);
            if (res.data.success) {
                setDeleteConfirm(null);
                setHolidays((prev) => prev.filter((h) => h._id !== id));
                setUploadResult({ type: "success", message: res.data.message });
            }
        } catch (err) {
            setUploadResult({ type: "error", message: err.response?.data?.message || "Failed to delete holiday." });
            setDeleteConfirm(null);
        }
    }, []);

    const handleYearChange = useCallback((e) => {
        const year = Number(e.target.value);
        setSelectedYear(year);
    }, []);

    // Stable cancel callback — no re-creation on each render
    const handleCancelDelete = useCallback(() => setDeleteConfirm(null), []);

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

                {/* Upload Section + Quick Add */}
                <div className="mb-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Drag & Drop Zone */}
                    <div
                        className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200 cursor-pointer ${
                            dragActive
                                ? "border-[var(--color-primary-hover)] bg-[var(--color-primary-hover)]/5"
                                : "border-[#D1D5DB] bg-white hover:border-[var(--color-primary-hover)] hover:bg-gray-50"
                        }`}
                        onDragEnter={handleDrag}
                        onDragLeave={handleDrag}
                        onDragOver={handleDrag}
                        onDrop={handleDrop}
                        role="button"
                        tabIndex={0}
                        aria-label="Upload Excel file"
                        onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                fileInputRef.current?.click();
                            }
                        }}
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
                                    <p className="text-sm font-semibold text-[#212121]">Drop your Excel file here or click to browse</p>
                                    <p className="text-xs text-[#94A3B8] mt-1">Only .xlsx files, max 5MB</p>
                                </div>
                                <div className="flex items-center gap-2 px-4 py-2 bg-[var(--color-primary-hover)]/10 rounded-lg">
                                    <FaFileExcel className="text-sm text-emerald-600" />
                                    <span className="text-xs text-[#64748B]">Expected: Date | Holiday Name | Type</span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Quick Add Card */}
                    <div className="bg-white border border-[#E5E7EB] rounded-xl p-8 flex flex-col justify-center items-center gap-4">
                        <div className="text-center">
                            <h2 className="text-base font-semibold text-[#212121] mb-1">Quick Add Holiday</h2>
                            <p className="text-xs text-[#94A3B8]">Add a single holiday without uploading an Excel file</p>
                        </div>
                        <button
                            onClick={() => setShowAddModal(true)}
                            aria-label="Add a new holiday"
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
                        aria-live="polite"
                        className={`mb-6 flex items-start gap-3 p-4 rounded-xl border ${
                            uploadResult.type === "success" ? "bg-emerald-50 border-emerald-200" : "bg-red-50 border-red-200"
                        }`}
                    >
                        {uploadResult.type === "success"
                            ? <FaCheckCircle className="text-emerald-600 mt-0.5 flex-shrink-0" />
                            : <FaExclamationTriangle className="text-red-600 mt-0.5 flex-shrink-0" />}
                        <div className="flex-1">
                            <p className={`text-sm font-medium ${uploadResult.type === "success" ? "text-emerald-800" : "text-red-800"}`}>
                                {uploadResult.message}
                            </p>
                            {uploadResult.inserted !== undefined && (
                                <p className="text-xs text-emerald-600 mt-1">
                                    {uploadResult.inserted} inserted · {uploadResult.skipped} skipped
                                </p>
                            )}
                        </div>
                        <button onClick={() => setUploadResult(null)} aria-label="Dismiss message" className="text-gray-400 hover:text-gray-600 transition-colors">
                            <FaTimes className="text-sm" />
                        </button>
                    </div>
                )}

                {/* Year Selector + Holiday Table */}
                <div className="bg-white rounded-xl shadow-sm border border-[#E5E7EB] overflow-hidden">
                    <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
                        <div className="flex items-center gap-3">
                            <h2 className="text-base font-semibold text-[#212121]">Holiday List</h2>
                            <span className="px-2.5 py-0.5 bg-[var(--color-primary-hover)]/10 text-[var(--color-primary-hover)] text-xs font-semibold rounded-full">
                                {holidays.length} {holidays.length === 1 ? "holiday" : "holidays"}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <label htmlFor="yearSelect" className="text-xs text-[#64748B] font-medium">Year:</label>
                            <select
                                id="yearSelect"
                                value={selectedYear}
                                onChange={handleYearChange}
                                className="px-3 py-1.5 bg-white border border-[#E5E7EB] rounded-lg text-sm text-[#212121] font-medium focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] cursor-pointer"
                            >
                                {yearOptions.map((y) => (
                                    <option key={y} value={y}>{y}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {loading ? (
                        <div className="p-12 text-center">
                            <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-[var(--color-primary-hover)] border-t-transparent"></div>
                            <p className="mt-3 text-sm text-[#64748B] font-normal">Loading holidays...</p>
                        </div>
                    ) : fetchError ? (
                        <div className="p-12 text-center animate-fade-in">
                            <FaExclamationTriangle className="mx-auto text-3xl text-red-500 mb-3 animate-bounce" />
                            <p className="text-sm font-semibold text-red-800">{fetchError}</p>
                            <p className="text-xs text-[#64748B] mt-1">Could not fetch holiday list. Please check your connection or retry.</p>
                            <button
                                onClick={() => fetchHolidays(selectedYear)}
                                className="mt-4 px-4 py-2 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold rounded-lg border border-red-200 transition-colors shadow-sm"
                            >
                                Retry Fetching
                            </button>
                        </div>
                    ) : holidays.length === 0 ? (
                        <div className="p-12 text-center">
                            <FaCalendarAlt className="mx-auto text-3xl text-[#D1C4E9] mb-3" />
                            <p className="text-sm text-[#64748B] font-normal">No holidays found for {selectedYear}</p>
                            <p className="text-xs text-[#94A3B8] mt-1">Upload an Excel file or add holidays manually</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="bg-[#F4F5F7] border-b border-[#E5E7EB]">
                                        <th className="text-left text-xs font-semibold text-[#212121] uppercase tracking-wider px-6 py-3">#</th>
                                        <th className="text-left text-xs font-semibold text-[#212121] uppercase tracking-wider px-6 py-3">Date</th>
                                        <th className="text-left text-xs font-semibold text-[#212121] uppercase tracking-wider px-6 py-3">Holiday Name</th>
                                        <th className="text-left text-xs font-semibold text-[#212121] uppercase tracking-wider px-6 py-3">Type</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {holidays.map((h, idx) => (
                                        <HolidayRow
                                            key={h._id}
                                            h={h}
                                            idx={idx}
                                        />
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Leave Policy Settings — lazy-loaded */}
                <div className="mt-6">
                    <LeavePolicySettings initialPolicy={initialPolicy} />
                </div>
            </div>

            {/* Add Holiday Modal — rendered in-place, hidden when closed */}
            {showAddModal && (
                <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
                        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-[var(--color-primary-hover)]/10 flex items-center justify-center">
                                    <FaPlus className="text-sm text-[var(--color-primary-hover)]" />
                                </div>
                                <h2 className="text-lg font-semibold text-[#212121]">Add Holiday</h2>
                            </div>
                            <button onClick={handleCloseModal} aria-label="Close modal" className="p-2 text-[#94A3B8] hover:text-[#212121] hover:bg-gray-100 rounded-lg transition-all">
                                <FaTimes />
                            </button>
                        </div>

                        <form onSubmit={handleAddHoliday} className="p-6 space-y-4">
                            {addError && (
                                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                                    <FaExclamationTriangle className="text-red-500 text-sm flex-shrink-0" />
                                    <p className="text-sm text-red-700">{addError}</p>
                                </div>
                            )}
                            <div>
                                <label htmlFor="holidayDate" className="block text-sm font-medium text-[#212121] mb-1.5">
                                    Date <span className="text-red-500">*</span>
                                </label>
                                <input
                                    id="holidayDate"
                                    type="date"
                                    value={addForm.date}
                                    onChange={(e) => setAddForm((prev) => ({ ...prev, date: e.target.value }))}
                                    className="w-full px-4 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm text-[#212121] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] transition-all"
                                    required
                                />
                            </div>
                            <div>
                                <label htmlFor="holidayName" className="block text-sm font-medium text-[#212121] mb-1.5">
                                    Holiday Name <span className="text-red-500">*</span>
                                </label>
                                <input
                                    id="holidayName"
                                    type="text"
                                    value={addForm.name}
                                    onChange={(e) => setAddForm((prev) => ({ ...prev, name: e.target.value }))}
                                    placeholder="e.g., Republic Day"
                                    className="w-full px-4 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm text-[#212121] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] transition-all"
                                    required
                                />
                            </div>
                            <div>
                                <label htmlFor="holidayType" className="block text-sm font-medium text-[#212121] mb-1.5">Type</label>
                                <select
                                    id="holidayType"
                                    value={addForm.type}
                                    onChange={(e) => setAddForm((prev) => ({ ...prev, type: e.target.value }))}
                                    className="w-full px-4 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm text-[#212121] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] transition-all cursor-pointer"
                                >
                                    <option value="NATIONAL">National</option>
                                    <option value="COMPANY">Company</option>
                                    <option value="OPTIONAL">Optional</option>
                                </select>
                            </div>
                            <div className="flex items-center justify-end gap-3 pt-2">
                                <button type="button" onClick={handleCloseModal} className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-[#64748B] text-sm font-medium rounded-lg transition-colors">
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={addLoading}
                                    className="flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary-hover text-white text-sm font-medium rounded-lg transition-colors shadow-sm disabled:opacity-50"
                                >
                                    {addLoading ? (
                                        <><div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>Adding...</>
                                    ) : (
                                        <><FaPlus className="text-xs" />Add Holiday</>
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
