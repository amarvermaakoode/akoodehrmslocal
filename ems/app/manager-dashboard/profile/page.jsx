"use client";
import logger from '@/utils/logger';

import axios from "@/utils/axios";
import { SERVER_BASE_URL } from "@/config/apiConfig";
import { useAuth } from "@/context/AuthContext";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";

const ConfirmModal = dynamic(() => import("@/components/ui/ConfirmModal"), { ssr: false });
const CorporatePayslipView = dynamic(() => import("@/components/payroll/CorporatePayslipView"), { ssr: false });

import {
    FaUser,
    FaBriefcase,
    FaPhone,
    FaEnvelope,
    FaBuilding,
    FaFileAlt,
    FaEdit,
    FaShieldAlt,
    FaCalendarCheck,
    FaClipboardList,
    FaMoneyBillWave,
    FaCog,
    FaCamera,
    FaTrash,
    FaUserClock,
    FaUmbrellaBeach,
    FaPlaneArrival
} from "react-icons/fa";
import Tabs from "@/components/ui/Tabs";
import DocumentCard from "@/components/ui/DocumentCard";
import KPICard from "@/components/dashboard/KPICard";
import { showSuccess, showError } from "@/utils/toast";
import { compressImage } from "@/utils/imageCompression";


export default function ManagerProfilePage() {
    const { user } = useAuth() || {};
    const router = useRouter();
    const isRoleManager = user?.role === "manager";
    const personalBasePath = isRoleManager ? "/manager-dashboard" : "/employee-dashboard";
    const [employee, setEmployee] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeTab, setActiveTab] = useState("personal");
    const [selectedPayroll, setSelectedPayroll] = useState(null);
    const [profileImage, setProfileImage] = useState(null);
    const [photoUploading, setPhotoUploading] = useState(false);
    const [showActionMenu, setShowActionMenu] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const actionMenuRef = useRef(null);
    const fileInputRef = useRef(null);

    // Close menu when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (actionMenuRef.current && !actionMenuRef.current.contains(event.target)) {
                setShowActionMenu(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);
    const [dashboardData, setDashboardData] = useState(null);
    const [timeRequests, setTimeRequests] = useState({ total: 0, approved: 0, pending: 0, rejected: 0 });

    useEffect(() => {
        const fetchEmployee = async () => {
            const userId = user?._id || user?.id;
            if (!userId) { setLoading(false); return; }
            try {
                setLoading(true);
                const res = await axios.get(`/employee/user/${userId}`);
                if (res.data.success && res.data.employee) {
                    const emp = res.data.employee;
                    setEmployee(emp);
                    try {
                        const summaryRes = await axios.get(`/employee/dashboard-summary/${emp._id}`);
                        if (summaryRes.data.success) setDashboardData(summaryRes.data.data);
                    } catch (e) { logger.error(e); }
                    try {
                        const leavesRes = await axios.get(`/leave/${userId}`);
                        if (leavesRes.data.success) {
                            const leaves = leavesRes.data.leaves || [];
                            setTimeRequests({
                                total: leaves.length,
                                approved: leaves.filter((l) => l.status === "Approved").length,
                                pending: leaves.filter((l) => l.status === "Pending").length,
                                rejected: leaves.filter((l) => l.status === "Rejected").length,
                            });
                        }
                    } catch (e) { logger.error(e); }
                } else { setError("Record not found."); }
            } catch (error) { logger.error(error); setError("Failed to fetch details"); } finally { setLoading(false); }
        };
        fetchEmployee();
    }, [user]);


    const handlePhotoUpload = async (e) => {
        let file = e.target.files?.[0];
        if (!file) return;
        
        try {
            setPhotoUploading(true);
            
            // Compress image if it's large or high resolution
            if (file.type.startsWith('image/')) {
                file = await compressImage(file, { maxWidth: 1024, maxHeight: 1024, quality: 0.8 });
            }

            const formData = new FormData();
            formData.append("photo", file);

            const res = await axios.post("/setting/upload-profile-photo", formData);
            if (res.data.success) {
                setProfileImage(res.data.profileImage);
                showSuccess("Profile photo updated successfully");
            }
        } catch (err) {
            console.error("Upload Error:", err);
            showError(err.response?.data?.message || "Upload failed");
        } finally {
            setPhotoUploading(false);
        }
    };

    const handlePhotoDelete = async () => {
        try {
            setPhotoUploading(true);
            const res = await axios.delete("/setting/delete-profile-photo");
            if (res.data.success) {
                setProfileImage("");
                if (employee) {
                    setEmployee({ ...employee, userId: { ...employee.userId, profileImage: "" } });
                }
                showSuccess("Profile photo removed successfully");
                setIsDeleteModalOpen(false);
            }
        } catch (err) {
            console.error("Delete Error:", err);
            showError(err.response?.data?.message || "Failed to remove photo");
        } finally {
            setPhotoUploading(false);
        }
    };

    if (loading) return <div className="flex items-center justify-center min-h-screen bg-[#F8FAFC]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div>;
    if (error || !employee) return <div className="p-6"><div className="bg-red-50 border border-red-100 text-red-600 px-4 py-3 rounded-2xl text-sm italic">{error || "Details not found"}</div></div>;

    const tabs = [
        { id: "personal", label: "Personal Info", icon: FaUser },
        { id: "job", label: "Job Info", icon: FaBriefcase },
        { id: "contact-docs", label: "Contact & Documents", icon: FaFileAlt },
        { id: "bank-details", label: "Bank Details", icon: FaShieldAlt },
    ];

    return (
        <div className="min-h-screen bg-[#F8FAFC] p-4 md:p-6 lg:p-8">
            <div className="max-w-6xl mx-auto space-y-6">

                {/* 🎯 Header Card */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                    <div className="flex flex-col md:flex-row items-center gap-6">
                        <div className="relative group shrink-0 w-28 h-28 md:w-32 md:h-32">
                            {(profileImage || employee?.userId?.profileImage) ? (
                                <img
                                    src={profileImage || employee.userId.profileImage}
                                    alt="Profile"
                                    className="w-full h-full border-4 border-white shadow-md bg-[#F8FAFC] block"
                                    style={{
                                        borderRadius: '50%',
                                        objectFit: 'cover',
                                        objectPosition: 'center',
                                    }}
                                    onError={(e) => {
                                        const originalSrc = profileImage || employee.userId.profileImage;
                                        if (originalSrc && !e.target.src.includes("fixed=true")) {
                                            const filename = originalSrc.split('/').pop();
                                            e.target.src = `${SERVER_BASE_URL.replace('/api', '')}/uploads/${filename}?fixed=true`;
                                        } else {
                                            e.currentTarget.onerror = null;
                                            e.currentTarget.src = "/placeholder-avatar.png";
                                        }
                                    }}
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center bg-primary/10 text-primary text-4xl font-black border-4 border-white shadow-md" style={{ borderRadius: '50%' }}>
                                    {employee?.userId?.name?.charAt(0).toUpperCase()}
                                </div>
                            )}

                            <div className="absolute bottom-0 right-0 z-30" ref={actionMenuRef}>
                                <button 
                                    onClick={() => setShowActionMenu(!showActionMenu)}
                                    className="w-8 h-8 bg-primary text-white rounded-full flex items-center justify-center shadow-md cursor-pointer hover:scale-110 transition-all z-30"
                                    title="Edit Photo"
                                >
                                    {photoUploading ? (
                                        <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                    ) : (
                                        <FaEdit size={16} />
                                    )}
                                </button>

                                {showActionMenu && (
                                    <div className="absolute top-full right-0 mt-2 w-48 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 z-50 animate-scale-in">
                                        <button
                                            onClick={() => {
                                                fileInputRef.current.click();
                                                setShowActionMenu(false);
                                            }}
                                            className="w-full px-4 py-2 text-left text-sm font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-2 transition-colors"
                                        >
                                            <FaCamera className="text-primary" size={14} />
                                            Choose Photo
                                        </button>
                                        
                                        {(profileImage || employee?.userId?.profileImage) && (
                                            <button
                                                onClick={() => {
                                                    setIsDeleteModalOpen(true);
                                                    setShowActionMenu(false);
                                                }}
                                                className="w-full px-4 py-2 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition-colors"
                                            >
                                                <FaTrash size={14} />
                                                Remove Photo
                                            </button>
                                        )}
                                    </div>
                                )}
                                
                                <input 
                                    ref={fileInputRef}
                                    type="file" 
                                    accept="image/*" 
                                    className="hidden" 
                                    onChange={handlePhotoUpload} 
                                    disabled={photoUploading} 
                                />
                            </div>
                        </div>

                        <div className="flex-1 text-center md:text-left">
                            <h1 className="text-2xl font-bold text-[#0F172A] mb-1 capitalize truncate">{employee.userId.name}</h1>
                            <div className="flex flex-wrap justify-center md:justify-start items-center gap-3 text-[#64748B] mb-3">
                                <span className="bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded-lg text-[10px] font-bold border border-indigo-100 uppercase tracking-tighter">{employee.designation || "Manager"}</span>
                                <span className="text-gray-300 hidden md:block">•</span>
                                <span className="text-xs font-medium">{employee.department?.dep_name}</span>
                                <span className="text-gray-300 hidden md:block">•</span>
                                <span className="font-mono text-[10px] tracking-widest uppercase opacity-60">ID: {employee.employeeId}</span>
                            </div>
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">
                                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full mr-2"></span> Active Member
                            </span>
                        </div>
                        <button className="flex items-center gap-1.5 px-5 py-2.5 bg-primary text-white rounded-xl text-[13px] font-bold hover:bg-primary-hover shadow-sm transition-all active:scale-95"><FaEdit size={14} /> Profile</button>
                    </div>
                </div>

                {/* 🎯 Summary Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {/* Attendance Card */}
                    <KPICard
                        icon={<FaCalendarCheck />}
                        title="Attendance"
                        color="emerald"
                        href={`${personalBasePath}/my-attendance`}
                        hoverColor="linear-gradient(135deg, rgb(126, 87, 194), rgb(94, 53, 177))"
                        trend={dashboardData?.attendance?.percentage ? `${dashboardData.attendance.percentage}%` : "+0%"}
                        value={
                            <div className="space-y-2 mt-4">
                                {[
                                    { label: "Present days", value: dashboardData?.attendance?.present ?? 0, dot: "bg-emerald-500" },
                                    { label: "Late Marks", value: dashboardData?.attendance?.late ?? 0, dot: "bg-amber-500" },
                                    { label: "Absent", value: dashboardData?.attendance?.absent ?? 0, dot: "bg-rose-500" },
                                    { label: "Leave", value: dashboardData?.attendance?.leave ?? 0, dot: "bg-secondary" },
                                    { label: "WFH", value: dashboardData?.attendance?.wfh ?? 0, dot: "bg-action" }
                                ].map((item, idx) => (
                                    <div key={idx} className="flex items-center justify-between text-[11px]">
                                        <div className="flex items-center gap-2">
                                            <span className={`w-1.5 h-1.5 rounded-full ${item.dot}`}></span>
                                            <span className="text-[#64748B] font-medium">{item.label}</span>
                                        </div>
                                        <span className="font-bold text-[#212121]">{item.value}</span>
                                    </div>
                                ))}
                                <div className="pt-2 border-t border-gray-50 mt-2">
                                    <p className="text-[10px] text-[#94A3B8] font-bold">Total: {dashboardData?.attendance?.workedDays ?? dashboardData?.attendance?.workingDays ?? 0} / {dashboardData?.attendance?.monthTotalWorkingDays ?? 0} Days</p>
                                </div>
                            </div>
                        }
                    />

                    {/* Working Days Card */}
                    <KPICard
                        icon={<FaCalendarCheck />}
                        title="Working Days"
                        color="blue"
                        hoverColor="linear-gradient(135deg, rgb(126, 87, 194), rgb(94, 53, 177))"
                        href={`${personalBasePath}/my-attendance`}
                        trend="+0%"
                         value={`${dashboardData?.attendance?.workedDays ?? dashboardData?.attendance?.workingDays ?? 0} / ${dashboardData?.attendance?.monthTotalWorkingDays ?? 0}`}
                        subtitle="This Month Progress"
                    />

                    {/* Annual Balance Card (Unified) */}
                    <KPICard
                        icon={<FaBriefcase className="text-2xl" />}
                        title={null}
                        hoverColor="linear-gradient(135deg, rgb(126, 87, 194), rgb(94, 53, 177))"
                        href={isRoleManager ? "/manager-dashboard/my-time-requests" : "/employee-dashboard/leaves"}
                        value={
                            !dashboardData ? "..." : (
                                <div className="space-y-4">
                                    <h3 className="text-base font-semibold text-gray-800">
                                        Annual Balance
                                    </h3>

                                    <div className="flex items-baseline justify-between gap-2">
                                        <p className="text-sm text-gray-600 whitespace-nowrap">Sick Leave (SL)</p>
                                        <p className="text-lg font-semibold text-gray-900 whitespace-nowrap">
                                            {dashboardData?.leaveBalance?.sick?.remaining ?? 0} / {dashboardData?.leaveBalance?.sick?.total ?? 0}
                                        </p>
                                    </div>

                                    <div className="flex items-baseline justify-between gap-2">
                                        <p className="text-sm text-gray-600 whitespace-nowrap">Casual Leave (CL)</p>
                                        <p className="text-lg font-semibold text-gray-900 whitespace-nowrap">
                                            {dashboardData?.leaveBalance?.casual?.remaining ?? 0} / {dashboardData?.leaveBalance?.casual?.total ?? 0}
                                        </p>
                                    </div>

                                    <div className="flex items-baseline justify-between gap-2 pt-2 border-t border-gray-100">
                                        <p className="text-sm font-medium text-gray-600 whitespace-nowrap">Earned Leave (EL)</p>
                                        <p className="text-lg font-bold text-primary whitespace-nowrap">
                                            {dashboardData?.leaveBalance?.earned?.remaining ?? 0} / {dashboardData?.leaveBalance?.earned?.total ?? 0}
                                        </p>
                                    </div>
                                </div>
                            )
                        }
                        color="purple"
                        trend="Yearly Summary"
                    />
                </div>

                <div className="space-y-4">
                    <Tabs tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} />
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 min-h-[350px]">
                        {activeTab === "personal" && <PersonalInfoTab employee={employee} />}
                        {activeTab === "job" && <JobInfoTab employee={employee} onViewPayslip={setSelectedPayroll} />}
                        {activeTab === "contact-docs" && <ContactDocsTab employee={employee} setEmployee={setEmployee} />}
                        {activeTab === "bank-details" && <BankDetailsTab employee={employee} setEmployee={setEmployee} />}
                    </div>
                </div>
            </div>

            {selectedPayroll && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                    <div className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in duration-300">
                        <CorporatePayslipView data={selectedPayroll} onClose={() => setSelectedPayroll(null)} />
                    </div>
                </div>
            )}

            <ConfirmModal 
                isOpen={isDeleteModalOpen}
                onClose={() => setIsDeleteModalOpen(false)}
                onConfirm={handlePhotoDelete}
                title="Remove Profile Photo"
                description="Are you sure you want to remove your profile photo?"
                confirmText="Remove"
                icon={<FaTrash className="text-rose-500" />}
                loading={photoUploading}
            />
        </div>
    );
}

