"use client";
import logger from "@/utils/logger";

import { useState, useEffect, use } from "react";
import axios from "@/utils/axios";
import {
    FaUser,
    FaCalendarAlt,
    FaCheckCircle,
    FaTimesCircle,
    FaClock,
    FaUmbrellaBeach,
    FaChevronLeft,
    FaChevronRight
} from "react-icons/fa";
import { useRouter } from "next/navigation";
import { getCalendarCellStyle, getStatusLabel, normalizeAttendanceStatus, resolveRecordStatus, debugAttendanceRecord, STATUS } from "@/utils/attendanceStatusStyles";
import { formatDateYYYYMMDD } from "@/utils/dateUtils";

export default function EmployeeAttendanceDetail({ params }) {
    const { id } = use(params);
    const router = useRouter();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [currentDate, setCurrentDate] = useState(new Date());

    const monthStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;

    const fetchAttendance = async () => {
        try {
            setLoading(true);
            const response = await axios.get(`/attendance/${id}`, {
                params: { month: monthStr },
                headers: {
                    Authorization: `Bearer ${localStorage.getItem("token")}`,
                },
            });
            if (response.data.success) {
                setData(response.data);
            }
        } catch (error) {
            logger.error("Error fetching detail attendance:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAttendance();
    }, [id, monthStr]);

    const changeMonth = (offset) => {
        const newDate = new Date(currentDate);
        newDate.setMonth(newDate.getMonth() + offset);
        setCurrentDate(newDate);
    };

    if (loading && !data) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
        );
    }

    if (!data) return <div className="p-10 text-center">Employee not found</div>;

    const { employee, attendance, holidays = [] } = data;

    const derived = data.summary || {};

    return (
        <div className="p-4 space-y-5 bg-gray-50/50 min-h-screen font-sans selection:bg-primary/10">
            {/* Back Button */}
            <button
                onClick={() => router.back()}
                className="flex items-center gap-1.5 text-gray-500 hover:text-primary transition-colors font-bold text-xs uppercase tracking-wider"
            >
                <FaChevronLeft size={10} /> Back to Overview
            </button>

            {/* 1️⃣ Employee Profile Section */}
            <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100 flex flex-col md:flex-row items-center gap-5">
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center text-primary text-xl font-bold">
                    {employee.name.charAt(0)}
                </div>
                <div className="flex-1 text-center md:text-left">
                    <h1 className="text-lg font-bold text-gray-900 leading-tight tracking-tight">{employee.name}</h1>
                    <div className="flex flex-wrap justify-center md:justify-start gap-2.5 mt-0.5">
                        <span className="text-xs text-gray-500 font-bold flex items-center gap-1.5 font-sans">
                            <FaUser className="text-gray-400 text-[10px]" /> {employee.employeeId}
                        </span>
                        <span className="text-xs text-gray-200">|</span>
                        <span className="text-xs text-gray-500 font-bold flex items-center gap-1.5 font-sans uppercase tracking-tight">
                            <FaCalendarAlt className="text-gray-400 text-[10px]" /> {employee.department}
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-3 bg-gray-50 p-2 rounded-lg border border-gray-100">
                    <button onClick={() => changeMonth(-1)} className="p-1.5 hover:bg-white hover:shadow-sm rounded transition-all text-gray-400 hover:text-gray-600">
                        <FaChevronLeft size={10} />
                    </button>
                    <span className="min-w-[120px] text-center font-bold text-gray-700 text-sm tracking-tight font-sans">
                        {currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
                    </span>
                    <button onClick={() => changeMonth(1)} className="p-1.5 hover:bg-white hover:shadow-sm rounded transition-all text-gray-400 hover:text-gray-600">
                        <FaChevronRight size={10} />
                    </button>
                </div>
            </div>

            {/* 2️⃣ Attendance Summary Cards */}
            <div className="space-y-6">
                {/* Section 1: Attendance Status */}
                <div>
                    <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-4">Attendance Status</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                        <ProfessionalCard
                            icon={<FaCheckCircle />}
                            title="Present"
                            value={derived.present}
                        />
                        <ProfessionalCard
                            icon={<FaTimesCircle />}
                            title="Absent"
                            value={derived.absent}
                        />
                        <ProfessionalCard
                            icon={<FaClock />}
                            title="Late"
                            value={derived.late}
                        />
                        <ProfessionalCard
                            icon={<FaUmbrellaBeach />}
                            title="On Leave"
                            value={derived.leave}
                        />
                        <ProfessionalCard
                            icon={<FaCalendarAlt />}
                            title="WFH"
                            value={derived.wfh}
                        />
                        <ProfessionalCard
                            icon={<FaTimesCircle />}
                            title="LOP Days"
                            value={derived.lopDays}
                        />
                    </div>
                </div>

                {/* Section 2: Leave & Performance Status */}
                <div>
                    <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-4">Leave & Performance Status</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Annual Leave Balance Card (Consolidated) */}
                        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between min-h-[160px]">
                            <div className="flex items-center justify-between mb-4">
                                <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-primary/10 text-primary">
                                    <FaUmbrellaBeach size={18} />
                                </div>
                                <span className="text-xs font-medium text-gray-500 bg-gray-100 px-3 py-1 rounded-full uppercase tracking-wider">
                                    Leave Balance
                                </span>
                            </div>
                            <div className="space-y-3">
                                <div className="flex items-baseline justify-between">
                                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Sick Leave (SL)</p>
                                    <p className="text-lg font-bold text-gray-900">
                                        {data?.leaveBalance?.sick?.remaining ?? 0} / {data?.leaveBalance?.sick?.total ?? 7}
                                    </p>
                                </div>
                                <div className="flex items-baseline justify-between">
                                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Casual Leave (CL)</p>
                                    <p className="text-lg font-bold text-gray-900">
                                        {data?.leaveBalance?.casual?.remaining ?? 0} / {data?.leaveBalance?.casual?.total ?? 0}
                                    </p>
                                </div>
                                <div className="flex items-baseline justify-between pt-2 border-t border-gray-50">
                                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Earned Leave (EL)</p>
                                    <p className="text-lg font-bold text-primary">
                                        {data?.leaveBalance?.earned?.remaining ?? 0} / {data?.leaveBalance?.earned?.total ?? 0}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Attendance Progress Card */}
                        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between min-h-[160px]">
                            <div className="flex items-center justify-between mb-4">
                                <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-primary/10 text-primary">
                                    <FaCalendarAlt size={18} />
                                </div>
                                <span className="text-xs font-medium text-gray-500 bg-gray-100 px-3 py-1 rounded-full uppercase tracking-wider">
                                    Monthly Attendance
                                </span>
                            </div>
                            <div>
                                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Attendance Progress</p>
                                <div className="flex items-baseline gap-2 mb-2">
                                    <p className="text-3xl font-bold text-gray-900">
                                        {derived.workedDays}
                                    </p>
                                    <span className="text-sm font-medium text-gray-400">/ {derived.monthTotalWorkingDays} Days</span>
                                </div>
                                <div className="w-full bg-gray-100 h-1.5 rounded-full overflow-hidden">
                                    <div
                                        className="bg-primary h-full transition-all duration-500"
                                        style={{ width: `${Math.min(100, (derived.workedDays / (derived.monthTotalWorkingDays || 1)) * 100)}%` }}
                                    ></div>
                                </div>
                                <p className="text-[10px] text-gray-400 mt-2 font-medium uppercase tracking-tight">
                                    Includes Present, WFH, and Paid Leaves
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* 3️⃣ Monthly Attendance Calendar */}
            <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-100">
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-base font-bold text-gray-900 uppercase tracking-widest">Monthly Performance</h2>
                    <div className="flex flex-wrap gap-3">
                        <LegendItem dotColor="bg-emerald-500" label="Present" />
                        <LegendItem dotColor="bg-amber-500" label="Late" />
                        <LegendItem dotColor="bg-secondary" label="Leave" />
                        <LegendItem dotColor="bg-red-500" label="Absent / LOP" />
                        <LegendItem dotColor="bg-sky-500" label="WFH" />
                        <LegendItem dotColor="bg-indigo-500" label="Half Day" />
                        <LegendItem dotColor="bg-purple-500" label="Holiday" />
                        <LegendItem dotColor="bg-slate-400" label="Week Off" />
                    </div>
                </div>

                <AttendanceCalendar month={currentDate} attendance={attendance} holidays={holidays} />

                <div className="mt-8 pt-4 border-t border-gray-50 text-right">
                    <p className="text-[10px] font-bold text-gray-300 uppercase tracking-[0.2em]">
                        Enterprise Attendance System
                    </p>
                </div>
            </div>
        </div>
    );
}

