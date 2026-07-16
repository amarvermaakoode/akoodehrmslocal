"use client";
import logger from "@/utils/logger";

import axios from "@/utils/axios";
import { SERVER_BASE_URL } from "@/config/apiConfig";
import { useParams, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import {
  FaUser,
  FaBriefcase,
  FaPhone,
  FaEnvelope,
  FaFileAlt,
  FaArrowLeft,
  FaIdCard,
  FaBuilding,
  FaHeart,
  FaCalendarAlt,
  FaExclamationCircle,
  FaCheckCircle,
  FaTimesCircle,
  FaEye,
  FaInfoCircle,
  FaShieldAlt,
  FaVenusMars,
  FaBox
} from "react-icons/fa";
import CompanyAssetsTab from "@/components/assets/CompanyAssetsTab";

import { useAuth } from "@/context/AuthContext";
import StatusModal from "@/components/ui/StatusModal";
import { showError, showSuccess } from "@/utils/toast";
import UserAvatar from "@/components/ui/UserAvatar";
import { fetchDepartments } from "@/utils/EmployeeHelper";


export default function ViewEmployeePage() {
  const { id } = useParams();
  const router = useRouter();
  const { user: currentUser } = useAuth();
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("personal");
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [statusModal, setStatusModal] = useState({
    isOpen: false,
    title: "",
    message: "",
    type: "success",
  });
  const [previewDoc, setPreviewDoc] = useState(null);


  const getBasePath = () => {
    if (currentUser?.role === "superadmin") return "/super-admin-dashboard";
    return "/hr-dashboard";
  };

  const basePath = getBasePath();

  useEffect(() => {
    const fetchEmployee = async () => {
      try {
        setLoading(true);
        setError(null);

        const res = await axios.get(
          `/employee/${id}`
        );

        if (res.data.success && res.data.employee) {
          setEmployee(res.data.employee);
        } else {
          setError("Employee record not found.");
        }
      } catch (error) {
        logger.error("Error fetching employee:", error);
        setError(`Failed to fetch employee details: ${error.response?.data?.message || error.message}`);
      } finally {
        setLoading(false);
      }
    };

    if (id) fetchEmployee();
  }, [id]);

  const handleVerifyContact = async (status) => {
    try {
      setIsActionLoading(true);
      const res = await axios.patch(`/employee/${id}/verify-contact`, { status, remarks });
      if (res.data.success) {
        setStatusModal({
          isOpen: true,
          title: "Update Successful",
          message: `Contact information ${status.toLowerCase()}!`,
          type: "success"
        });
        setRemarks("");
        // Refresh employee data
        const refreshRes = await axios.get(`/employee/${id}`);
        setEmployee(refreshRes.data.employee);
      }
    } catch (error) {
      setStatusModal({
        isOpen: true,
        title: "Update Failed",
        message: error.response?.data?.message || "Failed to update status",
        type: "error"
      });
    } finally {
      setIsActionLoading(false);
    }

  };

  const handleVerifyDocument = async (docType, status) => {
    try {
      setIsActionLoading(true);
      const res = await axios.patch(`/employee/${id}/verify-document`, { docType, status, remarks });
      if (res.data.success) {
        setPreviewDoc(null);
        setStatusModal({
          isOpen: true,
          title: "Verification Updated",
          message: `Document ${status.toLowerCase()}!`,
          type: "success"
        });
        setRemarks("");
        // Refresh employee data
        const refreshRes = await axios.get(`/employee/${id}`);
        setEmployee(refreshRes.data.employee);
      }
    } catch (error) {
      setStatusModal({
        isOpen: true,
        title: "Action Failed",
        message: error.response?.data?.message || "Failed to update document status",
        type: "error"
      });
    } finally {
      setIsActionLoading(false);
    }

  };
  
  const handleViewDocument = (doc) => {
    if (!doc.path) return;
    setPreviewDoc(doc);
  };


  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#F4F5F7]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--color-primary)]"></div>
      </div>
    );
  }

  if (error || !employee) {
    return (
      <div className="p-6 min-h-screen bg-[#F4F5F7]">
        <div className="max-w-4xl mx-auto">
          <button
            onClick={() => router.push(`${basePath}/employees`)}
            className="flex items-center gap-2 text-[#64748B] hover:text-primary transition-colors mb-6 font-medium"
          >
            <FaArrowLeft /> Back to Employee List
          </button>
          <div className="bg-white rounded-2xl shadow-sm border border-red-100 p-8 flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center text-red-500">
              <FaExclamationCircle className="text-xl" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#212121]">Error Loading Employee</h3>
              <p className="text-[#64748B] text-sm mt-1">{error || "Employee details not found"}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }



  const tabs = [
    { id: "personal", label: "Personal Info", icon: FaUser },
    { id: "job", label: "Job Info", icon: FaBriefcase },
    { id: "contact", label: "Contact", icon: FaPhone },
    { id: "documents", label: "Documents", icon: FaFileAlt },
    { id: "bank-details", label: "Bank Details", icon: FaShieldAlt },
    { id: "company-assets", label: "Company Assets", icon: FaBox },
  ];

  if ((currentUser?.role === "hr" || currentUser?.role === "superadmin") &&
      (employee.status === "INACTIVE" || employee.status === "TERMINATED" || employee.exitDetails?.exitType || employee.exitDetails?.terminationCategory)) {
    tabs.push({ id: "exit-info", label: "Exit Information", icon: FaExclamationCircle });
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-6 md:p-8">
      <div className="max-w-6xl mx-auto space-y-8">

        {/* Back Button */}
        <button
          onClick={() => router.push(`${basePath}/employees`)}
          className="group flex items-center gap-2 text-[#64748B] hover:text-primary transition-all font-bold text-xs uppercase tracking-widest"
        >
          <FaArrowLeft className="group-hover:-translate-x-1 transition-transform" /> Back to Employees
        </button>

        {/* 🎯 Identity Header */}
        <div className="bg-white rounded-[32px] shadow-sm border border-gray-100 p-8 hover:shadow-md transition-shadow duration-500">
          <div className="flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="flex flex-col md:flex-row items-center gap-8 text-center md:text-left">
              {/* Profile Photo */}
              <div className="relative group">
                <UserAvatar
                  image={employee.image}
                  name={employee.name}
                  className="w-28 h-28"
                  ringClass="border-4 border-gray-50 shadow-md transition-transform group-hover:scale-105 duration-500 rounded-full"
                />
              </div>

              {/* Identity Information */}
              <div>
                <h1 className="text-2xl font-bold text-[#0F172A] capitalize mb-1 tracking-tight">
                  {employee.name}
                </h1>
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-[#64748B] mb-4">
                  <span className="bg-primary/5 text-primary px-3 py-1 rounded-lg text-[11px] font-bold border border-primary/10 uppercase tracking-wider">
                    {employee.designation || "HR"}
                  </span>
                  <span className="text-gray-300 hidden md:block">•</span>
                  <span className="text-xs font-semibold tracking-wide">{employee.departmentName || "General Department"}</span>
                  <span className="text-gray-300 hidden md:block">•</span>
                  <span className="font-mono text-[11px] font-bold opacity-60">ID: {employee.employeeId}</span>
                </div>
                
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
                  {employee.status === "INACTIVE" ? (
                    <span className="inline-flex items-center px-3 py-1 rounded-lg text-[10px] font-bold bg-orange-50 text-orange-700 border border-orange-100 uppercase tracking-tighter">
                      <span className="w-1.5 h-1.5 bg-orange-500 rounded-full mr-2"></span>
                      Inactive Profile
                    </span>
                  ) : employee.status === "TERMINATED" ? (
                    <span className="inline-flex items-center px-3 py-1 rounded-lg text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-100 uppercase tracking-tighter">
                      <span className="w-1.5 h-1.5 bg-rose-500 rounded-full mr-2"></span>
                      Terminated Profile
                    </span>
                  ) : employee.status === "PENDING" ? (
                    <span className="inline-flex items-center px-3 py-1 rounded-lg text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-100 uppercase tracking-tighter">
                      <span className="w-1.5 h-1.5 bg-blue-500 rounded-full mr-2"></span>
                      Pending Profile
                    </span>
                  ) : employee.status === "REJECTED" ? (
                    <span className="inline-flex items-center px-3 py-1 rounded-lg text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200 uppercase tracking-tighter">
                      <span className="w-1.5 h-1.5 bg-slate-500 rounded-full mr-2"></span>
                      Rejected Profile
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-3 py-1 rounded-lg text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100 uppercase tracking-tighter">
                      <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full mr-2"></span>
                      Active Profile
                    </span>
                  )}
                  
                  {/* 🟢 Overall Verification Badge */}
                  {employee.verificationStatus === "verified" ? (
                    <span className="inline-flex items-center px-3 py-1 rounded-lg text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-100 uppercase tracking-tighter">
                      <FaCheckCircle className="mr-1.5" /> Fully Verified
                    </span>
                  ) : employee.verificationStatus === "pending" ? (
                    <span className="inline-flex items-center px-3 py-1 rounded-lg text-[10px] font-bold bg-primary text-white uppercase tracking-tighter shadow-sm">
                      <FaExclamationCircle className="mr-1.5" /> Action Required
                    </span>
                  ) : employee.verificationStatus === "rejected" ? (
                    <span className="inline-flex items-center px-3 py-1 rounded-lg text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-100 uppercase tracking-tighter">
                      <FaTimesCircle className="mr-1.5" /> Rejected Items
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="hidden lg:block border-l border-gray-100 pl-8 py-2">
              <div className="bg-slate-50 border border-slate-100 px-6 py-4 rounded-2xl flex items-center gap-4">
                 <div className="text-right">
                    <p className="text-[10px] font-bold text-[#64748B] uppercase tracking-widest opacity-50">Profile Status</p>
                    <p className="text-sm font-bold text-[#0F172A]">{employee.verificationStatus === "verified" ? "COMPLETED" : "IN REVIEW"}</p>
                 </div>
                 <div className={`w-3 h-3 rounded-full ${employee.verificationStatus === "verified" ? "bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]" : "bg-primary animate-pulse shadow-[0_0_10px_rgba(99,102,241,0.5)]"}`}></div>
              </div>
            </div>
          </div>
        </div>

        {/* 🎯 Tab Navigation */}
        <div className="bg-white rounded-[32px] shadow-sm border border-gray-100 overflow-hidden">
          <div className="border-b border-gray-100 bg-gray-50/30">
            <div className="flex overflow-x-auto scrollbar-hide px-4">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2.5 px-8 py-5 font-bold text-[13px] whitespace-nowrap transition-all duration-300 border-b-2 ${activeTab === tab.id
                      ? "border-primary text-primary bg-white shadow-[0_-4px_10px_rgba(0,0,0,0.02)]"
                      : "border-transparent text-[#64748B] hover:text-[#0F172A] hover:bg-white"
                      }`}
                  >
                    <Icon className={`text-base transition-transform duration-300 ${activeTab === tab.id ? "scale-110" : ""}`} />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 🎯 Tab Content */}
          <div className="p-8 md:p-10">
            {activeTab === "personal" && <PersonalInfoTab employee={employee} />}
            {activeTab === "job" && (
              <JobInfoTab 
                employee={employee} 
                setEmployee={setEmployee} 
                currentUser={currentUser} 
              />
            )}
            {activeTab === "contact" && (
              <ContactTab 
                employee={employee} 
                setEmployee={setEmployee}
                currentUser={currentUser}
                onVerify={handleVerifyContact}
                loading={isActionLoading}
                remarks={remarks}
                setRemarks={setRemarks}
              />
            )}
            {activeTab === "documents" && (
              <DocumentsTab 
                employee={employee} 
                onView={handleViewDocument}
              />
            )}
            {activeTab === "bank-details" && (
              <BankDetailsTab 
                employee={employee} 
                setEmployee={setEmployee}
                currentUser={currentUser}
              />
            )}
            {activeTab === "company-assets" && (
              <CompanyAssetsTab employee={employee} currentUserRole={currentUser?.role} />
            )}
            {activeTab === "exit-info" && <ExitInfoTab employee={employee} />}
          </div>
        </div>

      </div>

      <DocumentPreviewModal 
        isOpen={!!previewDoc}
        onClose={() => setPreviewDoc(null)}
        doc={previewDoc}
        remarks={remarks}
        setRemarks={setRemarks}
        onVerify={handleVerifyDocument}
        loading={isActionLoading}
      />

      <StatusModal 
        isOpen={statusModal.isOpen}
        onClose={() => setStatusModal(prev => ({ ...prev, isOpen: false }))}
        title={statusModal.title}
        message={statusModal.message}
        type={statusModal.type}
      />
    </div>

  );
}

// 📋 Personal Information Tab
function PersonalInfoTab({ employee }) {
  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
        <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-500 shadow-sm">
          <FaUser size={18} />
        </div>
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">Personal Information</h2>
          <p className="text-xs text-[#64748B]">Permanent identity and primary details</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <InfoField label="Full Name" value={employee.name} icon={<FaUser />} />
        <InfoField label="Date of Birth" value={employee.dobFormatted} icon={<FaCalendarAlt />} />
        <InfoField label="Gender" value={employee.gender} icon={<FaVenusMars />} />
        <InfoField label="Marital Status" value={employee.maritalStatus} icon={<FaHeart />} />
      </div>
    </div>
  );
}

// 💼 Job Information Tab
function JobInfoTab({ employee, setEmployee, currentUser }) {
  const [isEditing, setIsEditing] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [managers, setManagers] = useState([]);
  const [activeEmployees, setActiveEmployees] = useState([]);

  const formatDateForInput = (dateString) => {
    if (!dateString) return "";
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return "";
    return d.toISOString().split('T')[0];
  };

  const [formData, setFormData] = useState({
    employeeId: employee.employeeId || "",
    department: employee.department?._id || employee.department || "",
    designation: employee.designation || "",
    managerId: employee.managerId?._id || employee.managerId || "",
    reportingManagerId: employee.reportingManagerId?._id || employee.reportingManagerId || "",
    role: employee.userId?.role || "",
    isReportingManager: employee.isReportingManager || false,
    joiningDate: formatDateForInput(employee.joiningDate),
    onboardingDate: formatDateForInput(employee.onboardingDate),
    annualCTC: employee.annualCTC || "",
    stipendAmount: employee.stipendAmount || "",
  });

  useEffect(() => {
    if (isEditing) {
      const loadOptions = async () => {
        try {
          const [deps, managersRes, employeesRes] = await Promise.all([
            fetchDepartments(),
            axios.get("/employee/managers"),
            axios.get("/employee?status=APPROVED&isReportingManager=true")
          ]);
          setDepartments(deps || []);
          if (managersRes.data.success) {
            setManagers(managersRes.data.managers || []);
          }
          if (employeesRes.data.success) {
            setActiveEmployees(employeesRes.data.employees || []);
          }
        } catch (err) {
          logger.error("Error loading job options:", err);
        }
      };
      loadOptions();
    }
  }, [isEditing]);

  const selectedDep = departments?.find(d => d._id === formData.department);
  const depName = selectedDep ? selectedDep.dep_name : (employee.departmentName || "");
  const isResearchAndInnovation = depName === "Research & Innovation" || depName === "Research and Innovation";

  const handleSave = async () => {
    try {
      setSaveLoading(true);
      const res = await axios.put(`/employee/${employee._id}`, formData);
      if (res.data.success) {
        setEmployee(res.data.employee);
        setIsEditing(false);
        showSuccess("Job information updated successfully");
      }
    } catch (error) {
      showError(error.response?.data?.message || "Failed to update job details");
    } finally {
      setSaveLoading(false);
    }
  };

  const hasEditAccess = currentUser?.role === "hr" || currentUser?.role === "superadmin";

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-500 shadow-sm">
            <FaBriefcase size={18} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#0F172A]">Job Information</h2>
            <p className="text-xs text-[#64748B]">Employment and organizational records</p>
          </div>
        </div>

        {hasEditAccess && (
          <div className="flex items-center gap-4">
            {!isEditing ? (
              <button 
                onClick={() => setIsEditing(true)} 
                className="text-primary text-xs font-bold hover:underline bg-white border border-gray-200 px-3 py-1.5 rounded-lg shadow-sm hover:bg-gray-50 transition-colors"
              >
                Edit
              </button>
            ) : (
              <div className="flex gap-3 text-xs font-bold">
                <button 
                  onClick={() => {
                    setIsEditing(false);
                    // Reset form data
                    setFormData({
                      employeeId: employee.employeeId || "",
                      department: employee.department?._id || employee.department || "",
                      designation: employee.designation || "",
                      managerId: employee.managerId?._id || employee.managerId || "",
                      reportingManagerId: employee.reportingManagerId?._id || employee.reportingManagerId || "",
                      role: employee.userId?.role || "",
                      isReportingManager: employee.isReportingManager || false,
                      joiningDate: formatDateForInput(employee.joiningDate),
                      onboardingDate: formatDateForInput(employee.onboardingDate),
                      annualCTC: employee.annualCTC || "",
                      stipendAmount: employee.stipendAmount || "",
                    });
                  }} 
                  className="text-gray-400 hover:text-gray-600 transition-colors bg-white border border-gray-200 px-3 py-1.5 rounded-lg shadow-sm hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleSave} 
                  disabled={saveLoading} 
                  className="text-white bg-primary hover:bg-primary-hover px-3 py-1.5 rounded-lg shadow-sm transition-colors"
                >
                  {saveLoading ? "Saving..." : "Save"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {isEditing ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Employee ID */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">Employee ID</label>
            <input 
              type="text" 
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium"
              value={formData.employeeId} 
              onChange={e => setFormData({ ...formData, employeeId: e.target.value })} 
            />
          </div>

          {/* Department */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">Department</label>
            <select 
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium"
              value={formData.department} 
              onChange={e => setFormData({ ...formData, department: e.target.value })}
            >
              <option value="">Select Department</option>
              {departments.map((dep) => (
                <option key={dep._id} value={dep._id}>{dep.dep_name}</option>
              ))}
            </select>
          </div>

          {/* Designation */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">Designation</label>
            <input 
              type="text" 
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium"
              value={formData.designation} 
              onChange={e => setFormData({ ...formData, designation: e.target.value })} 
            />
          </div>

          {/* Role */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">Role</label>
            <select 
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium"
              value={formData.role} 
              onChange={e => setFormData({ ...formData, role: e.target.value })}
            >
              <option value="">Select Role</option>
              <option value="hr">HR</option>
              <option value="manager">Manager</option>
              <option value="employee">Employee</option>
              <option value="superadmin">Super Admin</option>
            </select>
          </div>

          {/* Manager */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">Manager</label>
            <select 
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium"
              value={formData.managerId} 
              onChange={e => setFormData({ ...formData, managerId: e.target.value })}
            >
              <option value="">No Manager</option>
              {managers
                .filter(m => m._id !== employee.userId?._id)
                .map((manager) => (
                  <option key={manager._id} value={manager._id}>{manager.name}</option>
                ))}
            </select>
          </div>

          {/* Reporting Manager */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">Reporting Manager</label>
            <select 
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium"
              value={formData.reportingManagerId} 
              onChange={e => setFormData({ ...formData, reportingManagerId: e.target.value })}
            >
              <option value="">No Reporting Manager</option>
              {activeEmployees
                .filter(e => e._id !== employee._id)
                .map((emp) => (
                  <option key={emp._id} value={emp._id}>{emp.name} ({emp.employeeId || emp.id})</option>
                ))}
            </select>
          </div>

          {/* Date of Join */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">Date of Join</label>
            <input 
              type="date" 
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium"
              value={formData.joiningDate} 
              onChange={e => setFormData({ ...formData, joiningDate: e.target.value })} 
            />
          </div>

          {/* Onboarding Date */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">Onboarding Date (Historical)</label>
            <input 
              type="date" 
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium"
              value={formData.onboardingDate} 
              onChange={e => setFormData({ ...formData, onboardingDate: e.target.value })} 
            />
          </div>

          {/* Eligible to be Reporting Manager Checkbox */}
          <div className="flex items-center gap-3 p-4 bg-[#F8FAFC] border border-[#E5E7EB]/60 rounded-xl transition-all md:col-span-2">
            <input
              id="isReportingManager"
              type="checkbox"
              className="w-5 h-5 text-primary border-gray-300 rounded focus:ring-primary cursor-pointer"
              checked={formData.isReportingManager}
              onChange={e => setFormData({ ...formData, isReportingManager: e.target.checked })}
            />
            <label htmlFor="isReportingManager" className="font-semibold text-[#0F172A] cursor-pointer text-sm">
              Eligible to be Reporting Manager
            </label>
          </div>

          {/* Stipend or CTC (LPA) */}
          {isResearchAndInnovation ? (
            <div className="space-y-2 md:col-span-2">
              <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">Monthly Stipend</label>
              <input 
                type="number" 
                className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium"
                value={formData.stipendAmount} 
                onChange={e => setFormData({ ...formData, stipendAmount: e.target.value })} 
                placeholder="Enter Monthly Stipend Amount"
              />
            </div>
          ) : (
            <div className="space-y-2 md:col-span-2">
              <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">CTC (LPA)</label>
              <input 
                type="number" 
                step="0.01"
                className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium"
                value={formData.annualCTC} 
                onChange={e => setFormData({ ...formData, annualCTC: e.target.value })} 
                placeholder="e.g., 6.5"
              />
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <InfoField label="Employee ID" value={employee.employeeId} icon={<FaBriefcase />} />
            <InfoField label="Department" value={employee.departmentName} icon={<FaBuilding />} />
            <InfoField label="Designation" value={employee.designation} icon={<FaShieldAlt />} />
            <InfoField label="Role" value={employee.userId?.role} icon={<FaShieldAlt />} />
            <InfoField label="Manager" value={employee.managerId?.name} icon={<FaUser />} />
            <InfoField label="Reporting Manager" value={employee.reportingManagerId?.name} icon={<FaUser />} />
            <InfoField label="Eligible to be Reporting Manager" value={employee.isReportingManager ? "Yes" : "No"} icon={<FaCheckCircle />} />
            <InfoField label="Date of Join (System Logic)" value={employee.joiningDateFormatted} icon={<FaCalendarAlt />} />
            <InfoField label="Onboarding Date (Historical)" value={employee.onboardingDateFormatted} icon={<FaCalendarAlt />} />
          </div>

          {employee.departmentName === "Research & Innovation" || employee.departmentName === "Research and Innovation" ? (
            (employee.stipendAmount || employee.salary) && (
              <div className="mt-8 pt-6 border-t border-gray-100">
                <h3 className="text-sm font-semibold text-[#64748B] uppercase tracking-wider mb-4">Financial Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="p-4 bg-green-50 rounded-xl border border-green-100">
                    <label className="block text-xs font-bold text-green-700 uppercase mb-1">Monthly Stipend</label>
                    <p className="text-2xl font-bold text-green-800">₹{Number(employee.stipendAmount || employee.salary).toLocaleString('en-IN')} / Month</p>
                  </div>
                </div>
              </div>
            )
          ) : (
            employee.salary && (
              <div className="mt-8 pt-6 border-t border-gray-100">
                <h3 className="text-sm font-semibold text-[#64748B] uppercase tracking-wider mb-4">Financial Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="p-4 bg-green-50 rounded-xl border border-green-100">
                    <label className="block text-xs font-bold text-green-700 uppercase mb-1">Current Salary (Monthly)</label>
                    <p className="text-2xl font-bold text-green-800">₹{employee.salary.toLocaleString('en-IN')}</p>
                  </div>
                </div>
              </div>
            )
          )}
        </>
      )}
    </div>
  );
}

// 📞 Contact Information Tab
function ContactTab({ employee, setEmployee, currentUser, onVerify, loading, remarks, setRemarks }) {
  const isPending = employee.contactInfoStatus === "Pending";
  const [isEditing, setIsEditing] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);
  const [formData, setFormData] = useState({
    personalEmail: employee.personalEmail || "",
    phoneNumber: employee.phoneNumber || "",
    emergencyContact: employee.emergencyContact || "",
    address: employee.address || "",
  });

  const parsePhone = (phoneStr) => {
    if (!phoneStr) return { code: '+91', number: '' };
    const match = phoneStr.match(/^(\+\d{1,4})\s?(.*)$/);
    if (match) {
      return { code: match[1], number: match[2].replace(/\D/g, '') };
    }
    return { code: '+91', number: phoneStr.replace(/\D/g, '') };
  };

  const handleSave = async () => {
    if (formData.personalEmail) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.personalEmail)) {
        showError("Invalid personal email format");
        return;
      }
    }

    const validatePhone = (phone) => {
      if (!phone) return true;
      const sanitized = phone.replace(/[\s-]/g, "");
      if (sanitized.startsWith('+91')) {
        return /^\+91\d{10}$/.test(sanitized);
      }
      return /^\+\d{1,4}\d{6,15}$/.test(sanitized);
    };

    if (formData.phoneNumber && !validatePhone(formData.phoneNumber)) {
      showError("Invalid phone number format. Indian numbers must have 10 digits.");
      return;
    }

    if (formData.emergencyContact && !validatePhone(formData.emergencyContact)) {
      showError("Invalid emergency contact format. Indian numbers must have 10 digits.");
      return;
    }

    try {
      setSaveLoading(true);
      const res = await axios.put(`/employee/${employee._id}`, formData);
      if (res.data.success) {
        setEmployee(res.data.employee);
        setIsEditing(false);
        showSuccess("Contact information updated successfully.");
      }
    } catch (error) {
      showError(error.response?.data?.message || "Failed to update contact info");
    } finally {
      setSaveLoading(false);
    }
  };

  const renderPhoneInput = (field, label) => {
    const { code, number } = parsePhone(formData[field]);
    return (
      <div className="space-y-2">
        <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">{label}</label>
        <div className="flex gap-2">
          <select
            className="w-28 px-3 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm"
            value={code}
            onChange={(e) => {
              const newCode = e.target.value;
              setFormData({ ...formData, [field]: `${newCode} ${number}` });
            }}
          >
            <option value="+91">+91 (IN)</option>
            <option value="+1">+1 (US)</option>
            <option value="+44">+44 (UK)</option>
            <option value="+61">+61 (AU)</option>
            <option value="+971">+971 (AE)</option>
          </select>
          <input
            type="text"
            className="flex-1 px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium"
            value={number}
            onChange={(e) => {
              let newNum = e.target.value.replace(/\D/g, '');
              if (code === '+91') newNum = newNum.slice(0, 10);
              else newNum = newNum.slice(0, 15);
              setFormData({ ...formData, [field]: `${code} ${newNum}` });
            }}
          />
        </div>
      </div>
    );
  };

  const hasEditAccess = currentUser?.role === "hr" || currentUser?.role === "superadmin";

  return (
    <div className="space-y-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-500 shadow-sm transition-transform hover:scale-105">
            <FaPhone size={18} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#0F172A] flex items-center gap-2">
              Contact Information
              {employee.contactInfoStatus === "Verified" && <FaCheckCircle className="text-emerald-500 text-base" />}
            </h2>
            <p className="text-xs text-[#64748B]">Communication channels and primary address</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          {employee.contactInfoStatus && (
            <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border shadow-sm ${
              employee.contactInfoStatus === "Verified" ? "bg-emerald-50 text-emerald-700 border-emerald-100" :
              employee.contactInfoStatus === "Pending" ? "bg-amber-50 text-amber-700 border-amber-100" :
              employee.contactInfoStatus === "Rejected" ? "bg-rose-50 text-rose-700 border-rose-100" :
              "bg-slate-100 text-slate-500 border-slate-200 italic opacity-75"
            }`}>
              {employee.contactInfoStatus === "Pending" ? "Verification Pending" : 
               employee.contactInfoStatus === "Not Submitted" ? "Not Submitted" : 
               employee.contactInfoStatus}
            </span>
          )}

          {hasEditAccess && (
            !isEditing ? (
              <button 
                onClick={() => setIsEditing(true)} 
                className="text-primary text-xs font-bold hover:underline bg-white border border-gray-200 px-3 py-1.5 rounded-lg shadow-sm hover:bg-gray-50 transition-colors"
              >
                Edit
              </button>
            ) : (
              <div className="flex gap-3 text-xs font-bold">
                <button 
                  onClick={() => {
                    setIsEditing(false);
                    // Reset form data
                    setFormData({
                      personalEmail: employee.personalEmail || "",
                      phoneNumber: employee.phoneNumber || "",
                      emergencyContact: employee.emergencyContact || "",
                      address: employee.address || "",
                    });
                  }} 
                  className="text-gray-400 hover:text-gray-600 transition-colors bg-white border border-gray-200 px-3 py-1.5 rounded-lg shadow-sm hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleSave} 
                  disabled={saveLoading} 
                  className="text-white bg-primary hover:bg-primary-hover px-3 py-1.5 rounded-lg shadow-sm transition-colors"
                >
                  {saveLoading ? "Saving..." : "Save"}
                </button>
              </div>
            )
          )}
        </div>
      </div>

      {isPending && (
        <div className="bg-slate-50/50 border border-slate-100 rounded-[32px] p-8 space-y-8 animate-in slide-in-from-top-4 duration-500">
          <div className="flex items-center gap-2.5 text-primary font-bold text-[11px] uppercase tracking-widest">
            <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
            Review Proposed Changes
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <DetailComparison label="Personal Email" oldVal={employee.personalEmail} newVal={employee.pendingContactInfo?.personalEmail} />
            <DetailComparison label="Phone Number" oldVal={employee.phoneNumber} newVal={employee.pendingContactInfo?.phoneNumber} />
            <DetailComparison label="Emergency Contact" oldVal={employee.emergencyContact} newVal={employee.pendingContactInfo?.emergencyContact} />
            <DetailComparison label="Address" oldVal={employee.address} newVal={employee.pendingContactInfo?.address} fullWidth />
          </div>

          <div className="space-y-6 pt-8 border-t border-slate-200/60">
            <div className="max-w-2xl">
              <label className="block text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-2.5 ml-1">Verification Remarks</label>
              <textarea 
                placeholder="Briefly explain the reason for approval or rejection..."
                className="w-full px-5 py-4 bg-white border border-gray-200 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-sm min-h-[100px]"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-4">
              <button 
                onClick={() => onVerify("Rejected")}
                disabled={loading}
                className="flex-1 min-w-[160px] py-4 bg-white border border-rose-100 text-rose-600 rounded-2xl text-sm font-bold hover:bg-rose-50 hover:border-rose-200 transition-all shadow-sm active:scale-[0.98] disabled:opacity-50"
              >
                Reject Update
              </button>
              <button 
                onClick={() => onVerify("Verified")}
                disabled={loading}
                className="flex-[1.5] min-w-[200px] py-4 bg-primary text-white rounded-2xl text-sm font-bold hover:bg-primary-hover shadow-lg shadow-primary/20 transition-all active:scale-[0.98] disabled:opacity-50"
              >
                Approve & Finalize
              </button>
            </div>
          </div>
        </div>
      )}

      {isEditing ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <InfoField label="Official Email" value={employee.userId?.email} icon={<FaEnvelope />} />
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">Personal Email</label>
            <input 
              type="email"
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium"
              value={formData.personalEmail} 
              onChange={e => setFormData({ ...formData, personalEmail: e.target.value })} 
            />
          </div>
          {renderPhoneInput('phoneNumber', 'Phone Number')}
          {renderPhoneInput('emergencyContact', 'Emergency Contact')}
          <div className="md:col-span-2 space-y-2">
            <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">Address</label>
            <textarea 
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium" 
              rows={3}
              value={formData.address} 
              onChange={e => setFormData({ ...formData, address: e.target.value })} 
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <InfoField label="Official Email" value={employee.userId?.email} icon={<FaEnvelope />} />
          <InfoField label="Personal Email" value={employee.personalEmail} icon={<FaEnvelope />} />
          <InfoField label="Phone Number" value={employee.phoneNumber} icon={<FaPhone />} />
          <InfoField label="Emergency Contact" value={employee.emergencyContact} icon={<FaPhone />} />
          <InfoField label="Address" value={employee.address} fullWidth icon={<FaBuilding />} />
        </div>
      )}
    </div>
  );
}