const InfoField = ({ label, value, icon, fullWidth = false }) => (
    <div className={fullWidth ? "md:col-span-2" : ""}>
        <label className="block text-[11px] font-bold text-[#64748B] mb-1 uppercase tracking-wider">{label}</label>
        <div className="group flex items-center gap-3 px-4 py-2.5 bg-gray-50/50 border border-gray-100 rounded-xl text-sm font-medium text-[#1E293B] transition-all hover:bg-white hover:shadow-sm hover:border-primary">
            {icon && (
                <span className="text-[#64748B] group-hover:text-primary transition-colors">
                    {icon}
                </span>
            )}
            <span className="truncate">{value || "N/A"}</span>
        </div>
    </div>
);

function PersonalInfoTab({ employee }) {
    return (
        <div className="animate-in fade-in duration-500">
            <div className="flex items-center justify-between mb-8 pb-3 border-b border-gray-50"><div><h2 className="text-lg font-bold text-[#0F172A]">Persona</h2><p className="text-[11px] text-[#64748B]">Primary identification</p></div></div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InfoField label="Full Name" value={employee.userId.name} />
                <InfoField label="DOB" value={new Date(employee.dob).toLocaleDateString()} />
                <InfoField label="Gender" value={employee.gender} />
                <InfoField label="Marital" value={employee.maritalStatus} />
            </div>
        </div>
    );
}

