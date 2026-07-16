"use client";

import {
    FaEdit,
    FaCheckCircle,
    FaTimesCircle,
    FaClock,
    FaUmbrellaBeach,
    FaHistory,
    FaBuilding,
    FaGlobe,
} from "react-icons/fa";
import { getStatusBadgeClasses, getStatusLabel, normalizeAttendanceStatus, STATUS } from "@/utils/attendanceStatusStyles";
import { useState, memo } from "react";
import dynamic from "next/dynamic";

const LateReasonModal = dynamic(() => import("./LateReasonModal"), { ssr: false });

const AttendanceRow = memo(function AttendanceRow({
    emp,
    isMonthlyView,
    isEmployee,
    historyBasePath,
    onRowClick,
    onEdit,
    setSelectedLateRecord,
    setModalMode,
    getStatusBadge
}) {
    return (
        <tr
            onClick={(e) => {
                // Don't trigger row click if a button or icon was clicked
                if (e.target.closest('button') || e.target.closest('svg')) return;
                if (onRowClick) onRowClick(emp);
                else window.location.href = `${historyBasePath}/${emp.id}`;
            }}
            className={`hover:bg-primary/5 transition-colors group ${onRowClick || historyBasePath ? "cursor-pointer" : ""}`}
        >
            <td className="p-4">
                <div className="flex flex-col">
                    <span className="font-semibold text-gray-900 flex items-center gap-2">
                        {emp.name}
                        {emp.isEdited && (
                            <span
                                title="Manually Edited"
                                className="bg-primary/10 text-primary p-0.5 rounded-full text-[10px] cursor-help"
                            >
                                <FaHistory />
                            </span>
                        )}
                    </span>
                    <span className="text-xs text-gray-400 font-semibold tracking-tight font-sans">
                        {emp.employeeIdDisplay} {!isMonthlyView && `• ${emp.date}`}
                    </span>
                </div>
            </td>
            <td className="p-4">
                <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded text-[11px] font-bold font-sans">
                    {emp.department}
                </span>
            </td>
            {!isMonthlyView ? (
                <>
                    <td className="p-4">
                        <div className="flex flex-col">
                            <span className="text-gray-700 font-bold font-sans tracking-tight">
                                {["On Leave", "LEAVE"].includes(emp.status) ? "--" : emp.checkIn}
                            </span>
                            <span className="text-[10px] text-gray-400 font-bold font-sans tracking-tight">
                                Out: {["On Leave", "LEAVE"].includes(emp.status) ? "--" : emp.checkOut}
                            </span>
                        </div>
                    </td>
                    <td className="p-4">
                        <span className="font-bold text-gray-700 bg-gray-50 px-2.5 py-1 rounded border border-gray-100 text-xs tracking-tight">
                            {["On Leave", "LEAVE"].includes(emp.status) ? "--" : emp.hours}
                        </span>
                    </td>
                    <td className="p-4">
                        {emp.locationType === "Office" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
                                <FaBuilding className="text-[9px]" /> Office
                            </span>
                        ) : emp.locationType === "Outside" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-100">
                                <FaGlobe className="text-[9px]" /> Outside
                            </span>
                        ) : (
                            <span className="text-gray-400 text-xs">—</span>
                        )}
                    </td>
                    <td className="p-4">
                        <div className="flex flex-col items-start gap-1">
                            {getStatusBadge(emp.status, emp.isPaid)}
                            {normalizeAttendanceStatus(emp.resolvedStatus || emp.status) === STATUS.LATE && (
                                <>
                                    {(emp.lateReason || isEmployee) && (
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setSelectedLateRecord(emp);
                                                setModalMode(emp.lateReason ? "view" : "edit");
                                            }}
                                            className={`text-[10px] font-bold px-2 py-0.5 rounded transition-all mt-1 ${
                                                !emp.lateReason && isEmployee
                                                    ? "bg-accent/10 text-action border border-accent/25 hover:bg-action hover:text-white"
                                                    : "text-gray-400 border border-gray-100 hover:bg-gray-50 hover:text-gray-600"
                                            }`}
                                        >
                                            {!emp.lateReason && isEmployee ? "Add Reason" : "Reason"}
                                        </button>
                                    )}
                                </>
                            )}
                        </div>
                    </td>
                </>
            ) : (
                <>
                    <td className="p-4 text-center font-bold text-gray-700">{emp.present || 0}</td>
                    <td className="p-4 text-center font-bold text-rose-600">{emp.absent || 0}</td>
                    <td className="p-4 text-center font-bold text-amber-600">{emp.late || 0}</td>
                    <td className="p-4 text-center font-bold text-action">{emp.wfh || 0}</td>
                    <td className="p-4 text-center font-bold text-secondary">{emp.leave || 0}</td>
                </>
            )}
            <td className="p-4 text-right">
                <div className="flex justify-end gap-2">
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            window.location.href = `${historyBasePath}/${emp.id}`;
                        }}
                        className="p-2 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all"
                        title="View Attendance History"
                    >
                        <FaHistory size={16} />
                    </button>
                    {!isMonthlyView && (
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onEdit(emp);
                            }}
                            className="p-2 text-gray-400 hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                            title="Edit Attendance"
                        >
                            <FaEdit size={16} />
                        </button>
                    )}
                </div>
            </td>
        </tr>
    );
});

