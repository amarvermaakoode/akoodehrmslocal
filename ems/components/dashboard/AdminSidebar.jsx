"use client";

import Sidebar from "@/components/layout/Sidebar";
import {
  FaBuilding,
  FaCalendarAlt,
  FaCogs,
  FaMoneyBillAlt,
  FaTachometerAlt,
  FaUsers,
  FaCalendarCheck,
  FaUser,
  FaCheckCircle
} from "react-icons/fa";

const AdminSidebar = ({ isOpen, onClose }) => {
  const navItems = [
    { href: "/admin-dashboard", icon: FaTachometerAlt, label: "Dashboard" },
    { href: "/admin-dashboard/my-profile", icon: FaUser, label: "My Profile" },
    { href: "/admin-dashboard/my-time-request", icon: FaCalendarCheck, label: "My Time Request" },
    { href: "/admin-dashboard/employees", icon: FaUsers, label: "Employee" },
    { href: "/admin-dashboard/attendance-history", icon: FaCalendarCheck, label: "Attendance" },
    { href: "/admin-dashboard/departments", icon: FaBuilding, label: "Department" },
    { href: "/admin-dashboard/leaves", icon: FaCalendarAlt, label: "Time Requests" },
    { href: "/admin-dashboard/office-calendar", icon: FaCalendarCheck, label: "Office Calendar" },
    { href: "/admin-dashboard/payroll", icon: FaMoneyBillAlt, label: "Payroll" },
    { href: "/admin-dashboard/settings", icon: FaCogs, label: "Setting" },
  ];

  return <Sidebar title="Admin Portal" navItems={navItems} isOpen={isOpen} onClose={onClose} />;
};

export default AdminSidebar;
