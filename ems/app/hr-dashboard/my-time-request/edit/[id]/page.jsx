"use client";
import logger from "@/utils/logger";

import axios from "@/utils/axios";
import { useAuth } from "@/context/AuthContext";
import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { FaArrowLeft } from "react-icons/fa";
import { toast } from "react-toastify";
import FormDateInput from "@/components/ui/FormDateInput";

export default function HREditTimeRequestPage() {
    const { user } = useAuth() || {};
    const router = useRouter();
    const { id } = useParams();

    const [leave, setLeave] = useState({
        userId: "",
        requestType: "LEAVE",
        leaveCategory: "",
        halfDaySession: "",
        startDate: "",
        endDate: "",
        reason: "",
    });

    const [loading, setLoading] = useState(true);
    const today = new Date().toISOString().split("T")[0];

    // Auto-adjust End Date when Start Date changes
    useEffect(() => {
        if (leave.startDate && leave.endDate && leave.endDate < leave.startDate) {
            setLeave(prev => ({
                ...prev,
                endDate: prev.startDate
            }));
        }
    }, [leave.startDate, leave.endDate]);

    // Fetch Existing Data
    useEffect(() => {
        const fetchLeave = async () => {
            if (!id) return;
            try {
                const response = await axios.get(`/leave/detail/${id}`);

                if (response.data.success) {
                    const l = response.data.leave;

                    let requestType = l.requestType || "LEAVE";
                    let formCategory = "";
                    let formSession = "";

                    // Reverse mapping for backwards compatibility if needed
                    if (l.leaveType === "Sick Leave") { requestType = "LEAVE"; formCategory = "SICK"; }
                    if (l.leaveType === "Casual Leave") { requestType = "LEAVE"; formCategory = "CASUAL"; }
                    if (l.leaveType === "Annual Leave") { requestType = "LEAVE"; formCategory = "ANNUAL"; }
                    if (l.leaveType === "Work From Home") { requestType = "WFH"; }
                    if (l.leaveType === "Half Day") { requestType = "HALF_DAY"; }

                    setLeave({
                        userId: l.employeeId?.userId?._id || "",
                        requestType: requestType,
                        leaveCategory: l.leaveCategory || formCategory,
                        halfDaySession: l.halfDaySession || formSession,
                        startDate: l.startDate ? new Date(l.startDate).toISOString().split('T')[0] : "",
                        endDate: l.endDate ? new Date(l.endDate).toISOString().split('T')[0] : "",
                        reason: l.reason || "",
                    });
                }
            } catch (err) {
                logger.error("Error fetching request details", err);
                toast.error("Could not load request details");
                router.push("/hr-dashboard/my-time-request");
            } finally {
                setLoading(false);
            }
        };

        fetchLeave();
    }, [id, router]);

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

            const response = await axios.put(`/leave/edit/${id}`, payload);

            if (response.data.success) {
                toast.success("Request updated successfully!");
                router.push("/hr-dashboard/my-time-request");
            }
        } catch (error) {
            logger.error("Submission error:", error);
            const errorMessage = error.response?.data?.message || error.message || "Failed to update request";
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
                    Edit Time & Attendance Request
                </h2>
            </div>

            {loading ? (
                <div className="flex justify-center p-10">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
            ) : (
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
                        {leave.requestType === "LEAVE" && (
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
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    {leave.requestType === "HALF_DAY" ? "Date" : "From Date"}
                                </label>
                                <input
                                    type="date"
                                    name="startDate"
                                    value={leave.startDate}
                                    onChange={handleChange}
                                    min={today}
                                    className="block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-1 focus:ring-primary"
                                    required
                                />
                            </div>

                            {leave.requestType !== "HALF_DAY" && (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        To Date
                                    </label>
                                    <input
                                        type="date"
                                        name="endDate"
                                        value={leave.endDate}
                                        onChange={handleChange}
                                        min={leave.startDate || today}
                                        disabled={!leave.startDate}
                                        className="block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-1 focus:ring-primary disabled:bg-gray-50 disabled:cursor-not-allowed"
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
                        Update Request
                    </button>
                </form>
            )}
        </div>
    );
}
