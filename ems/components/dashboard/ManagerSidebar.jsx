"use client";

import Sidebar from "@/components/layout/Sidebar";
import {
    FaCalendarAlt,
    FaCogs,
    FaTachometerAlt,
    FaUsers,
    FaClipboardList,
    FaUser,
    FaChartLine,
    FaMoneyBillAlt,
} from "react-icons/fa";
import { useAuth } from "@/context/AuthContext";

const ManagerSidebar = ({ isOpen, onClose }) => {
    const { user } = useAuth();
    const payrollPath = user?.role === "manager" ? "/manager-dashboard/payroll" : "/employee-dashboard/payroll";

    const navItems = [
        { href: "/manager-dashboard", icon: FaTachometerAlt, label: "Dashboard" },
        { href: "/manager-dashboard/profile", icon: FaUser, label: "My Profile" },
        { href: payrollPath, icon: FaMoneyBillAlt, label: "Payroll" },
        { href: "/manager-dashboard/my-work-reports", icon: FaClipboardList, label: "My Work Reports" },
        { href: "/manager-dashboard/team", icon: FaUsers, label: "My Team" },
        { href: "/manager-dashboard/my-time-requests", icon: FaClipboardList, label: "My Time Request" },
        { href: "/manager-dashboard/team-attendance", icon: FaCalendarAlt, label: "Team Attendance" },
        { href: "/manager-dashboard/team-work-reports", icon: FaClipboardList, label: "Team Work Reports" },
        { href: "/manager-dashboard/holiday-calendar", icon: FaCalendarAlt, label: "Holiday Calendar" },
        { href: "/manager-dashboard/performance", icon: FaChartLine, label: "Performance Reviews" },
        { href: "/manager-dashboard/time-requests", icon: FaClipboardList, label: "Time Requests" },
        { href: "/manager-dashboard/settings", icon: FaCogs, label: "Settings" },
    ];

    return <Sidebar title="Manager Portal" navItems={navItems} isOpen={isOpen} onClose={onClose} />;
};

export default ManagerSidebar;