function ProfessionalCard({ icon, title, value }) {
    return (
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between min-h-[110px]">
            <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-primary/10 text-primary">
                    {icon}
                </div>
            </div>
            <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">{title}</p>
                <p className="text-2xl font-semibold text-gray-900">{value}</p>
            </div>
        </div>
    );
}

// ContinuousWorkingDaysProfessionalCard removed in favor of direct progress card

function LegendItem({ dotColor, label }) {
    return (
        <div className="flex items-center gap-1.5">
            <div className={`w-1.5 h-1.5 ${dotColor} rounded-full`}></div>
            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">{label}</span>
        </div>
    );
}

function AttendanceCalendar({ month, attendance }) {
    const firstDayOfMonth = new Date(month.getFullYear(), month.getMonth(), 1).getDay();

    const calendarDays = [];
    for (let i = 0; i < firstDayOfMonth; i++) {
        calendarDays.push(null);
    }
    
    if (attendance && Array.isArray(attendance)) {
        calendarDays.push(...attendance);
    }

    const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    return (
        <div className="grid grid-cols-7 gap-2">
            {weekDays.map(day => (
                <div key={day} className="text-center text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em] pb-3">
                    {day}
                </div>
            ))}
            {calendarDays.map((dayObj, idx) => {
                if (!dayObj) {
                    return <div key={idx} className="invisible" />;
                }

                const { date, finalStatus, label, checkIn, checkOut } = dayObj;
                const dayNum = parseInt(date.split("-")[2]);
                const isToday = new Date().toDateString() === new Date(month.getFullYear(), month.getMonth(), dayNum).toDateString();

                const cell = getCalendarCellStyle(finalStatus);

                if (finalStatus === "BEFORE_JOINING") {
                    return (
                        <div key={idx} className={`relative h-16 rounded-lg flex flex-col items-center justify-center gap-0.5 border bg-gray-50 border-gray-100 cursor-default ${isToday ? 'ring-2 ring-primary ring-offset-1' : ''}`}>
                            <span className="text-[12px] font-bold text-gray-200 leading-none">{dayNum}</span>
                        </div>
                    );
                }

                return (
                    <div
                        key={idx}
                        title={checkIn && checkIn !== "--" ? `${checkIn} – ${checkOut || "--"}` : undefined}
                        className={`relative h-16 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-all border cursor-default
                            ${cell.bg} border-gray-200/50
                            ${isToday ? 'ring-2 ring-primary ring-offset-1' : ''}
                        `}
                    >
                        <span className={`text-[12px] font-bold ${cell.text} leading-none`}>{dayNum}</span>
                        {label && (
                            <span className={`text-[8px] font-semibold leading-none px-1 text-center ${cell.text} opacity-80 truncate max-w-full`}>
                                {label}
                            </span>
                        )}
                        {checkIn && checkIn !== "--" && (
                            <span className="text-[7px] text-gray-400 font-medium leading-none mt-0.5 font-sans">
                                {checkIn}
                            </span>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