function JobInfoTab({ employee, onViewPayslip }) {
    return (
        <div className="animate-in fade-in duration-500 space-y-8">
            <section>
                <div className="flex items-center justify-between mb-8 pb-3 border-b border-gray-50"><div><h2 className="text-lg font-bold text-[#0F172A]">Career</h2><p className="text-[11px] text-[#64748B]">Employment history</p></div><span className="text-[9px] font-black px-2 py-1 bg-amber-50 text-amber-700 border border-amber-100 rounded uppercase">Managed by Admin</span></div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <InfoField label="Employee ID" value={employee.employeeId} />
                    <InfoField label="Department" value={employee.department?.dep_name} />
                    <InfoField label="Designation" value={employee.designation} />
                    <InfoField label="Date of Join (System Logic)" value={employee.joiningDateFormatted || "N/A"} />
                    <InfoField label="Onboarding Date (Historical)" value={employee.onboardingDateFormatted || "N/A"} />
                </div>
            </section>
            <section className="bg-slate-50/30 rounded-2xl p-6 border border-slate-100">
                <div className="flex items-center gap-3 mb-6"><div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-sm"><FaMoneyBillWave size={18} /></div><div><h3 className="text-base font-bold text-[#0F172A]">Payslips</h3><p className="text-[11px] text-[#64748B]">Personal salary statements</p></div></div>
                <PayslipSection onView={onViewPayslip} />
            </section>
        </div>
    );
}

function ContactDocsTab({ employee, setEmployee }) {
    const [isEditing, setIsEditing] = useState(false);
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(null);
    const [formData, setFormData] = useState({ personalEmail: employee.personalEmail || "", phoneNumber: employee.phoneNumber || "", address: employee.address || "" });

    const handleSave = async () => {
        try { setLoading(true); const res = await axios.put(`/employee/${employee._id}`, formData); if (res.data.success) { showSuccess("Profile updated"); setEmployee(res.data.employee); setIsEditing(false); } } catch (err) { showError("Failed"); } finally { setLoading(false); }
    };

    const handleFileUpload = async (e, docType) => {
        const file = e.target.files?.[0]; if (!file) return; const formData = new FormData(); formData.append("document", file); formData.append("docType", docType);
        try { setUploading(docType); const res = await axios.post(`/employee/${employee._id}/upload-document`, formData); if (res.data.success) { showSuccess("Document uploaded"); setEmployee(res.data.employee); } } catch (err) { showError("Failed"); } finally { setUploading(null); }
    };

    const docs = [{ id: "appointmentLetter", name: "Appointment Letter", path: employee.appointmentLetter, status: employee.appointmentLetterStatus, remarks: employee.appointmentLetterRemarks }, { id: "idProof", name: "ID Proof", path: employee.idProof, status: employee.idProofStatus, remarks: employee.idProofRemarks }, { id: "addressProof", name: "Address Proof", path: employee.addressProof, status: employee.addressProofStatus, remarks: employee.addressProofRemarks }, { id: "highestQualification", name: "Highest Qualification", path: employee.highestQualification, status: employee.highestQualificationStatus, remarks: employee.highestQualificationRemarks }];

    return (
        <div className="animate-in fade-in duration-500 space-y-10">
            <section>
                <div className="flex items-center justify-between mb-6 pb-3 border-b border-gray-50">
                    <div className="flex items-center gap-3">
                        <h3 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
                            <FaPhone className="text-primary" size={16} /> Contact Details
                        </h3>
                        {employee.contactInfoStatus && (
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${employee.contactInfoStatus === "Verified" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                                    employee.contactInfoStatus === "Rejected" ? "bg-rose-50 text-rose-700 border-rose-200" :
                                        "bg-amber-50 text-amber-700 border-amber-200"
                                }`}>
                                {employee.contactInfoStatus}
                            </span>
                        )}
                    </div>
                    {!isEditing ? <button onClick={() => setIsEditing(true)} className="text-primary text-xs font-bold hover:underline">Edit</button> : (
                        <div className="flex gap-4 text-xs font-bold">
                            <button onClick={() => setIsEditing(false)} className="text-gray-400">Cancel</button>
                            <button onClick={handleSave} disabled={loading} className="text-primary">{loading ? "..." : "Save"}</button>
                        </div>
                    )}
                </div>

                {employee.contactInfoStatus === "Rejected" && employee.contactInfoRemarks && (
                    <div className="mb-6 p-3 bg-rose-50 border border-rose-100 rounded-xl text-[11px] text-rose-700 font-medium">
                        <span className="font-bold mr-1">Rejection Reason:</span> {employee.contactInfoRemarks}
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
                    <InfoField label="Official Email" value={employee.userId.email} icon={<FaEnvelope />} />
                    {isEditing ? (
                        <>
                            <div>
                                <label className="block text-[11px] font-bold text-[#64748B] mb-1 uppercase tracking-wider">Personal Email</label>
                                <input
                                    className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary/40 transition-colors"
                                    value={formData.personalEmail}
                                    onChange={e => setFormData({ ...formData, personalEmail: e.target.value })}
                                    placeholder="personal@email.com"
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold text-[#64748B] mb-1 uppercase tracking-wider">Phone Number</label>
                                <input
                                    className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary/40 transition-colors"
                                    value={formData.phoneNumber}
                                    onChange={e => setFormData({ ...formData, phoneNumber: e.target.value })}
                                    placeholder="e.g. +91 9876543210"
                                />
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-[11px] font-bold text-[#64748B] mb-1 uppercase tracking-wider">Address</label>
                                <textarea
                                    className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary/40 transition-colors resize-none"
                                    rows={2}
                                    value={formData.address}
                                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                                    placeholder="Full address"
                                />
                            </div>
                        </>
                    ) : (
                        <>
                            <InfoField label="Personal Email" value={employee.contactInfoStatus === "Pending" ? employee.pendingContactInfo?.personalEmail || employee.personalEmail : employee.personalEmail} icon={<FaEnvelope />} />
                            <InfoField label="Phone" value={employee.contactInfoStatus === "Pending" ? employee.pendingContactInfo?.phoneNumber || employee.phoneNumber : employee.phoneNumber} icon={<FaPhone />} />
                            <InfoField label="Address" value={employee.contactInfoStatus === "Pending" ? employee.pendingContactInfo?.address || employee.address : employee.address} fullWidth icon={<FaBuilding />} />
                        </>
                    )}
                </div>
            </section>
            <section>
                <div className="mb-6 pb-3 border-b border-gray-50"><h3 className="text-base font-bold text-[#0F172A] flex items-center gap-2"><FaFileAlt className="text-primary" size={16} /> Files</h3></div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {docs.map(doc => <DocumentCard key={doc.id} name={doc.name} status={doc.status} remarks={doc.remarks} path={doc.path} uploading={uploading === doc.id} onUpload={(e) => handleFileUpload(e, doc.id)} />)}
                </div>
            </section>
        </div>
    );
}



function PayslipSection({ onView }) {
    const router = useRouter();
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [currentPayroll, setCurrentPayroll] = useState(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const fetchPayslip = async () => {
            try { setLoading(true); const res = await axios.get(`/payslip/me?month=${selectedMonth}&year=${selectedYear}`); if (res.data.success) setCurrentPayroll(res.data.data); else setCurrentPayroll(null); } catch (err) { setCurrentPayroll(null); } finally { setLoading(false); }
        };
        fetchPayslip();
    }, [selectedMonth, selectedYear]);

    return (
        <div className="space-y-4">
            <div className="flex gap-2"><select value={selectedMonth} onChange={e => setSelectedMonth(parseInt(e.target.value))} className="px-3 py-1 bg-white border border-gray-200 rounded-lg text-[10px] font-bold outline-none">{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => <option key={m} value={m}>{new Date(0, m - 1).toLocaleString('default', { month: 'short' })}</option>)}</select><select value={selectedYear} onChange={e => setSelectedYear(parseInt(e.target.value))} className="px-3 py-1 bg-white border border-gray-200 rounded-lg text-[10px] font-bold outline-none">{[2026, 2025].map(y => <option key={y} value={y}>{y}</option>)}</select></div>
            {loading ? <div className="h-20 bg-gray-50 animate-pulse rounded-xl" /> : currentPayroll ? (
                <div className="bg-white border border-gray-100 rounded-xl p-4 flex items-center justify-between shadow-sm">
                    <div>
                        <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">NET Payable</p>
                        <p className="text-lg font-black text-emerald-600">₹{currentPayroll.salary.netSalary?.toLocaleString()}</p>
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={() => router.push(isRoleManager ? "/manager-dashboard/payroll" : "/employee-dashboard/payroll")}
                            className="px-3 py-1.5 bg-gray-50 text-[#64748B] text-[10px] font-bold rounded-lg border border-gray-200 hover:bg-gray-100"
                        >
                            View All
                        </button>
                        <button onClick={() => onView(currentPayroll)} className="px-3 py-1.5 bg-primary text-white text-[10px] font-bold rounded-lg shadow-sm">Download</button>
                    </div>
                </div>
            ) : (
                <div className="flex flex-col items-center gap-3 py-4">
                    <p className="text-[10px] text-gray-400 italic">No record found.</p>
                    <button
                        onClick={() => router.push(isRoleManager ? "/manager-dashboard/payroll" : "/employee-dashboard/payroll")}
                        className="text-[10px] font-bold text-primary hover:underline"
                    >
                        Go to Payroll Page
                    </button>
                </div>
            )}
        </div>
    );
}

function BankDetailsTab({ employee, setEmployee }) {
    const [isEditing, setIsEditing] = useState(false);
    const [loading, setLoading] = useState(false);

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
            setLoading(true);
            const res = await axios.put(`/employee/${employee._id}`, formData);
            if (res.data.success) {
                setEmployee(res.data.employee);
                setIsEditing(false);
                showSuccess("Bank details updated successfully");
            }
        } catch (error) {
            showError("Failed to update bank details");
        } finally {
            setLoading(false);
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

    return (
        <div className="animate-in fade-in duration-500">
            <div className="flex items-center justify-between mb-8 pb-4 border-b border-gray-50">
                <div>
                    <h2 className="text-lg font-bold text-[#0F172A]">Bank Details</h2>
                    <p className="text-xs text-[#64748B] mt-0.5">Your bank account and financial information</p>
                </div>
                {!isEditing ? (
                    <button onClick={() => setIsEditing(true)} className="text-primary text-xs font-bold hover:underline">Edit</button>
                ) : (
                    <div className="flex gap-4 text-xs font-bold">
                        <button onClick={() => setIsEditing(false)} className="text-gray-400">Cancel</button>
                        <button onClick={handleSave} disabled={loading} className="text-primary">{loading ? "Saving..." : "Save"}</button>
                    </div>
                )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {isEditing ? (
                    <>
                        <div>
                            <label className="block text-[11px] font-bold text-[#64748B] mb-1.5 uppercase">Bank Name</label>
                            <select 
                                className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary/40 transition-colors"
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
                        <div>
                            <label className="block text-[11px] font-bold text-[#64748B] mb-1.5 uppercase">Account Number</label>
                            <input 
                                type="text" 
                                className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary/40 transition-colors"
                                value={formData.accountNumber} 
                                onChange={e => handleNumericChange('accountNumber', e.target.value)} 
                                placeholder="Enter account number"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold text-[#64748B] mb-1.5 uppercase">Bank IFSC</label>
                            <input 
                                type="text" 
                                className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary/40 transition-colors"
                                value={formData.bankIFSC} 
                                onChange={handleIFSCChange} 
                                placeholder="Enter IFSC code"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold text-[#64748B] mb-1.5 uppercase">UAN Number</label>
                            <input 
                                type="text" 
                                className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary/40 transition-colors"
                                value={formData.uanNumber} 
                                onChange={e => handleNumericChange('uanNumber', e.target.value)} 
                                placeholder="Enter UAN number"
                            />
                        </div>
                        {!isResearchAndInnovation && (
                            <div>
                                <label className="block text-[11px] font-bold text-[#64748B] mb-1.5 uppercase">PF Number (Member ID)</label>
                                <input 
                                    type="text" 
                                    className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary/40 transition-colors"
                                    value={formData.pfNumber} 
                                    onChange={e => setFormData({ ...formData, pfNumber: e.target.value })} 
                                    placeholder="Enter PF number"
                                />
                            </div>
                        )}
                        <div>
                            <label className="block text-[11px] font-bold text-[#64748B] mb-1.5 uppercase">PAN Number</label>
                            <input 
                                type="text" 
                                className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary/40 transition-colors"
                                value={formData.panNumber} 
                                onChange={handlePANChange} 
                                placeholder="Enter PAN number"
                            />
                        </div>
                    </>
                ) : (
                    <>
                        <InfoField label="Bank Name" value={employee.bankName} />
                        <InfoField label="Account Number" value={employee.accountNumber} />
                        <InfoField label="Bank IFSC" value={employee.bankIFSC} />
                        <InfoField label="UAN Number" value={employee.uanNumber} />
                        {!isResearchAndInnovation && (
                            <InfoField label="PF Number (Member ID)" value={employee.pfNumber} />
                        )}
                        <InfoField label="PAN Number" value={employee.panNumber} />
                    </>
                )}
            </div>
        </div>
    );
}


