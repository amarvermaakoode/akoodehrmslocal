"use client";
import logger from '@/utils/logger';

import { useState, useEffect } from "react";
import axios from "@/utils/axios";
import { useAuth } from "@/context/AuthContext";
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
import { formatDateIST, formatDateYYYYMM, formatDateYYYYMMDD } from "@/utils/dateUtils";
import { getCalendarCellStyle, getStatusLabel, normalizeAttendanceStatus, resolveRecordStatus, debugAttendanceRecord, STATUS } from "@/utils/attendanceStatusStyles";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

dayjs.extend(utc);
dayjs.extend(timezone);

export default function IndividualAttendanceView({ employeeId = null, title = "My Attendance" }) {
    const { user, loading: authLoading } = useAuth() || {};
    const [employee, setEmployee] = useState(null);
    const [attendanceData, setAttendanceData] = useState(null);
    const [summaryData, setSummaryData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [currentDate, setCurrentDate] = useState(new Date());

    const monthStr = formatDateYYYYMM(currentDate); // YYYY-MM

    useEffect(() => {
        const fetchData = async () => {
            if (!user) return;

            try {
                setLoading(true);
                const token = localStorage.getItem("token");
                const headers = { Authorization: `Bearer ${token}` };

                let targetEmployeeId = employeeId;

                // 1. If no employeeId provided, fetch employee record for the logged-in userId
                if (!targetEmployeeId) {
                    const userId = user._id || user.id;
                    const empRes = await axios.get(`/employee/user/${userId}`, { headers });
                    if (empRes.data.success) {
                        targetEmployeeId = empRes.data.employee._id;
                        setEmployee(empRes.data.employee);
                    }
                } else {
                    // Fetch specific employee details
                    const empRes = await axios.get(`/employee/${targetEmployeeId}`, { headers });
                    if (empRes.data.success) {
                        setEmployee(empRes.data.employee);
                    }
                }

                if (targetEmployeeId) {
                    // Fetch attendance data — the response already contains a pre-built
                    // summary from getStandardizedAttendanceSummary, so a second call to
                    // /attendance/summary/:id is unnecessary and has been removed.
                    const attRes = await axios.get(`/attendance/${targetEmployeeId}`, {
                        params: { month: monthStr },
                        headers,
                    });

                    if (attRes.data.success) {
                        setAttendanceData(attRes.data);
                        // Use the summary already embedded in the attendance response
                        setSummaryData(attRes.data.summary);
                    }
                }
            } catch (error) {
                // Ignore 404 errors as some admins may not have an employee profile
                if (error.response?.status !== 404) {
                    logger.error("Error fetching attendance data:", error);
                }
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [user, monthStr, employeeId, currentDate]);

    const changeMonth = (offset) => {
        const newDate = new Date(currentDate);
        newDate.setMonth(newDate.getMonth() + offset);
        setCurrentDate(newDate);
    };

    if (authLoading || (loading && !attendanceData)) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
        );
    }

    if (!employee) return <div className="p-10 text-center text-gray-500">Employee profile not found</div>;
    if (!attendanceData) return <div className="p-10 text-center text-gray-500">No attendance data available</div>;

    const { attendance, holidays = [] } = attendanceData;
    const summary = summaryData || attendanceData.summary;

    return (
        <div className="p-4 space-y-5">
            <h1 className="text-xl font-bold text-gray-800 tracking-tight">{title}</h1>

            {/* Employee Header */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col md:flex-row items-center gap-5">
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center text-primary text-xl font-bold">
                    {employee.name?.charAt(0)}
                </div>
                <div className="flex-1 text-center md:text-left">
                    <h2 className="text-lg font-bold text-gray-900 leading-tight">{employee.name}</h2>
                    <div className="flex flex-wrap justify-center md:justify-start gap-2.5 mt-0.5">
                        <span className="text-xs text-gray-500 font-medium flex items-center gap-1.5">
                            <FaUser className="text-gray-400 text-[10px]" /> {employee.employeeId}
                        </span>
                        <span className="text-xs text-gray-300">|</span>
                        <span className="text-xs text-gray-500 font-medium flex items-center gap-1.5">
                            <FaCalendarAlt className="text-gray-400 text-[10px]" /> {employee.department?.dep_name || "N/A"}
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-3 bg-gray-50 p-2 rounded-lg border border-gray-100">
                    <button onClick={() => changeMonth(-1)} className="p-1.5 hover:bg-white hover:shadow-sm rounded transition-all text-gray-400 hover:text-gray-600">
                        <FaChevronLeft size={10} />
                    </button>
                    <span className="min-w-[120px] text-center font-bold text-gray-700 text-sm tracking-tight">
                        {currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
                    </span>
                    <button onClick={() => changeMonth(1)} className="p-1.5 hover:bg-white hover:shadow-sm rounded transition-all text-gray-400 hover:text-gray-600">
                        <FaChevronRight size={10} />
                    </button>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <ProfessionalCard icon={<FaCheckCircle />} title="Present Days" value={summary.present ?? 0} subtitle={`Includes ${summary.wfh ?? 0} WFH Day`} />
                <ProfessionalCard icon={<FaTimesCircle />} title="Absent" value={summary.absent ?? 0} />
                <ProfessionalCard icon={<FaClock />} title="WFH" value={summary.wfh ?? 0} />
                <ProfessionalCard icon={<FaUmbrellaBeach />} title="Leave" value={summary.leave ?? 0} />
                <ProfessionalCard icon={<FaClock />} title="Late Marks" value={summary.late ?? 0} subtitle="Subset of present days" />
            </div>

            {/* Calendar */}
            <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100">
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-base font-bold text-gray-900 uppercase tracking-widest">Monthly Performance</h2>
                    <div className="flex flex-wrap gap-3">
                        <LegendItem dotColor="bg-emerald-500" label="Present" />
                        <LegendItem dotColor="bg-amber-500" label="Late" />
                        <LegendItem dotColor="bg-secondary" label="Leave" />
                        <LegendItem dotColor="bg-red-500" label="Absent / LOP" />
                        <LegendItem dotColor="bg-sky-500" label="WFH" />
                        <LegendItem dotColor="bg-accent" label="Half Day" />
                        <LegendItem dotColor="bg-purple-500" label="Holiday" />
                        <LegendItem dotColor="bg-slate-400" label="Week Off" />
                    </div>
                </div>
                <AttendanceCalendar month={currentDate} attendance={attendance} holidays={holidays} />
            </div>
        </div>
    );
}

function ProfessionalCard({ icon, title, value, subtitle = "" }) {
    return (
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between min-h-[110px]">
            <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-primary/10 text-primary mb-3">
                {icon}
            </div>
            <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">{title}</p>
                <p className="text-2xl font-semibold text-gray-900">{value}</p>
                {subtitle ? <p className="text-[11px] text-gray-400 mt-1">{subtitle}</p> : null}
            </div>
        </div>
    );
}

function LegendItem({ dotColor, label }) {
    return (
        <div className="flex items-center gap-1.5">
            <div className={`w-2 h-2 ${dotColor} rounded-full`}></div>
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
    
    // Push the daily objects from the backend attendance array
    if (attendance && Array.isArray(attendance)) {
        calendarDays.push(...attendance);
    }

    const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    return (
        <div className="grid grid-cols-7 gap-2">
            {weekDays.map(day => (
                <div key={day} className="text-center text-[10px] font-bold text-gray-400 uppercase tracking-wider pb-3">{day}</div>
            ))}
            {calendarDays.map((dayObj, idx) => {
                if (!dayObj) {
                    return <div key={idx} className="invisible" />;
                }

                const { date, finalStatus, label, checkIn, checkOut, leaveType, workingHours } = dayObj;
                const dayNum = parseInt(date.split("-")[2]);
                const isToday = new Date().toDateString() === new Date(month.getFullYear(), month.getMonth(), dayNum).toDateString();

                const cell = getCalendarCellStyle(finalStatus);
                const style = { bg: cell.bg, text: cell.text, indicator: cell.dot };

                if (finalStatus === "BEFORE_JOINING") {
                    return (
                        <div key={idx} className={`relative h-14 rounded-lg flex flex-col items-center justify-center border bg-gray-50 border-gray-100 ${isToday ? 'ring-2 ring-primary ring-offset-1' : ''}`}>
                            <span className="text-[13px] font-bold text-gray-200">{dayNum}</span>
                        </div>
                    );
                }

                return (
                    <div 
                        key={idx} 
                        className={`relative h-14 rounded-lg flex flex-col items-center justify-center border transition-all ${style.bg} border-gray-200/50 hover:border-primary/20 ${isToday ? 'ring-2 ring-primary ring-offset-1' : ''}`}
                    >
                        <span className={`text-[13px] font-bold ${style.text}`}>{dayNum}</span>
                        {label && (
                            <span className={`text-[8px] font-semibold leading-none px-1 text-center ${style.text} opacity-80 truncate max-w-full`}>
                                {label}
                            </span>
                        )}
                        {checkIn && checkIn !== "--" && (
                            <span className="text-[7px] text-gray-400 font-medium leading-none mt-0.5">
                                {checkIn}
                            </span>
                        )}
                        
                        {/* Hover Tooltip Details */}
                        <div className="absolute inset-0 flex flex-col items-center justify-center opacity-0 hover:opacity-100 transition-opacity bg-white/95 rounded-lg cursor-help z-10 shadow-sm p-1 text-center">
                            <span className={`text-[8px] font-bold uppercase ${style.text}`}>
                                {label || "—"}
                            </span>
                            {checkIn && checkIn !== "--" && (
                                <span className="text-[9px] text-gray-600 font-bold mt-0.5 font-sans">
                                    {checkIn} - {checkOut || "--"}
                                </span>
                            )}
                            {workingHours && workingHours !== "--" && (
                                <span className="text-[8px] text-gray-400 mt-0.5 font-sans">
                                    {workingHours}
                                </span>
                            )}
                            {leaveType && (
                                <span className="text-[8px] text-blue-500 font-bold mt-0.5 font-sans">
                                    {leaveType}
                                </span>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}


