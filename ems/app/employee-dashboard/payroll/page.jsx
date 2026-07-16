"use client";
import logger from '@/utils/logger';
import React, { useState, useEffect } from "react";
import axios from "@/utils/axios";
import { API_BASE_URL } from "@/config/apiConfig";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { toast } from "react-toastify";
import PayrollCard from "@/components/payroll/PayrollCard";
// Lazy load heavy payslip view with PDF dependencies
const CorporatePayslipView = dynamic(() => import("@/components/payroll/CorporatePayslipView"), { 
    ssr: false,
    loading: () => <div className="p-10 text-center text-gray-400">Loading Payslip View...</div>
});
import { isFutureMonth } from "@/utils/dateUtils";

const EmployeePayrollPage = () => {
    const router = useRouter();
    const [payrollData, setPayrollData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [showPayslip, setShowPayslip] = useState(false);

    const months = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];

    useEffect(() => {
        fetchMyPayroll();
    }, [selectedMonth, selectedYear]);

    const fetchMyPayroll = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem("token");
            if (!token) return;

            // 1. Fetch Profile to get Employee ID (Safe Approach)
            const profileRes = await axios.get("/employee/profile");

            if (!profileRes.data.success) {
                toast.error("Failed to fetch profile");
                return;
            }

            const employeeId = profileRes.data.employee._id;

            // 2. Fetch Payslip Data (Full structured data)
            const payrollRes = await axios.get(
                `/payslip/${employeeId}/${selectedMonth}/${selectedYear}`
            );

            if (payrollRes.data.success) {
                setPayrollData(payrollRes.data.data);
            } else {
                setPayrollData(null);
            }

        } catch (error) {
            // Handle expected 404 (Not Found) gracefully - this is normal when payroll hasn't been generated
            if (error.response?.status === 404) {
                setPayrollData(null);
            } else {
                // Only log and show error for unexpected failures
                logger.error("Error fetching payroll:", error);
                toast.error("Failed to load payroll data");
            }
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0
        }).format(Math.round(amount || 0));
    };

    return (
        <div className="p-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">My Payroll</h1>
                    <p className="text-gray-500 text-sm">View your salary details and payslips</p>
                </div>

                <div className="flex items-center gap-2 bg-white p-2 rounded-lg shadow-sm border border-gray-100">
                    <select
                        value={selectedMonth}
                        onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                        className="p-2 border border-gray-300 rounded-md text-sm focus:ring-primary"
                    >
                        {months.map((m, i) => (
                            <option
                                key={i}
                                value={i + 1}
                                disabled={isFutureMonth(i + 1, selectedYear)}
                            >
                                {m}
                            </option>
                        ))}
                    </select>

                    <select
                        value={selectedYear}
                        onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                        className="p-2 border border-gray-300 rounded-md text-sm focus:ring-primary"
                    >
                        <option value={2024}>2024</option>
                        <option value={2025}>2025</option>
                        <option value={2026}>2026</option>
                    </select>
                </div>
            </div>

            {loading ? (
                <div className="text-center py-20 text-gray-500 animate-pulse">Loading payroll details...</div>
            ) : !payrollData ? (
                <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-8 text-center">
                    <div className="text-4xl mb-4">📄</div>
                    <h3 className="text-lg font-semibold text-yellow-800 mb-2">Payroll Not Generated Yet</h3>
                    <p className="text-yellow-600">
                        No payroll record found for {months[selectedMonth - 1]} {selectedYear}.
                        Please check back later or contact HR.
                    </p>
                </div>
            ) : payrollData.salary.status !== "Approved" ? (
                /* Salary slip exists but HR hasn't approved it yet */
                <div className="bg-orange-50 border border-orange-200 rounded-xl p-8 text-center">
                    <div className="text-5xl mb-4">🔒</div>
                    <h3 className="text-lg font-semibold text-orange-800 mb-2">Salary Slip Not Released Yet</h3>
                    <p className="text-orange-600 max-w-md mx-auto">
                        Your salary slip for {months[selectedMonth - 1]} {selectedYear} has been generated but
                        is pending HR approval. Please check back later or contact your HR team.
                    </p>
                </div>
            ) : (
                <>
                    {/* Summary Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                        <PayrollCard
                            title="Gross Salary"
                            value={formatCurrency(payrollData.salary.earnings.total)}
                            icon="💰"
                            color="text-green-600 bg-green-50"
                        />
                        <PayrollCard
                            title="Salary Per Day"
                            value={formatCurrency(payrollData.salary.earnings.total / (payrollData.attendance.totalWorkingDays || 30))}
                            subtitle="(Gross / 30)"
                            icon="📅"
                            color="text-action bg-accent/10"
                        />
                        <PayrollCard
                            title="LOP Days"
                            value={`${payrollData.attendance.lopDays} Days`}
                            subtitle={`- ${formatCurrency(payrollData.salary.deductions.leaveDeduction || payrollData.salary.deductions.total || 0)}`}
                            icon="📉"
                            color="text-red-500 bg-red-50"
                        />
                        <PayrollCard
                            title="Net Pay"
                            value={formatCurrency(payrollData.salary.netSalary)}
                            icon="💵"
                            color="text-primary bg-primary/10"
                        />
                    </div>

                    {/* Detailed Breakdown */}
                    <div className="flex flex-col lg:flex-row gap-6">
                        {/* Breakdown Table */}
                        <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                            <div className="p-6 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
                                <h3 className="font-semibold text-gray-800">Salary Breakdown</h3>
                                <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-200 text-xs font-medium px-2 py-1 rounded-full">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                    HR Approved
                                </span>
                            </div>
                            <div className="p-6 space-y-4">
                                <div className="flex justify-between py-2 border-b border-gray-50">
                                    <span className="text-gray-600">Basic &amp; Allowances (Gross)</span>
                                    <span className="font-medium text-gray-900">{formatCurrency(payrollData.salary.earnings.total)}</span>
                                </div>
                                <div className="flex justify-between py-2 border-b border-gray-50">
                                    <span className="text-gray-600">Working Days (Standard)</span>
                                    <span className="font-medium text-gray-900">30 Days</span>
                                </div>
                                <div className="flex justify-between py-2 border-b border-gray-50 text-red-600 bg-red-50/50 -mx-6 px-6">
                                    <span className="flex items-center gap-2">Loss of Pay (LOP) <span className="text-xs bg-red-100 px-2 py-0.5 rounded-full">{payrollData.attendance.lopDays} Days</span></span>
                                    <span className="font-medium">-{formatCurrency(payrollData.salary.deductions.leaveDeduction || payrollData.salary.deductions.total || 0)}</span>
                                </div>
                                <div className="flex justify-between py-4 border-t-2 border-gray-100 text-lg">
                                    <span className="font-bold text-gray-800">Net Salary Payable</span>
                                    <span className="font-bold text-primary">{formatCurrency(payrollData.salary.netSalary)}</span>
                                </div>
                            </div>
                            <div className="p-4 bg-gray-50 text-right">
                                <button
                                    onClick={() => router.push(`/employee-dashboard/payslip/${selectedMonth}/${selectedYear}`)}
                                    className="px-6 py-2 bg-primary text-white rounded-lg hover:bg-primary-hover font-medium text-sm transition-all shadow-sm"
                                >
                                    View Detailed Payslip
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Payslip Modal */}
                    {showPayslip && (
                        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
                            <div className="w-full max-w-4xl relative">
                                {/* Close Button Overlay */}
                                <button
                                    onClick={() => setShowPayslip(false)}
                                    className="absolute -top-10 right-0 text-white hover:text-gray-200"
                                >
                                    Close [X]
                                </button>
                                <CorporatePayslipView data={payrollData} onClose={() => setShowPayslip(false)} />
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default EmployeePayrollPage;


