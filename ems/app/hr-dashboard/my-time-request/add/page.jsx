"use client";
import logger from '@/utils/logger';

import axios from "@/utils/axios";
import { useAuth } from "@/context/AuthContext";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { FaArrowLeft } from "react-icons/fa";
import { toast } from "react-toastify";
import FormDateInput from "@/components/ui/FormDateInput";

export default function HRAddTimeRequestPage() {
    const { user } = useAuth() || {};
    const router = useRouter();

    const [leave, setLeave] = useState({
        userId: "",
        requestType: "LEAVE",
        leaveCategory: "",
        halfDaySession: "",
        startDate: "",
        endDate: "",
        reason: "",
    });

    const today = new Date().toISOString().split("T")[0];

    // Update userId when user loads
    useEffect(() => {
        if (user) {
            const userId = user._id || user.id;
            setLeave((prev) => ({
                ...prev,
                userId: userId || "",
            }));
        }
    }, [user]);

    // Auto-adjust End Date when Start Date changes
    useEffect(() => {
        if (leave.startDate && leave.endDate && leave.endDate < leave.startDate) {
            setLeave(prev => ({
                ...prev,
                endDate: prev.startDate
            }));
        }
    }, [leave.startDate, leave.endDate]);

    const handleChange = (e) => {
        const { name, value } = e.target;

        // Reset specific fields when requestType changes to prevent stale data
        if (name === "requestType") {
            setLeave((prev) => ({
                ...prev,
                [name]: value,
                leaveCategory: "",
                halfDaySession: "",
                startDate: "",
                endDate: "",
            }));
        } else {
            setLeave((prev) => ({
                ...prev,
                [name]: value,
            }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const userId = user?._id || user?.id;
        if (!userId) {
            toast.error("User not found. Please login again.");
            return;
        }

        // CONDITIONAL VALIDATION
        if (leave.requestType === "LEAVE") {
            if (!leave.leaveCategory) {
                toast.warning("Please select a leave category.");
                return;
            }
        } else if (leave.requestType === "WFH") {
            if (!leave.reason || leave.reason.trim() === "") {
                toast.warning("Please provide a reason for the WFH request.");
                return;
            }
        } else if (leave.requestType === "HALF_DAY") {
            if (!leave.leaveCategory) {
                toast.warning("Please select a leave category.");
                return;
            }
            if (!leave.halfDaySession) {
                toast.warning("Please select a session.");
                return;
            }
        }

        // Date Range Validation
        if (!leave.startDate) {
            toast.warning("Please select a start date.");
            return;
        }

        if (leave.startDate < today) {
            toast.warning("Start date cannot be in the past.");
            return;
        }

        if (leave.requestType !== "HALF_DAY") {
            if (!leave.endDate) {
                toast.warning("Please select an end date.");
                return;
            }
            if (leave.endDate < leave.startDate) {
                toast.warning("End date cannot be earlier than the start date.");
                return;
            }
        }

        if (!leave.reason) {
            toast.warning("Please provide a reason.");
            return;
        }

        try {
            const payload = {
                ...leave,
                userId,
                // Sync old leaveType field for backward compatibility
                leaveType: leave.requestType === "LEAVE" ?
                    (leave.leaveCategory === "SICK" ? "Sick Leave" :
                        leave.leaveCategory === "CASUAL" ? "Casual Leave" :
                            leave.leaveCategory === "ANNUAL" ? "Annual Leave" : "Leave") :
                    (leave.requestType === "WFH" ? "Work From Home" : "Half Day"),
                endDate: leave.requestType === "HALF_DAY" ? leave.startDate : leave.endDate
            };

            const response = await axios.post("/leave/add", payload);

            if (response.data.success) {
                toast.success("Request submitted successfully!");
                router.push("/hr-dashboard/my-time-request");
            }
        } catch (error) {
            logger.error("Submission error:", error);
            const errorMessage = error.response?.data?.message || error.message || "Failed to submit request";
            toast.error(errorMessage);
        }
    };

    return (
        <div className="max-w-5xl mx-auto mt-10 bg-white px-6 py-8 rounded-xl shadow-sm border border-gray-100">
            <div className="flex items-center gap-4 mb-6">
                <button
                    onClick={() => router.push("/hr-dashboard/my-time-request")}
                    className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                    title="Back to My Requests"
                >
                    <FaArrowLeft className="text-gray-600" />
                </button>
                <h2 className="text-2xl font-semibold text-gray-800">
                    New Time & Attendance Request
                </h2>
            </div>

            <form onSubmit={handleSubmit}>
                <div className="flex flex-col space-y-6">
                    {/* Request Type */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Request Type
                        </label>
                        <select
                            name="requestType"
                            value={leave.requestType}
                            onChange={handleChange}
                            className="block w-full border border-gray-300 rounded-md px-3 py-2 text-gray-700 focus:outline-none focus:ring-1 focus:ring-primary"
                            required
                        >
                            <option value="LEAVE">Leave</option>
                            <option value="WFH">Work From Home</option>
                            <option value="HALF_DAY">Half Day</option>
                        </select>
                    </div>

                    {/* Leave Category (Conditional) */}
                    {(leave.requestType === "LEAVE" || leave.requestType === "HALF_DAY") && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Leave Category
                            </label>
                            <select
                                name="leaveCategory"
                                value={leave.leaveCategory}
                                onChange={handleChange}
                                className="block w-full border border-gray-300 rounded-md px-3 py-2 text-gray-700 focus:outline-none focus:ring-1 focus:ring-primary"
                                required
                            >
                                <option value="">Select Category</option>
                                <option value="SICK">Sick Leave</option>
                                <option value="CASUAL">Casual Leave</option>
                                <option value="ANNUAL">Annual Leave</option>
                            </select>
                        </div>
                    )}

                    {/* Half Day Session (Conditional) */}
                    {leave.requestType === "HALF_DAY" && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Half Day Session
                            </label>
                            <select
                                name="halfDaySession"
                                value={leave.halfDaySession}
                                onChange={handleChange}
                                className="block w-full border border-gray-300 rounded-md px-3 py-2 text-gray-700 focus:outline-none focus:ring-1 focus:ring-primary"
                                required
                            >
                                <option value="">Select Session</option>
                                <option value="FIRST_HALF">First Half (Morning)</option>
                                <option value="SECOND_HALF">Second Half (Afternoon)</option>
                            </select>
                        </div>
                    )}

                    {/* Dates */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <FormDateInput
                                label={leave.requestType === "HALF_DAY" ? "Date" : "From Date"}
                                name="startDate"
                                value={leave.startDate}
                                onChange={handleChange}
                                min={today}
                                required
                            />
                        </div>

                        {leave.requestType !== "HALF_DAY" && (
                            <div>
                                <FormDateInput
                                    label="To Date"
                                    name="endDate"
                                    value={leave.endDate}
                                    onChange={handleChange}
                                    min={leave.startDate || today}
                                    disabled={!leave.startDate}
                                    required
                                />
                            </div>
                        )}
                    </div>

                    {/* Description */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Description / Reason
                        </label>
                        <textarea
                            name="reason"
                            placeholder="Reason for request"
                            onChange={handleChange}
                            value={leave.reason}
                            rows={3}
                            className="block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-1 focus:ring-primary resize-none"
                            required
                        ></textarea>
                    </div>
                </div>

                <button
                    type="submit"
                    className="w-full mt-8 bg-primary hover:bg-primary-hover text-white font-semibold py-3 rounded-md transition-colors shadow-md uppercase tracking-wide"
                >
                    Submit Request
                </button>
            </form>
        </div>
    );
}


