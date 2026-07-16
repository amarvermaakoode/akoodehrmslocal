"use client";

import { FaTimes, FaWifi } from "react-icons/fa";

export default function OfficeNetworkConfirmModal({
  open,
  loading = false,
  onCancel,
  onConfirm,
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-600">
              <FaWifi size={16} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Office Network Not Detected</h3>
              <p className="mt-1 text-sm text-slate-500">
                You are not connected to the office network. Do you still want to proceed with check-in?
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={loading ? undefined : onCancel}
            className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close"
          >
            <FaTimes size={14} />
          </button>
        </div>

        <div className="px-6 py-4">
          <div className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Check-in will continue with the existing attendance flow if you choose to proceed.
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 bg-slate-50 px-6 py-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? <span className="h-4 w-4 animate-spin rounded-full border-b-2 border-white" /> : null}
            Proceed
          </button>
        </div>
      </div>
    </div>
  );
}
