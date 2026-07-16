"use client";
import logger from "@/utils/logger";
import axios from "@/utils/axios";
import { useAuth } from "@/context/AuthContext";
import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { FaArrowLeft } from "react-icons/fa";
import { showSuccess, showError, showWarning } from "@/utils/toast";
import FormDateInput from "@/components/ui/FormDateInput";

export default function EditLeavePage() {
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
    const [status, setStatus] = useState("");

    const [unavailableData, setUnavailableData] = useState({
        holidays: [],
        weekOffDays: [],
        existingLeaveDates: []
    });
    const [loadingDates, setLoadingDates] = useState(false);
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

    // Fetch Existing Data and Unavailable Dates
    useEffect(() => {
        const fetchUnavailableDates = async (empId) => {
            try {
                setLoadingDates(true);
                const response = await axios.get(`/leave/unavailable-dates?employeeId=${empId}&excludeId=${id}`);
                if (response.data.success) {
                    setUnavailableData({
                        holidays: response.data.holidays || [],
                        weekOffDays: response.data.weekOffDays || [],
                        existingLeaveDates: response.data.existingLeaveDates || []
                    });
                }
            } catch (err) {
                logger.error("Failed to fetch unavailable dates:", err);
            } finally {
                setLoadingDates(false);
            }
        };

        const fetchLeave = async () => {
            if (!id) return;
            try {
                const response = await axios.get(`/leave/detail/${id}`, {
                    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
                });

                if (response.data.success) {
                    const l = response.data.leave;
                    
                    const empId = l.employeeId?._id || l.employeeId;
                    if (empId) fetchUnavailableDates(empId);

                    let requestType = l.requestType || "LEAVE";
                    let formCategory = "";
                    let formSession = "";

                    // Reverse mapping for backwards compatibility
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
                    setStatus(l.status || "pending");
                }
            } catch (err) {
                logger.error("Error fetching request details", err);
                showError("Could not load request details");
                router.push("/employee-dashboard/leaves");
            } finally {
                setLoading(false);
            }
        };

        fetchLeave();
    }, [id, router]);

    const handleChange = (e) => {
        const { name, value } = e.target;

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
            showError("User not found. Please login again.");
            return;
        }

        if (leave.requestType === "LEAVE") {
            if (!leave.leaveCategory) {
                showWarning("Please select a leave category (Sick, Casual, or Annual).");
                return;
            }
        } else if (leave.requestType === "WFH") {
            if (!leave.reason || leave.reason.trim() === "") {
                showWarning("Please provide a reason for the Work From Home request.");
                return;
            }
        } else if (leave.requestType === "HALF_DAY") {
            if (!leave.halfDaySession) {
                showWarning("Please select a session (First Half or Second Half).");
                return;
            }
        }

        if (!leave.startDate) {
            showWarning("Please select a start date.");
            return;
        }
        if (leave.startDate < today) {
            showWarning("Start date cannot be in the past.");
            return;
        }

        if (leave.requestType !== "HALF_DAY") {
            if (!leave.endDate) {
                showWarning("Please select an end date.");
                return;
            }
            if (leave.endDate < leave.startDate) {
                showWarning("End date cannot be earlier than the start date.");
                return;
            }
        }

        if (!leave.reason) {
            showWarning("Please provide a reason.");
            return;
        }

        try {
            const payload = {
                ...leave,
                userId,
                leaveType: leave.requestType === "LEAVE" ?
                    (leave.leaveCategory === "SICK" ? "Sick Leave" :
                        leave.leaveCategory === "CASUAL" ? "Casual Leave" :
                            leave.leaveCategory === "ANNUAL" ? "Annual Leave" : "Leave") :
                    (leave.requestType === "WFH" ? "Work From Home" : "Half Day"),
                endDate: leave.requestType === "HALF_DAY" ? leave.startDate : leave.endDate
            };

            if (!payload.leaveCategory) delete payload.leaveCategory;
            if (!payload.halfDaySession) delete payload.halfDaySession;

            const response = await axios.put(
                `/leave/edit/${id}`,
                payload,
                {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem("token")}`,
                    },
                }
            );

            if (response.data.success) {
                showSuccess("Request updated successfully!");
                router.push("/employee-dashboard/leaves");
            }
        } catch (error) {
            logger.error("Submission error:", error);
            const errorMessage = error.response?.data?.message || error.message || "Failed to submit request";
            showError(errorMessage);
        }
    };

    const handleCancel = async () => {
        if (!window.confirm("Are you sure you want to cancel this leave request?")) return;

        try {
            const response = await axios.patch(`/leave/cancel/${id}`, {}, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
            });
            if (response.data.success) {
                showSuccess("Request cancelled successfully!");
                router.push("/employee-dashboard/leaves");
            }
        } catch (err) {
            logger.error("Cancel error:", err);
            showError(err.response?.data?.message || "Failed to cancel request");
        }
    };

    return (
        <div className="max-w-5xl mx-auto mt-10 bg-white px-6 py-8">
            <div className="flex items-center gap-4 mb-6">
                <button
                    onClick={() => router.push("/employee-dashboard/leaves")}
                    className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                    title="Back to Leaves"
                >
                    <FaArrowLeft className="text-gray-600" />
                </button>
                <h2 className="text-2xl font-semibold text-gray-800">
                    Edit Time & Attendance Request
                </h2>
            </div>

            {(loading || loadingDates) ? (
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
                                className="block w-full border border-gray-300 rounded-md px-3 py-2 text-gray-700 focus:outline-none"
                                required
                            >
                                <option value="LEAVE">Leave</option>
                                <option value="WFH">Work From Home</option>
                                <option value="HALF_DAY">Half Day</option>
                            </select>
                        </div>

                        {leave.requestType === "LEAVE" && (
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Leave Category
                                </label>
                                <select
                                    name="leaveCategory"
                                    value={leave.leaveCategory}
                                    onChange={handleChange}
                                    className="block w-full border border-gray-300 rounded-md px-3 py-2 text-gray-700 focus:outline-none"
                                    required
                                >
                                    <option value="">Select Category</option>
                                    <option value="SICK">Sick Leave</option>
                                    <option value="CASUAL">Casual Leave</option>
                                    <option value="ANNUAL">Annual Leave</option>
                                </select>
                            </div>
                        )}

                        {leave.requestType === "HALF_DAY" && (
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Half Day Session
                                </label>
                                <select
                                    name="halfDaySession"
                                    value={leave.halfDaySession}
                                    onChange={handleChange}
                                    className="block w-full border border-gray-300 rounded-md px-3 py-2 text-gray-700 focus:outline-none"
                                    required
                                >
                                    <option value="">Select Session</option>
                                    <option value="FIRST_HALF">First Half (Morning)</option>
                                    <option value="SECOND_HALF">Second Half (Afternoon)</option>
                                </select>
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <FormDateInput
                                    label={leave.requestType === "HALF_DAY" ? "Date" : "From Date"}
                                    name="startDate"
                                    value={leave.startDate}
                                    onChange={handleChange}
                                    min={today}
                                    required
                                    unavailableDates={[...unavailableData.holidays, ...unavailableData.existingLeaveDates]}
                                    weekOffDays={unavailableData.weekOffDays}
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
                                        unavailableDates={[...unavailableData.holidays, ...unavailableData.existingLeaveDates]}
                                        weekOffDays={unavailableData.weekOffDays}
                                    />
                                </div>
                            )}
                        </div>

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
                                className="block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none resize-none"
                                required
                            ></textarea>
                        </div>
                    </div>

                    <div className="flex gap-4 mt-8">
                        <button
                            type="submit"
                            className="flex-1 bg-primary hover:bg-primary-hover text-white font-semibold py-3 rounded-md transition-colors"
                        >
                            Update Request
                        </button>
                        {status === "pending" && (
                            <button
                                type="button"
                                onClick={handleCancel}
                                className="px-6 py-3 border border-red-500 text-red-500 hover:bg-red-50 font-semibold rounded-md transition-colors"
                            >
                                Cancel Request
                            </button>
                        )}
                    </div>
                </form>
            )}
        </div>
    );
}
