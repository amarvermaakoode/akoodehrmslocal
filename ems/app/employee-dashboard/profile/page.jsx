"use client";
import logger from '@/utils/logger';

import axios from "@/utils/axios";
import { SERVER_BASE_URL } from "@/config/apiConfig";
import ConfirmModal from "@/components/ui/ConfirmModal";

import { useAuth } from "@/context/AuthContext";
import { useState, useEffect, useRef } from "react";
import {
    FaUser,
    FaBriefcase,
    FaPhone,
    FaEnvelope,
    FaBuilding,
    FaFileAlt,
    FaEdit,
    FaShieldAlt,
    FaCamera,
    FaTrash,
    FaCog,
    FaCheckCircle,
    FaExclamationCircle,
    FaTimesCircle,
    FaBox
} from "react-icons/fa";
import CompanyAssetsTab from "@/components/assets/CompanyAssetsTab";
import Tabs from "@/components/ui/Tabs";
import DocumentCard from "@/components/ui/DocumentCard";
import { showSuccess, showError } from "@/utils/toast";
import { compressImage } from "@/utils/imageCompression";


export default function ProfilePage() {
    const { user } = useAuth() || {};
    const [employee, setEmployee] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeTab, setActiveTab] = useState("personal");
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

    useEffect(() => {
        const fetchEmployee = async () => {
            const userId = user?._id || user?.id;
            if (!userId) {
                setLoading(false);
                setError("User not found. Please login again.");
                return;
            }

            try {
                setLoading(true);
                setError(null);
                const res = await axios.get(`/employee/user/${userId}`);

                if (res.data.success && res.data.employee) {
                    setEmployee(res.data.employee);
                } else {
                    setError("Employee record not found.");
                }
            } catch (error) {
                // Ignore 404 errors for administrative users who don't have an employee profile
                if (error.response?.status !== 404) {
                    logger.error("Profile Fetch Error:", error);
                }
                setError(`Failed to fetch details: ${error.response?.data?.message || error.message}`);
            } finally {
                setLoading(false);
            }
        };
        fetchEmployee();
    }, [user]);


    const handlePhotoUpload = async (e) => {
        let file = e.target.files?.[0];

        if (!file) return;

        try {
            setPhotoUploading(true);

            // Compress image if large
            if (file.type.startsWith("image/")) {
                file = await compressImage(file, {
                    maxWidth: 1024,
                    maxHeight: 1024,
                    quality: 0.8,
                });
            }

            const formData = new FormData();
            formData.append("photo", file);

            const res = await axios.post(
                "/setting/upload-profile-photo",
                formData
            );

            if (res.data.success) {
                const uploadedImage = res.data.profileImage;

                // Update local preview
                setProfileImage(uploadedImage);

                // Sync employee state globally
                setEmployee((prev) => ({
                    ...prev,
                    userId: {
                        ...prev.userId,
                        profileImage: uploadedImage,
                    },
                }));

                showSuccess("Profile photo updated successfully");
            }
        } catch (err) {
            console.error("Upload Error:", err);

            showError(
                err.response?.data?.message || "Upload failed"
            );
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

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-[#F8FAFC]">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
        );
    }

    if (error || !employee) {
        return (
            <div className="p-6">
                <div className="bg-red-50 border border-red-100 text-red-600 px-4 py-3 rounded-2xl text-sm font-medium">
                    {error || "Employee details not found"}
                </div>
            </div>
        );
    }



    const getProfileImageUrl = () => {
        const src = profileImage || employee?.userId?.profileImage;
        if (!src) return null;

        // If it's already a full URL (starts with http)
        if (src.startsWith('http')) return src;

        // If it's a relative path starting with /uploads
        if (src.startsWith('/uploads')) return `${SERVER_BASE_URL}${src}`;

        // Otherwise assume it's just a filename
        return `${SERVER_BASE_URL}/uploads/${src}`;
    };

    const tabs = [
        { id: "personal", label: "Personal Info", icon: FaUser },
        { id: "job", label: "Job Info", icon: FaBriefcase },
        { id: "contact-docs", label: "Contact & Documents", icon: FaFileAlt },
        { id: "bank-details", label: "Bank Details", icon: FaShieldAlt },
        { id: "company-assets", label: "Company Assets", icon: FaBox },
    ];

    return (
        <div className="min-h-screen bg-[#F8FAFC] p-4 md:p-6 lg:p-8">
            <div className="max-w-6xl mx-auto space-y-6">

                {/* 🎯 Identity Header */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                    <div className="flex flex-col md:flex-row items-center gap-6">
                        {/* <div className="relative group">
                            <div className="w-full h-full object-cover">
                                {getProfileImageUrl() ? (
                                    <img
                                        src={getProfileImageUrl()}
                                        alt={employee?.userId?.name || "Profile"}
                                        className="w-full h-full object-cover object-top scale-[1.3] transform origin-center"
                                        onError={(e) => {
                                            const originalSrc = getProfileImageUrl();
                                            if (originalSrc && !e.target.src.includes("fixed=true")) {
                                                const filename = originalSrc.split('/').pop();
                                                e.target.src = `${SERVER_BASE_URL}/uploads/${filename}?fixed=true`;
                                            }
                                        }}
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center bg-primary/10 text-primary text-3xl font-black">
                                        {employee?.userId?.name?.charAt(0).toUpperCase()}
                                    </div>
                                )}
                            </div>

                            <div className="absolute bottom-1 right-1" ref={actionMenuRef}>
                                <button
                                    onClick={() => setShowActionMenu(!showActionMenu)}
                                    className="w-8 h-8 bg-primary text-white rounded-full flex items-center justify-center shadow-md cursor-pointer hover:bg-primary-hover transition-all z-30"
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
                        </div> */}
                        <div className="relative group shrink-0 w-28 h-28 md:w-32 md:h-32">
                            {getProfileImageUrl() ? (
                                <img
                                    src={getProfileImageUrl()}
                                    alt={employee?.userId?.name || "Profile"}
                                    className="w-full h-full border-4 border-white shadow-md bg-[#F8FAFC] block"
                                    style={{
                                        borderRadius: '50%',
                                        objectFit: 'cover',
                                        objectPosition: 'center',
                                    }}
                                    onError={(e) => {
                                        const originalSrc = getProfileImageUrl();
                                        if (originalSrc && !e.target.src.includes("fixed=true")) {
                                            const filename = originalSrc.split("/").pop();
                                            e.target.src = `${SERVER_BASE_URL}/uploads/${filename}?fixed=true`;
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
                                    className="w-9 h-9 bg-primary text-white rounded-full flex items-center justify-center shadow-lg border-2 border-white cursor-pointer hover:bg-primary-hover hover:scale-105 active:scale-95 transition-all duration-200"
                                    title="Edit Photo"
                                >
                                    {photoUploading ? (
                                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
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
                                            className="w-full px-4 py-2.5 text-left text-sm font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-2 transition-colors cursor-pointer"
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
                                                className="w-full px-4 py-2.5 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition-colors cursor-pointer"
                                            >
                                                <FaTrash className="text-rose-500" size={14} />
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
                                <span className="bg-accent/10 text-secondary px-2.5 py-0.5 rounded-lg text-[11px] font-bold border border-accent/25">
                                    {employee.designation || "Employee"}
                                </span>
                                <span className="text-gray-300 hidden md:block">•</span>
                                <span className="text-xs font-medium">{employee.department?.dep_name}</span>
                                <span className="text-gray-300 hidden md:block">•</span>
                                <span className="font-mono text-[11px] uppercase opacity-75">ID: {employee.employeeId}</span>
                            </div>
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">
                                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full mr-2"></span>
                                Active Member
                            </span>
                            {/* 🟢 Verification Badge */}
                            {employee.verificationStatus === "verified" ? (
                                <span className="inline-flex items-center px-3 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">
                                    <FaCheckCircle className="mr-1.5" /> Fully Verified
                                </span>
                            ) : employee.verificationStatus === "pending" ? (
                                <span className="inline-flex items-center px-3 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-200">
                                    <FaExclamationCircle className="mr-1.5" /> Pending Review
                                </span>
                            ) : employee.verificationStatus === "rejected" ? (
                                <span className="inline-flex items-center px-3 py-1 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                                    <FaTimesCircle className="mr-1.5" /> Rejected Items
                                </span>
                            ) : null}
                        </div>

                        <button className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary-hover shadow-sm transition-all active:scale-95">
                            <FaEdit size={16} /> Edit Profile
                        </button>
                    </div>
                </div>

                <div className="space-y-6">
                    <Tabs tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} />
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 min-h-[400px]">
                        {activeTab === "personal" && <PersonalInfoTab employee={employee} setEmployee={setEmployee} />}
                        {activeTab === "job" && <JobInfoTab employee={employee} />}
                        {activeTab === "contact-docs" && <ContactDocsTab employee={employee} setEmployee={setEmployee} />}
                        {activeTab === "bank-details" && <BankDetailsTab employee={employee} setEmployee={setEmployee} />}
                        {activeTab === "company-assets" && <CompanyAssetsTab employee={employee} currentUserRole="employee" />}
                    </div>
                </div>
            </div>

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

const InfoField = ({ label, value, icon, readonly = false, fullWidth = false }) => (
    <div className={fullWidth ? "md:col-span-2" : ""}>
        <label className="block text-[11px] font-bold text-[#64748B] mb-1.5 uppercase tracking-wider">
            {label}
            {readonly && <span className="ml-2 text-[9px] text-amber-500 lowercase">(read only)</span>}
        </label>
        <div className="group flex items-center gap-3 px-4 py-3 bg-gray-50/50 border border-gray-100 rounded-xl text-sm font-medium text-[#1E293B] transition-all hover:bg-white hover:shadow-sm hover:border-primary">
            {icon && (
                <span className="text-[#64748B] group-hover:text-primary transition-colors">
                    {icon}
                </span>
            )}
            <span className="truncate">{value || "N/A"}</span>
        </div>
    </div>
);

function PersonalInfoTab({ employee, setEmployee }) {
    const [isEditing, setIsEditing] = useState(false);
    const [loading, setLoading] = useState(false);

    const formatDateForInput = (dateString) => {
        if (!dateString) return "";
        const d = new Date(dateString);
        if (isNaN(d.getTime())) return "";
        return d.toISOString().split('T')[0];
    };

    const [formData, setFormData] = useState({
        gender: employee.gender || "",
        maritalStatus: employee.maritalStatus || "",
        dob: formatDateForInput(employee.dob),
        parentName: employee.parentName || "",
        bloodGroup: employee.bloodGroup || "",
    });

    const handleSave = async () => {
        try {
            setLoading(true);
            const res = await axios.put(`/employee/${employee._id}`, formData);
            if (res.data.success) {
                setEmployee(res.data.employee);
                setIsEditing(false);
                showSuccess("Personal info updated successfully");
            }
        } catch (error) {
            showError("Failed to update personal info");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="animate-in fade-in duration-500">
            <div className="flex items-center justify-between mb-8 pb-4 border-b border-gray-50">
                <div>
                    <h2 className="text-lg font-bold text-[#0F172A]">Personal Information</h2>
                    <p className="text-xs text-[#64748B] mt-0.5">Your primary identity and identification details</p>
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
                <InfoField label="Full Name" value={employee.userId.name} readonly />

                {isEditing ? (
                    <>
                        <div>
                            <label className="block text-[11px] font-bold text-[#64748B] mb-1.5 uppercase">Date of Birth</label>
                            <input type="date" className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm"
                                value={formData.dob} onChange={e => setFormData({ ...formData, dob: e.target.value })} />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold text-[#64748B] mb-1.5 uppercase">Gender</label>
                            <select className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm"
                                value={formData.gender} onChange={e => setFormData({ ...formData, gender: e.target.value })}>
                                <option value="">Select Gender</option>
                                <option value="male">Male</option>
                                <option value="female">Female</option>
                                <option value="other">Other</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold text-[#64748B] mb-1.5 uppercase">Marital Status</label>
                            <select className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm"
                                value={formData.maritalStatus} onChange={e => setFormData({ ...formData, maritalStatus: e.target.value })}>
                                <option value="">Select Status</option>
                                <option value="single">Single</option>
                                <option value="married">Married</option>
                                <option value="divorced">Divorced</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold text-[#64748B] mb-1.5 uppercase">Parent Name</label>
                            <input type="text" className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm"
                                value={formData.parentName} onChange={e => setFormData({ ...formData, parentName: e.target.value })} />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold text-[#64748B] mb-1.5 uppercase">Blood Group</label>
                            <select className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm"
                                value={formData.bloodGroup} onChange={e => setFormData({ ...formData, bloodGroup: e.target.value })}>
                                <option value="">Select Blood Group</option>
                                <option value="A+">A+</option>
                                <option value="A-">A-</option>
                                <option value="B+">B+</option>
                                <option value="B-">B-</option>
                                <option value="AB+">AB+</option>
                                <option value="AB-">AB-</option>
                                <option value="O+">O+</option>
                                <option value="O-">O-</option>
                            </select>
                        </div>
                    </>
                ) : (
                    <>
                        <InfoField label="Date of Birth" value={employee.dob ? new Date(employee.dob).toLocaleDateString() : "N/A"} />
                        <InfoField label="Gender" value={employee.gender} />
                        <InfoField label="Marital Status" value={employee.maritalStatus} />
                        <InfoField label="Parent Name" value={employee.parentName} />
                        <InfoField label="Blood Group" value={employee.bloodGroup} />
                    </>
                )}
            </div>
        </div>
    );
}

function JobInfoTab({ employee }) {
    return (
        <div className="animate-in fade-in duration-500">
            <div className="flex items-center justify-between mb-8 pb-4 border-b border-gray-50">
                <div>
                    <h2 className="text-lg font-bold text-[#0F172A]">Job Information</h2>
                    <p className="text-xs text-[#64748B] mt-0.5">Professional role and organizational details</p>
                </div>
                <span className="flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-700 text-[10px] font-bold rounded-lg border border-amber-100 uppercase tracking-tight">
                    <FaShieldAlt size={10} /> Managed by Admin
                </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InfoField label="Employee ID" value={employee.employeeId} />
                <InfoField label="Department" value={employee.department?.dep_name} />
                <InfoField label="Designation" value={employee.designation} />
                <InfoField label="Role" value={employee.userId.role} />
                <InfoField label="Date of Join (System Logic)" value={employee.joiningDateFormatted || "Not Available"} />
                <InfoField label="Onboarding Date (Historical)" value={employee.onboardingDateFormatted || "Not Available"} />
                <InfoField label="Manager" value={employee.managerId?.name} />
                <InfoField label="Reporting Manager" value={employee.reportingManagerId?.name} />
            </div>
        </div>
    );
}

function ContactDocsTab({ employee, setEmployee }) {
    const [isEditing, setIsEditing] = useState(false);
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(null);
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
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

    const renderPhoneInput = (field, label) => {
        const { code, number } = parsePhone(formData[field]);
        return (
            <div>
                <label className="block text-[11px] font-bold text-[#64748B] mb-1.5 uppercase">{label}</label>
                <div className="flex gap-2">
                    <select
                        className="w-28 px-2 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none"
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
                        className="flex-1 px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none"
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

    const isComplete = formData.personalEmail && formData.phoneNumber && formData.emergencyContact && formData.address;

    const handleSave = async (e) => {
        if (e) e.preventDefault();

        if (!isComplete && !isConfirmOpen) {
            setIsConfirmOpen(true);
            return;
        }

        try {
            setLoading(true);


            const res = await axios.put(`/employee/${employee._id}`, formData);
            if (res.data.success) {
                setEmployee(res.data.employee);
                setIsEditing(false);
            }
        } catch (error) {
            showError("Failed to update contact info");
        } finally {
            setLoading(false);
        }
    };


    const handleViewDocument = async (path) => {
        if (!path) return;
        try {
            const isPdf = path.toLowerCase().endsWith('.pdf');
            const response = await axios.get(`${SERVER_BASE_URL}/uploads/${encodeURIComponent(path)}`, {
                responseType: 'blob'
            });
            const blob = new Blob([response.data], { type: isPdf ? 'application/pdf' : response.data.type });
            const url = URL.createObjectURL(blob);
            window.open(url, '_blank');
        } catch (error) {
            console.error("View Error:", error);
            showError("Failed to open document");
        }
    };

    const handleFileUpload = async (e, docType) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const formData = new FormData();
        formData.append("document", file);
        formData.append("docType", docType);
        try {
            setUploading(docType);
            const res = await axios.post(`/employee/${employee._id}/upload-document`, formData);
            if (res.data.success) setEmployee(res.data.employee);
        } catch (error) {
            showError("Upload failed");
        } finally {
            setUploading(null);
        }
    };

    const docs = [
        { id: "appointmentLetter", name: "Appointment Letter", path: employee.appointmentLetter, status: employee.appointmentLetterStatus, remarks: employee.appointmentLetterRemarks },
        { id: "idProof", name: "ID Proof", path: employee.idProof, status: employee.idProofStatus, remarks: employee.idProofRemarks },
        { id: "addressProof", name: "Address Proof", path: employee.addressProof, status: employee.addressProofStatus, remarks: employee.addressProofRemarks },
        { id: "highestQualification", name: "Highest Qualification", path: employee.highestQualification, status: employee.highestQualificationStatus, remarks: employee.highestQualificationRemarks },
    ];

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
                                    employee.contactInfoStatus === "Pending" ? "bg-amber-50 text-amber-700 border-amber-200" :
                                        "bg-gray-100 text-gray-600 border-gray-200 opacity-70"
                                }`}>
                                {employee.contactInfoStatus === "Not Submitted" ? "Not Submitted" : employee.contactInfoStatus}
                            </span>
                        )}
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

                {employee.contactInfoStatus === "Rejected" && employee.contactInfoRemarks && (
                    <div className="mb-6 p-3 bg-rose-50 border border-rose-100 rounded-xl text-[11px] text-rose-700 font-medium">
                        <span className="font-bold mr-1">Rejection Reason:</span> {employee.contactInfoRemarks}
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
                    <InfoField label="Official Email" value={employee.userId.email} readonly icon={<FaEnvelope />} />
                    {isEditing ? (
                        <>
                            <div>
                                <label className="block text-[11px] font-bold text-[#64748B] mb-1.5 uppercase">Personal Email</label>
                                <input className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm"
                                    value={formData.personalEmail} onChange={e => setFormData({ ...formData, personalEmail: e.target.value })} />
                            </div>
                            {renderPhoneInput('phoneNumber', 'Phone Number')}
                            {renderPhoneInput('emergencyContact', 'Emergency Contact')}
                            <div className="md:col-span-2">
                                <label className="block text-[11px] font-bold text-[#64748B] mb-1.5 uppercase">Address</label>
                                <textarea className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm" rows={2}
                                    value={formData.address} onChange={e => setFormData({ ...formData, address: e.target.value })} />
                            </div>
                        </>
                    ) : (
                        <>
                            <InfoField label="Personal Email" value={employee.contactInfoStatus === "Pending" ? employee.pendingContactInfo?.personalEmail || employee.personalEmail : employee.personalEmail} icon={<FaEnvelope />} />
                            <InfoField label="Phone Number" value={employee.contactInfoStatus === "Pending" ? employee.pendingContactInfo?.phoneNumber || employee.phoneNumber : employee.phoneNumber} icon={<FaPhone />} />
                            <InfoField label="Emergency Contact" value={employee.contactInfoStatus === "Pending" ? employee.pendingContactInfo?.emergencyContact || employee.emergencyContact : employee.emergencyContact} icon={<FaPhone />} />
                            <InfoField label="Address" value={employee.contactInfoStatus === "Pending" ? employee.pendingContactInfo?.address || employee.address : employee.address} fullWidth icon={<FaBuilding />} />
                        </>
                    )}
                </div>
            </section>

            <section>
                <div className="flex items-center justify-between mb-6 pb-3 border-b border-gray-50">
                    <h3 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
                        <FaFileAlt className="text-primary" size={16} /> Documents
                    </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {docs.map(doc => (
                        <DocumentCard
                            key={doc.id}
                            name={doc.name}
                            status={doc.status}
                            remarks={doc.remarks}
                            path={doc.path}
                            onView={handleViewDocument}
                            uploading={uploading === doc.id}
                            onUpload={(e) => handleFileUpload(e, doc.id)}
                        />
                    ))}
                </div>
            </section>

            <ConfirmModal
                isOpen={isConfirmOpen}
                onClose={() => setIsConfirmOpen(false)}
                onConfirm={() => {
                    setIsConfirmOpen(false);
                    handleSave();
                }}
                title="Incomplete Information"
                description="Your contact information is incomplete. It will be saved but NOT sent for verification until all fields are filled. Do you want to continue?"
                confirmText="Save Anyway"
                confirmColor="bg-amber-600 hover:bg-amber-700"
            />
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





