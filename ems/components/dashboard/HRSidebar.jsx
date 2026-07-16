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
  FaClipboardList,
  FaIdCard,
} from "react-icons/fa";

const HRSidebar = ({ isOpen, onClose }) => {
  const navItems = [
    { href: "/hr-dashboard", icon: FaTachometerAlt, label: "Dashboard" },
    { href: "/hr-dashboard/my-profile", icon: FaUser, label: "My Profile" },
    { href: "/hr-dashboard/visiting-card", icon: FaIdCard, label: "Visiting Cards" },
    { href: "/hr-dashboard/my-time-request", icon: FaCalendarCheck, label: "My Time Request" },
    { href: "/hr-dashboard/my-work-reports", icon: FaClipboardList, label: "My Work Reports" },
    { href: "/hr-dashboard/employees", icon: FaUsers, label: "Employees" },
    { href: "/hr-dashboard/attendance-history", icon: FaCalendarCheck, label: "Attendance" },
    { href: "/hr-dashboard/employee-work-reports", icon: FaClipboardList, label: "Employee Work Reports" },
    { href: "/hr-dashboard/departments", icon: FaBuilding, label: "Department" },
    { href: "/hr-dashboard/leaves", icon: FaCalendarAlt, label: "Time Requests" },
    { href: "/hr-dashboard/office-calendar", icon: FaCalendarCheck, label: "Office Calendar" },
    { href: "/hr-dashboard/payroll", icon: FaMoneyBillAlt, label: "Payroll" },
    { href: "/hr-dashboard/settings", icon: FaCogs, label: "Setting" },
  ];

  return <Sidebar title="HR Portal" navItems={navItems} isOpen={isOpen} onClose={onClose} />;
};

export default HRSidebar;
