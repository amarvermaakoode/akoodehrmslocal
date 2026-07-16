"use client";
import logger from "@/utils/logger";

import { useAuth } from "@/context/AuthContext";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import axios from "@/utils/axios";
import Link from "next/link";
import { FaChartLine, FaPlus, FaEye, FaEdit, FaArrowLeft } from "react-icons/fa";

const STATUS_CONFIG = {
    Draft:      { label: "Draft",       className: "bg-amber-50 text-amber-700 border border-amber-100" },
    Returned:   { label: "Returned",    className: "bg-orange-50 text-orange-700 border border-orange-100" },
    Submitted:  { label: "Submitted",   className: "bg-blue-50 text-blue-700 border border-blue-100" },
    Published:  { label: "Published",   className: "bg-emerald-50 text-emerald-600 border border-emerald-100" },
    Final:      { label: "Published",   className: "bg-emerald-50 text-emerald-600 border border-emerald-100" },
};

const isEditable = (status) => status === "Draft" || status === "Returned";

export default function EmployeePerformancePage() {
    const { user } = useAuth();
    const params = useParams();
    const router = useRouter();
    const employeeId = params.id;

    const [employee, setEmployee] = useState(null);
    const [performances, setPerformances] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchData = async () => {
            if (!user || !employeeId) return;

            try {
                setLoading(true);

                const empResponse = await axios.get(`/employee/${employeeId}`, {
                    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
                });
                setEmployee(empResponse.data);

                const perfResponse = await axios.get(`/performance/${employeeId}/all`, {
                    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
                });

                if (perfResponse.data.success) {
                    setPerformances(perfResponse.data.data || []);
                }
            } catch (error) {
                logger.error("Error fetching data:", error);
                setError(error.response?.data?.message || "Failed to load performance data");
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [user, employeeId]);

    const getMonthName = (month) => {
        const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        return months[month - 1];
    };

    const getRatingColor = (rating) => {
        if (rating >= 4.5) return "text-green-600 bg-green-50";
        if (rating >= 3.5) return "text-action bg-accent/10";
        if (rating >= 2.5) return "text-yellow-600 bg-yellow-50";
        return "text-red-600 bg-red-50";
    };

    const getStatusBadge = (status) => {
        const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.Draft;
        return (
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${cfg.className}`}>
                {cfg.label}
            </span>
        );
    };

    if (loading) {
        return (
            <div className="relative min-h-screen bg-[#F4F5F7]">
                <div className="relative p-6">
                    <div className="p-12 text-center">
                        <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-[var(--color-primary-hover)] border-t-transparent"></div>
                        <p className="mt-3 text-sm text-[#64748B] font-normal">Loading performance data...</p>
                    </div>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="relative min-h-screen bg-[#F4F5F7]">
                <div className="relative p-6">
                    <div className="bg-white border-l-4 border-red-500 p-4 rounded-lg shadow-sm">
                        <p className="text-[#212121] font-medium text-sm">{error}</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="relative min-h-screen bg-[#F4F5F7]">
            <div className="relative p-6">
                <div className="mb-6">
                    <button
                        onClick={() => router.back()}
                        className="flex items-center gap-2 text-primary hover:text-primary transition-colors duration-200 mb-4 text-sm font-medium"
                    >
                        <FaArrowLeft className="text-xs" />
                        Back to Team
                    </button>

                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-1 h-6 bg-[var(--color-primary)] rounded-full"></div>
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-lg bg-[var(--color-primary-hover)] flex items-center justify-center text-white">
                                    <FaChartLine className="text-base" />
                                </div>
                                <div>
                                    <h1 className="text-2xl font-semibold text-[#212121] tracking-tight">
                                        Performance Reviews
                                    </h1>
                                    <p className="text-xs text-[#64748B] font-normal mt-0.5">
                                        {employee?.name} ({employee?.employeeId})
                                    </p>
                                </div>
                            </div>
                        </div>
                        <Link
                            href={`/manager-dashboard/performance?employeeId=${employeeId}&openModal=true`}
                            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[var(--color-primary-hover)] to-[#9575CD] text-white rounded-lg text-sm font-semibold shadow-sm hover:shadow-md transition-all duration-300"
                        >
                            <FaPlus className="text-xs" />
                            New Review
                        </Link>
                    </div>
                </div>

                {performances.length === 0 ? (
                    <div className="bg-white rounded-lg shadow-sm border border-[#E5E7EB] p-12 text-center">
                        <FaChartLine className="mx-auto text-4xl text-[#D1C4E9] mb-4" />
                        <h3 className="text-lg font-semibold text-[#212121] mb-2">No Performance Reviews Yet</h3>
                        <p className="text-sm text-[#64748B] mb-6">
                            Start by creating the first performance review for {employee?.name}
                        </p>
                        <Link
                            href={`/manager-dashboard/performance?employeeId=${employeeId}&openModal=true`}
                            className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[var(--color-primary-hover)] to-[#9575CD] text-white rounded-lg text-sm font-semibold shadow-sm hover:shadow-md transition-all duration-300"
                        >
                            <FaPlus className="text-xs" />
                            Create Performance Review
                        </Link>
                    </div>
                ) : (
                    <div className="bg-white rounded-lg shadow-sm border border-[#E5E7EB] overflow-hidden">
                        <table className="min-w-full divide-y divide-[#F1F5F9]">
                            <thead className="bg-[#F4F5F7]">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#212121] uppercase tracking-wider">Period</th>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#212121] uppercase tracking-wider">Status</th>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#212121] uppercase tracking-wider">Overall Score</th>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#212121] uppercase tracking-wider">Rating</th>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#212121] uppercase tracking-wider">Reviewed By</th>
                                    <th className="px-6 py-3 text-left text-xs font-semibold text-[#212121] uppercase tracking-wider">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-[#F1F5F9]">
                                {performances.map((perf) => (
                                    <tr key={perf._id} className="hover:bg-[#F8F7FF] transition-colors duration-200">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-[#212121]">
                                            {getMonthName(perf.month)} {perf.year}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            {getStatusBadge(perf.status)}
                                            {perf.status === "Returned" && perf.returnReason && (
                                                <p className="text-[10px] text-orange-600 mt-1 max-w-[160px] truncate" title={perf.returnReason}>
                                                    ↩ {perf.returnReason}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-[#475569]">
                                            {perf.overallScore}%
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${getRatingColor(perf.rating)}`}>
                                                {perf.rating.toFixed(1)} / 5.0
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-[#475569]">
                                            {perf.reviewedBy?.name || "N/A"}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center gap-2">
                                                {isEditable(perf.status) ? (
                                                    <Link
                                                        href={`/manager-dashboard/performance?employeeId=${employeeId}&perfId=${perf._id}`}
                                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-[var(--color-primary-hover)] to-[#9575CD] text-white rounded-lg text-xs font-semibold shadow-sm hover:shadow-md transition-all duration-300"
                                                        title="Edit Review"
                                                    >
                                                        <FaEdit className="text-[10px]" />
                                                        Edit
                                                    </Link>
                                                ) : (
                                                    <Link
                                                        href={`/manager-dashboard/team/${employeeId}/performance/view/${perf._id}`}
                                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-[#64748B] to-[#475569] text-white rounded-lg text-xs font-semibold shadow-sm hover:shadow-md transition-all duration-300"
                                                        title="View Details"
                                                    >
                                                        <FaEye className="text-[10px]" />
                                                        View
                                                    </Link>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
