"use client";

import { useAuth } from "@/context/AuthContext";
import { useEffect, useState } from "react";
import axios from "@/utils/axios";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FaUsers, FaUserCircle, FaChartLine, FaTrashAlt } from "react-icons/fa";
import { showSuccess, showError } from "@/utils/toast";
import ConfirmModal from "@/components/ui/ConfirmModal";
import UserAvatar from "@/components/ui/UserAvatar";
import logger from "@/utils/logger";

export default function EmployeeTeamPage() {
    const { user } = useAuth();
    const pathname = usePathname();
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [selectedEmployeeId, setSelectedEmployeeId] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    const basePath = pathname.includes("employee-dashboard") ? "/employee-dashboard/team" : "/manager-dashboard/team";

    const fetchMyEmployees = async () => {
        if (!user) return;
        try {
            setLoading(true);
            const response = await axios.get(`/employee/manager/${user.id}`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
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

    if (loading) return <div className="p-12 text-center">Loading...</div>;

    return (
        <div className="relative p-6">
            <div className="mb-6">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center text-white">
                        <FaUsers className="text-base" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-semibold text-[#212121]">My Team</h1>
                        <p className="text-xs text-[#64748B]">Employees reporting to you ({employees.length})</p>
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-[#E5E7EB] overflow-hidden">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-[#F4F5F7]">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-semibold uppercase">ID</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold uppercase">Name</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold uppercase">Status</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold uppercase">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-[#F1F5F9]">
                        {employees.map((employee) => (
                            <tr key={employee._id}>
                                <td className="px-6 py-4 text-sm font-medium">{employee.employeeId}</td>
                                <td className="px-6 py-4 flex items-center gap-3">
                                    <UserAvatar image={employee.userId?.profileImage} name={employee.name} className="h-8 w-8" />
                                    <div>
                                        <div className="text-sm font-semibold">{employee.name}</div>
                                        <div className="text-[11px] text-[#64748B]">{employee.userId?.email}</div>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <span className="px-2.5 py-1 text-[10px] font-bold rounded-full bg-green-50 text-green-700 border border-green-100 uppercase">
                                        {employee.status || "Active"}
                                    </span>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-2">
                                        <Link href={`${basePath}/${employee._id}`} className="px-3 py-1.5 bg-primary text-white rounded-lg text-xs font-semibold">Profile</Link>
                                        <button onClick={() => handleRemoveFromTeam(employee._id)} className="px-3 py-1.5 border border-red-200 text-red-600 rounded-lg text-xs font-semibold">Remove</button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            
            <ConfirmModal 
                isOpen={isConfirmOpen}
                onClose={() => setIsConfirmOpen(false)}
                onConfirm={confirmRemoveFromTeam}
                title="Remove from Team"
                description="Are you sure you want to remove this employee from your team?"
                loading={submitting}
            />
        </div>
    );
}
