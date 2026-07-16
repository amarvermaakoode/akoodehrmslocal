"use client";

import React, { useEffect, useState, use } from 'react';
import axios from '@/utils/axios';
import CorporatePayslipView from '@/components/payroll/CorporatePayslipView';
import { Loader2, ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import logger from '@/utils/logger';

const EmployeePayslipPage = ({ params: paramsPromise }) => {
    const params = use(paramsPromise);
    const { month, year } = params;
    const router = useRouter();

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchMyPayslipData = async () => {
            try {
                setLoading(true);
                const token = localStorage.getItem("token");

                // 1. Get my profile to find my employee _id
                const profileRes = await axios.get('/employee/profile', {
                    headers: { Authorization: `Bearer ${token}` }
                });

                if (!profileRes.data.success) {
                    setError("Failed to fetch profile");
                    return;
                }

                const employeeId = profileRes.data.employee._id;

                // 2. Fetch Payslip Data
                const response = await axios.get(`/payslip/${employeeId}/${month}/${year}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });

                if (response.data.success) {
                    setData(response.data.data);
                } else {
                    setError(response.data.message || "Failed to fetch payslip data");
                }
            } catch (err) {
                logger.error("Error fetching payslip:", err);
                setError(err.response?.data?.message || "Internal server error. Ensure payroll is approved.");
            } finally {
                setLoading(false);
            }
        };

        if (month && year) {
            fetchMyPayslipData();
        }
    }, [month, year]);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
                <Loader2 className="animate-spin text-[#4f46e5]" size={48} />
                <p className="text-[#64748b] font-medium animate-pulse">Generating your professional payslip...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="max-w-2xl mx-auto mt-20 text-center px-6 py-12 bg-white rounded-3xl shadow-xl shadow-[#f1f5f9] border border-[#f1f5f9]">
                <div className="w-20 h-20 bg-[#fef2f2] text-[#f43f5e] rounded-full flex items-center justify-center mx-auto mb-6">
                    <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                </div>
                <h1 className="text-2xl font-bold text-[#0f172a] mb-3">Payslip Unavailable</h1>
                <p className="text-[#475569] mb-8 max-w-md mx-auto">{error}</p>
                <button
                    onClick={() => router.back()}
                    className="inline-flex items-center gap-2 px-8 py-3 bg-[#0f172a] text-white rounded-xl font-bold transition-all active:scale-95 shadow-lg shadow-[#f1f5f9]"
                >
                    <ArrowLeft size={18} />
                    Go Back
                </button>
            </div>
        );
    }

    if (!data) return null;

    return (
        <div className="min-h-screen bg-[#f3f4f6] py-8 px-4 md:px-8 flex items-center justify-center">
            <div className="w-full max-w-4xl">
                <CorporatePayslipView data={data} onClose={() => router.back()} />
            </div>
        </div>
    );
};

export default EmployeePayslipPage;
