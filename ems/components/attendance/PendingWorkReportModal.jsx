"use client";

import { useState } from "react";
import { FaClipboardList, FaTimes, FaExclamationTriangle } from "react-icons/fa";

const WORK_STATUSES = ["On Time", "Delay", "Ongoing"];
const TASKS_MIN_LEN = 20;
const TASKS_MAX_LEN = 500;

const emptyForm = {
  tasksCompleted: "",
  tomorrowPlan: "",
  workStatus: "",
};

const emptyErrors = {
  tasksCompleted: "",
  tomorrowPlan: "",
  workStatus: "",
};

export default function PendingWorkReportModal({ open, loading, pendingDate, onSubmit, onCancel }) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState(emptyErrors);

  if (!open) return null;

  const validate = () => {
    const next = { ...emptyErrors };
    let valid = true;

    if (!form.tasksCompleted.trim() || form.tasksCompleted.trim().length < TASKS_MIN_LEN) {
      next.tasksCompleted = `Minimum ${TASKS_MIN_LEN} characters required.`;
      valid = false;
    }
    if (!form.tomorrowPlan.trim()) {
      next.tomorrowPlan = "Next Working Day's Plan is required.";
      valid = false;
    }
    if (!form.workStatus) {
      next.workStatus = "Please select a work status.";
      valid = false;
    }

    setErrors(next);
    return valid;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    await onSubmit({ ...form });
    setForm(emptyForm);
    setErrors(emptyErrors);
  };

  const handleCancelClick = () => {
    setForm(emptyForm);
    setErrors(emptyErrors);
    onCancel();
  };

  const charCount = form.tasksCompleted.length;
  const charCountColor =
    charCount < TASKS_MIN_LEN ? "text-red-500" : "text-slate-400";

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/60 backdrop-blur-sm">
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-100 overflow-hidden my-4">

          {/* Warning Banner */}
          <div className="bg-amber-50 border-b border-amber-100 px-6 py-4 flex items-start gap-3">
            <FaExclamationTriangle className="text-amber-500 mt-0.5 shrink-0" size={16} />
            <div>
              <h4 className="text-sm font-bold text-amber-900">Check-in Blocked</h4>
              <p className="text-xs text-amber-700 mt-0.5">
                Please submit last working day's report before check-in.
              </p>
            </div>
          </div>

          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/15 text-action">
                <FaClipboardList size={16} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Pending Work Report</h3>
                <p className="mt-0.5 text-sm text-slate-500">
                  Submit report for {pendingDate ? new Date(pendingDate).toLocaleDateString(undefined, { dateStyle: "long" }) : "last working day"}.
                </p>
              </div>
            </div>
            {!loading && (
              <button
                type="button"
                onClick={handleCancelClick}
                className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close"
              >
                <FaTimes size={14} />
              </button>
            )}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate>
            <div className="px-6 py-5 space-y-4">

              {/* Work Summary */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Work Summary for the Last Working Day <span className="text-red-500">*</span>
                </label>
                <textarea
                  name="tasksCompleted"
                  rows={4}
                  maxLength={TASKS_MAX_LEN}
                  value={form.tasksCompleted}
                  onChange={handleChange}
                  disabled={loading}
                  placeholder="Describe the tasks you completed on that day…"
                  className={`w-full rounded-xl border px-3 py-2 text-sm text-slate-800 placeholder-slate-400 resize-none transition focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:bg-slate-50 disabled:cursor-not-allowed ${errors.tasksCompleted ? "border-red-400" : "border-slate-200"
                    }`}
                />
                <div className="flex items-center justify-between mt-1">
                  {errors.tasksCompleted ? (
                    <p className="text-xs text-red-500">{errors.tasksCompleted}</p>
                  ) : (
                    <span />
                  )}
                  <span className={`text-xs ${charCountColor}`}>
                    {charCount} / {TASKS_MAX_LEN}
                  </span>
                </div>
              </div>

              {/* Next Working Day's Plan */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Next Working Day&apos;s Plan <span className="text-red-500">*</span>
                </label>
                <textarea
                  name="tomorrowPlan"
                  rows={3}
                  value={form.tomorrowPlan}
                  onChange={handleChange}
                  disabled={loading}
                  placeholder="What did you plan to work on next?"
                  className={`w-full rounded-xl border px-3 py-2 text-sm text-slate-800 placeholder-slate-400 resize-none transition focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:bg-slate-50 disabled:cursor-not-allowed ${errors.tomorrowPlan ? "border-red-400" : "border-slate-200"
                    }`}
                />
                {errors.tomorrowPlan && (
                  <p className="mt-1 text-xs text-red-500">{errors.tomorrowPlan}</p>
                )}
              </div>

              {/* Work Status */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Work Status <span className="text-red-500">*</span>
                </label>
                <select
                  name="workStatus"
                  value={form.workStatus}
                  onChange={handleChange}
                  disabled={loading}
                  className={`w-full rounded-xl border px-3 py-2 text-sm text-slate-800 transition focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:bg-slate-50 disabled:cursor-not-allowed ${errors.workStatus ? "border-red-400" : "border-slate-200"
                    }`}
                >
                  <option value="">Select status…</option>
                  {WORK_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                {errors.workStatus && (
                  <p className="mt-1 text-xs text-red-500">{errors.workStatus}</p>
                )}
              </div>
            </div>

            {/* Footer actions */}
            <div className="flex items-center justify-end gap-3 bg-slate-50 border-t border-slate-100 px-6 py-4">
              <button
                type="button"
                onClick={handleCancelClick}
                disabled={loading}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-action px-5 py-2 text-sm font-semibold text-white transition hover:bg-action-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-b-2 border-white" />
                ) : null}
                {loading ? "Submitting…" : "Submit Report"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
