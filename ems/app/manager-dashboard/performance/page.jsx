"use client";
import logger from '@/utils/logger';

import { useAuth } from "@/context/AuthContext";
import { useEffect, useState, useCallback, useRef } from "react";
import axios from "@/utils/axios";
import { useSearchParams } from "next/navigation";
import {
    FaChartLine, FaPlus, FaEye, FaEdit,
    FaFilter, FaCalendarAlt, FaUser, FaSave,
    FaTimes, FaExclamationTriangle, FaPaperPlane, FaUndo
} from "react-icons/fa";
import { toast } from "react-toastify";
import { isFutureMonth } from "@/utils/dateUtils";

const STATUS_CONFIG = {
    Draft:      { label: "Draft",       className: "bg-amber-100 text-amber-700" },
    Returned:   { label: "Returned",    className: "bg-orange-100 text-orange-700" },
    Submitted:  { label: "Submitted",   className: "bg-blue-100 text-blue-700" },
    Published:  { label: "Published",   className: "bg-green-100 text-green-700" },
    Final:      { label: "Published",   className: "bg-green-100 text-green-700" },
};

const isEditable = (status) => status === "Draft" || status === "Returned";

export default function TeamPerformancePage() {
    const { user } = useAuth();
    const searchParams = useSearchParams();
    const initialFetchDone = useRef(false);
    const [performances, setPerformances] = useState([]);
    const [teamEmployees, setTeamEmployees] = useState([]);
    const [loading, setLoading] = useState(true);
    const [, setError] = useState(null);

    // Filters
    const [filterMonth, setFilterMonth] = useState(new Date().getMonth() + 1);
    const [filterYear, setFilterYear] = useState(new Date().getFullYear());
    const [filterEmployee, setFilterEmployee] = useState("");

    // Modal State
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [, setSelectedPerfId] = useState(null);
    const [isViewOnly, setIsViewOnly] = useState(false);
    const [saving, setSaving] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [loadingMetrics, setLoadingMetrics] = useState(false);

    // Form State
    const [formData, setFormData] = useState({
        employeeId: "",
        month: new Date().getMonth() + 1,
        year: new Date().getFullYear(),
        workQuality: 3,
        communicationBehavior: 3,
        remarks: "",
        strengths: "",
        areasOfImprovement: "",
        systemMetrics: null,
        currentStatus: "Draft",
    });

    const [existingReviewWarning, setExistingReviewWarning] = useState(false);

    const months = [
        { value: 1, label: "January" }, { value: 2, label: "February" }, { value: 3, label: "March" },
        { value: 4, label: "April" }, { value: 5, label: "May" }, { value: 6, label: "June" },
        { value: 7, label: "July" }, { value: 8, label: "August" }, { value: 9, label: "September" },
        { value: 10, label: "October" }, { value: 11, label: "November" }, { value: 12, label: "December" },
    ];

    const years = [2024, 2025, 2026, 2027];

    const fetchTeamPerformance = useCallback(async () => {
        if (!user) return;
        try {
            setLoading(true);
            const queryParams = new URLSearchParams();
            if (filterMonth) queryParams.append("month", filterMonth);
            if (filterYear) queryParams.append("year", filterYear);
            if (filterEmployee) queryParams.append("employeeId", filterEmployee);

            const response = await axios.get(`/performance/team/all?${queryParams.toString()}`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });

            if (response.data.success) {
                setPerformances(response.data.data || []);
            }
        } catch (error) {
            logger.error("Error fetching team performance:", error);
            setError("Failed to load performance data");
        } finally {
            setLoading(false);
        }
    }, [user, filterMonth, filterYear, filterEmployee]);

    const fetchTeamEmployees = useCallback(async () => {
        if (!user) return;
        try {
            const response = await axios.get(`/employee/manager/${user.id}`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });
            if (response.data.success) {
                setTeamEmployees(response.data.employees || []);
            }
        } catch (error) {
            logger.error("Error fetching team employees:", error);
        }
    }, [user]);

    useEffect(() => {
        fetchTeamPerformance();
        fetchTeamEmployees();
    }, [fetchTeamPerformance, fetchTeamEmployees]);

    useEffect(() => {
        if (teamEmployees.length > 0 && !initialFetchDone.current) {
            const empId = searchParams.get("employeeId");
            const openModal = searchParams.get("openModal");
            const perfId = searchParams.get("perfId");

            if (empId) setFilterEmployee(empId);

            if (perfId) {
                const perf = performances.find(p => p._id === perfId);
                if (perf) {
                    handleOpenModal(perf, !isEditable(perf.status));
                }
            } else if (openModal === "true" && empId) {
                handleOpenModal();
            }

            initialFetchDone.current = true;
        }
    }, [teamEmployees, searchParams, performances]);

    const fetchSystemMetrics = async (empId, m, y) => {
        if (!empId || !m || !y) return;
        try {
            setLoadingMetrics(true);
            const response = await axios.get(`/performance/${empId}/metrics?month=${m}&year=${y}`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });
            if (response.data.success) {
                setFormData(prev => ({ ...prev, systemMetrics: response.data.metrics }));
            }
        } catch (error) {
            logger.error("Error fetching metrics:", error);
        } finally {
            setLoadingMetrics(false);
        }
    };

    const checkExistingReview = useCallback(async (empId, m, y) => {
        if (!empId || !m || !y || isEditing) {
            setExistingReviewWarning(false);
            return;
        }
        try {
            const response = await axios.get(`/performance/${empId}?month=${m}&year=${y}`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });
            setExistingReviewWarning(!!(response.data.success && response.data.data));
        } catch {
            setExistingReviewWarning(false);
        }
    }, [isEditing]);

    useEffect(() => {
        if (isModalOpen && formData.employeeId && formData.month && formData.year) {
            fetchSystemMetrics(formData.employeeId, formData.month, formData.year);
            checkExistingReview(formData.employeeId, formData.month, formData.year);
        }
    }, [formData.employeeId, formData.month, formData.year, isModalOpen, checkExistingReview]);

    const handleOpenModal = (perf = null, viewOnly = false) => {
        setIsViewOnly(viewOnly);
        if (perf) {
            setIsEditing(true);
            setSelectedPerfId(perf._id);
            setFormData({
                employeeId: perf.employee._id,
                month: perf.month,
                year: perf.year,
                workQuality: perf.workQuality,
                communicationBehavior: perf.communicationBehavior,
                remarks: perf.remarks || "",
                strengths: perf.strengths || "",
                areasOfImprovement: perf.areasOfImprovement || "",
                systemMetrics: {
                    attendanceConsistency: perf.attendanceConsistency,
                    punctuality: perf.punctuality,
                    attendanceStats: perf.attendanceStats
                },
                currentStatus: perf.status,
            });
        } else {
            setIsEditing(false);
            setSelectedPerfId(null);
            setFormData({
                employeeId: filterEmployee || (teamEmployees.length > 0 ? teamEmployees[0]._id : ""),
                month: new Date().getMonth() + 1,
                year: new Date().getFullYear(),
                workQuality: 3,
                communicationBehavior: 3,
                remarks: "",
                strengths: "",
                areasOfImprovement: "",
                systemMetrics: null,
                currentStatus: "Draft",
            });
        }
        setIsModalOpen(true);
    };

    const handleMonthYearChange = (field, value) => {
        const newData = { ...formData, [field]: value };
        const now = new Date();
        const currentMonth = now.getMonth() + 1;
        const currentYear = now.getFullYear();

        if (newData.year > currentYear || (newData.year === currentYear && newData.month > currentMonth)) {
            toast.warn("Cannot select future months for review");
            return;
        }
        setFormData(newData);
    };

    const handleSaveDraft = async () => {
        if (!formData.employeeId) { toast.error("Please select an employee"); return; }
        if (!formData.systemMetrics) { toast.error("System metrics are still loading"); return; }
        if (existingReviewWarning && !isEditing) { toast.error("Review for this month already exists"); return; }

        try {
            setSaving(true);
            const payload = { ...formData, status: "Draft" };
            const response = await axios.post(`/performance/${formData.employeeId}`, payload, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });

            if (response.data.success) {
                toast.success("Draft saved successfully!");
                setIsModalOpen(false);
                fetchTeamPerformance();
            }
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to save draft");
        } finally {
            setSaving(false);
        }
    };

    const handleSubmitToHR = async () => {
        if (!formData.employeeId) { toast.error("Please select an employee"); return; }
        if (!formData.systemMetrics) { toast.error("System metrics are still loading"); return; }

        // If creating new or editing draft, save first then submit
        try {
            setSubmitting(true);

            // Save the form data first (as Draft)
            if (!isEditing || isEditable(formData.currentStatus)) {
                const savePayload = { ...formData, status: "Draft" };
                const saveRes = await axios.post(`/performance/${formData.employeeId}`, savePayload, {
                    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
                });
                if (!saveRes.data.success) {
                    toast.error(saveRes.data.message || "Failed to save before submitting");
                    return;
                }
            }

            // Then submit to HR
            const submitRes = await axios.post(
                `/performance/${formData.employeeId}/submit`,
                { month: formData.month, year: formData.year },
                { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
            );

            if (submitRes.data.success) {
                toast.success("Review submitted to HR for approval!");
                setIsModalOpen(false);
                fetchTeamPerformance();
            }
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to submit review");
        } finally {
            setSubmitting(false);
        }
    };

    const getRatingColor = (rating) => {
        if (rating >= 4.5) return "text-green-600 bg-green-50";
        if (rating >= 3.5) return "text-action bg-accent/10";
        if (rating >= 2.5) return "text-yellow-600 bg-yellow-50";
        return "text-red-600 bg-red-50";
    };

    const getStatusBadge = (status) => {
        const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.Draft;
        return (
            <span className={`text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-md ${cfg.className}`}>
                {cfg.label}
            </span>
        );
    };

    return (
        <div className="relative min-h-screen bg-[#F4F5F7] p-6 text-[#212121]">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                    <div className="flex items-center gap-3">
                        <div className="w-1.5 h-10 bg-[var(--color-primary)] rounded-full mr-1"></div>
                        <div>
                            <h1 className="text-3xl font-extrabold tracking-tight">Team Performance Reviews</h1>
                            <p className="text-sm text-[#64748B] font-medium mt-1">Manage and track your team's monthly evaluations</p>
                        </div>
                    </div>
                    <button
                        onClick={() => handleOpenModal()}
                        className="flex items-center justify-center gap-2 px-6 py-3 bg-[var(--color-primary-hover)] text-white rounded-xl font-bold shadow-lg hover:shadow-xl hover:translate-y-[-2px] transition-all duration-300"
                    >
                        <FaPlus className="text-sm" />
                        Create New Review
                    </button>
                </div>

                {/* Filters */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-8">
                    <div className="flex flex-wrap items-center gap-6">
                        <div className="flex items-center gap-3">
                            <FaFilter className="text-gray-400" />
                            <span className="text-sm font-bold uppercase tracking-wider text-gray-500">Filters</span>
                        </div>

                        <div className="flex-1 min-w-[200px]">
                            <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5 ml-1">Employee</label>
                            <div className="relative group">
                                <FaUser className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" />
                                <select
                                    value={filterEmployee}
                                    onChange={(e) => setFilterEmployee(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all appearance-none"
                                >
                                    <option value="">All Employees</option>
                                    {teamEmployees.map(emp => (
                                        <option key={emp._id} value={emp._id}>{emp.name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="w-48">
                            <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5 ml-1">Month</label>
                            <div className="relative">
                                <FaCalendarAlt className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <select
                                    value={filterMonth}
                                    onChange={(e) => setFilterMonth(parseInt(e.target.value))}
                                    className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none appearance-none"
                                >
                                    {months.map(m => (
                                        <option
                                            key={m.value}
                                            value={m.value}
                                            disabled={isFutureMonth(m.value, filterYear)}
                                        >
                                            {m.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="w-32">
                            <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1.5 ml-1">Year</label>
                            <select
                                value={filterYear}
                                onChange={(e) => setFilterYear(parseInt(e.target.value))}
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                            >
                                {years.map(y => (
                                    <option key={y} value={y}>{y}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>

                {/* Performance List */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                    {loading ? (
                        <div className="p-20 text-center">
                            <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent mx-auto"></div>
                            <p className="mt-4 text-gray-500 font-medium">Fetching performance reviews...</p>
                        </div>
                    ) : performances.length === 0 ? (
                        <div className="p-20 text-center">
                            <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
                                <FaChartLine className="text-3xl text-gray-300" />
                            </div>
                            <h3 className="text-xl font-bold text-gray-800">No Reviews Found</h3>
                            <p className="text-gray-500 max-w-xs mx-auto mt-2">No performance records match your current filters. Create one to get started!</p>
                            <button
                                onClick={() => handleOpenModal()}
                                className="mt-6 px-6 py-2.5 bg-primary/10 text-primary rounded-xl font-bold hover:bg-primary hover:text-white transition-all shadow-sm"
                            >
                                Create First Review
                            </button>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="bg-gray-50/50 border-b border-gray-100">
                                    <tr>
                                        <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Employee</th>
                                        <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Period</th>
                                        <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Score</th>
                                        <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest text-center">Rating</th>
                                        <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Status</th>
                                        <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {performances.map(perf => (
                                        <tr key={perf._id} className="hover:bg-gray-50/50 transition-colors group">
                                            <td className="px-6 py-5">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold border-2 border-white shadow-sm">
                                                        {perf.employee.name.charAt(0)}
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-bold text-gray-800">{perf.employee.name}</p>
                                                        <p className="text-[11px] text-gray-400 font-medium">#{perf.employee.employeeId}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-5">
                                                <span className="text-xs font-bold text-gray-600 bg-gray-50 px-2.5 py-1 rounded-lg border border-gray-200">
                                                    {months[perf.month - 1].label} {perf.year}
                                                </span>
                                            </td>
                                            <td className="px-6 py-5">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-16 bg-gray-100 h-1.5 rounded-full overflow-hidden">
                                                        <div
                                                            className="h-full bg-primary rounded-full transition-all duration-500"
                                                            style={{ width: `${perf.overallScore}%` }}
                                                        ></div>
                                                    </div>
                                                    <span className="text-xs font-extrabold text-gray-700">{perf.overallScore}%</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-5 text-center">
                                                <span className={`inline-block px-3 py-1 rounded-full text-[11px] font-black tracking-wide ${getRatingColor(perf.rating)}`}>
                                                    {perf.rating.toFixed(1)} / 5.0
                                                </span>
                                            </td>
                                            <td className="px-6 py-5">
                                                {getStatusBadge(perf.status)}
                                                {perf.status === "Returned" && perf.returnReason && (
                                                    <p className="text-[10px] text-orange-600 mt-1 max-w-[160px] truncate" title={perf.returnReason}>
                                                        ↩ {perf.returnReason}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-6 py-5">
                                                <div className="flex items-center justify-center gap-2">
                                                    {isEditable(perf.status) ? (
                                                        <button
                                                            onClick={() => handleOpenModal(perf)}
                                                            className="p-2 text-primary hover:bg-primary/10 rounded-lg transition-colors"
                                                            title="Edit Review"
                                                        >
                                                            <FaEdit />
                                                        </button>
                                                    ) : (
                                                        <button
                                                            onClick={() => handleOpenModal(perf, true)}
                                                            className="p-2 text-gray-400 hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                                                            title="View Details"
                                                        >
                                                            <FaEye />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1B4B]/60 backdrop-blur-sm p-4 overflow-y-auto">
                    <div className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl relative animate-in fade-in zoom-in duration-300 flex flex-col max-h-[90vh]">
                        {/* Modal Header */}
                        <div className="p-8 border-b border-gray-100 flex items-center justify-between">
                            <div>
                                <h2 className="text-2xl font-black text-gray-800 flex items-center gap-3">
                                    <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
                                        <FaChartLine />
                                    </div>
                                    {isViewOnly
                                        ? "View Performance Review"
                                        : isEditing
                                            ? `Edit Review ${formData.currentStatus === "Returned" ? "(Returned for Correction)" : "(Draft)"}`
                                            : "Create Performance Review"}
                                </h2>
                                <p className="text-sm text-gray-400 font-medium mt-1">
                                    {isViewOnly
                                        ? "Detailed evaluation summary"
                                        : "Fill in the evaluation details for the employee"}
                                </p>
                            </div>
                            <button
                                onClick={() => setIsModalOpen(false)}
                                className="p-3 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-2xl transition-all"
                            >
                                <FaTimes size={20} />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="p-8 overflow-y-auto custom-scrollbar">
                            {/* Return reason banner */}
                            {formData.currentStatus === "Returned" && formData.remarks !== undefined && (
                                <div className="mb-6 p-4 bg-orange-50 border-l-4 border-orange-500 rounded-r-xl flex items-start gap-3">
                                    <FaUndo className="text-orange-500 mt-0.5 flex-shrink-0" />
                                    <div>
                                        <p className="text-sm font-bold text-orange-800">Returned by HR for Correction</p>
                                        <p className="text-xs text-orange-600 font-medium mt-0.5">Please make the necessary corrections and resubmit.</p>
                                    </div>
                                </div>
                            )}

                            {existingReviewWarning && !isEditing && (
                                <div className="mb-6 p-4 bg-amber-50 border-l-4 border-amber-500 rounded-r-xl flex items-start gap-3">
                                    <FaExclamationTriangle className="text-amber-500 mt-0.5 flex-shrink-0" />
                                    <div>
                                        <p className="text-sm font-bold text-amber-800">Review Already Exists</p>
                                        <p className="text-xs text-amber-600 font-medium">A performance review for this employee and month already exists.</p>
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                {/* Left Column */}
                                <div className="space-y-6">
                                    <div className="space-y-4">
                                        <div className="group relative">
                                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block ml-1">Select Employee</label>
                                            <select
                                                disabled={isEditing || isViewOnly}
                                                value={formData.employeeId}
                                                onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                                                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold focus:ring-4 focus:ring-primary/10 focus:border-primary outline-none transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                            >
                                                <option value="" disabled>Choose Employee</option>
                                                {teamEmployees.map(emp => (
                                                    <option key={emp._id} value={emp._id}>{emp.name} ({emp.employeeId})</option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="relative">
                                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block ml-1">Review Month</label>
                                                <select
                                                    disabled={isEditing || isViewOnly}
                                                    value={formData.month}
                                                    onChange={(e) => handleMonthYearChange("month", parseInt(e.target.value))}
                                                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold focus:ring-4 focus:ring-primary/10 focus:border-primary outline-none appearance-none disabled:opacity-50 disabled:cursor-not-allowed"
                                                >
                                                    {months.map(m => (
                                                        <option
                                                            key={m.value}
                                                            value={m.value}
                                                            disabled={isFutureMonth(m.value, formData.year)}
                                                        >
                                                            {m.label}
                                                        </option>
                                                    ))}
                                                </select>
                                                <FaCalendarAlt className="absolute right-4 top-[42px] text-gray-300 pointer-events-none" />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block ml-1">Year</label>
                                                <select
                                                    disabled={isEditing || isViewOnly}
                                                    value={formData.year}
                                                    onChange={(e) => handleMonthYearChange("year", parseInt(e.target.value))}
                                                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold focus:ring-4 focus:ring-primary/10 focus:border-primary outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                                                >
                                                    {years.map(y => (
                                                        <option key={y} value={y}>{y}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                    </div>

                                    {/* System Metrics Snapshot */}
                                    <div className="bg-gray-50/50 rounded-3xl p-6 border border-gray-100">
                                        <h3 className="text-xs font-black text-gray-400 uppercase tracking-[0.2em] mb-4">Auto-calculated Metrics</h3>
                                        {loadingMetrics ? (
                                            <div className="flex items-center gap-3 p-4">
                                                <div className="animate-spin rounded-full h-4 w-4 border-2 border-primary border-t-transparent"></div>
                                                <span className="text-xs text-gray-400 font-bold">Refreshing system data...</span>
                                            </div>
                                        ) : formData.systemMetrics ? (
                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="p-4 bg-white rounded-2xl shadow-sm border border-gray-200">
                                                    <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Attendance</p>
                                                    <p className="text-xl font-black text-primary">{formData.systemMetrics.attendanceConsistency}%</p>
                                                </div>
                                                <div className="p-4 bg-white rounded-2xl shadow-sm border border-gray-200">
                                                    <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Punctuality</p>
                                                    <p className="text-xl font-black text-primary">{formData.systemMetrics.punctuality}%</p>
                                                </div>
                                                <div className="col-span-2 flex items-center justify-between px-2 pt-2">
                                                    <div className="flex gap-4">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>
                                                            <span className="text-[10px] font-bold text-gray-500 uppercase">Present: {formData.systemMetrics.attendanceStats.present}</span>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-1.5 h-1.5 rounded-full bg-red-500"></div>
                                                            <span className="text-[10px] font-bold text-gray-500 uppercase">Absent: {formData.systemMetrics.attendanceStats.absent}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="p-8 text-center border-2 border-dashed border-gray-200 rounded-2xl">
                                                <p className="text-xs text-gray-400 font-medium italic">Select employee & period to load metrics</p>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Right Column */}
                                <div className="space-y-6">
                                    <div className="space-y-6 bg-primary/5 rounded-3xl p-6 border border-primary/10">
                                        <div>
                                            <div className="flex items-center justify-between mb-3">
                                                <label className="text-[10px] font-black text-primary uppercase tracking-widest">Work Quality</label>
                                                <span className="text-lg font-black text-primary">{formData.workQuality}</span>
                                            </div>
                                            <input
                                                type="range" min="1" max="5" step="0.5"
                                                disabled={isViewOnly}
                                                value={formData.workQuality}
                                                onChange={(e) => setFormData({ ...formData, workQuality: parseFloat(e.target.value) })}
                                                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-primary disabled:opacity-50 disabled:cursor-not-allowed"
                                            />
                                            <div className="flex justify-between mt-1 px-1">
                                                <span className="text-[9px] font-bold text-gray-400 uppercase">Poor</span>
                                                <span className="text-[9px] font-bold text-gray-400 uppercase">Exceptional</span>
                                            </div>
                                        </div>

                                        <div>
                                            <div className="flex items-center justify-between mb-3">
                                                <label className="text-[10px] font-black text-primary uppercase tracking-widest">Behavior & Communication</label>
                                                <span className="text-lg font-black text-primary">{formData.communicationBehavior}</span>
                                            </div>
                                            <input
                                                type="range" min="1" max="5" step="0.5"
                                                disabled={isViewOnly}
                                                value={formData.communicationBehavior}
                                                onChange={(e) => setFormData({ ...formData, communicationBehavior: parseFloat(e.target.value) })}
                                                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-primary disabled:opacity-50 disabled:cursor-not-allowed"
                                            />
                                            <div className="flex justify-between mt-1 px-1">
                                                <span className="text-[9px] font-bold text-gray-400 uppercase">Low</span>
                                                <span className="text-[9px] font-bold text-gray-400 uppercase">Outstanding</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        <div>
                                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block ml-1">Key Strengths</label>
                                            <textarea
                                                readOnly={isViewOnly}
                                                value={formData.strengths}
                                                onChange={(e) => setFormData({ ...formData, strengths: e.target.value })}
                                                rows={2}
                                                placeholder={isViewOnly ? "No strengths recorded" : "What did they excel at?"}
                                                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-medium focus:ring-4 focus:ring-primary/10 focus:border-primary outline-none transition-all resize-none read-only:opacity-70"
                                            ></textarea>
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block ml-1">Room for Improvement</label>
                                            <textarea
                                                readOnly={isViewOnly}
                                                value={formData.areasOfImprovement}
                                                onChange={(e) => setFormData({ ...formData, areasOfImprovement: e.target.value })}
                                                rows={2}
                                                placeholder={isViewOnly ? "No improvement areas recorded" : "Which areas need development?"}
                                                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-medium focus:ring-4 focus:ring-primary/10 focus:border-primary outline-none transition-all resize-none read-only:opacity-70"
                                            ></textarea>
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 block ml-1">Overall Remarks</label>
                                            <textarea
                                                readOnly={isViewOnly}
                                                value={formData.remarks}
                                                onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                                                rows={2}
                                                placeholder={isViewOnly ? "No remarks recorded" : "Additional observations..."}
                                                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-medium focus:ring-4 focus:ring-primary/10 focus:border-primary outline-none transition-all resize-none read-only:opacity-70"
                                            ></textarea>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="p-8 bg-gray-50 rounded-b-3xl border-t border-gray-100 flex items-center justify-between gap-4">
                            <div className="hidden sm:block">
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Workflow</p>
                                <p className="text-xs text-gray-500 font-medium">Draft → Submit to HR → HR Publishes → Employee can view</p>
                            </div>
                            <div className="flex items-center gap-3">
                                {isViewOnly ? (
                                    <button
                                        onClick={() => setIsModalOpen(false)}
                                        className="px-8 py-3 bg-[var(--color-primary)] text-white rounded-xl font-bold text-sm shadow-lg hover:shadow-xl hover:translate-y-[-2px] transition-all"
                                    >
                                        Close Details
                                    </button>
                                ) : (
                                    <>
                                        <button
                                            disabled={saving || submitting}
                                            onClick={handleSaveDraft}
                                            className="px-6 py-3 bg-white border-2 border-gray-200 text-gray-600 rounded-xl font-bold text-sm hover:border-gray-300 hover:bg-gray-50 transition-all flex items-center gap-2 disabled:opacity-50"
                                        >
                                            <FaSave size={14} />
                                            Save Draft
                                        </button>
                                        <button
                                            disabled={saving || submitting || (existingReviewWarning && !isEditing)}
                                            onClick={handleSubmitToHR}
                                            className="px-6 py-3 bg-gradient-to-r from-primary to-primary-hover text-white rounded-xl font-bold text-sm shadow-lg shadow-primary/20 hover:shadow-xl hover:translate-y-[-2px] transition-all flex items-center gap-2 disabled:opacity-50 disabled:translate-y-0 disabled:shadow-none"
                                        >
                                            <FaPaperPlane size={14} />
                                            {submitting ? "Submitting..." : "Submit to HR"}
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <style jsx>{`
                .custom-scrollbar::-webkit-scrollbar { width: 6px; }
                .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background: #E2E8F0; border-radius: 10px; }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #CBD5E1; }
            `}</style>
        </div>
    );
}
