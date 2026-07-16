"use client";

import axios from "@/utils/axios";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { FaBuilding, FaFileAlt, FaPlus, FaSpinner, FaArrowLeft, FaCheckCircle, FaExclamationCircle } from "react-icons/fa";

export default function AddDepartmentPage() {
    const router = useRouter();
    const { user } = useAuth();

    const [department, setDepartment] = useState({
        dep_name: "",
        description: "",
    });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const getBasePath = () => {
        if (user?.role === "superadmin") return "/super-admin-dashboard";
        return "/hr-dashboard";
    };

    const basePath = getBasePath();

    const handleChange = (e) => {
        const { name, value } = e.target;
        setDepartment({ ...department, [name]: value });
        setError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setError("");
        setSuccess("");

        try {
            const response = await axios.post(
                "/department/add",
                department,
                {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem("token")}`,
                    },
                }
            );

            if (response.data.success) {
                setSuccess("Department added successfully!");
                setTimeout(() => {
                    router.push(`${basePath}/departments`);
                }, 1500);
            }
        } catch (error) {
            setError(error.response?.data?.error || "Failed to add department");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="relative min-h-screen bg-gray-50">
            <div className="relative p-6 md:p-8">
                <div className="max-w-2xl mx-auto">
                    {/* Header Section */}
                    <div className="mb-8 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <button
                                onClick={() => router.push(`${basePath}/departments`)}
                                className="p-2.5 bg-white rounded-xl shadow-sm border border-[#E5E7EB] text-[#64748B] hover:text-primary hover:border-primary transition-all"
                                title="Back to Departments"
                            >
                                <FaArrowLeft className="text-sm" />
                            </button>
                            <div className="flex items-center gap-3">
                                <div className="w-1 h-8 bg-primary rounded-full"></div>
                                <div>
                                    <h1 className="text-3xl font-bold text-[#212121] tracking-tight">
                                        Add Department
                                    </h1>
                                    <p className="text-sm text-[#64748B] font-medium mt-1">
                                        Create a new department in your organization
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Form Card */}
                    <div className="bg-white rounded-2xl shadow-sm border border-[#E5E7EB] p-8">
                        {/* Error/Success Messages */}
                        {error && (
                            <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded-xl flex items-center gap-3">
                                <FaExclamationCircle className="text-red-500 text-xl flex-shrink-0" />
                                <p className="text-red-800 font-semibold">{error}</p>
                            </div>
                        )}

                        {success && (
                            <div className="mb-6 p-4 bg-emerald-50 border-l-4 border-emerald-500 rounded-xl flex items-center gap-3">
                                <FaCheckCircle className="text-emerald-500 text-xl flex-shrink-0" />
                                <p className="text-emerald-800 font-semibold">{success}</p>
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-6">
                            {/* Department Name */}
                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-sm font-semibold text-[#212121]">
                                    <FaBuilding className="text-primary" />
                                    Department Name
                                </label>
                                <input
                                    type="text"
                                    name="dep_name"
                                    value={department.dep_name}
                                    onChange={handleChange}
                                    placeholder="Enter department name"
                                    className="w-full px-4 py-3 bg-white border border-[#E5E7EB] rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary transition-all duration-300 text-sm font-medium text-[#212121] placeholder:text-[#94A3B8]"
                                    required
                                />
                            </div>

                            {/* Description */}
                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-sm font-semibold text-[#212121]">
                                    <FaFileAlt className="text-primary" />
                                    Description
                                </label>
                                <textarea
                                    name="description"
                                    value={department.description}
                                    onChange={handleChange}
                                    placeholder="Enter department description"
                                    rows={5}
                                    className="w-full px-4 py-3 bg-white border border-[#E5E7EB] rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary transition-all duration-300 text-sm font-medium text-[#212121] placeholder:text-[#94A3B8] resize-none"
                                />
                                <p className="text-xs text-[#64748B] font-medium leading-relaxed">
                                    Provide a brief description of the department's purpose and responsibilities
                                </p>
                            </div>

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={submitting}
                                className="w-full px-6 py-4 bg-primary text-white rounded-xl font-semibold shadow-sm hover:shadow-md transition-all duration-300 transform hover:scale-[1.01] active:scale-100 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {submitting ? (
                                    <>
                                        <FaSpinner className="animate-spin" />
                                        <span>Adding Department...</span>
                                    </>
                                ) : (
                                    <>
                                        <FaPlus />
                                        <span>Add Department</span>
                                    </>
                                )}
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}