function DetailComparison({ label, oldVal, newVal, fullWidth = false }) {
  const isChanged = newVal !== undefined && newVal !== oldVal;
  return (
      <div className={`group rounded-[24px] overflow-hidden transition-all duration-300 ${isChanged ? "bg-white border-2 border-primary shadow-md p-6" : "bg-gray-50/50 border border-gray-100 p-6 opacity-60"} ${fullWidth ? "md:col-span-2" : ""}`}>
          <label className={`text-[11px] font-bold uppercase tracking-widest mb-4 block ${isChanged ? "text-primary" : "text-[#64748B]"}`}>{label}</label>
          <div className="space-y-4">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold text-[#64748B] uppercase opacity-50">Current Value</span>
                <p className="text-sm font-medium text-[#1E293B] italic underline decoration-gray-200 underline-offset-4">{oldVal || "Not Set"}</p>
              </div>
              {isChanged && (
                <div className="flex flex-col gap-1 pt-2 border-t border-primary/10">
                  <span className="text-[10px] font-bold text-primary uppercase">Proposed Update</span>
                  <p className="text-lg font-bold text-slate-900 flex items-center gap-2">
                     <span className="w-1.5 h-1.5 bg-primary rounded-full"></span>
                     {newVal}
                  </p>
                </div>
              )}
          </div>
      </div>
  );
}

// 📄 Documents Tab
function DocumentsTab({ employee, onView }) {
  const documents = [
    { id: "appointmentLetter", name: "Appointment Letter", path: employee.appointmentLetter, icon: <FaFileAlt className="text-blue-500" />, status: employee.appointmentLetterStatus, remarks: employee.appointmentLetterRemarks },
    { id: "idProof", name: "ID Proof", path: employee.idProof, icon: <FaShieldAlt className="text-indigo-500" />, status: employee.idProofStatus, remarks: employee.idProofRemarks },
    { id: "addressProof", name: "Address Proof", path: employee.addressProof, icon: <FaBuilding className="text-emerald-500" />, status: employee.addressProofStatus, remarks: employee.addressProofRemarks },
    { id: "highestQualification", name: "Highest Qualification", path: employee.highestQualification, icon: <FaFileAlt className="text-amber-500" />, status: employee.highestQualificationStatus, remarks: employee.highestQualificationRemarks },
  ];

  return (
    <div className="space-y-10">
      <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
        <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-500 shadow-sm">
          <FaFileAlt size={18} />
        </div>
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">Documents</h2>
          <p className="text-xs text-[#64748B]">Professional records and identity proofs</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {documents.map((doc) => (
          <div
            key={doc.id}
            className={`group bg-white border rounded-[32px] p-8 transition-all duration-300 ${
              doc.status === "Pending" ? "border-primary shadow-lg shadow-primary/5 ring-4 ring-primary/5" : "border-gray-100 hover:border-primary/20 hover:shadow-md"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-5">
                <div className="w-14 h-14 bg-gray-50 rounded-2xl flex items-center justify-center text-xl shadow-inner group-hover:bg-white transition-colors">
                  {doc.icon}
                </div>
                <div>
                  <h3 className="font-bold text-[#0F172A] tracking-tight">{doc.name}</h3>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className={`px-2.5 py-0.5 rounded-lg text-[9px] font-bold uppercase tracking-widest border ${
                      !doc.path ? "bg-gray-100 text-gray-500 border-gray-200" :
                      doc.status === "Verified" ? "bg-emerald-50 text-emerald-700 border-emerald-100" :
                      doc.status === "Pending" ? "bg-amber-50 text-amber-700 border-amber-100" :
                      doc.status === "Rejected" ? "bg-rose-50 text-rose-700 border-rose-100" :
                      "bg-amber-50 text-amber-700 border-amber-100"
                    }`}>
                      {!doc.path ? "Not Submitted" : (doc.status || "Pending")}
                    </span>
                  </div>
                </div>
              </div>
              {doc.path && (
                <button
                  onClick={() => onView(doc)}
                  className="w-12 h-12 flex items-center justify-center bg-white border border-gray-100 rounded-2xl text-primary hover:bg-primary hover:text-white hover:shadow-lg hover:shadow-primary/30 transition-all duration-300"
                >
                  <FaEye size={18} />
                </button>
              )}
            </div>

            {doc.status === "Rejected" && doc.remarks && (
              <div className="mt-6 p-4 bg-rose-50/50 border border-rose-100 rounded-2xl text-[11px] text-rose-700 flex gap-3 items-start">
                <FaInfoCircle className="mt-0.5 flex-shrink-0" /> 
                <div>
                   <span className="font-bold uppercase text-[9px] mb-1 block opacity-60">Rejection Remark</span>
                   <p className="font-medium italic tracking-tight underline decoration-rose-200 underline-offset-4">{doc.remarks}</p>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// 📝 Info Field Component
function InfoField({ label, value, icon, fullWidth = false }) {
  return (
    <div className={`${fullWidth ? "md:col-span-2" : ""} space-y-2`}>
      <label className="flex items-center gap-2 text-xs font-bold text-[#64748B] uppercase tracking-wider">
        {label}
      </label>
      <div className="group flex items-center gap-3 px-4 py-3 bg-gray-50/50 border border-gray-200 rounded-xl text-[#212121] font-medium transition-all hover:bg-white hover:shadow-sm hover:border-primary">
        <span className="text-[#64748B] group-hover:text-primary transition-colors">
          {icon}
        </span>
        <span className="text-sm truncate">
          {value || "Not Available"}
        </span>
      </div>
    </div>
  );
}

// 🖼️ Document Preview Modal Component
function DocumentPreviewModal({ isOpen, onClose, doc, remarks, setRemarks, onVerify, loading }) {
  if (!isOpen || !doc) return null;

  const isPdf = doc.path?.toLowerCase().endsWith('.pdf');
  const fileUrl = `${SERVER_BASE_URL}/uploads/${encodeURIComponent(doc.path)}`;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-300">
      <div className="bg-white rounded-[32px] shadow-2xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
        {/* Header */}
        <div className="flex items-center justify-between px-8 py-6 border-b border-gray-100">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              {isPdf ? <FaFileAlt /> : <FaShieldAlt />}
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0F172A]">{doc.name}</h3>
              <p className="text-xs text-[#64748B]">Review and verify the uploaded document</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="w-10 h-10 flex items-center justify-center rounded-xl bg-gray-50 text-gray-400 hover:bg-rose-50 hover:text-rose-500 transition-all"
          >
            <FaTimesCircle size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          {/* Preview Area */}
          <div className="flex-1 bg-gray-100/50 p-6 overflow-hidden flex items-center justify-center">
            {isPdf ? (
              <iframe 
                src={fileUrl} 
                className="w-full h-full rounded-xl border border-gray-200 shadow-sm"
                title={doc.name}
              />
            ) : (
              <img 
                src={fileUrl} 
                alt={doc.name} 
                className="max-w-full max-h-full object-contain rounded-xl shadow-lg"
              />
            )}
          </div>

          {/* Action Area */}
          {doc.status === "Pending" && (
            <div className="w-full lg:w-[400px] bg-white border-l border-gray-100 p-8 flex flex-col gap-8">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-primary font-bold text-[11px] uppercase tracking-widest">
                  <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
                  Review Required
                </div>
                <div className="space-y-2">
                  <label className="block text-[10px] font-bold text-[#64748B] uppercase tracking-widest ml-1">Reviewer Remarks</label>
                  <textarea 
                    placeholder="Enter document verification feedback..."
                    className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm outline-none focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/5 transition-all shadow-inner min-h-[150px]"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                  />
                </div>
              </div>

              <div className="mt-auto flex flex-col gap-3">
                <button 
                  onClick={() => onVerify(doc.id, "Rejected")}
                  disabled={loading}
                  className="w-full py-4 bg-white border border-rose-100 text-rose-600 rounded-2xl text-[11px] font-bold uppercase tracking-widest hover:bg-rose-50 hover:border-rose-200 transition-all active:scale-[0.98] disabled:opacity-50"
                >
                  Reject Document
                </button>
                <button 
                  onClick={() => onVerify(doc.id, "Verified")}
                  disabled={loading}
                  className="w-full py-4 bg-primary text-white rounded-2xl text-[11px] font-bold uppercase tracking-widest hover:bg-primary-hover shadow-lg shadow-primary/20 transition-all active:scale-[0.98] disabled:opacity-50"
                >
                  Verify & Approve
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function BankDetailsTab({ employee, setEmployee, currentUser }) {
  const [isEditing, setIsEditing] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);

  const [formData, setFormData] = useState({
    bankName: employee.bankName || "",
    accountNumber: employee.accountNumber || "",
    bankIFSC: employee.bankIFSC || "",
    uanNumber: employee.uanNumber || "",
    pfNumber: employee.pfNumber || "",
    panNumber: employee.panNumber || "",
  });

  const handleSave = async () => {
    if (formData.accountNumber && !/^\d+$/.test(formData.accountNumber)) {
      showError("Account number must be numeric only");
      return;
    }
    if (formData.uanNumber && !/^\d+$/.test(formData.uanNumber)) {
      showError("UAN number must be numeric only");
      return;
    }
    if (formData.panNumber) {
      const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i;
      if (!panRegex.test(formData.panNumber)) {
        showError("Invalid PAN number format (e.g., ABCDE1234F)");
        return;
      }
    }
    try {
      setSaveLoading(true);
      const res = await axios.put(`/employee/${employee._id}`, formData);
      if (res.data.success) {
        setEmployee(res.data.employee);
        setIsEditing(false);
        showSuccess("Bank details updated successfully");
      }
    } catch (error) {
      showError(error.response?.data?.message || "Failed to update bank details");
    } finally {
      setSaveLoading(false);
    }
  };

  const handleIFSCChange = (e) => {
    setFormData({ ...formData, bankIFSC: e.target.value.toUpperCase() });
  };

  const handlePANChange = (e) => {
    setFormData({ ...formData, panNumber: e.target.value.toUpperCase() });
  };

  const handleNumericChange = (field, value) => {
    const numericValue = value.replace(/\D/g, '');
    setFormData({ ...formData, [field]: numericValue });
  };

  const depName = typeof employee.department === 'string' 
      ? employee.department 
      : (employee.department?.dep_name || employee.departmentName || "N/A");
  const isResearchAndInnovation = depName === "Research & Innovation" || depName === "Research and Innovation";

  const hasEditAccess = currentUser?.role === "hr" || currentUser?.role === "superadmin";

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-500 shadow-sm">
            <FaShieldAlt size={18} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#0F172A]">Bank Details</h2>
            <p className="text-xs text-[#64748B]">Bank account and financial details</p>
          </div>
        </div>

        {hasEditAccess && (
          <div className="flex items-center gap-4">
            {!isEditing ? (
              <button 
                onClick={() => setIsEditing(true)} 
                className="text-primary text-xs font-bold hover:underline bg-white border border-gray-200 px-3 py-1.5 rounded-lg shadow-sm hover:bg-gray-50 transition-colors"
              >
                Edit
              </button>
            ) : (
              <div className="flex gap-3 text-xs font-bold">
                <button 
                  onClick={() => {
                    setIsEditing(false);
                    // Reset form data
                    setFormData({
                      bankName: employee.bankName || "",
                      accountNumber: employee.accountNumber || "",
                      bankIFSC: employee.bankIFSC || "",
                      uanNumber: employee.uanNumber || "",
                      pfNumber: employee.pfNumber || "",
                      panNumber: employee.panNumber || "",
                    });
                  }} 
                  className="text-gray-400 hover:text-gray-600 transition-colors bg-white border border-gray-200 px-3 py-1.5 rounded-lg shadow-sm hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleSave} 
                  disabled={saveLoading} 
                  className="text-white bg-primary hover:bg-primary-hover px-3 py-1.5 rounded-lg shadow-sm transition-colors"
                >
                  {saveLoading ? "Saving..." : "Save"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {isEditing ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">Bank Name</label>
            <select 
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium"
              value={formData.bankName} 
              onChange={e => setFormData({ ...formData, bankName: e.target.value })}
            >
              <option value="">Select Bank</option>
              <option value="State Bank of India (SBI)">State Bank of India (SBI)</option>
              <option value="HDFC Bank">HDFC Bank</option>
              <option value="ICICI Bank">ICICI Bank</option>
              <option value="Punjab National Bank (PNB)">Punjab National Bank (PNB)</option>
              <option value="Axis Bank">Axis Bank</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">Account Number</label>
            <input 
              type="text" 
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium"
              value={formData.accountNumber} 
              onChange={e => handleNumericChange('accountNumber', e.target.value)} 
              placeholder="Enter account number"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">Bank IFSC</label>
            <input 
              type="text" 
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium"
              value={formData.bankIFSC} 
              onChange={handleIFSCChange} 
              placeholder="Enter IFSC code"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">UAN Number</label>
            <input 
              type="text" 
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium"
              value={formData.uanNumber} 
              onChange={e => handleNumericChange('uanNumber', e.target.value)} 
              placeholder="Enter UAN number"
            />
          </div>

          {!isResearchAndInnovation && (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">PF Number (Member ID)</label>
              <input 
                type="text" 
                className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium"
                value={formData.pfNumber} 
                onChange={e => setFormData({ ...formData, pfNumber: e.target.value })} 
                placeholder="Enter PF number"
              />
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#64748B] uppercase tracking-wider">PAN Number</label>
            <input 
              type="text" 
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all shadow-sm font-medium"
              value={formData.panNumber} 
              onChange={handlePANChange} 
              placeholder="Enter PAN number"
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <InfoField label="Bank Name" value={employee.bankName} icon={<FaBuilding />} />
          <InfoField label="Account Number" value={employee.accountNumber} icon={<FaShieldAlt />} />
          <InfoField label="Bank IFSC" value={employee.bankIFSC} icon={<FaShieldAlt />} />
          <InfoField label="UAN Number" value={employee.uanNumber} icon={<FaShieldAlt />} />
          {!isResearchAndInnovation && (
            <InfoField label="PF Number (Member ID)" value={employee.pfNumber} icon={<FaShieldAlt />} />
          )}
          <InfoField label="PAN Number" value={employee.panNumber} icon={<FaShieldAlt />} />
        </div>
      )}
    </div>
  );
}

function ExitInfoTab({ employee }) {
  const exit = employee.exitDetails || {};
  const isTerminated = employee.status === "TERMINATED";
  const settlement = exit.settlementDetails || {};
  const restoration = exit.restoration || {};

  const formatDurationObj = (dur) => {
    if (!dur) return "N/A";
    if (typeof dur === "string") return dur;
    const { years = 0, months = 0, days = 0 } = dur;
    const parts = [];
    if (years > 0) parts.push(`${years} year${years > 1 ? 's' : ''}`);
    if (months > 0) parts.push(`${months} month${months > 1 ? 's' : ''}`);
    if (days > 0) parts.push(`${days} day${days > 1 ? 's' : ''}`);
    return parts.length > 0 ? parts.join(', ') : '0 days';
  };

  const getDocUrl = (filename) => {
    if (!filename) return null;
    return `${SERVER_BASE_URL}/uploads/${encodeURIComponent(filename)}`;
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      <div className="flex items-center gap-3 pb-4 border-b border-gray-50">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-sm ${isTerminated ? 'bg-rose-500' : 'bg-orange-500'}`}>
          <FaExclamationCircle size={18} />
        </div>
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">
            {isTerminated ? "Termination Details" : "Exit Details"}
          </h2>
          <p className="text-xs text-[#64748B]">Historical records regarding employment exit</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {!isTerminated ? (
          <InfoField label="Exit Type" value={exit.exitType} icon={<FaBriefcase />} />
        ) : (
          <InfoField label="Termination Category" value={exit.terminationCategory} icon={<FaBriefcase />} />
        )}

        <InfoField 
          label="Last Working Day" 
          value={exit.lastWorkingDay ? new Date(exit.lastWorkingDay).toLocaleDateString() : "N/A"} 
          icon={<FaCalendarAlt />} 
        />

        <InfoField 
          label="Employment Duration" 
          value={formatDurationObj(exit.employmentDuration)} 
          icon={<FaCalendarAlt />} 
        />

        {isTerminated && (
          <InfoField label="Rehire Eligibility" value={exit.rehireEligibility} icon={<FaInfoCircle />} />
        )}

        <InfoField 
          label={isTerminated ? "Detailed Reason" : "Exit Reason"} 
          value={exit.reason} 
          fullWidth 
          icon={<FaFileAlt />} 
        />
      </div>

      <div className="mt-8 pt-6 border-t border-gray-100 space-y-6">
        <h3 className="text-sm font-semibold text-[#64748B] uppercase tracking-wider">Settlement Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl">
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Settlement Amount</label>
            <p className="text-xl font-bold text-slate-800">₹{(settlement.amount || 0).toLocaleString('en-IN')}</p>
          </div>
          <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl">
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Status</label>
            <span className={`inline-block px-2.5 py-0.5 rounded-lg text-[9px] font-black uppercase border mt-1 ${
              settlement.status === "Paid" ? "bg-green-50 text-green-700 border-green-100" :
              settlement.status === "Partially Paid" ? "bg-orange-50 text-orange-700 border-orange-100" :
              settlement.status === "Unpaid" ? "bg-rose-50 text-rose-700 border-rose-100" :
              "bg-slate-100 text-slate-700 border-slate-200"
            }`}>
              {settlement.status || "Pending"}
            </span>
          </div>
          <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl">
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Settlement Date</label>
            <p className="text-sm font-bold text-slate-700 mt-1">
              {settlement.date ? new Date(settlement.date).toLocaleDateString() : "N/A"}
            </p>
          </div>
        </div>
        {settlement.remarks && (
          <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl">
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Remarks</label>
            <p className="text-sm text-slate-700 italic">{settlement.remarks}</p>
          </div>
        )}
      </div>

      {exit.documents && Object.values(exit.documents).some(v => !!v) && (
        <div className="mt-8 pt-6 border-t border-gray-100 space-y-4">
          <h3 className="text-sm font-semibold text-[#64748B] uppercase tracking-wider">Exit Documents</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Object.entries(exit.documents).map(([key, val]) => {
              if (!val) return null;
              const docLabel = key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
              return (
                <div key={key} className="flex items-center justify-between p-4 bg-white border border-gray-100 rounded-2xl hover:border-primary/20 hover:shadow-sm transition-all duration-300">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-primary">
                      <FaFileAlt />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-800">{docLabel}</p>
                      <p className="text-[10px] text-slate-400 font-mono truncate max-w-[200px]">{val}</p>
                    </div>
                  </div>
                  <a 
                    href={getDocUrl(val)} 
                    target="_blank" 
                    rel="noreferrer"
                    className="w-10 h-10 flex items-center justify-center bg-slate-50 hover:bg-primary hover:text-white rounded-xl text-slate-500 transition-colors"
                  >
                    <FaEye size={16} />
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {restoration.isRestored && (
        <div className="mt-8 pt-6 border-t border-gray-100">
          <div className="bg-emerald-50 border border-emerald-100 rounded-[20px] p-6 space-y-2">
            <h4 className="text-xs font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
              Restoration Logs
            </h4>
            <p className="text-sm text-emerald-700">
              This employee profile was previously deactivated/terminated but has since been restored.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 text-xs font-semibold text-emerald-800">
              <p>Restored Date: {restoration.restoredAt ? new Date(restoration.restoredAt).toLocaleString() : "N/A"}</p>
              <p>Restored By (ID): {restoration.restoredBy || "N/A"}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