export default function AttendanceTable({
    data = [],
    onEdit = () => { },
    onRowClick = null,
    historyBasePath = "/hr-dashboard/attendance",
    isMonthlyView = false,
    userRole = "HR",
    onReasonUpdate = () => { },
}) {
    const [selectedLateRecord, setSelectedLateRecord] = useState(null);
    const [modalMode, setModalMode] = useState("view");

    const isEmployee = userRole?.toUpperCase() === "EMPLOYEE";
    const isAdminHROrManager = ["ADMIN", "HR", "MANAGER", "SUPERADMIN"].includes(userRole?.toUpperCase());

    const filteredData = Array.isArray(data) ? data : [];

    const getStatusBadge = (status, isPaid = true) => {
        const token = normalizeAttendanceStatus(status);
        const classes = getStatusBadgeClasses(status);

        const icon = (() => {
            if (token === STATUS.PRESENT) return <FaCheckCircle className="text-[10px]" />;
            if (token === STATUS.LATE)    return <FaClock className="text-[10px]" />;
            if (token === STATUS.WFH)     return <FaBuilding className="text-[10px]" />;
            if (token === STATUS.HALF_DAY) return <FaClock className="text-[10px]" />;
            if (token === STATUS.HOLIDAY)  return <FaCheckCircle className="text-[10px]" />;
            if (token === STATUS.APPROVED_LEAVE || token === STATUS.LEAVE || token === STATUS.AUTO_ADJUSTED)
                return <FaUmbrellaBeach className="text-[10px]" />;
            if (token === STATUS.ABSENT || token === STATUS.LOP || token === STATUS.WEEKEND_OFF)
                return <FaTimesCircle className="text-[10px]" />;
            return null;
        })();

        const label = (() => {
            if (token === STATUS.ABSENT) return isPaid ? "Absent (Paid)" : "Absent";
            return getStatusLabel(status);
        })();

        return (
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${classes}`}>
                {icon} {label}
            </span>
        );
    };

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                    <thead className="bg-gray-50 border-b border-gray-100 uppercase tracking-wider text-[11px] font-bold text-gray-500">
                        <tr>
                            <th className="p-4">Employee Details</th>
                            <th className="p-4">Department</th>
                            {!isMonthlyView ? (
                                <>
                                    <th className="p-4">Check-in / Out</th>
                                    <th className="p-4">Working Hours</th>
                                    <th className="p-4">Location</th>
                                    <th className="p-4">Status</th>
                                </>
                            ) : (
                                <>
                                    <th className="p-4 text-center">Present</th>
                                    <th className="p-4 text-center">Absent</th>
                                    <th className="p-4 text-center">Late</th>
                                    <th className="p-4 text-center">WFH</th>
                                    <th className="p-4 text-center">Leave</th>
                                </>
                            )}
                            <th className="p-4 text-right">Actions</th>
                        </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-50">
                        {filteredData.length > 0 ? (
                            filteredData.map((emp) => (
                                <AttendanceRow
                                    key={emp.rowKey || emp.id || `${emp.employeeIdDisplay}-${emp.date || 'monthly'}`}
                                    emp={emp}
                                    isMonthlyView={isMonthlyView}
                                    isEmployee={isEmployee}
                                    historyBasePath={historyBasePath}
                                    onRowClick={onRowClick}
                                    onEdit={onEdit}
                                    setSelectedLateRecord={setSelectedLateRecord}
                                    setModalMode={setModalMode}
                                    getStatusBadge={getStatusBadge}
                                />
                            ))
                        ) : (
                            <tr>
                                <td colSpan={isMonthlyView ? 8 : 7} className="p-16 text-center text-gray-400">
                                    <div className="flex flex-col items-center gap-3">
                                        <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center text-xl">
                                            🏜️
                                        </div>
                                        <p className="font-medium text-sm">No attendance records found</p>
                                    </div>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {selectedLateRecord && (
                <LateReasonModal
                    isOpen={!!selectedLateRecord}
                    onClose={() => setSelectedLateRecord(null)}
                    attendanceId={selectedLateRecord._id || selectedLateRecord.id}
                    initialReason={selectedLateRecord.lateReason}
                    mode={modalMode}
                    isEmployee={isEmployee}
                    onSaveSuccess={(newReason) => {
                        onReasonUpdate(selectedLateRecord._id || selectedLateRecord.id, newReason);
                    }}
                />
            )}
        </div>
    );
}
