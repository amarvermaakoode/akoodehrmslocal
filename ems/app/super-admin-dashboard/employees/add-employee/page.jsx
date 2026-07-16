"use client";
import logger from '@/utils/logger';

import { useEffect, useState } from "react";
import { fetchDepartments } from "@/utils/EmployeeHelper";
import axios from "@/utils/axios";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
    FaUser,
    FaCalendarAlt,
    FaHeart,
    FaBriefcase,
    FaRupeeSign,
    FaBuilding,
    FaPlus,
    FaArrowLeft,
    FaSpinner,
    FaCheckCircle,
    FaExclamationCircle,
    FaUserTie,
    FaEnvelope,
    FaLock,
    FaVenusMars,
    FaUserShield,
    FaEye,
    FaEyeSlash,
} from "react-icons/fa";

export default function AddEmployeePage() {
    const router = useRouter();
    const { user: currentUser } = useAuth();

    const [departments, setDepartments] = useState([]);
    const [managers, setManagers] = useState([]);
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        role: "",
        employeeId: "",
        department: "",
        designation: "",
        managerId: "",
        annualCTC: "",
        stipendAmount: "",
        dob: "",
        gender: "",
        maritalStatus: "",
        joiningDate: "",
        onboardingDate: "",
        password: "",
    });
    const [pageLoading, setPageLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    // Password generation helper
    const generatePassword = () => {
        const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
        let retVal = "";
        for (let i = 0, n = charset.length; i < 12; ++i) {
            retVal += charset.charAt(Math.floor(Math.random() * n));
        }
        return retVal;
    };

    const getBasePath = () => {
        if (currentUser?.role === "superadmin") return "/super-admin-dashboard";
        return "/hr-dashboard";
    };

    const basePath = getBasePath();

    useEffect(() => {
        const fetchData = async () => {
            try {
                setPageLoading(true);
                const [deps, managersRes] = await Promise.all([
                    fetchDepartments(),
                    axios.get("/employee/managers", {
                        headers: {
                            Authorization: `Bearer ${localStorage.getItem("token")}`,
                        },
                    })
                ]);

                setDepartments(deps || []);
                if (managersRes.data.success) {
                    setManagers(managersRes.data.managers || []);
                }
            } catch (error) {
                logger.error("Error fetching initial data:", error);
                setError("Failed to load departments or managers.");
            } finally {
                setPageLoading(false);
            }
        };

        fetchData();
        // Auto-generate password on mount
        setFormData(prev => ({ ...prev, password: generatePassword() }));
    }, []);

    useEffect(() => {
        const fetchNextId = async () => {
            try {
                const response = await axios.get("/employee/next-id", {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem("token")}`,
                    },
                });
                if (response.data.success) {
                    setFormData((prev) => ({ ...prev, employeeId: response.data.employeeId }));
                }
            } catch (error) {
                logger.error("Failed to fetch next employee ID:", error);
            }
        };
        fetchNextId();
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prevData) => ({ ...prevData, [name]: value }));
        setError("");
    };

    const selectedDep = departments?.find(d => d._id === formData.department);
    const isResearchAndInnovation = selectedDep?.dep_name === "Research & Innovation" || selectedDep?.dep_name === "Research and Innovation";

    useEffect(() => {
        if (formData.department && departments?.length > 0) {
            const selectedDep = departments.find(d => d._id === formData.department);
            if (selectedDep?.dep_name === "Research & Innovation" || selectedDep?.dep_name === "Research and Innovation") {
                setFormData(prev => ({
                    ...prev,
                    annualCTC: "",
                }));
            }
        }
    }, [formData.department, departments]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setError("");
        setSuccess("");

        const formDataObj = new FormData();
        Object.keys(formData).forEach((key) => {
            const value = formData[key];
            if (value !== null && value !== undefined) {
                if (key === "managerId" && value === "") return;
                formDataObj.append(key, value);
            }
        });

        try {
            const response = await axios.post(
                "/employee/add",
                formDataObj,
                {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem("token")}`,
                    },
                }
            );

            if (response.data.success) {
                setSuccess(response.data.message || "Employee created successfully.");
                setTimeout(() => {
                    router.push(`${basePath}/employees`);
                }, 1500);
            }
        } catch (error) {
            setError(error.response?.data?.error || "Failed to add employee");
        } finally {
            setSubmitting(false);
        }
    };

    if (pageLoading) {
        return (
            <div className="relative min-h-screen flex items-center justify-center bg-gray-50">
                <div className="text-center">
                    <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent"></div>
                    <p className="mt-4 text-[#64748B] font-medium">Loading details...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="relative min-h-screen overflow-hidden">
            {/* Background pattern */}
            <div className="absolute inset-0 bg-gradient-to-br from-[#F0F9FF] via-[#F8FAFC] to-[#F1F5F9]"></div>
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-0 -left-4 w-96 h-96 bg-primary/5 rounded-full blur-3xl"></div>
                <div className="absolute bottom-0 -right-4 w-96 h-96 bg-gradient-to-tl from-[#14B8A6]/3 to-transparent rounded-full blur-3xl"></div>
            </div>

            <div className="relative p-6 z-10">
                <div className="max-w-4xl mx-auto">
                    {/* Header Section */}
                    <div className="mb-8 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <button
                                onClick={() => router.push(`${basePath}/employees`)}
                                className="p-2.5 bg-white rounded-xl shadow-sm border border-[#E5E7EB] text-[#64748B] hover:text-[#4F46E5] hover:border-[#4F46E5] transition-all"
                                title="Back to Employees"
                            >
                                <FaArrowLeft className="text-sm" />
                            </button>
                            <div className="flex items-center gap-3">
                                <div className="w-1 h-8 bg-primary rounded-full"></div>
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-white shadow-lg">
                                        <FaPlus className="text-lg" />
                                    </div>
                                    <div>
                                        <h1 className="text-3xl font-bold text-[#0F172A] tracking-tight">
                                            Add Employee Details
                                        </h1>
                                        <p className="text-sm text-[#64748B] font-medium mt-1">
                                            Register a new employee into the system
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Form Card */}
                    <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-lg border border-[#E5E7EB]/60 p-8">
                        {/* Error/Success Messages */}
                        {error && (
                            <div className="mb-6 p-4 bg-gradient-to-r from-[#FEE2E2] to-[#FECACA] border-l-4 border-[#EF4444] rounded-xl flex items-center gap-3">
                                <FaExclamationCircle className="text-[#EF4444] text-xl flex-shrink-0" />
                                <p className="text-[#991B1B] font-semibold">{error}</p>
                            </div>
                        )}

                        {success && (
                            <div className="mb-6 p-4 bg-gradient-to-r from-[#D1FAE5] to-[#A7F3D0] border-l-4 border-[#22C55E] rounded-xl flex items-center gap-3">
                                <FaCheckCircle className="text-[#22C55E] text-xl flex-shrink-0" />
                                <p className="text-[#065F46] font-semibold">{success}</p>
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {/* Left Column */}
                                <div className="space-y-6">
                                    {/* Name */}
                                    <div className="space-y-2">
                                        <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                                            <FaUser className="text-[#4F46E5]" />
                                            Name
                                        </label>
                                        <input
                                            type="text"
                                            name="name"
                                            value={formData.name}
                                            onChange={handleChange}
                                            placeholder="Enter employee name"
                                            className="w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5] transition-all duration-300 text-sm font-medium text-[#0F172A] placeholder:text-[#94A3B8]"
                                            required
                                        />
                                    </div>

                                    {/* Role */}
                                    <div className="space-y-2">
                                        <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                                            <FaUserShield className="text-[#4F46E5]" />
                                            Role
                                        </label>
                                        <select
                                            name="role"
                                            value={formData.role}
                                            onChange={handleChange}
                                            className="w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5] transition-all duration-300 text-sm font-medium text-[#0F172A]"
                                            required
                                        >
                                            <option value="">Select Role</option>
                                            <option value="hr">HR</option>
                                            <option value="manager">Manager</option>
                                            <option value="employee">Employee</option>
                                        </select>
                                    </div>

                                    {/* Department */}
                                    <div className="space-y-2">
                                        <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                                            <FaBuilding className="text-[#14B8A6]" />
                                            Department
                                        </label>
                                        <select
                                            name="department"
                                            value={formData.department}
                                            onChange={handleChange}
                                            className="w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#14B8A6]/20 focus:border-[#14B8A6] transition-all duration-300 text-sm font-medium text-[#0F172A]"
                                            required
                                        >
                                            <option value="">Select Department</option>
                                            {departments.map((dep) => (
                                                <option key={dep._id} value={dep._id}>
                                                    {dep.dep_name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Assign Manager */}
                                    <div className="space-y-2">
                                        <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                                            <FaUserTie className="text-[#6366F1]" />
                                            Manager
                                        </label>
                                        <select
                                            name="managerId"
                                            value={formData.managerId}
                                            onChange={handleChange}
                                            disabled={formData.role === "manager"}
                                            className={`w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#6366F1]/20 focus:border-[#6366F1] transition-all duration-300 text-sm font-medium text-[#0F172A] ${formData.role === "manager" ? "bg-gray-100/50 cursor-not-allowed" : ""
                                                }`}
                                        >
                                            <option value="">
                                                {formData.role === "manager" ? "N/A (Self Managed)" : "No Manager"}
                                            </option>
                                            {formData.role !== "manager" && managers.map((manager) => (
                                                <option key={manager._id} value={manager._id}>
                                                    {manager.name} ({manager.email})
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Date of Birth */}
                                    <div className="space-y-2">
                                        <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                                            <FaCalendarAlt className="text-[#14B8A6]" />
                                            Date of Birth
                                        </label>
                                        <input
                                            type="date"
                                            name="dob"
                                            value={formData.dob}
                                            onChange={handleChange}
                                            className="w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#14B8A6]/20 focus:border-[#14B8A6] transition-all duration-300 text-sm font-medium text-[#0F172A]"
                                            required
                                        />
                                    </div>

                                    {/* Gender */}
                                    <div className="space-y-2">
                                        <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                                            <FaVenusMars className="text-[#EF4444]" />
                                            Gender
                                        </label>
                                        <select
                                            name="gender"
                                            value={formData.gender}
                                            onChange={handleChange}
                                            className="w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#EF4444]/20 focus:border-[#EF4444] transition-all duration-300 text-sm font-medium text-[#0F172A]"
                                            required
                                        >
                                            <option value="">Select Gender</option>
                                            <option value="male">Male</option>
                                            <option value="female">Female</option>
                                            <option value="other">Other</option>
                                        </select>
                                    </div>

                                    {/* Password Field */}
                                    <div className="space-y-2">
                                        <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                                            <FaLock className="text-[#6366F1]" />
                                            Password
                                        </label>
                                        <div className="relative">
                                            <input
                                                type={showPassword ? "text" : "password"}
                                                name="password"
                                                value={formData.password}
                                                readOnly
                                                className="w-full pl-4 pr-12 py-3 bg-gray-100/50 border border-[#E5E7EB]/60 rounded-xl shadow-sm text-sm font-medium text-[#0F172A] cursor-not-allowed"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPassword(!showPassword)}
                                                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#4F46E5] transition-colors"
                                            >
                                                {showPassword ? <FaEyeSlash /> : <FaEye />}
                                            </button>
                                        </div>
                                        <p className="text-[10px] text-[#64748B] font-medium ml-1">
                                            Password is auto-generated and cannot be edited manually
                                        </p>
                                    </div>
                                </div>

                                {/* Right Column */}
                                <div className="space-y-6">
                                    {/* Email */}
                                    <div className="space-y-2">
                                        <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                                            <FaEnvelope className="text-[#6366F1]" />
                                            Email
                                        </label>
                                        <input
                                            type="email"
                                            name="email"
                                            value={formData.email}
                                            onChange={handleChange}
                                            placeholder="Enter email address"
                                            className="w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#6366F1]/20 focus:border-[#6366F1] transition-all duration-300 text-sm font-medium text-[#0F172A] placeholder:text-[#94A3B8]"
                                            required
                                        />
                                    </div>

                                    {/* Employee ID (Auto-generated) */}
                                    <div className="space-y-2">
                                        <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                                            <FaUserTie className="text-[#6366F1]" />
                                            Employee ID
                                        </label>
                                        <input
                                            type="text"
                                            name="employeeId"
                                            value={formData.employeeId}
                                            readOnly
                                            className="w-full px-4 py-3 bg-gray-100/50 border border-[#E5E7EB]/60 rounded-xl shadow-sm text-sm font-medium text-[#64748B] cursor-not-allowed"
                                            title="Auto-generated Employee ID"
                                        />
                                    </div>

                                    {/* Designation */}
                                    <div className="space-y-2">
                                        <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                                            <FaBriefcase className="text-[#6366F1]" />
                                            Designation
                                        </label>
                                        <input
                                            type="text"
                                            name="designation"
                                            value={formData.designation}
                                            onChange={handleChange}
                                            placeholder="Enter designation"
                                            className="w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#6366F1]/20 focus:border-[#6366F1] transition-all duration-300 text-sm font-medium text-[#0F172A] placeholder:text-[#94A3B8]"
                                            required
                                        />
                                    </div>

                                    {isResearchAndInnovation ? (
                                        /* Monthly Stipend */
                                        <div className="space-y-2">
                                            <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                                                <FaRupeeSign className="text-[#22C55E]" />
                                                Monthly Stipend
                                            </label>
                                            <div className="relative">
                                                <input
                                                    type="number"
                                                    name="stipendAmount"
                                                    value={formData.stipendAmount}
                                                    onChange={handleChange}
                                                    placeholder="Enter Monthly Stipend Amount"
                                                    min="0"
                                                    className="w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#22C55E]/20 focus:border-[#22C55E] transition-all duration-300 text-sm font-medium text-[#0F172A] placeholder:text-[#94A3B8]"
                                                    required={isResearchAndInnovation}
                                                />
                                                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[#64748B] text-xs font-semibold">Monthly</span>
                                            </div>
                                            <p className="text-[10px] text-[#64748B] font-medium ml-1">
                                                Example: ₹10,000
                                            </p>
                                        </div>
                                    ) : (
                                        <>
                                            {/* CTC (LPA) */}
                                            <div className="space-y-2">
                                                <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                                                    <FaRupeeSign className="text-[#22C55E]" />
                                                    CTC (LPA)
                                                </label>
                                                <div className="relative">
                                                    <input
                                                        type="number"
                                                        name="annualCTC"
                                                        value={formData.annualCTC}
                                                        onChange={handleChange}
                                                        placeholder="e.g., 6.5"
                                                        min="0"
                                                        step="0.01"
                                                        className="w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#22C55E]/20 focus:border-[#22C55E] transition-all duration-300 text-sm font-medium text-[#0F172A] placeholder:text-[#94A3B8]"
                                                        required={!isResearchAndInnovation}
                                                    />
                                                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[#64748B] text-xs font-semibold">LPA</span>
                                                </div>
                                            </div>

                                            {/* Monthly Salary (Read-only) */}
                                            <div className="space-y-2">
                                                <label className="flex items-center gap-2 text-sm font-semibold text-[#64748B]">
                                                    <FaRupeeSign className="text-[#94A3B8]" />
                                                    Monthly Salary (Calculated)
                                                </label>
                                                <div className="relative">
                                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#94A3B8] font-semibold">₹</span>
                                                    <input
                                                        type="text"
                                                        value={formData.annualCTC ? ((parseFloat(formData.annualCTC) * 100000) / 12).toLocaleString('en-IN', { maximumFractionDigits: 2 }) : "0.00"}
                                                        readOnly
                                                        className="w-full pl-8 pr-4 py-3 bg-gray-100/50 border border-[#E5E7EB]/60 rounded-xl shadow-sm text-sm font-semibold text-[#64748B] cursor-not-allowed"
                                                    />
                                                </div>
                                            </div>
                                        </>
                                    )}

                                    {/* Date of Join */}
                                    <div className="space-y-2">
                                        <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                                            <FaCalendarAlt className="text-[#22C55E]" />
                                            Date of Join
                                        </label>
                                        <input
                                            type="date"
                                            name="joiningDate"
                                            value={formData.joiningDate}
                                            onChange={handleChange}
                                            className="w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#22C55E]/20 focus:border-[#22C55E] transition-all duration-300 text-sm font-medium text-[#0F172A]"
                                            required
                                        />
                                    </div>

                                    {/* Onboarding Date */}
                                    <div className="space-y-2">
                                        <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                                            <FaCalendarAlt className="text-[#4F46E5]" />
                                            Onboarding Date (Historical)
                                        </label>
                                        <input
                                            type="date"
                                            name="onboardingDate"
                                            value={formData.onboardingDate}
                                            onChange={handleChange}
                                            max={new Date().toISOString().split("T")[0]}
                                            className="w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5] transition-all duration-300 text-sm font-medium text-[#0F172A]"
                                        />
                                    </div>

                                    {/* Marital Status */}
                                    <div className="space-y-2">
                                        <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                                            <FaHeart className="text-[#EF4444]" />
                                            Marital Status
                                        </label>
                                        <select
                                            name="maritalStatus"
                                            value={formData.maritalStatus}
                                            onChange={handleChange}
                                            className="w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#EF4444]/20 focus:border-[#EF4444] transition-all duration-300 text-sm font-medium text-[#0F172A]"
                                            required
                                        >
                                            <option value="">Select Marital Status</option>
                                            <option value="single">Single</option>
                                            <option value="married">Married</option>
                                            <option value="other">Other</option>
                                        </select>
                                    </div>

                                    </div>
                                </div>

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={submitting}
                                className="w-full px-6 py-4 bg-primary hover:bg-primary-hover text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-[1.02] active:scale-100 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {submitting ? (
                                    <>
                                        <FaSpinner className="animate-spin" />
                                        <span>Creating Employee...</span>
                                    </>
                                ) : (
                                    <>
                                        <FaPlus />
                                        <span>Create Employee</span>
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


