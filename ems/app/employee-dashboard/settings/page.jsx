"use client";

import { useAuth } from "@/context/AuthContext";
import axios from "@/utils/axios";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FaLock, FaEye, FaEyeSlash, FaKey, FaCheckCircle, FaExclamationCircle } from "react-icons/fa";

export default function SettingPage() {
    const router = useRouter();
    const { user } = useAuth();

    const [setting, setSetting] = useState({
        oldPassword: "",
        newPassword: "",
        confirmPassword: "",
    });

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [showPasswords, setShowPasswords] = useState({
        oldPassword: false,
        newPassword: false,
        confirmPassword: false,
    });

    const handleChange = (e) => {
        const { name, value } = e.target;
        setSetting({ ...setting, [name]: value });
        setError("");
    };

    const togglePasswordVisibility = (field) => {
        setShowPasswords((prev) => ({
            ...prev,
            [field]: !prev[field],
        }));
    };

    // Password strength indicator
    const getPasswordStrength = (password) => {
        if (!password) return { strength: 0, label: "", color: "" };
        let strength = 0;
        if (password.length >= 8) strength++;
        if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength++;
        if (/\d/.test(password)) strength++;
        if (/[^a-zA-Z\d]/.test(password)) strength++;

        const configs = [
            { label: "Very Weak", color: "from-[#EF4444] to-[#DC2626]" },
            { label: "Weak", color: "from-[#F59E0B] to-[#D97706]" },
            { label: "Fair", color: "from-[#F59E0B] to-[#D97706]" },
            { label: "Good", color: "from-[#22C55E] to-[#16A34A]" },
            { label: "Strong", color: "from-[#22C55E] to-[#16A34A]" },
        ];

        return { strength, ...configs[strength - 1] || configs[0] };
    };

    const passwordStrength = getPasswordStrength(setting.newPassword);
    const passwordsMatch = setting.newPassword && setting.confirmPassword && setting.newPassword === setting.confirmPassword;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setSuccess("");
        setSubmitting(true);

        if (setting.newPassword !== setting.confirmPassword) {
            setError("Passwords do not match");
            setSubmitting(false);
            return;
        }

        if (setting.newPassword.length < 8) {
            setError("New password must be at least 8 characters long");
            setSubmitting(false);
            return;
        }

        try {
            const response = await axios.put(
                "/setting/change-password",
                setting,
                {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem("token")}`,
                    },
                }
            );

            if (response.data.success) {
                setSuccess(response.data.message);
                setTimeout(() => {
                    router.push("/employee-dashboard");
                }, 1500);
            }
        } catch (err) {
            setError(err.response?.data?.message || "Something went wrong");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="h-full w-full flex items-center justify-center overflow-hidden">
            <div className="w-full max-w-md px-6 animate-in fade-in zoom-in duration-400">
                {/* Form Card */}
                <div className="bg-white rounded-[2rem] shadow-xl shadow-purple-300/3 border border-[#E5E7EB] overflow-hidden">
                    {/* Compact Header Area */}
                    <div className="bg-[var(--color-primary-hover)] p-2 text-center relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 rounded-full -mr-12 -mt-12 blur-2xl"></div>
                        <div className="absolute bottom-0 left-0 w-20 h-20 bg-black/10 rounded-full -ml-10 -mb-10 blur-xl"></div>

                        <div className="relative z-10 flex flex-col items-center">
                            <div className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-white shadow-md mb-3 transition-transform hover:scale-105 duration-300">
                                <FaKey className="text-base text-primary" />
                            </div>
                            <h1 className="text-xl font-bold text-white tracking-tight">
                                Change Password
                            </h1>
                            <p className="text-[10px] text-white/90 font-bold mt-1 uppercase tracking-[0.2em] opacity-80">
                                Secure your account
                            </p>
                        </div>
                    </div>

                    <div className="p-7 md:p-9">
                        {/* Error/Success Messages */}
                        {error && (
                            <div className="mb-5 p-3.5 bg-red-50 border-l-4 border-red-500 rounded-r-lg flex items-center gap-2.5 animate-in slide-in-from-top-2 duration-300">
                                <FaExclamationCircle className="text-red-500 text-base flex-shrink-0" />
                                <p className="text-xs text-red-700 font-semibold">{error}</p>
                            </div>
                        )}

                        {success && (
                            <div className="mb-5 p-3.5 bg-green-50 border-l-4 border-green-500 rounded-r-lg flex items-center gap-2.5 animate-in slide-in-from-top-2 duration-300">
                                <FaCheckCircle className="text-green-500 text-base flex-shrink-0" />
                                <p className="text-xs text-green-700 font-semibold">{success}</p>
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-4">
                            {/* Old Password */}
                            <div className="space-y-1.5">
                                <label className="block text-[9px] font-black text-[#9CA3AF] uppercase tracking-[0.15em] ml-1">
                                    Current Password
                                </label>
                                <div className="relative group">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                                        <FaLock className="text-[#94A3B8] text-xs group-focus-within:text-primary transition-colors" />
                                    </div>
                                    <input
                                        type={showPasswords.oldPassword ? "text" : "password"}
                                        name="oldPassword"
                                        value={setting.oldPassword}
                                        onChange={handleChange}
                                        placeholder="••••••••"
                                        className="w-full pl-10 pr-11 py-2.5 bg-gray-50 border border-[#E5E7EB] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/10 focus:border-[var(--color-primary-hover)] focus:bg-white transition-all duration-300 text-sm font-medium text-[#111827] placeholder:text-[#94A3B8]"
                                        required
                                    />
                                    <button
                                        type="button"
                                        onClick={() => togglePasswordVisibility("oldPassword")}
                                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-primary transition-colors"
                                    >
                                        {showPasswords.oldPassword ? <FaEyeSlash className="text-sm" /> : <FaEye className="text-sm" />}
                                    </button>
                                </div>
                            </div>

                            {/* New Password */}
                            <div className="space-y-1.5">
                                <label className="block text-[9px] font-black text-[#9CA3AF] uppercase tracking-[0.15em] ml-1">
                                    New Password
                                </label>
                                <div className="relative group">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                                        <FaLock className="text-[#94A3B8] text-xs group-focus-within:text-primary transition-colors" />
                                    </div>
                                    <input
                                        type={showPasswords.newPassword ? "text" : "password"}
                                        name="newPassword"
                                        value={setting.newPassword}
                                        onChange={handleChange}
                                        placeholder="••••••••"
                                        className="w-full pl-10 pr-11 py-2.5 bg-gray-50 border border-[#E5E7EB] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-hover)]/10 focus:border-[var(--color-primary-hover)] focus:bg-white transition-all duration-300 text-sm font-medium text-[#111827] placeholder:text-[#94A3B8]"
                                        required
                                    />
                                    <button
                                        type="button"
                                        onClick={() => togglePasswordVisibility("newPassword")}
                                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-primary transition-colors"
                                    >
                                        {showPasswords.newPassword ? <FaEyeSlash className="text-sm" /> : <FaEye className="text-sm" />}
                                    </button>
                                </div>

                                {setting.newPassword && (
                                    <div className="pt-0.5 px-0.5 animate-in fade-in duration-500">
                                        <div className="flex items-center justify-between mb-1">
                                            <span className="text-[8px] font-bold text-[#94A3B8] uppercase">Strength</span>
                                            <span className="text-[8px] font-bold text-primary uppercase">
                                                {passwordStrength.label}
                                            </span>
                                        </div>
                                        <div className="h-1 bg-[#F1F5F9] rounded-full overflow-hidden flex gap-0.5">
                                            {[1, 2, 3, 4].map((step) => (
                                                <div
                                                    key={step}
                                                    className={`h-full flex-1 transition-all duration-500 rounded-full ${passwordStrength.strength >= step ? 'bg-[var(--color-primary-hover)]' : 'bg-gray-100'
                                                        }`}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Confirm Password */}
                            <div className="space-y-1.5">
                                <label className="block text-[9px] font-black text-[#9CA3AF] uppercase tracking-[0.15em] ml-1">
                                    Confirm Password
                                </label>
                                <div className="relative group">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                                        <FaLock className="text-[#94A3B8] text-xs group-focus-within:text-primary transition-colors" />
                                    </div>
                                    <input
                                        type={showPasswords.confirmPassword ? "text" : "password"}
                                        name="confirmPassword"
                                        value={setting.confirmPassword}
                                        onChange={handleChange}
                                        placeholder="••••••••"
                                        className={`w-full pl-10 pr-11 py-2.5 bg-gray-50 border rounded-2xl focus:outline-none focus:ring-2 transition-all duration-300 text-sm font-medium text-[#111827] placeholder:text-[#94A3B8] ${setting.confirmPassword && passwordsMatch
                                            ? "border-[var(--color-primary-hover)] focus:ring-[var(--color-primary-hover)]/10 focus:bg-white"
                                            : setting.confirmPassword && !passwordsMatch
                                                ? "border-red-200 focus:ring-red-500/10 focus:bg-red-50/5"
                                                : "border-[#E5E7EB] focus:ring-[var(--color-primary-hover)]/10 focus:border-[var(--color-primary-hover)] focus:bg-white"
                                            }`}
                                        required
                                    />
                                    <button
                                        type="button"
                                        onClick={() => togglePasswordVisibility("confirmPassword")}
                                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-primary transition-colors"
                                    >
                                        {showPasswords.confirmPassword ? <FaEyeSlash className="text-sm" /> : <FaEye className="text-sm" />}
                                    </button>
                                </div>
                                {setting.confirmPassword && !passwordsMatch && (
                                    <p className="text-[9px] text-red-500 font-black ml-1 flex items-center gap-1 animate-in slide-in-from-left-2 duration-300 uppercase letter spacing-tight">
                                        <FaExclamationCircle className="text-[10px]" /> Passwords match required
                                    </p>
                                )}
                            </div>

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={submitting || !passwordsMatch || setting.newPassword.length < 8}
                                className="w-full mt-2 bg-[var(--color-primary-hover)] hover:bg-primary-hover text-white py-3.5 rounded-2xl text-xs font-black uppercase tracking-widest shadow-lg shadow-purple-500/20 active:scale-[0.98] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none flex items-center justify-center gap-2 group"
                            >
                                {submitting ? (
                                    <>
                                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                                        <span>Saving...</span>
                                    </>
                                ) : (
                                    <>
                                        <FaCheckCircle className="text-xs group-hover:scale-110 transition-transform" />
                                        <span>Update Password</span>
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
