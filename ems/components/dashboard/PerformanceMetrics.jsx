"use client";

import React from "react";
import { FaUsers, FaCalendarCheck, FaClock, FaBuilding } from "react-icons/fa";

const PerformanceMetrics = ({ stats }) => {
  const metrics = [
    {
      title: "Team Members",
      value: stats?.totalEmployees || 0,
      badge: "Active",
      icon: <FaUsers />,
    },
    {
      title: "Leaves Processed",
      value: stats?.leavesProcessedThisMonth || 0,
      badge: "This Month",
      icon: <FaCalendarCheck />,
    },
    {
      title: "Awaiting Approval",
      value: stats?.leavesPendingTotal || 0,
      badge: "Pending",
      icon: <FaClock />,
    },
    {
      title: "Departments",
      value: stats?.totalDepartments || 0,
      badge: "Today",
      icon: <FaBuilding />,
    },
  ];

  return (
    <div className="mb-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-1 h-6 bg-[#4A148C] rounded-full"></div>
        <h2 className="text-xl font-bold text-[#212121] tracking-tight">Performance Metrics</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((metric, index) => (
          <div
            key={index}
            className="group relative bg-gradient-to-br from-[#4A148C] via-[#7E57C2] to-[#5E35B1] rounded-xl p-5 text-white shadow-md hover:shadow-lg transition-all duration-300 overflow-hidden"
          >
            {/* Glossy overlay effect */}
            <div className="absolute top-0 right-0 -mr-4 -mt-4 w-24 h-24 bg-white/10 rounded-full blur-2xl group-hover:bg-white/20 transition-all duration-500"></div>
            
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center text-xl shadow-inner backdrop-blur-sm group-hover:scale-110 transition-transform duration-300">
                  {metric.icon}
                </div>
                <span className="text-[10px] font-bold bg-white/20 px-2 py-1 rounded-md uppercase tracking-wider backdrop-blur-sm border border-white/10">
                  {metric.badge}
                </span>
              </div>
              
              <div className="space-y-1">
                <p className="text-xs text-white/80 font-medium uppercase tracking-wide">
                  {metric.title}
                </p>
                <p className="text-3xl font-bold tracking-tight">
                  {metric.value}
                </p>
              </div>
            </div>

            {/* Subtle decorative elements */}
            <div className="absolute bottom-2 right-2 opacity-10 group-hover:opacity-20 transition-opacity">
               {React.cloneElement(metric.icon, { size: 40 })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default PerformanceMetrics;
