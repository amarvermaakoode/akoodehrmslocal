"use client";

import Sidebar from "@/components/layout/Sidebar";
import {
  FaCalendarAlt,
  FaCogs,
  FaMoneyBillAlt,
  FaTachometerAlt,
  FaUser,
  FaChartLine,
  FaUsers,
  FaClipboardList,
  FaIdCard,
} from "react-icons/fa";

import { useAuth } from "@/context/AuthContext";

const EmployeeSidebar = ({ isOpen, onClose }) => {
  const { user } = useAuth();

  const navItems = [
    { href: "/employee-dashboard", icon: FaTachometerAlt, label: "Dashboard" },
    { href: "/employee-dashboard/profile", icon: FaUser, label: "My Profile" },
    { href: "/employee-dashboard/visiting-card", icon: FaIdCard, label: "Visiting Card" },
    { href: "/employee-dashboard/payroll", icon: FaMoneyBillAlt, label: "Payroll" },
    { href: "/employee-dashboard/leaves", icon: FaCalendarAlt, label: "Time Requests" },
    { href: "/employee-dashboard/attendance", icon: FaCalendarAlt, label: "Attendance" },
    { href: "/employee-dashboard/holiday-calendar", icon: FaCalendarAlt, label: "Holiday Calendar" },
    { href: "/employee-dashboard/work-reports", icon: FaClipboardList, label: "My Work Reports" },
    { href: "/employee-dashboard/performance", icon: FaChartLine, label: "My Performance" },
    { href: "/employee-dashboard/settings", icon: FaCogs, label: "Setting" },
  ];

  // Add Managerial items if the employee is a Reporting Manager
  if (user?.hasReports) {
    navItems.splice(2, 0, 
      { href: "/employee-dashboard/team", icon: FaUsers, label: "My Team" },
      { href: "/employee-dashboard/team-attendance", icon: FaCalendarAlt, label: "Team Attendance" },
      { href: "/employee-dashboard/team-time-requests", icon: FaClipboardList, label: "Team Time Requests" },
      { href: "/employee-dashboard/team-work-reports", icon: FaClipboardList, label: "Team Work Reports" },
      { href: "/employee-dashboard/team-performance", icon: FaChartLine, label: "Team Performance" }
    );
  }

  return <Sidebar title="Employee Portal" navItems={navItems} isOpen={isOpen} onClose={onClose} />;
};

export default EmployeeSidebar;
