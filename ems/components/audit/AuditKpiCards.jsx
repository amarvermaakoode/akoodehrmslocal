"use client";

const CARD_CONFIG = [
  { key: "criticalCount", label: "Critical",   color: "border-red-500    bg-red-50    text-red-700" },
  { key: "highCount",     label: "High",        color: "border-orange-500 bg-orange-50 text-orange-700" },
  { key: "totalCount",    label: "Open Total",  color: "border-blue-500   bg-blue-50   text-blue-700" },
];

export default function AuditKpiCards({ summary }) {
  if (!summary) return null;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
      {CARD_CONFIG.map(({ key, label, color }) => (
        <div key={key} className={`border-l-4 rounded-lg p-4 shadow-sm ${color}`}>
          <div className="text-3xl font-bold">{summary[key] ?? 0}</div>
          <div className="text-sm font-medium mt-1">{label} Unresolved</div>
        </div>
      ))}
    </div>
  );
}
