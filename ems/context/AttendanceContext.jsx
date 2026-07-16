"use client";
import logger from '@/utils/logger';

import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import axios from "@/utils/axios";
import { useAuth } from "./AuthContext";
import OfficeNetworkConfirmModal from "@/components/attendance/OfficeNetworkConfirmModal";
import CheckoutWorkSummaryModal from "@/components/attendance/CheckoutWorkSummaryModal";
import PendingWorkReportModal from "@/components/attendance/PendingWorkReportModal";
import { showSuccess, showError } from "@/utils/toast";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import customParseFormat from "dayjs/plugin/customParseFormat";

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(customParseFormat);

const AttendanceContext = createContext();

/** Get today's date in IST YYYY-MM-DD */
const getTodayStr = () => dayjs().tz("Asia/Kolkata").format("YYYY-MM-DD");

export const AttendanceProvider = ({ children }) => {
    const { user } = useAuth() || {};
    const [attendance, setAttendance] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);
    const [liveHours, setLiveHours] = useState("--");
    const [currentDate, setCurrentDate] = useState(getTodayStr());
    const [pendingCheckInConfirmation, setPendingCheckInConfirmation] = useState(null);
    const [showWorkSummaryModal, setShowWorkSummaryModal] = useState(false);
    const [workSummaryLoading, setWorkSummaryLoading] = useState(false);
    const [showPendingReportModal, setShowPendingReportModal] = useState(false);
    const [pendingReportDate, setPendingReportDate] = useState(null);
    const [pendingReportLoading, setPendingReportLoading] = useState(false);
    const tickerRef = useRef(null);

    const fetchAttendance = useCallback(async (date = null, employeeId = null) => {
        if (!user || user.role === "superadmin") return;
        const targetDate = date || getTodayStr();
        try {
            setLoading(true);
            const res = await axios.get("/attendance/today", {
                params: { 
                    date: targetDate,
                    ...(employeeId ? { employeeId } : {})
                },
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });
            if (res.data.success) {
                if (!employeeId) {
                    setAttendance(res.data.attendance);
                    setCurrentDate(targetDate);
                }
                return res.data.attendance;
            } else if (res.data.message === "Employee profile not found") {
                // Silently handle missing profile (e.g. for Admin/HR users without profiles)
                setAttendance(null);
                return null;
            }
        } catch (e) {
            // Don't log or show error for 404 or missing profile (already handled above)
            if (e.response?.status !== 404) {
                logger.error("Error fetching attendance:", e);
                setError("Failed to load attendance.");
            }
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        if (user) {
            fetchAttendance();
        } else {
            setAttendance(null);
        }
    }, [user, fetchAttendance]);

    const computeLiveHours = useCallback(() => {
        if (!attendance || !attendance.checkInUTC) return "--";
        
        const _depName = (attendance.employee?.departmentName || "").trim().toLowerCase();
        const isSalesAndMarketing = _depName === "sales" || _depName === "marketing" || _depName === "sales and marketing";

        const checkIn = dayjs(attendance.checkInUTC);
        let end;
        
        if (attendance.checkOutActualUTC) {
            // Already checked out, use effective checkout from backend (which is capped)
            end = dayjs(attendance.checkOutEffectiveUTC || attendance.checkOutActualUTC);
        } else {
            // Live counting
            const now = dayjs();
            const nowIST = now.tz("Asia/Kolkata");
            
            const endHour = isSalesAndMarketing ? 23 : 19;
            const endMin = isSalesAndMarketing ? 59 : 30;
            const capTimeIST = nowIST.hour(endHour).minute(endMin).second(0).millisecond(0);
            
            // Cap live hours at shift end time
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
    }, [attendance]);

    useEffect(() => {
        if (!attendance) {
            setLiveHours("--");
            return;
        }

        setLiveHours(computeLiveHours());
        
        const isToday = currentDate === getTodayStr();
        const isWorking = attendance.checkIn && attendance.checkIn !== "--" && (!attendance.checkOut || attendance.checkOut === "--");

        if (isToday && isWorking) {
            tickerRef.current = setInterval(() => {
                setLiveHours(computeLiveHours());
            }, 60000);
        } else {
            clearInterval(tickerRef.current);
        }

        return () => clearInterval(tickerRef.current);
    }, [attendance, computeLiveHours, currentDate]);

    const submitCheckIn = useCallback(async (type = null) => {
        const res = await axios.post("/attendance/checkin", { type }, {
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        });

        if (res.data.success) {
            setPendingCheckInConfirmation(null);
            showSuccess(`Checked in successfully!${type === "REMOTE" ? " (Remote)" : ""}`);
            await fetchAttendance();
        }
    }, [fetchAttendance]);

    const fetchCheckInNetworkStatus = useCallback(async () => {
        const res = await axios.get("/attendance/checkin/network-status", {
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        });

        return res.data;
    }, []);

    // Runs shift timing → network check → actual check-in.
    // Shared by checkIn() (after pending report gate) and
    // handlePendingReportSubmit() (auto check-in after clearing pending report).
    const proceedWithCheckIn = async () => {
        const _depName = (attendance?.employee?.departmentName || "").trim().toLowerCase();
        const isSalesAndMarketing = _depName === "sales" || _depName === "marketing" || _depName === "sales and marketing";

        const now = dayjs().tz("Asia/Kolkata");
        const totalMinutes = now.hour() * 60 + now.minute();

        if (isSalesAndMarketing) {
            if (totalMinutes < 14 * 60) {
                showError("Check-in allowed only after 2:00 PM for Sales & Marketing shift.");
                return;
            }
        } else {
            if (totalMinutes < 9 * 60 + 30) {
                showError("Check-in time starts at 9:30 AM");
                return;
            }
        }

        setLoading(true);
        setError(null);
        setSuccess(null);
        try {
            const networkStatus = await fetchCheckInNetworkStatus();
            if (networkStatus?.requiresConfirmation) {
                setPendingCheckInConfirmation(networkStatus);
                return;
            }
            await submitCheckIn();
        } catch (e) {
            showError(e.response?.data?.message || "Check-in failed.");
        } finally {
            setLoading(false);
        }
    };

    const checkIn = async () => {
        if (loading) return;

        // Check for pending previous working day's work report first
        setLoading(true);
        try {
            const pendingRes = await axios.get("/work-report/pending", {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });
            if (pendingRes.data?.hasPendingReport) {
                setPendingReportDate(pendingRes.data.pendingDate);
                setShowPendingReportModal(true);
                return;
            }
        } catch (e) {
            logger.error("Error checking pending work report:", e);
        } finally {
            setLoading(false);
        }

        await proceedWithCheckIn();
    };

    const confirmCheckInOutsideOffice = async () => {
        setLoading(true);
        setError(null);
        setSuccess(null);
        try {
            await submitCheckIn("REMOTE");
        } catch (e) {
            showError(e.response?.data?.message || "Check-in failed.");
        } finally {
            setLoading(false);
        }
    };

    const cancelCheckInOutsideOffice = () => {
        setPendingCheckInConfirmation(null);
    };

    const handleWorkSummarySubmit = async (formData) => {
        setWorkSummaryLoading(true);
        try {
            // Step 1: save work report
            await axios.post("/work-report/submit", formData, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });
        } catch (e) {
            const status = e.response?.status;
            if (status === 409) {
                // Report already submitted today — proceed directly to checkout
            } else {
                showError(e.response?.data?.message || "Failed to submit work report.");
                setWorkSummaryLoading(false);
                return; // keep modal open so employee can retry
            }
        }

        // Step 2: call existing checkout API
        try {
            const res = await axios.post("/attendance/checkout", {}, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });
            if (res.data.success) {
                setShowWorkSummaryModal(false);
                showSuccess("Work report submitted. Checked out successfully!");
                await fetchAttendance();
            }
        } catch (e) {
            // Report was saved; checkout failed — close modal, HR can fix checkout manually
            setShowWorkSummaryModal(false);
            showError(e.response?.data?.message || "Checkout failed. Please contact HR.");
            await fetchAttendance();
        } finally {
            setWorkSummaryLoading(false);
        }
    };

    const handlePendingReportSubmit = async (formData) => {
        setPendingReportLoading(true);
        try {
            await axios.post("/work-report/submit", {
                ...formData,
                date: pendingReportDate
            }, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });
            setShowPendingReportModal(false);
            setPendingReportDate(null);
            showSuccess("Pending work report submitted successfully.");
            // Auto-proceed with today's check-in
            await proceedWithCheckIn();
        } catch (e) {
            showError(e.response?.data?.message || "Failed to submit work report.");
        } finally {
            setPendingReportLoading(false);
        }
    };

    const checkOut = () => {
        setShowWorkSummaryModal(true);
    };

    return (
        <>
            <AttendanceContext.Provider value={{
                attendance,
                loading,
                isLoading: loading,
                error,
                success,
                liveHours,
                currentDate,
                fetchAttendance,
                checkIn,
                checkOut,
                getTodayStr,
                AUTO_CHECKOUT_TIME: (() => {
                    const _dep = (attendance?.employee?.departmentName || "").trim().toLowerCase();
                    return (_dep === "sales" || _dep === "marketing" || _dep === "sales and marketing") ? "11:59 PM" : "07:30 PM";
                })(),
                isPastCheckInLimit: (() => {
                    const _dep = (attendance?.employee?.departmentName || "").trim().toLowerCase();
                    return (_dep === "sales" || _dep === "marketing" || _dep === "sales and marketing") ? false : dayjs().tz("Asia/Kolkata").hour() >= 18;
                })(),
            }}>
                {children}
            </AttendanceContext.Provider>

            <OfficeNetworkConfirmModal
                open={Boolean(pendingCheckInConfirmation)}
                loading={loading}
                onCancel={cancelCheckInOutsideOffice}
                onConfirm={confirmCheckInOutsideOffice}
            />

            <CheckoutWorkSummaryModal
                open={showWorkSummaryModal}
                loading={workSummaryLoading}
                onSubmit={handleWorkSummarySubmit}
                onCancel={() => setShowWorkSummaryModal(false)}
            />

            <PendingWorkReportModal
                open={showPendingReportModal}
                loading={pendingReportLoading}
                pendingDate={pendingReportDate}
                onSubmit={handlePendingReportSubmit}
                onCancel={() => setShowPendingReportModal(false)}
            />
        </>
    );
};

export const useAttendance = () => useContext(AttendanceContext);


