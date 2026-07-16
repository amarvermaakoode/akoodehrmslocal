"use client";

import { useState } from "react";
import { FaClipboardList, FaTimes } from "react-icons/fa";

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

/**
 * Modal shown during employee checkout.
 * Employee must submit a work report before checkout is allowed.
 *
 * Props:
 *   open      — Boolean
 *   loading   — Boolean (submission in progress)
 *   onSubmit  — async (formData) => void
 *   onCancel  — () => void  (warns that checkout will be blocked)
 */
export default function CheckoutWorkSummaryModal({ open, loading, onSubmit, onCancel }) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState(emptyErrors);
  const [showCancelWarning, setShowCancelWarning] = useState(false);

  if (!open) return null;

  const validate = () => {
    const next = { ...emptyErrors };
    let valid = true;

    if (!form.tasksCompleted.trim() || form.tasksCompleted.trim().length < TASKS_MIN_LEN) {
      next.tasksCompleted = `Minimum ${TASKS_MIN_LEN} characters required.`;
      valid = false;
    }
    if (!form.tomorrowPlan.trim()) {
      next.tomorrowPlan = "Tomorrow's Plan is required.";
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
    setShowCancelWarning(true);
  };

  const confirmCancel = () => {
    setShowCancelWarning(false);
    setForm(emptyForm);
    setErrors(emptyErrors);
    onCancel();
  };

  const charCount = form.tasksCompleted.length;
  const charCountColor =
    charCount < TASKS_MIN_LEN ? "text-red-500" : "text-slate-400";

  return (
    // Outer overlay: overflow-y-auto + min-h-full inner wrapper = correct iOS Safari scroll behaviour
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/60 backdrop-blur-sm">
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-100 overflow-hidden my-4">

          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/15 text-action">
                <FaClipboardList size={16} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Daily Work Report</h3>
                <p className="mt-0.5 text-sm text-slate-500">
                  Submit your work summary to complete check-out.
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

              {/* Today's Work Summary */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Today&apos;s Work Summary <span className="text-red-500">*</span>
                </label>
                <textarea
                  name="tasksCompleted"
                  rows={4}
                  maxLength={TASKS_MAX_LEN}
                  value={form.tasksCompleted}
                  onChange={handleChange}
                  disabled={loading}
                  placeholder="Describe the tasks you completed today. If no work was assigned, briefly highlight the time you invested in learning new technologies, developing new skills, or enhancing your professional growth..."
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

              {/* Tomorrow's Plan */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Tomorrow&apos;s Plan <span className="text-red-500">*</span>
                </label>
                <textarea
                  name="tomorrowPlan"
                  rows={3}
                  value={form.tomorrowPlan}
                  onChange={handleChange}
                  disabled={loading}
                  placeholder="What do you plan to work on tomorrow?, If not, share any new skills, technologies, or learning goals you are working on..."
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
                {loading ? "Submitting…" : "Submit & Check Out"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Cancel Warning Dialog */}
      {showCancelWarning && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="px-6 py-5">
              <h4 className="text-base font-bold text-slate-900 mb-2">Cancel check-out?</h4>
              <p className="text-sm text-slate-500">
                Your work report has not been submitted. You{" "}
                <span className="font-semibold text-amber-600">cannot check out</span> without submitting
                a report. Your attendance session remains active.
              </p>
            </div>
            <div className="flex border-t border-slate-100 divide-x divide-slate-100">
              <button
                onClick={() => setShowCancelWarning(false)}
                className="flex-1 px-4 py-3.5 text-sm font-bold text-slate-600 hover:bg-slate-50 transition-colors"
              >
                Go Back
              </button>
              <button
                onClick={confirmCancel}
                className="flex-1 px-4 py-3.5 text-sm font-bold text-red-600 hover:bg-red-50 transition-colors"
              >
                Cancel Anyway
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
