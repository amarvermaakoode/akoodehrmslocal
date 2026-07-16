"use client";

import { useState, useEffect } from "react";
import { FaTimes, FaSave, FaExclamationCircle, FaClock, FaArrowLeft, FaCheckCircle, FaExclamationTriangle, FaInfoCircle } from "react-icons/fa";
import axios from "@/utils/axios";
import { showError } from "@/utils/toast";

export default function EditAttendanceModal({ record, onClose, onSave }) {
    // Helper to convert 12h (09:00 AM) to 24h (09:00)
    const to24h = (time12h) => {
        if (!time12h || time12h === "--") return "";
        try {
            const [time, modifier] = time12h.split(" ");
            let [hours, minutes] = time.split(":").map(Number);
            if (modifier === "PM" && hours !== 12) hours += 12;
            if (modifier === "AM" && hours === 12) hours = 0;
            return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
        } catch (e) {
            return "";
        }
    };

    // Helper to convert 24h (09:00) to 12h (09:00 AM)
    const to12h = (time24h) => {
        if (!time24h) return "--";
        try {
            let [hours, minutes] = time24h.split(":").map(Number);
            const modifier = hours >= 12 ? "PM" : "AM";
            hours = hours % 12 || 12;
            return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${modifier}`;
        } catch (e) {
            return "--";
        }
    };

    // Only statuses that appear in the dropdown are valid edit targets.
    // If the record carries a display-only status (FUTURE, WEEK_OFF, HOLIDAY,
    // BEFORE_JOINING …) the select renders visually as the first option but
    // the underlying state stays wrong — causing the backend to reject the save.
    // Normalise to "Present" so state and UI always agree.
    const EDITABLE_STATUSES = new Set(["Present", "Absent", "Late", "On Leave", "WFH", "Half Day"]);
    const safeInitialStatus = EDITABLE_STATUSES.has(record.status) ? record.status : "Present";

    const [formData, setFormData] = useState({
        ...record,
        checkIn: record.checkIn,
        checkOut: record.checkOut,
        status: safeInitialStatus,
        reason: "",
    });

    const [errors, setErrors] = useState({});
    const [view, setView] = useState("edit"); // "edit" | "review"
    const [preview, setPreview] = useState(null);
    const [loading, setLoading] = useState(false);
    const [applying, setApplying] = useState(false);

    // Keep track of internal 24h values for the range inputs
    const [timeData, setTimeData] = useState({
        checkIn: to24h(record.checkIn),
        checkOut: to24h(record.checkOut)
    });

    // 1. Status Change Reset Logic
    useEffect(() => {
        if (formData.status === "Absent" || formData.status === "On Leave") {
            setTimeData({ checkIn: "", checkOut: "" });
            setFormData(prev => ({ ...prev, checkIn: "--", checkOut: "--" }));
        }
    }, [formData.status]);

    // 2. Sync timeData with formData display strings
    useEffect(() => {
        if (formData.status === "Absent" || formData.status === "On Leave") return;

        if (!timeData.checkIn) {
            setFormData(prev => ({ ...prev, checkIn: "--" }));
        } else {
            const [hours, minutes] = timeData.checkIn.split(":").map(Number);
            const checkInTime = hours * 60 + minutes;
            const threshold = 10 * 60 + 45; // 10:45 AM logic
            const shouldAutoStatus = ["Present", "Late", "Absent"].includes(formData.status);
            const newStatus = shouldAutoStatus ? (checkInTime > threshold ? "Late" : "Present") : formData.status;

            setFormData(prev => ({
                ...prev,
                status: newStatus,
                checkIn: to12h(timeData.checkIn)
            }));
        }
    }, [timeData.checkIn]);

    useEffect(() => {
        if (formData.status === "Absent" || formData.status === "On Leave") return;
        setFormData(prev => ({ ...prev, checkOut: to12h(timeData.checkOut) }));
    }, [timeData.checkOut]);

    const buildPayload = () => ({
        checkIn: (formData.status === "Absent" || formData.status === "On Leave") ? "--" : formData.checkIn,
        checkOut: (formData.status === "Absent" || formData.status === "On Leave") ? "--" : formData.checkOut,
        status: formData.status,
        date: formData.date,
        employeeId: formData.employee?._id || formData.employeeId,
    });

    // STEP 1: User clicks "Review Changes" → fetch impact preview from backend.
    const handleReview = async (e) => {
        e.preventDefault();
        setErrors({});
        setLoading(true);
        try {
            const payload = buildPayload();
            const res = await axios.post(`/attendance/${record._id}/preview-edit`, payload);
            setPreview(res.data);
            setView("review");
        } catch (err) {
            showError(err.response?.data?.message || "Failed to compute impact preview");
        } finally {
            setLoading(false);
        }
    };

    // STEP 2: User clicks "Confirm & Apply" in review view → commit with confirmed:true.
    const handleConfirm = async () => {
        if (!formData.reason.trim()) {
            setErrors({ reason: "Reason for edit is mandatory" });
            return;
        }
        setApplying(true);
        try {
            const payload = {
                ...buildPayload(),
                editReason: formData.reason,
                confirmed: true,
            };
            const res = await axios.put(`/attendance/${record._id}`, payload);
            // Notify parent so it can refresh its list.
            if (onSave) onSave(res.data?.record || res.data);
            onClose();
        } catch (err) {
            showError(err.response?.data?.message || "Failed to apply attendance edit");
        } finally {
            setApplying(false);
        }
    };

    const isTimeDisabled = formData.status === "Absent" || formData.status === "On Leave";

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm transition-opacity">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in duration-200">
                {/* Modal Header */}
                <div className="px-6 py-4 border-b flex items-center justify-between bg-gray-50/50 sticky top-0 bg-white z-10">
                    <h2 className="text-xl font-semibold text-gray-800">
                        {view === "edit" ? "Edit Attendance" : "Review Impact"}
                    </h2>
                    <button onClick={onClose} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
                        <FaTimes className="text-gray-500" />
                    </button>
                </div>

                {view === "edit" ? (
                    <form onSubmit={handleReview} className="p-6 space-y-4">
                        {/* Read-only Info */}
                        <div className="grid grid-cols-3 gap-4 p-4 bg-primary/10 rounded-lg border border-primary mb-6">
                            <div>
                                <p className="text-[10px] uppercase font-bold text-primary tracking-wider">ID</p>
                                <p className="text-sm font-semibold text-gray-900 truncate">{record.employeeIdDisplay}</p>
                            </div>
                            <div>
                                <p className="text-[10px] uppercase font-bold text-primary tracking-wider">Name</p>
                                <p className="text-sm font-semibold text-gray-900 truncate">{record.name}</p>
                            </div>
                            <div>
                                <p className="text-[10px] uppercase font-bold text-primary tracking-wider">Dept</p>
                                <p className="text-sm font-semibold text-gray-900 truncate">{record.department}</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-sm font-medium text-gray-700">Date</label>
                                <input
                                    type="date"
                                    value={formData.date}
                                    onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all text-sm"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-sm font-medium text-gray-700">Status</label>
                                <select
                                    value={formData.status}
                                    onChange={(e) => setFormData((prev) => ({ ...prev, status: e.target.value }))}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all text-sm"
                                >
                                    <option value="Present">Present</option>
                                    <option value="Absent">Absent</option>
                                    <option value="Late">Late</option>
                                    <option value="On Leave">On Leave</option>
                                    <option value="WFH">WFH</option>
                                    <option value="Half Day">Half Day</option>
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className={`text-sm font-medium flex items-center gap-2 ${isTimeDisabled ? "text-gray-400" : "text-gray-700"}`}>
                                    <FaClock className="text-xs text-gray-400" /> Check-in
                                </label>
                                <input
                                    type="time"
                                    value={timeData.checkIn}
                                    disabled={isTimeDisabled}
                                    onChange={(e) => setTimeData((prev) => ({ ...prev, checkIn: e.target.value }))}
                                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all text-sm appearance-none ${isTimeDisabled ? "bg-gray-50 text-gray-400 cursor-not-allowed border-gray-200" : "bg-white border-gray-300"}`}
                                />
                            </div>
                            <div className="space-y-1">
                                <label className={`text-sm font-medium flex items-center gap-2 ${isTimeDisabled ? "text-gray-400" : "text-gray-700"}`}>
                                    <FaClock className="text-xs text-gray-400" /> Check-out
                                </label>
                                <input
                                    type="time"
                                    value={timeData.checkOut}
                                    disabled={isTimeDisabled}
                                    onChange={(e) => setTimeData((prev) => ({ ...prev, checkOut: e.target.value }))}
                                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all text-sm appearance-none ${isTimeDisabled ? "bg-gray-50 text-gray-400 cursor-not-allowed border-gray-200" : "bg-white border-gray-300"}`}
                                />
                            </div>
                        </div>

                        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800 flex items-start gap-2">
                            <FaInfoCircle className="mt-0.5 flex-shrink-0" />
                            <span>
                                Clicking <b>Review Changes</b> will compute the impact on leave balance, LOP, and payroll.
                                You will be asked to confirm the changes before they are saved.
                            </span>
                        </div>

                        <div className="flex justify-end gap-3 mt-8 pt-4 border-t">
                            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors border border-gray-300">
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className="px-4 py-2 text-sm font-medium text-white bg-primary hover:bg-primary-hover rounded-lg transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50"
                            >
                                {loading ? "Computing..." : <><FaSave /> Review Changes</>}
                            </button>
                        </div>
                    </form>
                ) : (
                    <ReviewView
                        preview={preview}
                        reason={formData.reason}
                        setReason={(v) => {
                            setFormData((p) => ({ ...p, reason: v }));
                            if (v) setErrors({});
                        }}
                        errors={errors}
                        applying={applying}
                        onBack={() => setView("edit")}
                        onConfirm={handleConfirm}
                    />
                )}
            </div>
        </div>
    );
}

function ReviewView({ preview, reason, setReason, errors, applying, onBack, onConfirm }) {
    if (!preview) return null;

    const fmtAmt = (n) => {
        const sign = n > 0 ? "+" : "";
        return `${sign}₹${Math.abs(n).toFixed(2)}`;
    };
    const fmtDays = (n) => {
        const sign = n > 0 ? "+" : "";
        return `${sign}${n.toFixed(1)}`;
    };

    const { attendance, leaveBalance, payroll, warnings = [] } = preview;
    const statusChanged = attendance.before.status !== attendance.after.status;
    const checkInChanged = attendance.before.checkIn !== attendance.after.checkIn;
    const checkOutChanged = attendance.before.checkOut !== attendance.after.checkOut;
    const balanceChanged = leaveBalance.delta.CL !== 0 || leaveBalance.delta.SL !== 0 || leaveBalance.delta.EL !== 0;
    const payrollChanged = payroll.lopDelta !== 0;

    const SeverityIcon = ({ severity }) => {
        if (severity === "high") return <FaExclamationTriangle className="text-red-500" />;
        if (severity === "medium") return <FaExclamationCircle className="text-amber-500" />;
        return <FaInfoCircle className="text-blue-500" />;
    };
    const severityClass = (severity) => {
        if (severity === "high") return "bg-red-50 border-red-200 text-red-800";
        if (severity === "medium") return "bg-amber-50 border-amber-200 text-amber-800";
        return "bg-blue-50 border-blue-200 text-blue-800";
    };

    return (
        <div className="p-6 space-y-5">
            {/* Warnings */}
            {warnings.length > 0 && (
                <div className="space-y-2">
                    {warnings.map((w, i) => (
                        <div key={i} className={`flex items-start gap-2 p-3 rounded-lg border text-sm ${severityClass(w.severity)}`}>
                            <SeverityIcon severity={w.severity} />
                            <span>{w.message}</span>
                        </div>
                    ))}
                </div>
            )}

            {/* Attendance change */}
            <section>
                <h3 className="text-xs uppercase font-bold text-gray-500 tracking-wider mb-2">Attendance change</h3>
                <div className="border rounded-lg overflow-hidden">
                    <Row label="Status" before={attendance.before.status} after={attendance.after.status} changed={statusChanged} />
                    <Row label="Check-in" before={attendance.before.checkIn} after={attendance.after.checkIn} changed={checkInChanged} />
                    <Row label="Check-out" before={attendance.before.checkOut} after={attendance.after.checkOut} changed={checkOutChanged} />
                </div>
            </section>

            {/* Leave balance impact */}
            <section>
                <h3 className="text-xs uppercase font-bold text-gray-500 tracking-wider mb-2">Leave balance impact</h3>
                {!balanceChanged ? (
                    <p className="text-sm text-gray-600 italic">No leave balance change.</p>
                ) : (
                    <div className="border rounded-lg overflow-hidden">
                        {leaveBalance.refund?.type && (
                            <div className="flex justify-between items-center px-4 py-2 bg-emerald-50 text-sm">
                                <span className="text-gray-700">Refund (previous auto-deduction)</span>
                                <span className="font-mono font-semibold text-emerald-700">+{leaveBalance.refund.amount} {leaveBalance.refund.type}</span>
                            </div>
                        )}
                        {leaveBalance.newDeduction?.type && (
                            <div className="flex justify-between items-center px-4 py-2 bg-amber-50 text-sm border-t">
                                <span className="text-gray-700">New deduction</span>
                                <span className="font-mono font-semibold text-amber-700">-{leaveBalance.newDeduction.amount} {leaveBalance.newDeduction.type}</span>
                            </div>
                        )}
                        <div className="grid grid-cols-3 gap-2 p-3 bg-gray-50 border-t text-xs">
                            <BalanceCell label="Casual" before={leaveBalance.currentBalances.CL} after={leaveBalance.resultingBalances.CL} />
                            <BalanceCell label="Sick" before={leaveBalance.currentBalances.SL} after={leaveBalance.resultingBalances.SL} />
                            <BalanceCell label="Earned" before={leaveBalance.currentBalances.EL} after={leaveBalance.resultingBalances.EL} />
                        </div>
                    </div>
                )}
            </section>

            {/* Payroll impact */}
            <section>
                <h3 className="text-xs uppercase font-bold text-gray-500 tracking-wider mb-2">Payroll impact</h3>
                {!payrollChanged ? (
                    <p className="text-sm text-gray-600 italic">No payroll change.</p>
                ) : (
                    <div className="border rounded-lg overflow-hidden">
                        <Row label="LOP days" before={(payroll.lopDelta < 0 ? 1 : 0).toString()} after={(payroll.lopDelta > 0 ? 1 : 0).toString()} changed={true} />
                        <div className="flex justify-between items-center px-4 py-2 border-t text-sm">
                            <span className="text-gray-700">LOP delta</span>
                            <span className={`font-mono font-semibold ${payroll.lopDelta > 0 ? "text-red-700" : "text-emerald-700"}`}>{fmtDays(payroll.lopDelta)} day(s)</span>
                        </div>
                        <div className="flex justify-between items-center px-4 py-2 border-t text-sm">
                            <span className="text-gray-700">Net salary impact</span>
                            <span className={`font-mono font-semibold ${payroll.impactAmount > 0 ? "text-emerald-700" : "text-red-700"}`}>{fmtAmt(payroll.impactAmount)}</span>
                        </div>
                        {payroll.locked && (
                            <div className="px-4 py-2 border-t bg-red-50 text-xs text-red-800">
                                Payroll for this month is finalised. A correction will be queued for next month's payslip.
                            </div>
                        )}
                    </div>
                )}
            </section>

            {/* Reason */}
            <section>
                <label className="text-sm font-medium text-gray-700 flex justify-between mb-1">
                    Reason for this edit <span className="text-red-500">*</span>
                    {errors.reason && (
                        <span className="text-xs text-red-500 flex items-center gap-1">
                            <FaExclamationCircle /> {errors.reason}
                        </span>
                    )}
                </label>
                <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Document why this manual correction is needed (audit log)..."
                    rows="3"
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all text-sm ${errors.reason ? "border-red-500" : "border-gray-300"}`}
                />
                <p className="text-[11px] text-gray-500 mt-1">This reason is stored in the audit log with your user ID, timestamp, and IP.</p>
            </section>

            <div className="flex justify-between gap-3 mt-8 pt-4 border-t">
                <button type="button" onClick={onBack} disabled={applying} className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors border border-gray-300 flex items-center gap-2">
                    <FaArrowLeft /> Back to Edit
                </button>
                <button
                    type="button"
                    onClick={onConfirm}
                    disabled={applying}
                    className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50"
                >
                    {applying ? "Applying..." : <><FaCheckCircle /> Confirm & Apply</>}
                </button>
            </div>
        </div>
    );
}

function Row({ label, before, after, changed }) {
    return (
        <div className={`grid grid-cols-[1fr_2fr_2fr] gap-2 px-4 py-2 text-sm border-b last:border-b-0 ${changed ? "bg-yellow-50" : "bg-white"}`}>
            <span className="text-gray-700 font-medium">{label}</span>
            <span className="text-gray-500 line-through truncate" title={String(before ?? "")}>{String(before ?? "--")}</span>
            <span className={`truncate font-semibold ${changed ? "text-gray-900" : "text-gray-500"}`} title={String(after ?? "")}>{String(after ?? "--")}</span>
        </div>
    );
}

function BalanceCell({ label, before, after }) {
    const changed = before !== after;
    return (
        <div className="text-center">
            <p className="text-[10px] uppercase text-gray-500 tracking-wider">{label}</p>
            <p className={`text-sm font-mono ${changed ? "font-semibold text-gray-900" : "text-gray-600"}`}>
                {before.toFixed(1)} → {after.toFixed(1)}
            </p>
        </div>
    );
}
