"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { FaUserCircle, FaSignOutAlt, FaBars, FaBell } from "react-icons/fa";
import HeaderAttendanceButton from "../common/HeaderAttendanceButton";
import { useNotification } from "@/context/NotificationContext";

const Navbar = ({ onMenuToggle }) => {
    const { user } = useAuth();
    const router = useRouter();
    const { notificationCount } = useNotification();

    const isAttendanceEligible = ["employee", "hr", "manager"].includes(user?.role?.toLowerCase());

    return (
        <div className="flex justify-between items-center h-16 px-4 md:px-6 bg-white border-b border-[#E5E7EB] sticky top-0 z-40">
            <div className="flex items-center space-x-3">
                {/* Hamburger — mobile only */}
                <button
                    onClick={onMenuToggle}
                    className="md:hidden text-[#64748B] hover:text-[#212121] p-1.5 rounded-lg transition-colors"
                    aria-label="Open sidebar"
                >
                    <FaBars className="text-lg" />
                </button>

                <div className="flex items-center gap-3">
                    <div className="hidden sm:block">
                        <p className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider mb-0.5">Welcome back,</p>
                        <p className="text-sm font-bold text-[#212121]">
                            {user?.name || (user?.role === "superadmin" ? "Super Admin" : user?.role === "hr" ? "HR" : user?.role === "manager" ? "Manager" : "")}
                        </p>
                    </div>
                </div>
            </div>

            <div className="flex items-center gap-3 md:gap-5">
                {/* Status Icons */}
                <div className="flex items-center gap-2 border-r border-gray-100 pr-5">
                    <button 
                        onClick={() => {
                            const role = user?.role?.toLowerCase();
                            
                            // For employees who are Reporting Managers (R Dashboard)
                            if (role === "employee" && user?.hasReports) {
                                router.push("/employee-dashboard/team-time-requests");
                                return;
                            }

                            const notificationRoutes = {
                                superadmin: "/super-admin-dashboard/leaves",
                                hr: "/hr-dashboard/leaves",
                                manager: "/manager-dashboard/time-requests",
                                employee: "/employee-dashboard/leaves",
                            };
                            
                            const route = notificationRoutes[role];
                            if (route) {
                                router.push(route);
                            } else {
                                router.push("/unauthorized");
                            }
                        }}
                        className="w-9 h-9 flex items-center justify-center rounded-lg text-gray-500 hover:bg-gray-50 hover:text-primary transition-all relative"
                    >
                        <FaBell size={18} />
                        {notificationCount > 0 && (
                            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center bg-rose-500 text-white text-[10px] font-bold rounded-full border-2 border-white px-1">
                                {notificationCount}
                            </span>
                        )}
                    </button>
                </div>

                {/* Global Attendance Control (Check-In) */}
                {isAttendanceEligible && (
                    <div className="scale-90 md:scale-100 origin-right">
                        <HeaderAttendanceButton />
                    </div>
                )}
            </div>
        </div>
    );
};

export default Navbar;


