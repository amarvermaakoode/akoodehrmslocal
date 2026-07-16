"use client";

import Sidebar from "@/components/layout/Sidebar";
import {
    FaTachometerAlt,
    FaBuilding,
    FaUsers,
    FaCogs,
    FaUser,
    FaCalendarAlt,
    FaUserShield,
    FaCalendarCheck,
    FaMoneyBillAlt,
    FaShieldAlt,
    FaClipboardList,
    FaIdCard,
} from "react-icons/fa";

const SuperAdminSidebar = ({ isOpen, onClose }) => {
    const navItems = [
        { href: "/super-admin-dashboard", icon: FaTachometerAlt, label: "Dashboard" },
        { href: "/super-admin-dashboard/employees", icon: FaUsers, label: "Employees" },
        { href: "/super-admin-dashboard/visiting-card", icon: FaIdCard, label: "Visiting Cards" },
        { href: "/super-admin-dashboard/pending-employees", icon: FaUserShield, label: "Pending Requests" },
        { href: "/super-admin-dashboard/departments", icon: FaBuilding, label: "Departments" },
        { href: "/super-admin-dashboard/attendance", icon: FaCalendarCheck, label: "Attendance Monitoring" },
        { href: "/super-admin-dashboard/all-work-reports", icon: FaClipboardList, label: "All Work Reports" },
        { href: "/super-admin-dashboard/leaves", icon: FaCalendarAlt, label: "Leave Monitoring" },
        { href: "/super-admin-dashboard/payroll", icon: FaMoneyBillAlt, label: "Payroll Monitoring" },
        { href: "/super-admin-dashboard/system-audit", icon: FaShieldAlt, label: "System Audit" },
        { href: "/super-admin-dashboard/settings", icon: FaCogs, label: "Settings" },
        { href: "/super-admin-dashboard/profile", icon: FaUser, label: "My Profile" },
    ];

    return <Sidebar title="Super Admin" navItems={navItems} isOpen={isOpen} onClose={onClose} />;
};

export default SuperAdminSidebar;
