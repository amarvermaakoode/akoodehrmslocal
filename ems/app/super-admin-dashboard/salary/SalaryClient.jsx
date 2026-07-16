"use client";
import logger from '@/utils/logger';

import { useEffect, useState } from "react";
import axios from "@/utils/axios";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { fetchDepartments, getEmployees } from "@/utils/EmployeeHelper";
import {
    FaBuilding,
    FaUser,
    FaRupeeSign,
    FaPlusCircle,
    FaMinusCircle,
    FaCalendarAlt,
    FaMoneyBillWave
} from "react-icons/fa";
import { showSuccess, showError } from "@/utils/toast";
import { formatDateYYYYMMDD } from "@/utils/dateUtils";

export default function SalaryClient() {
    const router = useRouter();
    const params = useParams();
    const searchParams = useSearchParams();

    // employeeId from query params (for Payroll page redirect)
    const employeeIdParam = searchParams?.get("employeeId");
    // ID from dynamic route (if any, e.g. /salary/[id])
    const routeId = params?.id;

    const targetEmployeeId = employeeIdParam || routeId;

    const [salary, setSalary] = useState({
        _id: "", // Salary Structure document ID if editing
        employeeId: "",
        department: "",
        basicSalary: "",
        allowances: "",
        deductions: "",
        effectiveFrom: "", // Changed from payDate to effectiveFrom for structure
        designation: "",
    });

    const [employeeInfo, setEmployeeInfo] = useState({
        name: "",
        annualCTC: 0,
        monthlySalary: 0
    });

    const [departments, setDepartments] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);

    // 🔹 Fetch Departments
    useEffect(() => {
        const loadDepartments = async () => {
            const deps = await fetchDepartments();
            setDepartments(deps);

            // If we have an employee ID, we'll wait for that fetch to complete loading
            if (!targetEmployeeId) {
                setLoading(false);
            }
        };
        loadDepartments();
    }, [targetEmployeeId]);

    // 🔹 Fetch Employee & Salary Structure (when target ID exists)
    useEffect(() => {
        if (!targetEmployeeId) return;

        const fetchData = async () => {
            try {
                // 1. Fetch Employee Details
                const empRes = await axios.get(`/employee/${targetEmployeeId}`);

                let departmentId = "";
                if (empRes.data.success) {
                    const emp = empRes.data.employee;
                    if (emp.department?.dep_name === "Research & Innovation" || emp.department?.dep_name === "Research and Innovation") {
                        showError("Salary Structure is not applicable for stipend-based Research & Innovation employees.");
                        const isSuperAdmin = window.location.pathname.includes("/super-admin-dashboard");
                        const dashboardPath = isSuperAdmin ? "/super-admin-dashboard" : "/hr-dashboard";
                        router.push(`${dashboardPath}/payroll`);
                        return;
                    }
                    departmentId = emp.department?._id || "";

                    setSalary((prev) => ({
                        ...prev,
                        employeeId: emp._id,
                        designation: emp.designation || "",
                        department: departmentId,
                    }));

                    // Load employees for that department so the selector works
                    if (departmentId) {
                        const emps = await getEmployees(departmentId);
                        setEmployees(emps);
                    }
                }

                // 2. Fetch Existing Salary Structure
                try {
                    const structRes = await axios.get(`/salary-structure/${targetEmployeeId}`);

                    if (structRes.data.success && structRes.data.data) {
                        const struct = structRes.data.data;
                        setIsEditMode(true);
                        setSalary((prev) => ({
                            ...prev,
                            _id: struct._id,
                            basicSalary: struct.basicSalary?.toString() || "",
                            allowances: struct.allowances?.toString() || "0",
                            deductions: struct.deductions?.toString() || "0",
                            effectiveFrom: formatDateYYYYMMDD(struct.effectiveFrom),
                        }));
                    }
                } catch (structErr) {
                    if (structErr.response?.status === 404) {
                        setIsEditMode(false);
                    } else {
                        logger.error("Error fetching salary structure:", structErr);
                    }
                }

                // --- 🔹 NEW: Fetch employee details for LPA reference ---
                try {
                    const empRes = await axios.get(`/employee/${targetEmployeeId}`);
                    if (empRes.data.success) {
                        const emp = empRes.data.employee;
                        setEmployeeInfo({
                            name: emp.name || emp.userId?.name || "N/A",
                            annualCTC: emp.annualCTC || 0,
                            monthlySalary: emp.monthlySalary || 0
                        });
                        
                        // If creating new structure, set employee and department
                        if (!isEditMode) {
                            setSalary(prev => ({
                                ...prev,
                                employeeId: emp._id,
                                department: emp.department?._id || emp.department || ""
                            }));
                        }
                    }
                } catch (empErr) {
                    logger.error("Error fetching employee details for LPA reference:", empErr);
                }
            } catch (error) {
                logger.error("Fetch error:", error);
                showError("Failed to fetch data");
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [targetEmployeeId]);

    // 🔹 Handle input change
    const handleChange = (e) => {
        const { name, value } = e.target;
        setSalary((prev) => ({ ...prev, [name]: value }));
    };

    // 🔹 Handle department change
    const handleDepartment = async (e) => {
        const departmentId = e.target.value;

        setSalary((prev) => ({
            ...prev,
            department: departmentId,
            employeeId: "",
        }));

        const emps = await getEmployees(departmentId);
        setEmployees(emps);
    };

    // 🔹 Submit Salary Structure
    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);

        try {
            const payload = {
                employeeId: salary.employeeId,
                basicSalary: parseFloat(salary.basicSalary),
                allowances: parseFloat(salary.allowances) || 0,
                deductions: parseFloat(salary.deductions) || 0,
                effectiveFrom: salary.effectiveFrom || new Date()
            };

    // 🔹 Sync with LPA values (50/40/10 rule)
    const handleSyncLPA = () => {
        if (!employeeInfo.monthlySalary) return;
        
        const monthly = employeeInfo.monthlySalary;
        const basic = monthly * 0.5;
        const hra = basic * 0.4;
        const allowances = monthly - basic - hra;

        setSalary(prev => ({
            ...prev,
            basicSalary: basic.toFixed(2),
            allowances: allowances.toFixed(2),
            deductions: "0",
        }));
    };

            let response;
            if (isEditMode && salary._id) {
                // Update existing structure
                response = await axios.put(
                    `/salary-structure/update/${salary._id}`,
                    payload
                );
            } else {
                // Create new structure
                response = await axios.post(
                    `/salary-structure/create`,
                    payload
                );
            }

            if (response.data.success) {
                showSuccess(`Salary configuration ${isEditMode ? 'updated' : 'added'} successfully`);
                router.push("/super-admin-dashboard/payroll"); // Redirect back to payroll
            }
        } catch (error) {
            showError(error.response?.data?.message || error.response?.data?.error || "Something went wrong");
        } finally {
            setSubmitting(false);
        }
    };

    // Calculate net salary
    const netSalary =
        (parseFloat(salary.basicSalary) || 0) +
        (parseFloat(salary.allowances) || 0) -
        (parseFloat(salary.deductions) || 0);

    if (loading) {
        return (
            <div className="relative min-h-screen bg-[#F4F5F7]">
                <div className="relative p-6 flex items-center justify-center min-h-screen">
                    <div className="text-center">
                        <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-[var(--color-primary-hover)] border-t-transparent"></div>
                        <p className="mt-3 text-sm text-[#64748B] font-normal">Loading form...</p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="relative min-h-screen bg-[#F4F5F7]">
            <div className="relative p-6">
                <div className="max-w-4xl mx-auto">
                    {/* Header Section */}
                    <div className="mb-6">
                        <div className="flex items-center gap-3 mb-2">
                            <div className="w-1 h-6 bg-primary rounded-full"></div>
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-lg bg-[var(--color-primary-hover)] flex items-center justify-center text-white">
                                    <FaMoneyBillWave className="text-base" />
                                </div>
                                <div>
                                    <h1 className="text-2xl font-semibold text-[#212121] tracking-tight">
                                        {isEditMode ? "Edit" : "Add"} Salary Configuration
                                    </h1>
                                    <p className="text-xs text-[#64748B] font-normal mt-0.5">
                                        {isEditMode ? "Update" : "Setup"} the salary structure for this employee
                                    </p>
                                </div>
                            </div>
                        </div>
                        
                        {/* 🔹 LPA Reference Card */}
                        {employeeInfo.annualCTC > 0 && (
                            <div className="mb-6 p-4 bg-gradient-to-r from-primary/5 to-primary/10 rounded-xl border border-primary/20 flex flex-wrap items-center justify-between gap-4">
                                <div>
                                    <p className="text-[10px] text-primary font-bold uppercase tracking-wider mb-1">Employee Reference</p>
                                    <h3 className="text-lg font-bold text-[#212121]">{employeeInfo.name}</h3>
                                </div>
                                <div className="flex gap-6">
                                    <div className="text-center">
                                        <p className="text-[10px] text-[#64748B] font-semibold uppercase tracking-wider">Annual CTC</p>
                                        <p className="text-md font-bold text-primary">{employeeInfo.annualCTC} LPA</p>
                                    </div>
                                    <div className="text-center border-l border-primary/20 pl-6">
                                        <p className="text-[10px] text-[#64748B] font-semibold uppercase tracking-wider">Gross Monthly</p>
                                        <p className="text-md font-bold text-primary">₹{employeeInfo.monthlySalary.toLocaleString('en-IN')}</p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleSyncLPA}
                                    className="px-4 py-2 bg-primary text-white text-xs font-bold rounded-lg hover:bg-primary-hover shadow-sm transition-all"
                                >
                                    Auto-Sync Components
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Form Card */}
                    <div className="bg-white rounded-lg shadow-sm border border-[#E5E7EB] p-6">
                        <form onSubmit={handleSubmit} className="space-y-5">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                {/* Department */}
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 text-sm font-medium text-[#212121]">
                                        <FaBuilding className="text-primary" />
                                        Department
                                    </label>
                                    <select
                                        name="department"
                                        value={salary.department}
                                        onChange={handleDepartment}
                                        className="w-full px-3 py-2.5 bg-white border border-[#E5E7EB] rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] transition-all duration-200 text-sm font-normal text-[#212121]"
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

                                {/* Employee */}
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 text-sm font-medium text-[#212121]">
                                        <FaUser className="text-primary" />
                                        Employee
                                    </label>
                                    <select
                                        name="employeeId"
                                        value={salary.employeeId}
                                        onChange={handleChange}
                                        className="w-full px-3 py-2.5 bg-white border border-[#E5E7EB] rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] transition-all duration-200 text-sm font-normal text-[#212121] disabled:bg-[#F4F5F7] disabled:text-[#94A3B8]"
                                        required
                                        disabled={!salary.department}
                                    >
                                        <option value="">Select Employee</option>
                                        {employees.length > 0 ? (
                                            employees.map((emp) => (
                                                <option key={emp._id} value={emp._id}>
                                                    {emp.name || emp.userId?.name} (ID: {emp.employeeId})
                                                </option>
                                            ))
                                        ) : (
                                            <option disabled>No employees found</option>
                                        )}
                                    </select>
                                </div>

                                {/* Basic Salary */}
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 text-sm font-medium text-[#212121]">
                                        <FaRupeeSign className="text-primary" />
                                        Basic Salary
                                    </label>
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] font-medium">₹</span>
                                        <input
                                            type="number"
                                            name="basicSalary"
                                            placeholder="0.00"
                                            value={salary.basicSalary}
                                            onChange={handleChange}
                                            className="w-full pl-7 pr-3 py-2.5 bg-white border border-[#E5E7EB] rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] transition-all duration-200 text-sm font-normal text-[#212121] placeholder:text-[#94A3B8]"
                                            required
                                            min="0"
                                            step="0.01"
                                        />
                                    </div>
                                </div>

                                {/* Allowances */}
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 text-sm font-medium text-[#212121]">
                                        <FaPlusCircle className="text-primary" />
                                        Allowances
                                    </label>
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] font-medium">₹</span>
                                        <input
                                            type="number"
                                            name="allowances"
                                            placeholder="0.00"
                                            value={salary.allowances}
                                            onChange={handleChange}
                                            className="w-full pl-7 pr-3 py-2.5 bg-white border border-[#E5E7EB] rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] transition-all duration-200 text-sm font-normal text-[#212121] placeholder:text-[#94A3B8]"
                                            required
                                            min="0"
                                            step="0.01"
                                        />
                                    </div>
                                </div>

                                {/* Deductions */}
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 text-sm font-medium text-[#212121]">
                                        <FaMinusCircle className="text-primary" />
                                        Deductions
                                    </label>
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B] font-medium">₹</span>
                                        <input
                                            type="number"
                                            name="deductions"
                                            placeholder="0.00"
                                            value={salary.deductions}
                                            onChange={handleChange}
                                            className="w-full pl-7 pr-3 py-2.5 bg-white border border-[#E5E7EB] rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] transition-all duration-200 text-sm font-normal text-[#212121] placeholder:text-[#94A3B8]"
                                            required
                                            min="0"
                                            step="0.01"
                                        />
                                    </div>
                                </div>

                                {/* Effective Date */}
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 text-sm font-medium text-[#212121]">
                                        <FaCalendarAlt className="text-primary" />
                                        Effective From
                                    </label>
                                    <input
                                        type="date"
                                        name="effectiveFrom"
                                        value={salary.effectiveFrom}
                                        onChange={handleChange}
                                        className="w-full px-3 py-2.5 bg-white border border-[#E5E7EB] rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:border-[var(--color-primary-hover)] transition-all duration-200 text-sm font-normal text-[#212121]"
                                        required
                                    />
                                </div>
                            </div>

                            {/* Net Salary Display */}
                            {(salary.basicSalary || salary.allowances || salary.deductions) && (
                                <div className="p-4 bg-[#D1C4E9]/10 rounded-lg border border-[#D1C4E9]">
                                    <div className="flex items-center justify-between">
                                        <span className="text-sm font-medium text-[#64748B]">Net Salary:</span>
                                        <span className="text-xl font-semibold text-primary">
                                            ₹{netSalary.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={submitting}
                                className="w-full px-4 py-3 bg-primary hover:bg-primary-hover text-white rounded-lg text-sm font-medium shadow-sm transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {submitting ? (
                                    <>
                                        <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                                        <span>{isEditMode ? "Updating..." : "Setting up..."}</span>
                                    </>
                                ) : (
                                    <>
                                        <FaMoneyBillWave />
                                        <span>{isEditMode ? "Update Structure" : "Add Structure"}</span>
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


