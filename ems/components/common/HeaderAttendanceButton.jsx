"use client";

import { useAttendance } from "@/context/AttendanceContext";
import { FaSignInAlt, FaSignOutAlt, FaClock, FaCheckCircle } from "react-icons/fa";

export default function HeaderAttendanceButton() {
    const { attendance, loading, checkIn, checkOut, liveHours, getTodayStr, isPastCheckInLimit } = useAttendance();
    
    if (loading && !attendance) {
        return (
            <div className="flex items-center bg-gray-50 px-4 py-2 rounded-lg border border-gray-100 text-xs text-gray-400 font-medium">
                <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-primary mr-2"></div>
                Initializing...
            </div>
        );
    }

    const todayStr = getTodayStr();
    const isToday = attendance?.date === todayStr;
    const hasCheckedIn = !!attendance?.checkInUTC;
    const hasCheckedOut = !!attendance?.checkOutActualUTC;

    // Stage 1: Not checked in for today
    if (!isToday || !hasCheckedIn) {
        return (
            <button
                onClick={!isPastCheckInLimit ? checkIn : undefined}
                disabled={loading || isPastCheckInLimit}
                title={isPastCheckInLimit ? "Check-in allowed only until 6:00 PM" : ""}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all shadow-sm hover:shadow-md active:scale-95 ${
                    isPastCheckInLimit 
                    ? "bg-gray-200 text-gray-400 cursor-not-allowed" 
                    : "bg-emerald-600 hover:bg-emerald-700 text-white"
                }`}
            >
                {loading ? (
                    <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white"></div>
                ) : (
                    <FaSignInAlt size={14} />
                )}
                {isPastCheckInLimit ? "Check-in Closed" : "Check In"}
            </button>
        );
    }

    // Stage 3: Already checked out
    if (hasCheckedOut) {
        return (
            <div className="flex items-center gap-2 bg-accent/10 text-secondary px-4 py-2 rounded-lg border border-accent/25 text-sm font-bold">
                <FaCheckCircle className="text-action" />
                Checked Out
            </div>
        );
    }

    // Stage 2: Checked in, showing timer and Check Out button
    return (
        <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-lg border border-emerald-100">
                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                <span className="text-xs font-bold font-mono tracking-tighter">{liveHours}</span>
            </div>
            <button
                onClick={checkOut}
                disabled={loading}
                className="flex items-center gap-2 bg-action hover:bg-action-hover text-white px-4 py-2 rounded-lg text-sm font-bold transition-all shadow-sm hover:shadow-md active:scale-95"
            >
                {loading ? (
                    <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white"></div>
                ) : (
                    <FaSignOutAlt size={14} />
                )}
                Check Out
            </button>
        </div>
    );
}
