"use client";
import logger from '@/utils/logger';

import axios from "@/utils/axios";
import { useAuth } from "@/context/AuthContext";
import { useEffect, useState } from "react";
import { FaMoneyBillWave, FaSearch, FaCalendar, FaArrowLeft } from "react-icons/fa";
import { useRouter } from "next/navigation";

export default function EmployeeSalaryPage() {
    const { user } = useAuth() || {};
    const router = useRouter();
    const [salaries, setSalaries] = useState([]);
    const [filteredSalaries, setFilteredSalaries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchSalaries = async () => {
        // Get user ID - handle both _id and id properties
        const userId = user?._id || user?.id;

        if (!userId) {
            setError("User not found. Please login again.");
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError(null);

            // First, get the employee record for this user
            const employeeRes = await axios.get(
                `/employee/user/${userId}`,
                {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem("token")}`,
                    },
                }
            );

            if (!employeeRes.data.success || !employeeRes.data.employee) {
                setError("Employee record not found.");
                setLoading(false);
                return;
            }

            const employeeId = employeeRes.data.employee._id;

            // Now fetch salary using the employee ID
            const response = await axios.get(
                `/salary/${employeeId}`,
                {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem("token")}`,
                    },
                }
            );

            if (response.data.success) {
                setSalaries(response.data.salary || []);
                setFilteredSalaries(response.data.salary || []);
            } else {
                setError("Failed to fetch salary records");
            }
        } catch (error) {
            logger.error("Salary fetch error:", error);
            setError(error.response?.data?.error || "Failed to fetch salary records");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (user) {
            fetchSalaries();
        }
    }, [user]);

    // 🔍 search handler
    const filterSalaries = (q) => {
        const filtered = salaries.filter((sal) =>
            sal.employeeId?.employeeId
                ?.toLowerCase()
                .includes(q.toLowerCase())
        );
        setFilteredSalaries(filtered);
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-[#F4F5F7]">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--color-primary)]"></div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen bg-[#F4F5F7] p-6 md:p-8">
                <div className="max-w-7xl mx-auto">
                    <div className="bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-xl">
                        {error}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#F4F5F7] p-6 md:p-8">
            <div className="max-w-7xl mx-auto space-y-6">

                {/* Header Section */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => router.push("/employee-dashboard")}
                            className="p-2.5 bg-white rounded-xl shadow-sm border border-gray-200 text-gray-500 hover:text-primary hover:border-[var(--color-primary)] transition-all"
                            title="Back to Dashboard"
                        >
                            <FaArrowLeft className="text-sm" />
                        </button>
                        <div>
                            <h1 className="text-3xl font-bold text-[#212121] flex items-center gap-3">
                                <FaMoneyBillWave className="text-primary" />
                                Salary History
                            </h1>
                            <p className="text-gray-600 mt-1">View your complete salary payment records</p>
                        </div>
                    </div>

                    {/* Search Bar */}
                    <div className="relative">
                        <FaSearch className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search by Employee ID..."
                            className="pl-11 pr-4 py-3 w-full md:w-80 border border-gray-300 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent transition-all duration-200"
                            onChange={(e) => filterSalaries(e.target.value)}
                        />
                    </div>
                </div>

                {filteredSalaries.length === 0 ? (
                    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center">
                        <FaMoneyBillWave className="text-6xl text-gray-300 mx-auto mb-4" />
                        <h3 className="text-xl font-semibold text-gray-700 mb-2">No Salary Records Found</h3>
                        <p className="text-gray-500">There are no salary records available at the moment.</p>
                    </div>
                ) : (
                    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-gradient-to-r from-[var(--color-primary)] via-[var(--color-primary-hover)] to-[#5E35B1]">
                                    <tr>
                                        <th className="px-6 py-4 text-left text-xs font-bold text-white uppercase tracking-wider">
                                            S.No
                                        </th>
                                        <th className="px-6 py-4 text-left text-xs font-bold text-white uppercase tracking-wider">
                                            Employee ID
                                        </th>
                                        <th className="px-6 py-4 text-left text-xs font-bold text-white uppercase tracking-wider">
                                            Basic Salary
                                        </th>
                                        <th className="px-6 py-4 text-left text-xs font-bold text-white uppercase tracking-wider">
                                            Allowances
                                        </th>
                                        <th className="px-6 py-4 text-left text-xs font-bold text-white uppercase tracking-wider">
                                            Deductions
                                        </th>
                                        <th className="px-6 py-4 text-left text-xs font-bold text-white uppercase tracking-wider">
                                            Net Salary
                                        </th>
                                        <th className="px-6 py-4 text-left text-xs font-bold text-white uppercase tracking-wider">
                                            Pay Date
                                        </th>
                                    </tr>
                                </thead>

                                <tbody className="divide-y divide-gray-100">
                                    {filteredSalaries.map((salary, index) => (
                                        <tr
                                            key={salary._id}
                                            className="hover:bg-teal-50/50 transition-colors duration-150"
                                        >
                                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                                {index + 1}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 font-medium">
                                                {salary.employeeId?.employeeId || "N/A"}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-semibold">
                                                ₹{salary.basicSalary?.toLocaleString('en-IN') || "0"}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-emerald-600 font-semibold">
                                                +₹{salary.allowances?.toLocaleString('en-IN') || "0"}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-red-600 font-semibold">
                                                -₹{salary.deductions?.toLocaleString('en-IN') || "0"}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-bold bg-primary/10 text-primary">
                                                    ₹{salary.netSalary?.toLocaleString('en-IN') || "0"}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 flex items-center gap-2">
                                                <FaCalendar className="text-gray-400" />
                                                {new Date(salary.payDate).toLocaleDateString()}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Footer Summary */}
                        <div className="bg-gray-50 px-6 py-4 border-t border-gray-100">
                            <div className="flex items-center justify-between text-sm">
                                <span className="text-gray-600">
                                    Total Records: <span className="font-semibold text-gray-900">{filteredSalaries.length}</span>
                                </span>
                                <span className="text-gray-600">
                                    Last Updated: <span className="font-semibold text-gray-900">
                                        {filteredSalaries.length > 0
                                            ? new Date(filteredSalaries[0].payDate).toLocaleDateString()
                                            : "N/A"}
                                    </span>
                                </span>
                            </div>
                        </div>
                    </div>
                )}

            </div>
        </div>
    );
}


