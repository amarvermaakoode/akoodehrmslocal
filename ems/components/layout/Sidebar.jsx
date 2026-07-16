"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { FaTimes, FaSignOutAlt } from "react-icons/fa";

const Sidebar = ({ title, navItems, isOpen, onClose }) => {
    const pathname = usePathname();
    const { logout } = useAuth();
    const router = useRouter();
    const [showLogoutModal, setShowLogoutModal] = useState(false);

    const isActive = (path) => pathname === path;

    const handleLinkClick = () => {
        if (onClose) onClose();
    };

    const handleLogout = () => {
        logout();
        router.push("/login");
        setShowLogoutModal(false);
    };

    return (
        <>
            {/* Mobile Backdrop */}
            {isOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-40 md:hidden"
                    onClick={onClose}
                />
            )}

            {/* Sidebar */}
            <div
                className={`sidebar-container fixed left-0 top-0 h-screen w-64 bg-primary border-r border-[var(--color-primary-hover)]/20 shadow-sm z-50 transition-transform duration-300 ease-in-out flex flex-col
                    ${isOpen ? "translate-x-0" : "-translate-x-full"}
                    md:translate-x-0`}
            >
                {/* Logo Section */}
                <div className="h-16 flex items-center justify-between px-4 border-b border-[var(--color-primary-hover)]/20 shrink-0">
                    <div className="flex items-center justify-center flex-1">
                        <Image
                            src="/logo.svg"
                            alt="Company Logo"
                            width={140}
                            height={40}
                            priority
                            className="object-contain"
                        />
                    </div>
                    {/* Close button — mobile only */}
                    <button
                        onClick={onClose}
                        className="md:hidden text-[#D1C4E9] hover:text-white p-1 rounded-lg transition-colors"
                        aria-label="Close sidebar"
                    >
                        <FaTimes className="text-lg" />
                    </button>
                </div>

                {/* Navigation Links */}
                <div className="px-3 py-6 space-y-1 overflow-y-auto flex-1 custom-scrollbar">
                    {navItems.map(({ href, icon: Icon, label }) => (
                        <Link
                            key={href}
                            href={href}
                            onClick={handleLinkClick}
                            className={`group relative flex items-center space-x-3 py-2.5 px-4 rounded-lg transition-all duration-200 ${isActive(href)
                                ? "bg-primary-hover text-white"
                                : "text-[#D1C4E9] hover:text-white hover:bg-primary-hover"
                                }`}
                        >
                            {/* Active indicator */}
                            {isActive(href) && (
                                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-[#D1C4E9] rounded-r-full" />
                            )}
                            <Icon className="text-base flex-shrink-0" />
                            <span className={`text-sm font-medium ${isActive(href) ? "font-semibold" : ""}`}>
                                {label}
                            </span>
                        </Link>
                    ))}
                </div>

                {/* Logout Button Section */}
                <div className="p-3 border-t border-[var(--color-primary-hover)]/20 mt-auto shrink-0 bg-primary">
                    <button
                        onClick={() => setShowLogoutModal(true)}
                        className="w-full flex items-center space-x-3 py-2.5 px-4 rounded-lg text-red-300 hover:text-white hover:bg-red-500/20 transition-all duration-200 group"
                    >
                        <FaSignOutAlt className="text-base flex-shrink-0 group-hover:scale-110 transition-transform" />
                        <span className="text-sm font-medium">Logout</span>
                    </button>
                </div>
            </div>

            {/* Logout Confirmation Modal */}
            {showLogoutModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowLogoutModal(false)} />
                    <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden transform transition-all animate-in fade-in zoom-in duration-200">
                        <div className="p-6">
                            <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 bg-red-50 rounded-full">
                                <FaSignOutAlt className="text-red-500 text-xl" />
                            </div>
                            <h3 className="text-lg font-bold text-[#212121] text-center mb-2">Logout Confirmation</h3>
                            <p className="text-sm text-gray-500 text-center">Log out now? You’ll need to sign in again.</p>
                        </div>
                        <div className="flex border-t border-gray-100 divide-x divide-gray-100">
                            <button
                                onClick={() => setShowLogoutModal(false)}
                                className="flex-1 px-4 py-3.5 text-sm font-bold text-[#64748B] hover:bg-gray-50 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleLogout}
                                className="flex-1 px-4 py-3.5 text-sm font-bold text-red-600 hover:bg-red-50 transition-colors"
                            >
                                Logout
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default Sidebar;
