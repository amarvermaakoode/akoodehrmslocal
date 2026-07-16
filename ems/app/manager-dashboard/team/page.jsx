"use client";
import logger from '@/utils/logger';

import { useAuth } from "@/context/AuthContext";
import { useEffect, useState } from "react";
import axios from "@/utils/axios";
import Link from "next/link";
import { FaUsers, FaSearch, FaUserCircle, FaChartLine, FaTrashAlt } from "react-icons/fa";
import { showSuccess, showError } from "@/utils/toast";
import ConfirmModal from "@/components/ui/ConfirmModal";

import UserAvatar from "@/components/ui/UserAvatar";


export default function ManagerEmployeesPage() {
    const { user } = useAuth();
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [selectedEmployeeId, setSelectedEmployeeId] = useState(null);
    const [submitting, setSubmitting] = useState(false);


    const fetchMyEmployees = async () => {
        if (!user) return;

        try {
            setLoading(true);
            const response = await axios.get(`/employee/manager/${user.id}`, {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem("token")}`,
                },
            });

            if (response.data.success) {
                setEmployees(response.data.employees || []);
            }
        } catch (error) {
            logger.error("Error fetching employees:", error);
            setError(error.response?.data?.message || "Failed to fetch employees");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchMyEmployees();
    }, [user]);

    const handleRemoveFromTeam = (employeeId) => {
        setSelectedEmployeeId(employeeId);
        setIsConfirmOpen(true);
    };

    const confirmRemoveFromTeam = async () => {
        try {
            setSubmitting(true);
            const response = await axios.patch(`/employee/${selectedEmployeeId}/remove-from-team`, {}, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
            });

            if (response.data.success) {
                showSuccess("Employee removed from team successfully");
                fetchMyEmployees();
            }
        } catch (error) {
            showError(error.response?.data?.message || "Failed to remove employee from team");
        } finally {
            setSubmitting(false);
            setIsConfirmOpen(false);
        }
    };


    if (loading) {
        return (
            <div className="relative min-h-screen bg-[#F4F5F7]">
                <div className="relative p-6">
                    <div className="p-12 text-center">
                        <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-[var(--color-primary-hover)] border-t-transparent"></div>
                        <p className="mt-3 text-sm text-[#64748B] font-normal">Loading employees...</p>
                    </div>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="relative min-h-screen bg-[#F4F5F7]">
                <div className="relative p-6">
                    <div className="bg-white border-l-4 border-[var(--color-primary-hover)] p-4 rounded-lg shadow-sm">
                        <p className="text-[#212121] font-medium text-sm">{error}</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="relative min-h-screen bg-[#F4F5F7]">
            <div className="relative p-6">
                {/* Header Section */}
                <div className="mb-6">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-1 h-6 bg-primary rounded-full"></div>
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-[var(--color-primary-hover)] flex items-center justify-center text-white">
                                <FaUsers className="text-base" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-semibold text-[#212121] tracking-tight">
                                    My Team
                                </h1>
                                <p className="text-xs text-[#64748B] font-normal mt-0.5">
                                    Employees reporting to you ({employees.length})
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {employees.length === 0 ? (
                    <div className="bg-white border-l-4 border-[var(--color-primary-hover)] p-4 rounded-lg shadow-sm">
                        <p className="text-[#212121] font-medium text-sm">
                            No employees are currently assigned to you. Please contact HR if this seems incorrect.
                        </p>
                    </div>
                ) : (
                    <div className="bg-white rounded-lg shadow-sm border border-[#E5E7EB] overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-[#F4F5F7]">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-semibold text-[#212121] uppercase tracking-wider">
                                            Employee ID
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-semibold text-[#212121] uppercase tracking-wider">
                                            Name
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-semibold text-[#212121] uppercase tracking-wider">
                                            Designation
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-semibold text-[#212121] uppercase tracking-wider">
                                            Department
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-semibold text-[#212121] uppercase tracking-wider">
                                            Status
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-semibold text-[#212121] uppercase tracking-wider">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-[#F1F5F9]">
                                    {employees.map((employee) => (
                                        <tr key={employee._id} className="hover:bg-[#F8F7FF] transition-colors duration-200">
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-[#212121] font-medium">
                                                {employee.employeeId}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="flex items-center">
                                                    <div className="flex-shrink-0 relative">
                                                        <UserAvatar 
                                                            image={employee.userId?.profileImage}
                                                            name={employee.name}
                                                            className="h-10 w-10"
                                                        />
                                                    </div>
                                                    <div className="ml-4">
                                                        <div className="text-sm font-semibold text-[#212121]">
                                                            {employee.name}
                                                        </div>
                                                        <div className="text-[11px] text-[#64748B] font-medium leading-tight">
                                                            {employee.userId?.email}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-[#475569] font-medium">
                                                {employee.designation}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-[#475569] font-medium">
                                                {employee.department?.dep_name || "N/A"}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span className="px-2.5 py-1 inline-flex text-[10px] leading-4 font-bold rounded-full bg-[#E8F5E9] text-[#2E7D32] uppercase tracking-wider border border-[#C8E6C9]">
                                                    {employee.status || "Active"}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="flex items-center gap-2">
                                                    <Link
                                                        href={`/manager-dashboard/team/${employee._id}`}
                                                        className="group flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-[var(--color-primary-hover)] to-[#9575CD] text-white rounded-lg text-xs font-semibold shadow-sm hover:shadow-md transition-all duration-300 transform hover:scale-105 active:scale-95"
                                                        title="View Employee Profile"
                                                    >
                                                        <FaUserCircle className="text-[10px]" />
                                                        <span>Profile</span>
                                                    </Link>
                                                    <Link
                                                        href={`/manager-dashboard/team/${employee._id}/performance`}
                                                        className="group flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-[#14B8A6] to-[#10B981] text-white rounded-lg text-xs font-semibold shadow-sm hover:shadow-md transition-all duration-300 transform hover:scale-105 active:scale-95"
                                                        title="View Performance Summary"
                                                    >
                                                        <FaChartLine className="text-[10px]" />
                                                        <span>Performance</span>
                                                    </Link>
                                                    <button
                                                        onClick={() => handleRemoveFromTeam(employee._id)}
                                                        className="group flex items-center gap-1.5 px-3 py-1.5 bg-white border border-red-200 text-red-600 hover:bg-red-50 rounded-lg text-xs font-semibold shadow-sm transition-all duration-300 transform hover:scale-105 active:scale-95"
                                                        title="Remove from Team"
                                                    >
                                                        <FaTrashAlt className="text-[10px]" />
                                                        <span>Remove</span>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>

            <ConfirmModal 
                isOpen={isConfirmOpen}
                onClose={() => setIsConfirmOpen(false)}
                onConfirm={confirmRemoveFromTeam}
                title="Remove from Team"
                description="Are you sure you want to remove this employee from your team? This will unassign you as their manager."
                confirmText="Remove Employee"
                confirmColor="bg-red-600 hover:bg-red-700"
                loading={submitting}
            />
        </div>

    );
}


