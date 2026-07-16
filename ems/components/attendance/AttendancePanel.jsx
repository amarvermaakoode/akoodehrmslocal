"use client";

import { useState, useEffect, useCallback } from "react";
import {
    FaSignInAlt,
    FaSignOutAlt,
    FaCalendarAlt,
    FaClock,
    FaBuilding,
    FaGlobe,
    FaChevronLeft,
    FaChevronRight,
} from "react-icons/fa";
import dynamic from "next/dynamic";

const LateReasonModal = dynamic(() => import("./LateReasonModal"), { ssr: false });
import axios from "@/utils/axios";
import { useAttendance } from "@/context/AttendanceContext";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { formatDateIST, formatDateYYYYMMDD, formatTimeIST } from "@/utils/dateUtils";
import { getStatusBadgeClasses, getStatusLabel, normalizeAttendanceStatus, resolveRecordStatus, STATUS } from "@/utils/attendanceStatusStyles";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

dayjs.extend(utc);
dayjs.extend(timezone);

// --- Constants ---
const AUTO_CHECKOUT_TIME = "07:30 PM";

export default function AttendancePanel({ employeeId = null }) {
    const {
        attendance: globalAttendance,
        checkIn: globalCheckIn,
        checkOut: globalCheckOut,
        error: globalError,
        success: globalSuccess,
        isLoading: globalLoading,
        fetchAttendance,
        getTodayStr,
    } = useAttendance();
    const { user } = useAuth();
    const router = useRouter();

    // Local override for specific employee (HR View)
    const [localAttendance, setLocalAttendance] = useState(null);
    const [isLocalLoading, setIsLocalLoading] = useState(false);
    const [localError, setLocalError] = useState(null);
    const [selectedDate, setSelectedDate] = useState(getTodayStr());
    const [selectedLateRecord, setSelectedLateRecord] = useState(null);
    const [modalMode, setModalMode] = useState("view");
    const [currentUserEmployeeId, setCurrentUserEmployeeId] = useState(null);
    const [isForced, setIsForced] = useState(false);

    // Derived State
    const currentAttendance = employeeId ? localAttendance : globalAttendance;
    const isLoading = employeeId ? isLocalLoading : globalLoading;
    const currentError = employeeId ? localError : globalError;
    const currentSuccess = employeeId ? null : globalSuccess;

    const todayStr = getTodayStr();
    const isToday = selectedDate === todayStr;

    // 🚀 Auto-trigger Late Reason Modal
    useEffect(() => {
        const isLateWithoutReason = normalizeAttendanceStatus(resolveRecordStatus(currentAttendance) || currentAttendance?.status) === STATUS.LATE && !currentAttendance?.lateReason;
        const isSelfToday = !employeeId && isToday;

        if (isLateWithoutReason && isSelfToday && !isLoading) {
            setSelectedLateRecord(currentAttendance);
            setModalMode("edit");
            setIsForced(true);
        }
    }, [currentAttendance, isLoading, isToday, employeeId]);

    // Fetch current user's employee ID for ownership check
    useEffect(() => {
        const fetchId = async () => {
            if (!user?.id) return;
            try {
                const res = await axios.get(`/employee/user/${user.id}`);
                if (res.data.success) setCurrentUserEmployeeId(res.data.employee._id);
            } catch (err) { /* silent */ }
        };
        fetchId();
    }, [user]);

    // Fetch local data for specific employee
    const fetchLocalAttendance = useCallback(async () => {
        if (!employeeId) return;
        setIsLocalLoading(true);
        setLocalError(null);
        try {
            const res = await axios.get("/attendance/today", {
                params: { date: selectedDate, employeeId },
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
            });
            if (res.data.success) {
                setLocalAttendance(res.data.attendance);
            } else {
                setLocalAttendance(null);
            }
        } catch (err) {
            setLocalError(err.response?.data?.message || "Failed to fetch record");
            setLocalAttendance(null);
        } finally {
            setIsLocalLoading(false);
        }
    }, [employeeId, selectedDate]);

    useEffect(() => {
        if (employeeId) {
            fetchLocalAttendance();
        } else {
            fetchAttendance(selectedDate);
        }
    }, [employeeId, selectedDate, fetchLocalAttendance, fetchAttendance]);

    // Handle date changes
    const handleDateChange = (e) => setSelectedDate(e.target.value);

    const handlePrevDay = () => {
        const currentDate = new Date(selectedDate);
        currentDate.setDate(currentDate.getDate() - 1);
        setSelectedDate(formatDateYYYYMMDD(currentDate));
    };

    const handleNextDay = () => {
        const currentDate = new Date(selectedDate);
        currentDate.setDate(currentDate.getDate() + 1);
        setSelectedDate(formatDateYYYYMMDD(currentDate));
    };

    const handleViewAttendance = () => {
        const role = user?.role?.toUpperCase();
        const query = employeeId ? `?employeeId=${employeeId}` : "";
        
        if (role === "EMPLOYEE") {
            router.push(`/employee-dashboard/attendance${query}`);
        } else if (role === "MANAGER" || role === "MANAGER-DASHBOARD") {
            router.push(`/manager-dashboard/attendance${query}`);
        } else if (role === "HR" || role === "ADMIN") {
            router.push(`/hr-dashboard/attendance${query}`);
        } else if (role === "SUPER_ADMIN") {
            router.push(`/super-admin-dashboard/attendance${query}`);
        }
    };

    // Logic: Determine stage
    const getStage = () => {
        if (!currentAttendance) return 1;
        
        const status = currentAttendance.status;
        if (["Holiday", "HOLIDAY", "WEEK_OFF", "Leave", "LEAVE", "On Leave", "Auto Leave", "Leave (Auto CL)", "Leave (Auto SL)", "Leave (Auto EL)", "Absent (LOP)", "Absent", "LOP"].includes(status)) return 0;
        
        if (currentAttendance.checkOutActualUTC) return 3;
        if (currentAttendance.checkInUTC) return 2;
        
        return 1;
    };

    const stage = getStage();

    // Live counter for stage 2
    const [displayLiveHours, setDisplayLiveHours] = useState("--");
    
    const calculateLive = useCallback(() => {
        if (!currentAttendance || !currentAttendance.checkInUTC) return "--";
        
        const _depName = (currentAttendance.employee?.departmentName || "").trim().toLowerCase();
        const isSalesAndMarketing = _depName === "sales" || _depName === "marketing" || _depName === "sales and marketing";

        const checkIn = dayjs(currentAttendance.checkInUTC);
        let end;
        
        if (currentAttendance.checkOutActualUTC) {
            end = dayjs(currentAttendance.checkOutEffectiveUTC || currentAttendance.checkOutActualUTC);
        } else {
            const now = dayjs();
            const nowIST = now.tz("Asia/Kolkata");
            const endHour = isSalesAndMarketing ? 23 : 19;
            const endMin = isSalesAndMarketing ? 59 : 30;
            const capTimeIST = nowIST.hour(endHour).minute(endMin).second(0).millisecond(0);
            end = nowIST.isAfter(capTimeIST) ? capTimeIST : now;
        }

        const checkInIST = checkIn.tz("Asia/Kolkata");
        const endIST = end.tz("Asia/Kolkata");

        // Shift hours IST
        const startHour = isSalesAndMarketing ? 14 : 9;
        const startMin = isSalesAndMarketing ? 0 : 30;
        const endHourLimit = isSalesAndMarketing ? 23 : 19;
        const endMinLimit = isSalesAndMarketing ? 59 : 30;

        const OFFICE_START_IST = checkInIST.hour(startHour).minute(startMin).second(0).millisecond(0);
        const OFFICE_END_IST = checkInIST.hour(endHourLimit).minute(endMinLimit).second(0).millisecond(0);

        const effectiveInIST = checkInIST.isBefore(OFFICE_START_IST) ? OFFICE_START_IST : checkInIST;
        const effectiveOutIST = endIST.isAfter(OFFICE_END_IST) ? OFFICE_END_IST : endIST;

        const diffMinutes = effectiveOutIST.diff(effectiveInIST, "minute");
        
        if (diffMinutes <= 0) return "0h 0m";

        const h = Math.floor(diffMinutes / 60);
        const m = diffMinutes % 60;
        return `${h}h ${m}m`;
    }, [currentAttendance]);

    useEffect(() => {
        if (stage !== 2 || !currentAttendance?.checkInUTC) {
            if (currentAttendance?.workingHours) setDisplayLiveHours(currentAttendance.workingHours);
            else setDisplayLiveHours("--");
            return;
        }

        setDisplayLiveHours(calculateLive());
        const timer = setInterval(() => {
            setDisplayLiveHours(calculateLive());
        }, 60000);

        return () => clearInterval(timer);
    }, [stage, currentAttendance, calculateLive]);

    const nowIST = dayjs().tz("Asia/Kolkata");
    const _depName = (currentAttendance?.employee?.departmentName || "").trim().toLowerCase();
    const isSalesAndMarketing = _depName === "sales" || _depName === "marketing" || _depName === "sales and marketing";
    
    // Auto-checkout limit for Sales & Marketing is 11:59 PM
    const isPastAutoCheckout = isSalesAndMarketing ? (nowIST.hour() === 23 && nowIST.minute() >= 59) : (nowIST.hour() >= 20);
    const isPastCheckInLimit = isSalesAndMarketing ? false : (nowIST.hour() >= 18);
    
    const contextAutoCheckoutTime = isSalesAndMarketing ? "11:59 PM" : "07:30 PM";
    const officeHoursLabel = isSalesAndMarketing ? "02:00 PM – 11:59 PM" : "09:30 AM – 07:30 PM";

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div>
                    <h2 className="text-lg font-bold text-gray-800">Attendance Control</h2>
                    <p className="text-xs text-gray-500 font-medium">
                        {isToday ? "Today's Status & Controls" : `Record for ${selectedDate}`}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={handlePrevDay}
                        className="p-2 rounded-md hover:bg-gray-100 text-gray-500 transition-all"
                        title="Previous Day"
                    >
                        <FaChevronLeft size={12} />
                    </button>
                    <div className="relative flex items-center border border-gray-200 rounded-md bg-gray-50">
                        <input 
                            type="date" 
                            value={selectedDate}
                            max={todayStr}
                            onChange={handleDateChange}
                            className="bg-transparent border-none text-sm font-bold text-gray-700 focus:ring-0 cursor-pointer py-1 px-2 appearance-none"
                        />
                    </div>
                    <button
                        onClick={handleNextDay}
                        disabled={isToday}
                        className={`p-2 rounded-md transition-all ${isToday ? "text-gray-300 cursor-not-allowed" : "hover:bg-gray-100 text-gray-500"}`}
                        title="Next Day"
                    >
                        <FaChevronRight size={12} />
                    </button>
                    <button
                        onClick={handleViewAttendance}
                        className="ml-2 px-3 py-1.5 bg-primary/10 text-primary hover:bg-primary hover:text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1.5"
                    >
                        <FaCalendarAlt size={10} />
                        View Attendance
                    </button>
                </div>
            </div>

            {currentError && (
                <div className="mb-4 flex items-center gap-2 px-4 py-2.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-lg text-sm font-medium">
                    ⚠️ {currentError}
                </div>
            )}
            {currentSuccess && (
                <div className="mb-4 flex items-center gap-2 px-4 py-2.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-sm font-medium">
                    {currentSuccess}
                </div>
            )}

            {isLoading ? (
                <div className="flex items-center justify-center py-10">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                    <span className="ml-3 text-sm text-gray-500">Fetching records...</span>
                </div>
            ) : (stage === 0 || (currentAttendance && [STATUS.LEAVE, STATUS.APPROVED_LEAVE, STATUS.LOP, STATUS.ABSENT, STATUS.AUTO_ADJUSTED, STATUS.HOLIDAY, STATUS.WEEKEND_OFF, STATUS.WFH].includes(normalizeAttendanceStatus(resolveRecordStatus(currentAttendance) || currentAttendance?.status)))) ? (
                    (() => {
                    const _tok = normalizeAttendanceStatus(resolveRecordStatus(currentAttendance) || currentAttendance.status);
                    const _panelBg = {
                        [STATUS.LEAVE]: "bg-blue-50 border-blue-200",
                        [STATUS.APPROVED_LEAVE]: "bg-blue-50 border-blue-200",
                        [STATUS.AUTO_ADJUSTED]: "bg-red-50 border-red-200",
                        [STATUS.LATE]:          "bg-amber-50 border-amber-200",
                        [STATUS.WFH]: "bg-sky-50 border-sky-200",
                        [STATUS.WEEKEND_OFF]: "bg-slate-100 border-slate-300",
                        [STATUS.HOLIDAY]: "bg-purple-50 border-purple-200",
                        [STATUS.ABSENT]: "bg-red-50 border-red-200",
                        [STATUS.LOP]: "bg-red-50 border-red-200",
                    }[_tok] || "bg-gray-50 border-gray-200";
                    const _iconBg = {
                        [STATUS.LEAVE]: "bg-blue-100 text-blue-500",
                        [STATUS.APPROVED_LEAVE]: "bg-blue-100 text-blue-500",
                        [STATUS.AUTO_ADJUSTED]: "bg-red-100 text-red-500",
                        [STATUS.LATE]:          "bg-amber-100 text-amber-500",
                        [STATUS.WFH]: "bg-sky-100 text-sky-500",
                        [STATUS.WEEKEND_OFF]: "bg-slate-200 text-slate-700",
                        [STATUS.HOLIDAY]: "bg-purple-100 text-purple-500",
                        [STATUS.ABSENT]: "bg-red-100 text-red-500",
                        [STATUS.LOP]: "bg-red-100 text-red-500",
                    }[_tok] || "bg-gray-100 text-gray-500";
                    const _titleColor = {
                        [STATUS.LEAVE]: "text-blue-800",
                        [STATUS.APPROVED_LEAVE]: "text-blue-800",
                        [STATUS.AUTO_ADJUSTED]: "text-red-800",
                        [STATUS.LATE]:          "text-amber-800",
                        [STATUS.WFH]: "text-sky-800",
                        [STATUS.WEEKEND_OFF]: "text-slate-900",
                        [STATUS.HOLIDAY]: "text-purple-800",
                        [STATUS.ABSENT]: "text-red-800",
                        [STATUS.LOP]: "text-red-800",
                    }[_tok] || "text-gray-700";
                    return (
                    <div className={`${_panelBg} border border-dashed rounded-xl py-12 flex flex-col items-center justify-center text-center`}>
                    <div className={`w-12 h-12 ${_iconBg} rounded-full flex items-center justify-center mb-3`}>
                        <FaCalendarAlt size={20} />
                    </div>
                    <h3 className={`text-sm font-bold ${_titleColor}`}>
                        {_tok === STATUS.LEAVE || _tok === STATUS.APPROVED_LEAVE
                            ? `${isToday ? "You are on Leave today" : "You were on Leave"} (Type: ${currentAttendance.leaveType || "Other"})`
                            : _tok === STATUS.WFH
                            ? (isToday ? "You are working from home today" : "You worked from home")
                            : _tok === STATUS.HOLIDAY
                            ? `${isToday ? "Today is a Holiday" : "Holiday"}: ${currentAttendance.holidayName || "Observed"}`
                            : _tok === STATUS.WEEKEND_OFF
                            ? "Week Off"
                            : (_tok === STATUS.ABSENT || _tok === STATUS.LOP || _tok === STATUS.AUTO_ADJUSTED)
                            ? "No attendance activity recorded"
                            : "Attendance Status"}
                    </h3>
                    {(_tok === STATUS.ABSENT || _tok === STATUS.LOP || _tok === STATUS.AUTO_ADJUSTED) ? (
                        <p className="text-xs mt-1 max-w-[200px] text-rose-600">
                            {isToday ? "Absent for today (No check-in recorded)." : "Absent (No check-in recorded)."}
                        </p>
                    ) : !isToday ? null : (
                        <p className={`text-xs mt-1 max-w-[200px] ${
                            _tok === STATUS.LEAVE || _tok === STATUS.APPROVED_LEAVE ? "text-action" :
                            _tok === STATUS.WFH ? "text-sky-600" : "text-amber-600"
                        }`}>
                            {_tok === STATUS.LEAVE || _tok === STATUS.APPROVED_LEAVE
                                ? "Enjoy your leave! Check-in is disabled."
                                : _tok === STATUS.WFH
                                ? "Remote work mode active."
                                : _tok === STATUS.HOLIDAY
                                ? "Enjoy the holiday! Check-in is disabled."
                                : _tok === STATUS.WEEKEND_OFF
                                ? ""
                                : "Status verified by policy."}
                        </p>
                    )}
                </div>
                    );
                    })()
            ) : (isToday && stage === 1 && !employeeId) ? (
                <div className="bg-gray-50 border border-dashed border-gray-200 rounded-xl py-12 flex flex-col items-center justify-center text-center">
                    <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center text-gray-400 mb-3">
                        <FaCalendarAlt size={20} />
                    </div>
                    {isPastCheckInLimit ? (
                        <>
                            <h3 className="text-sm font-bold text-rose-600">Check-in Restricted</h3>
                            <p className="text-xs text-gray-500 mt-1 max-w-[250px]">Check-in is allowed only until 6:00 PM on working days.</p>
                        </>
                    ) : (isSalesAndMarketing && nowIST.hour() < 14) ? (
                        <>
                            <h3 className="text-sm font-bold text-amber-600">Check-in Not Opened</h3>
                            <p className="text-xs text-gray-500 mt-1 max-w-[250px]">Check-in for Sales & Marketing shift starts at 2:00 PM.</p>
                        </>
                    ) : (
                        <>
                            <h3 className="text-sm font-bold text-gray-600">You have not checked in yet</h3>
                            <p className="text-xs text-gray-400 mt-1 max-w-[200px]">Don't forget to mark your attendance.</p>
                        </>
                    )}
                    <button
                        onClick={(!isPastCheckInLimit && !(isSalesAndMarketing && nowIST.hour() < 14)) ? globalCheckIn : undefined}
                        disabled={isLoading || isPastCheckInLimit || (isSalesAndMarketing && nowIST.hour() < 14)}
                        className={`mt-4 px-6 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${
                            (isPastCheckInLimit || (isSalesAndMarketing && nowIST.hour() < 14))
                            ? "bg-gray-200 text-gray-400 cursor-not-allowed" 
                            : "bg-emerald-600 text-white hover:bg-emerald-700"
                        }`}
                    >
                        {isLoading ? <span className="animate-spin rounded-full h-3 w-3 border-b-2 border-white"></span> : <FaSignInAlt />}
                        {isPastCheckInLimit ? "Check-in Closed" : (isSalesAndMarketing && nowIST.hour() < 14) ? "Opens at 2 PM" : "Check In Now"}
                    </button>
                </div>
            ) : (
                <div className="space-y-4">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <div className="bg-gray-50 rounded-lg p-3 border border-gray-100">
                            <p className="text-xs text-[#64748B] font-medium mb-1">Check-In</p>
                            <p className={`text-sm font-bold ${stage >= 2 ? "text-emerald-600" : "text-gray-400"}`}>
                                {stage >= 2 ? (currentAttendance.checkInUTC ? formatTimeIST(currentAttendance.checkInUTC) : (currentAttendance.checkIn || "--")) : "--"}
                            </p>
                        </div>
                        <div className="bg-gray-50 rounded-lg p-3 border border-gray-100">
                            <p className="text-xs text-[#64748B] font-medium mb-1">Check-Out</p>
                            {currentAttendance.autoCheckout ? (
                                <p className="text-sm font-bold text-amber-600">
                                    {currentAttendance.checkOutEffectiveUTC ? dayjs(currentAttendance.checkOutEffectiveUTC).tz("Asia/Kolkata").format("hh:mm A") : (currentAttendance.checkOutEffective || contextAutoCheckoutTime)}
                                </p>
                            ) : stage === 3 ? (
                                <p className="text-sm font-bold text-action">
                                    {currentAttendance.checkOutEffectiveUTC ? formatTimeIST(currentAttendance.checkOutEffectiveUTC) : (currentAttendance.checkOutEffective || currentAttendance.checkOutActual || currentAttendance.checkOut || "--")}
                                </p>
                            ) : stage === 2 && isPastAutoCheckout && isToday ? (
                                <p className="text-sm font-bold text-amber-600">Auto: {contextAutoCheckoutTime}</p>
                            ) : (
                                <p className="text-sm font-bold text-gray-400">--</p>
                            )}
                        </div>
                        <div className="bg-gray-50 rounded-lg p-3 border border-gray-100 group relative">
                            <p className="text-xs text-[#64748B] font-medium mb-1 flex items-center gap-1">
                                Working Hours
                                {stage === 2 && isToday && <span className="text-[10px] text-emerald-500 animate-pulse">• live</span>}
                            </p>
                            <p className={`text-sm font-bold ${stage >= 2 ? "text-primary" : "text-gray-400"}`}>
                                {stage >= 2 ? displayLiveHours : "--"}
                            </p>
                            
                            {/* Tooltip */}
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 bg-gray-900 text-white text-[10px] rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 text-center">
                                Working hours are calculated within shift timing ({officeHoursLabel})
                                {isSalesAndMarketing && <div className="mt-1 text-amber-400 font-bold underline">Sales & Marketing Shift</div>}
                                <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
                            </div>
                        </div>
                        <div className="bg-gray-50 rounded-lg p-3 border border-gray-100">
                             <p className="text-xs text-[#64748B] font-medium mb-1">Location</p>
                             {stage >= 2 && (currentAttendance?.location || currentAttendance?.locationType) ? (
                                 (currentAttendance.location === "Office" || currentAttendance.locationType === "Office") ? (
                                     <span className="inline-flex items-center gap-1 text-sm font-bold text-emerald-600">
                                         <FaBuilding className="text-xs" /> Office
                                     </span>
                                 ) : (
                                     <span className="inline-flex items-center gap-1 text-sm font-bold text-amber-600">
                                         <FaGlobe className="text-xs" /> Outside
                                     </span>
                                 )
                             ) : (
                                 <p className="text-sm font-bold text-gray-400">--</p>
                             )}
                         </div>
                    </div>

                        <div className="flex items-center gap-2 mt-2">
                             <span className="text-xs text-[#64748B] font-medium">Status:</span>
                             <AttendanceStatusBadge 
                                status={currentAttendance.status} 
                                record={currentAttendance}
                                isOwnRecord={!employeeId || (currentUserEmployeeId && (currentAttendance.employee === currentUserEmployeeId || currentAttendance.employee?._id === currentUserEmployeeId))}
                                onReasonClick={(mode) => {
                                    setSelectedLateRecord(currentAttendance);
                                    setModalMode(mode);
                                    setIsForced(false); // Manual click is NOT forced
                                }}
                             />
                            {(stage === 2 && isPastAutoCheckout && isToday) && (
                                <span className="text-xs text-amber-600 font-medium italic">
                                    · Auto-checkout applied at {contextAutoCheckoutTime}
                                </span>
                            )}
                            {currentAttendance.autoCheckout && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-700 uppercase">
                                    [ Auto Checked-Out ]
                                </span>
                            )}
                        </div>

                    {isToday && !employeeId && (
                        <div className="flex flex-col sm:flex-row gap-3 pt-2">
                            <button
                                onClick={(stage === 1 && !isPastCheckInLimit) ? globalCheckIn : undefined}
                                disabled={stage !== 1 || isLoading || isPastCheckInLimit}
                                className={`flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-lg font-semibold text-sm transition-all duration-200
                                    ${(stage === 1 && !isPastCheckInLimit)
                                        ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm hover:shadow-md active:scale-[0.98]"
                                        : "bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200"
                                    }`}
                            >
                                {isLoading ? <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></span> : <FaSignInAlt />}
                                {stage === 1 ? (isPastCheckInLimit ? "Check-in Closed" : "Check In") : "Already Checked In"}
                            </button>
                            <button
                                onClick={stage === 2 ? globalCheckOut : undefined}
                                disabled={stage !== 2 || isLoading}
                                className={`flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-lg font-semibold text-sm transition-all duration-200
                                    ${stage === 2
                                        ? "bg-action text-white hover:bg-action-hover shadow-sm hover:shadow-md active:scale-[0.98]"
                                        : "bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200"
                                    }`}
                            >
                                {isLoading ? <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></span> : <FaSignOutAlt />}
                                {stage === 3 ? "Already Checked Out" : "Check Out"}
                            </button>
                        </div>
                    )}

                     {isToday && !employeeId && !isLoading && stage === 1 && (
                         <div className="pt-2">
                            <div className="bg-gray-50 border border-gray-100 rounded-lg p-3 flex items-center justify-center gap-2 text-[10px] text-gray-400 font-medium">
                                <FaClock />
                                Status will be marked as Absent after {contextAutoCheckoutTime} if not checked in.
                            </div>
                         </div>
                    )}
                </div>
            )}

            {selectedLateRecord && (
                <LateReasonModal
                    isOpen={!!selectedLateRecord}
                    onClose={() => setSelectedLateRecord(null)}
                    attendanceId={selectedLateRecord._id}
                    initialReason={selectedLateRecord.lateReason}
                    mode={modalMode}
                    forceMode={isForced}
                    isEmployee={!employeeId || (currentUserEmployeeId && (selectedLateRecord.employee === currentUserEmployeeId || selectedLateRecord.employee?._id === currentUserEmployeeId))}
                    onSaveSuccess={(newReason) => {
                        setIsForced(false);
                        if (employeeId) fetchLocalAttendance();
                        else fetchAttendance(selectedDate);
                    }}
                />
            )}
        </div>
    );
}

function AttendanceStatusBadge({ status, record, onReasonClick, isOwnRecord }) {
    const cls = getStatusBadgeClasses(status);
    const label = getStatusLabel(status) || status;
    const isLate = normalizeAttendanceStatus(status) === STATUS.LATE;
    const hasReason = !!record?.lateReason;

    return (
        <div className="flex flex-col items-start">
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
                {label}
            </span>
            {isLate && (hasReason || isOwnRecord) && (
                <button
                    onClick={() => onReasonClick(hasReason ? "view" : "edit")}
                    className={`text-[10px] font-bold px-2 py-1 rounded-md mt-1 transition-all border ${
                        !hasReason
                        ? "bg-accent/10 text-action border-accent/25 hover:bg-action hover:text-white"
                        : "text-gray-400 bg-transparent border-gray-200 hover:bg-gray-50 hover:text-gray-600"
                    }`}
                >
                    {!hasReason ? "Add Reason" : "Reason"}
                </button>
            )}
        </div>
    );
}
