"use client";
import logger from '@/utils/logger';

import { useState, useEffect } from "react";
import axios from "@/utils/axios";
import { useAuth } from "@/context/AuthContext";
import {
    FaUserShield,
    FaEnvelope,
    FaIdBadge,
    FaCalendarAlt,
    FaShieldAlt,
    FaEdit,
    FaCamera
} from "react-icons/fa";
import { showError } from "@/utils/toast";
import { compressImage } from "@/utils/imageCompression";

import { SERVER_BASE_URL } from "@/config/apiConfig";

export default function SuperAdminProfilePage() {
    const { user: authUser } = useAuth() || {};
    const [admin, setAdmin] = useState(null);
    const [loading, setLoading] = useState(true);
    const [profileImage, setProfileImage] = useState(null);
    const [photoUploading, setPhotoUploading] = useState(false);

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                // Using verify endpoint to get fresh logged-in user data
                const response = await axios.get("/auth/verify");

                if (response.data.success) {
                    setAdmin(response.data.user);
                }
            } catch (error) {
                logger.error("Error fetching super admin profile:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchProfile();
    }, []);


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
            }
        } catch (err) {
            console.error("Upload Error:", err);
            showError(err.response?.data?.message || "Failed to upload profile photo");
        } finally {
            setPhotoUploading(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-gray-50">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent"></div>
            </div>
        );
    }

    if (!admin) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50">
                <h2 className="text-2xl font-bold text-gray-800">Profile Not Found</h2>
                <p className="text-gray-500 mt-2">Please try logging in again.</p>
            </div>
        );
    }



    return (
        <div className="p-6 md:p-8 bg-gray-50 min-h-screen">
            {/* Header Section */}
            <div className="mb-8">
                <div className="flex items-center gap-3 mb-2">
                    <div className="w-1 h-6 bg-primary rounded-full"></div>
                    <div>
                        <h1 className="text-3xl font-bold text-[#212121] tracking-tight">
                            Super Admin Profile
                        </h1>
                        <p className="text-sm text-[#64748B] font-normal mt-0.5">
                            View and manage your Super Admin account
                        </p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-6xl mx-auto items-stretch">
                {/* Profile Header Card */}
                <div className="flex">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden flex flex-col w-full">
                        <div className="h-24 bg-primary flex items-end justify-center">
                        </div>
                        <div className="px-6 pb-8 text-center -mt-12 flex-grow">
                            <div className="relative inline-block w-24 h-24">
                                {(profileImage || admin.profileImage) ? (
                                    <img
                                        src={profileImage || admin.profileImage}
                                        alt={admin.name}
                                        className="w-full h-full border-4 border-white shadow-lg bg-[#F8FAFC] block"
                                        style={{
                                            borderRadius: '50%',
                                            objectFit: 'cover',
                                            objectPosition: 'center',
                                        }}
                                        onError={(e) => {
                                            const originalSrc = profileImage || admin.profileImage;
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
                                    <div className="w-full h-full flex items-center justify-center bg-primary/10 text-primary text-3xl font-black border-4 border-white shadow-lg" style={{ borderRadius: '50%' }}>
                                        {admin.name?.charAt(0).toUpperCase()}
                                    </div>
                                )}
                                <label
                                    className="absolute inset-0 rounded-full flex items-center justify-center bg-black/40 opacity-0 hover:opacity-100 transition-opacity cursor-pointer z-20"
                                    title="Change profile photo"
                                >
                                    {photoUploading ? (
                                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                    ) : (
                                        <FaCamera className="text-white text-xl" />
                                    )}
                                    <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={handlePhotoUpload}
                                        disabled={photoUploading}
                                    />
                                </label>
                                <div className="absolute bottom-0 right-0 w-5 h-5 bg-green-500 border-2 border-white rounded-full z-10"></div>
                            </div>
                            <h2 className="mt-4 text-xl font-bold text-gray-900">{admin.name}</h2>
                            <p className="text-sm font-medium text-primary bg-primary/10 px-3 py-1 rounded-full inline-block mt-1 uppercase tracking-wider text-xs">
                                {admin.role === 'superadmin' ? 'Super Admin' : admin.role}
                            </p>
                            <div className="mt-2 text-xs text-gray-400 font-medium">Account Status: <span className="text-green-600">Active</span></div>
                        </div>

                        <div className="px-6 py-6 border-t border-gray-100 flex flex-col gap-3">
                            <button className="flex items-center justify-center gap-2 w-full py-2.5 bg-primary text-white rounded-xl text-sm font-semibold shadow-sm hover:shadow-md transition-all duration-200">
                                <FaEdit />
                                Edit Profile
                            </button>
                        </div>
                    </div>
                </div>

                {/* Account Information Section */}
                <div className="flex">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 flex flex-col w-full">
                        <div className="flex items-center justify-between mb-8">
                            <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                                <FaShieldAlt className="text-primary" />
                                Account Information
                            </h3>
                            <span className="text-xs font-semibold text-gray-400 uppercase tracking-widest bg-gray-50 px-2 py-1 rounded">Read Only</span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-8 text-sm flex-grow">
                            <div className="space-y-1.5">
                                <p className="text-xs font-bold text-[#64748B] uppercase tracking-widest">Full Name</p>
                                <div className="font-semibold text-gray-900 border-b border-gray-100 pb-2 flex items-center gap-2">
                                    <FaIdBadge className="text-gray-300" />
                                    {admin.name}
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <p className="text-xs font-bold text-[#64748B] uppercase tracking-widest">Email Address</p>
                                <div className="font-semibold text-gray-900 border-b border-gray-100 pb-2 flex items-center gap-2">
                                    <FaEnvelope className="text-gray-300" />
                                    {admin.email}
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <p className="text-xs font-bold text-[#64748B] uppercase tracking-widest">Role</p>
                                <div className="font-semibold text-gray-900 border-b border-gray-100 pb-2 flex items-center gap-2">
                                    <FaUserShield className="text-gray-300" />
                                    {admin.role.toUpperCase()}
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <p className="text-xs font-bold text-[#64748B] uppercase tracking-widest">Account ID</p>
                                <div className="font-mono text-gray-900 border-b border-gray-100 pb-2 flex items-center gap-2 tracking-tight">
                                    {admin.id || admin._id}
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <p className="text-xs font-bold text-[#64748B] uppercase tracking-widest">Created At</p>
                                <div className="font-semibold text-gray-900 border-b border-gray-100 pb-2 flex items-center gap-2">
                                    <FaCalendarAlt className="text-gray-300" />
                                    {admin.createdAt ? new Date(admin.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : "-"}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}


