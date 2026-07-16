"use client";
import logger from "@/utils/logger";

import axios from "@/utils/axios";
import { useParams, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import {
    FaUser,
    FaIdCard,
    FaVenusMars,
    FaBuilding,
    FaHeart,
    FaEnvelope,
    FaCalendarAlt,
    FaBriefcase,
    FaRupeeSign,
    FaArrowLeft
} from "react-icons/fa";
import Link from "next/link";

export default function ViewTeamMemberPage() {
    const { id } = useParams();
    const router = useRouter();
    const [employee, setEmployee] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchEmployee = async () => {
            try {
                setLoading(true);
                setError("");
                const res = await axios.get(
                    `/employee/${id}`,
                    {
                        headers: {
                            Authorization: `Bearer ${localStorage.getItem("token")}`,
                        },
                    }
                );

                if (res.data.success) {
                    setEmployee(res.data.employee);
                } else {
                    setError("Failed to fetch employee details");
                }
            } catch (error) {
                logger.error("Fetch Employee Error:", error);
                setError("Failed to load employee details");
            } finally {
                setLoading(false);
            }
        };

        if (id) fetchEmployee();
    }, [id]);

    if (loading) {
        return (
            <div className="relative min-h-screen bg-[#F4F5F7]">
                <div className="relative p-6 flex items-center justify-center min-h-screen">
                    <div className="text-center">
                        <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-[var(--color-primary-hover)] border-t-transparent"></div>
                        <p className="mt-4 text-[#64748B] font-medium">Loading details...</p>
                    </div>
                </div>
            </div>
        );
    }

    if (error || !employee) {
        return (
            <div className="relative min-h-screen bg-[#F4F5F7]">
                <div className="relative p-6 flex items-center justify-center min-h-screen">
                    <div className="text-center">
                        <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4">
                            <FaUser className="text-2xl text-red-500" />
                        </div>
                        <p className="text-red-500 font-semibold">{error || "Employee not found"}</p>
                        <button
                            onClick={() => router.back()}
                            className="mt-4 text-primary hover:underline font-medium"
                        >
                            Go Back
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="relative min-h-screen bg-[#F4F5F7]">
            <div className="relative p-6 z-10">
                <div className="max-w-5xl mx-auto">
                    {/* Header Section */}
                    <div className="mb-8">
                        <button
                            onClick={() => router.back()}
                            className="flex items-center gap-2 text-[#64748B] hover:text-primary transition-colors duration-200 mb-6 group"
                        >
                            <FaArrowLeft className="group-hover:-translate-x-1 transition-transform duration-200" />
                            <span className="text-sm font-semibold">Back to Team</span>
                        </button>

                        <div className="flex items-center gap-3 mb-2">
                            <div className="w-1 h-8 bg-[var(--color-primary)] rounded-full"></div>
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-primary-hover)] flex items-center justify-center text-white shadow-md">
                                    <FaUser className="text-xl" />
                                </div>
                                <div>
                                    <h1 className="text-3xl font-bold text-[#212121] tracking-tight">
                                        Team Member Profile
                                    </h1>
                                    <p className="text-sm text-[#64748B] font-medium mt-1">
                                        Detailed information for {employee.name}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Main Content Card */}
                    <div className="bg-white rounded-2xl shadow-sm border border-[#E5E7EB] p-8">
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
                            {/* LEFT — PROFILE IMAGE */}
                            <div className="flex flex-col items-center">
                                <div className="relative">
                                    <div className="absolute inset-0 bg-[var(--color-primary-hover)] rounded-full blur-2xl opacity-10"></div>

                                    {employee.image ? (
                                        <img
                                            src={`${process.env.NEXT_PUBLIC_API_URL?.replace("/api", "")}/uploads/${employee.image}`}
                                            alt={employee.name || "Employee"}
                                            className="relative w-56 h-56 rounded-full object-cover shadow-xl ring-4 ring-[#EDE7F6]"
                                        />
                                    ) : (
                                        <span className="relative block w-56 h-56 rounded-full bg-gray-100 ring-4 ring-[#EDE7F6]" />
                                    )}
                                </div>

                                {/* Employee ID Badge */}
                                <div className="mt-8 px-6 py-2.5 bg-[#F3E5F5] text-primary rounded-full border border-[#D1C4E9] flex items-center gap-2 shadow-sm">
                                    <FaIdCard className="text-sm" />
                                    <span className="font-bold text-sm tracking-wide">{employee.employeeId}</span>
                                </div>
                            </div>

                            {/* RIGHT — DETAILS */}
                            <div className="lg:col-span-2">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="p-5 bg-[#F8F9FA] rounded-2xl border border-[#F1F3F5] hover:border-[#D1C4E9] transition-colors duration-200">
                                        <div className="flex items-center gap-2 mb-2.5">
                                            <FaUser className="text-primary text-xs" />
                                            <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Full Name</span>
                                        </div>
                                        <p className="text-lg font-bold text-[#212121]">{employee.name}</p>
                                    </div>

                                    <div className="p-5 bg-[#F8F9FA] rounded-2xl border border-[#F1F3F5] hover:border-[#D1C4E9] transition-colors duration-200">
                                        <div className="flex items-center gap-2 mb-2.5">
                                            <FaEnvelope className="text-primary text-xs" />
                                            <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Email Address</span>
                                        </div>
                                        <p className="text-base font-semibold text-[#212121] break-all">{employee.userId?.email || "N/A"}</p>
                                    </div>

                                    <div className="p-5 bg-[#F8F9FA] rounded-2xl border border-[#F1F3F5] hover:border-[#D1C4E9] transition-colors duration-200">
                                        <div className="flex items-center gap-2 mb-2.5">
                                            <FaBriefcase className="text-primary text-xs" />
                                            <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Designation</span>
                                        </div>
                                        <p className="text-base font-semibold text-[#212121]">{employee.designation}</p>
                                    </div>

                                    <div className="p-5 bg-[#F8F9FA] rounded-2xl border border-[#F1F3F5] hover:border-[#D1C4E9] transition-colors duration-200">
                                        <div className="flex items-center gap-2 mb-2.5">
                                            <FaBuilding className="text-primary text-xs" />
                                            <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Department</span>
                                        </div>
                                        <p className="text-base font-semibold text-[#212121]">{employee.departmentName}</p>
                                    </div>

                                    <div className="p-5 bg-[#F8F9FA] rounded-2xl border border-[#F1F3F5] hover:border-[#D1C4E9] transition-colors duration-200">
                                        <div className="flex items-center gap-2 mb-2.5">
                                            <FaVenusMars className="text-primary text-xs" />
                                            <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Gender</span>
                                        </div>
                                        <p className="text-base font-semibold text-[#212121] capitalize">{employee.gender || "N/A"}</p>
                                    </div>

                                    <div className="p-5 bg-[#F8F9FA] rounded-2xl border border-[#F1F3F5] hover:border-[#D1C4E9] transition-colors duration-200">
                                        <div className="flex items-center gap-2 mb-2.5">
                                            <FaHeart className="text-primary text-xs" />
                                            <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Marital Status</span>
                                        </div>
                                        <p className="text-base font-semibold text-[#212121] capitalize">{employee.maritalStatus || "N/A"}</p>
                                    </div>

                                    <div className="p-5 bg-[#F8F9FA] rounded-2xl border border-[#F1F3F5] hover:border-[#D1C4E9] transition-colors duration-200">
                                        <div className="flex items-center gap-2 mb-2.5">
                                            <FaCalendarAlt className="text-primary text-xs" />
                                            <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest">Date of Birth</span>
                                        </div>
                                        <p className="text-base font-semibold text-[#212121]">{employee.dobFormatted || "N/A"}</p>
                                    </div>

                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
