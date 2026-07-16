"use client";
import logger from "@/utils/logger";

import { useEffect, useState } from "react";
import { fetchDepartments } from "@/utils/EmployeeHelper";
import axios from "@/utils/axios";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  FaUser,
  FaCalendarAlt,
  FaHeart,
  FaBriefcase,
  FaRupeeSign,
  FaBuilding,
  FaEdit,
  FaArrowLeft,
  FaSpinner,
  FaCheckCircle,
  FaExclamationCircle,
  FaUserTie,
  FaUserShield,
  FaVenusMars,
  FaEnvelope,
  FaLock,
  FaKey,
  FaEye,
  FaEyeSlash,
  FaSitemap,
} from "react-icons/fa";
import { toast } from "react-toastify";
import LifecycleModal from "@/components/ui/LifecycleModal";

export default function EditEmployeePage() {
  const router = useRouter();
  const { id } = useParams();
  const { user: currentUser } = useAuth();

  const [employee, setEmployee] = useState({
    name: "",
    maritalStatus: "",
    dob: "",
    designation: "",
    annualCTC: 0,
    stipendAmount: "",
    department: "",
    managerId: "",
    role: "",
    employeeId: "",
    gender: "",
    onboardingDate: "",
    userId: "",
    reportingManagerId: "",
    isReportingManager: false,
  });
  const [departments, setDepartments] = useState(null);
  const [managers, setManagers] = useState([]);
  const [activeEmployees, setActiveEmployees] = useState([]);
  const [pageLoading, setPageLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);

  const getBasePath = () => {
    if (currentUser?.role === "superadmin") return "/super-admin-dashboard";
    return "/hr-dashboard";
  };

  const basePath = getBasePath();

  useEffect(() => {
    const getDepartments = async () => {
      const deps = await fetchDepartments();
      setDepartments(deps);
    };

    const getManagers = async () => {
      try {
        const res = await axios.get("/employee/managers", {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        });
        if (res.data.success) {
          setManagers(res.data.managers || []);
        }
      } catch (error) {
        logger.error("Failed to fetch managers", error);
      }
    };

    const getActiveEmployees = async () => {
      try {
        const res = await axios.get("/employee?status=APPROVED&isReportingManager=true", {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        });
        if (res.data.success) {
          setActiveEmployees(res.data.employees || []);
        }
      } catch (error) {
        logger.error("Failed to fetch active employees", error);
      }
    };

    getDepartments();
    getManagers();
    getActiveEmployees();
  }, []);

  useEffect(() => {
    const fetchEmployee = async () => {
      try {
        setPageLoading(true);
        setError("");
        const res = await axios.get(`/employee/${id}`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        });

        if (res.data.success) {
          const emp = res.data.employee;
          setEmployee((prev) => ({
            ...prev,
            name: emp.userId?.name || "",
            maritalStatus: emp.maritalStatus || "",
            designation: emp.designation || "",
            dob: emp.dob ? emp.dob.slice(0, 10) : "",
            joiningDate: emp.joiningDate ? emp.joiningDate.slice(0, 10) : "",
            annualCTC: emp.annualCTC || 0,
            stipendAmount: emp.stipendAmount || "",
            department: emp.department?._id || "",
            managerId: emp.managerId?._id || emp.managerId || "",
            role: emp.userId?.role || "",
            employeeId: emp.employeeId || "",
            gender: emp.gender || "",
            onboardingDate: emp.onboardingDate ? emp.onboardingDate.slice(0, 10) : "",
            userId: emp.userId?._id || emp.userId || "",
            reportingManagerId: emp.reportingManagerId?._id || emp.reportingManagerId || "",
            isReportingManager: emp.isReportingManager || false,
          }));
        }
      } catch (error) {
        setError("Failed to fetch employee details");
      } finally {
        setPageLoading(false);
      }
    };

    fetchEmployee();
  }, [id]);

  const selectedDep = departments?.find(d => d._id === employee.department);
  const isResearchAndInnovation = selectedDep?.dep_name === "Research & Innovation" || selectedDep?.dep_name === "Research and Innovation";

  useEffect(() => {
    if (employee.department && departments?.length > 0) {
      const selectedDep = departments.find(d => d._id === employee.department);
      if (selectedDep?.dep_name === "Research & Innovation" || selectedDep?.dep_name === "Research and Innovation") {
        setEmployee(prev => ({
          ...prev,
          annualCTC: "",
        }));
      }
    }
  }, [employee.department, departments]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setEmployee((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const response = await axios.put(
        `/employee/${id}`,
        employee,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }
      );

      if (response.data.success) {
        toast.success("Employee updated successfully!");
        setTimeout(() => {
          router.push(`${basePath}/employees`);
        }, 1500);
      }
    } catch (error) {
      const errorMsg = error.response?.data?.error || error.response?.data?.message || "Failed to update employee";
      setError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPasswordClick = () => {
    setIsConfirmModalOpen(true);
  };

  const handleResetPassword = async () => {
    setIsConfirmModalOpen(false);
    setResetting(true);
    try {
      const response = await axios.patch(`/employee/${id}/reset-password`, {}, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      if (response.data.success) {
        toast.success("Password reset successfully!");
        setNewPassword(response.data.newPassword);
        setResetModalOpen(true);
        setShowNewPassword(false);
      }
    } catch (error) {
      const errorMsg = error.response?.data?.message || "Failed to reset password";
      setError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setResetting(false);
    }
  };

  if (pageLoading || !departments || !employee) {
    return (
      <div className="relative min-h-screen overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#F0F9FF] via-[#F8FAFC] to-[#F1F5F9]"></div>
        <div className="relative p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-[#4F46E5] border-t-transparent"></div>
            <p className="mt-4 text-[#64748B] font-medium">Loading employee details...</p>
          </div>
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
                    <FaEdit className="text-lg" />
                  </div>
                  <div>
                    <h1 className="text-3xl font-bold text-[#0F172A] tracking-tight">
                      Edit Employee Details
                    </h1>
                    <p className="text-sm text-[#64748B] font-medium mt-1">
                      Update employee information and personal details
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Form Card */}
          <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-lg border border-[#E5E7EB]/60 p-8">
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
                      value={employee.name}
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
                    {["superadmin", "hr"].includes(currentUser?.role) ? (
                      <select
                        name="role"
                        value={employee.role}
                        onChange={handleChange}
                        className="w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5] transition-all duration-300 text-sm font-medium text-[#0F172A]"
                        required
                      >
                        <option value="">Select Role</option>
                        <option value="hr">HR</option>
                        <option value="manager">Manager</option>
                        <option value="employee">Employee</option>
                        <option value="superadmin">Super Admin</option>
                      </select>
                    ) : (
                      <input
                        type="text"
                        name="role"
                        value={employee.role}
                        readOnly
                        className="w-full px-4 py-3 bg-gray-100/50 border border-[#E5E7EB]/60 rounded-xl shadow-sm text-sm font-medium text-[#64748B] cursor-not-allowed"
                      />
                    )}
                  </div>

                  {/* Department */}
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                      <FaBuilding className="text-[#14B8A6]" />
                      Department
                    </label>
                    <select
                      name="department"
                      value={employee.department}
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
                  {/* Manager */}
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                      <FaUserTie className="text-[#6366F1]" />
                      Manager
                    </label>
                    <select
                      name="managerId"
                      value={employee.managerId}
                      onChange={handleChange}
                      className="w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#6366F1]/20 focus:border-[#6366F1] transition-all duration-300 text-sm font-medium text-[#0F172A]"
                    >
                      <option value="">No Manager</option>
                      {managers
                        .filter(m => m._id !== employee.userId) // Safety: Don't show the employee themselves as a manager
                        .map((manager) => (
                          <option key={manager._id} value={manager._id}>
                            {manager.name}
                          </option>
                        ))}
                    </select>
                  </div>
                  {/* Reporting Manager (Optional) */}
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                      <FaSitemap className="text-[#0EA5E9]" />
                      Reporting Manager <span className="text-[#94A3B8] font-normal text-xs ml-1">(Optional)</span>
                    </label>
                    <select
                      name="reportingManagerId"
                      value={employee.reportingManagerId}
                      onChange={handleChange}
                      className="w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20 focus:border-[#0EA5E9] transition-all duration-300 text-sm font-medium text-[#0F172A]"
                    >
                      <option value="">No Reporting Manager</option>
                      {activeEmployees
                        .filter(e => e._id !== id && e._id !== employee.reportingManagerId?._id) // Basic self-reporting check (id is current employee's id from params)
                        .map((emp) => (
                          <option key={emp._id} value={emp._id}>
                            {emp.name} ({emp.employeeId || emp.id})
                          </option>
                        ))}
                    </select>
                    <p className="text-[10px] text-[#64748B] font-medium ml-1">
                      Dynamic role — leave approvals will route through this person first
                    </p>
                  </div>
                  
                  {/* Reporting Manager Eligibility */}
                  <div className="flex items-center gap-3 p-4 bg-[#F8FAFC] border border-[#E5E7EB]/60 rounded-xl transition-all hover:border-[#4F46E5]/30">
                    <div className="flex items-center h-5">
                      <input
                        id="isReportingManager"
                        name="isReportingManager"
                        type="checkbox"
                        checked={employee.isReportingManager}
                        onChange={handleChange}
                        className="w-5 h-5 text-[#4F46E5] border-gray-300 rounded focus:ring-[#4F46E5] cursor-pointer"
                      />
                    </div>
                    <div className="ml-3 text-sm">
                      <label htmlFor="isReportingManager" className="font-semibold text-[#0F172A] cursor-pointer">
                        Eligible to be Reporting Manager
                      </label>
                      <p className="text-[#64748B] text-[10px] font-medium">
                        Enable this to allow other employees to report to this person
                      </p>
                    </div>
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
                      value={employee.dob}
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
                      value={employee.gender || ""}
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

                  {/* Password Info (Static for Edit) */}
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                      <FaLock className="text-[#6366F1]" />
                      Password
                    </label>
                    <input
                      type="text"
                      value="********"
                      disabled
                      className="w-full px-4 py-3 bg-gray-100/50 border border-[#E5E7EB]/60 rounded-xl shadow-sm text-sm font-medium text-[#64748B] cursor-not-allowed"
                    />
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
                      value={employee.email || ""}
                      readOnly
                      className="w-full px-4 py-3 bg-gray-100/50 border border-[#E5E7EB]/60 rounded-xl shadow-sm text-sm font-medium text-[#64748B] cursor-not-allowed"
                    />
                  </div>

                  {/* Employee ID */}
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                      <FaUserTie className="text-[#6366F1]" />
                      Employee ID
                    </label>
                    <input
                      type="text"
                      name="employeeId"
                      value={employee.employeeId}
                      onChange={handleChange}
                      placeholder="Enter employee ID"
                      className="w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-[#6366F1]/20 focus:border-[#6366F1] transition-all duration-300 text-sm font-medium text-[#0F172A] placeholder:text-[#94A3B8]"
                      required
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
                      value={employee.designation}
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
                          value={employee.stipendAmount}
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
                            value={employee.annualCTC}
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
                            value={employee.annualCTC ? ((parseFloat(employee.annualCTC) * 100000) / 12).toLocaleString('en-IN', { maximumFractionDigits: 2 }) : "0.00"}
                            readOnly
                            className="w-full pl-8 pr-4 py-3 bg-gray-100/50 border border-[#E5E7EB]/60 rounded-xl shadow-sm text-sm font-semibold text-[#64748B] cursor-not-allowed"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {/* Joining Date */}
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                      <FaCalendarAlt className="text-[#22C55E]" />
                      Date of Join
                    </label>
                    <input
                      type="date"
                      name="joiningDate"
                      value={employee.joiningDate}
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
                      value={employee.onboardingDate}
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
                      value={employee.maritalStatus}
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
                    <span>Updating Employee...</span>
                  </>
                ) : (
                  <>
                    <FaEdit />
                    <span>Update Employee Details</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Reset Password Section */}
          <div className="mt-8 bg-white/80 backdrop-blur-xl rounded-2xl shadow-lg border border-[#E5E7EB]/60 p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-1 h-6 bg-[#6366F1] rounded-full"></div>
              <div className="flex items-center gap-2">
                <FaLock className="text-[#6366F1]" />
                <h2 className="text-xl font-bold text-[#0F172A]">Reset Password</h2>
              </div>
            </div>
            
            <div className="p-4 bg-[#F8FAFC] rounded-xl border border-[#E5E7EB] mb-6">
              <p className="text-sm text-[#64748B] leading-relaxed">
                Clicking the button below will generate a new secure password for this employee. 
                The new password will be displayed here temporarily and automatically sent to the employee's email address.
              </p>
            </div>

            <button
              onClick={handleResetPasswordClick}
              disabled={resetting}
              className="flex items-center gap-2 px-6 py-3 bg-white border-2 border-[#6366F1] text-[#6366F1] hover:bg-[#6366F1] hover:text-white rounded-xl text-sm font-bold transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed group"
            >
              {resetting ? (
                <FaSpinner className="animate-spin" />
              ) : (
                <FaKey className="group-hover:rotate-12 transition-transform" />
              )}
              <span>Reset Employee Password</span>
            </button>
          </div>
        </div>
      </div>

      {/* Password Reset Modal */}
      {resetModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 animate-in zoom-in-95 duration-200">
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
                <FaCheckCircle className="text-green-500 text-3xl" />
              </div>
              <h3 className="text-2xl font-bold text-[#0F172A] mb-2">Password Reset Successful</h3>
              <p className="text-sm text-[#64748B] mb-6">
                A new password has been generated and sent to the employee via email.
              </p>
              
              <div className="w-full space-y-2 mb-8">
                <label className="text-xs font-bold text-[#64748B] uppercase tracking-wider block text-left">
                  New Generated Password
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? "text" : "password"}
                    value={newPassword}
                    readOnly
                    className="w-full px-4 py-4 bg-gray-50 border border-gray-200 rounded-xl text-lg font-mono font-bold text-[#0F172A] text-center"
                  />
                  <button
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#4F46E5] transition-colors"
                  >
                    {showNewPassword ? <FaEyeSlash /> : <FaEye />}
                  </button>
                </div>
              </div>

              <button
                onClick={() => setResetModalOpen(false)}
                className="w-full py-4 bg-[#0F172A] text-white rounded-xl font-bold hover:bg-[#1E293B] transition-colors"
              >
                Got it, Close
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Confirmation Modal */}
      <LifecycleModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={handleResetPassword}
        action="resetPassword"
        employeeName={employee.name}
      />
    </div>
  );
}
