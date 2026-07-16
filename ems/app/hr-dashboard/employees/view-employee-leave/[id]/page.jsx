"use client";
import logger from "@/utils/logger";

import axios from "@/utils/axios";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  FaCalendarAlt,
  FaUser,
  FaIdCard,
  FaSpinner,
  FaExclamationCircle,
  FaClock,
  FaCalendarCheck,
  FaCalendarTimes,
  FaFileAlt,
  FaArrowLeft
} from "react-icons/fa";
import { useAuth } from "@/context/AuthContext";
import { getMaxMonthValue } from "@/utils/dateUtils";
import StatusBadge from "@/components/leaves/StatusBadge";

export default function EmployeesLeavePage() {
  const { id } = useParams();
  const router = useRouter();
  const { user: currentUser } = useAuth();
  const [leaves, setLeaves] = useState([]);
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  const getBasePath = () => {
    if (currentUser?.role === "superadmin") return "/super-admin-dashboard";
    return "/hr-dashboard";
  };

  const basePath = getBasePath();

  useEffect(() => {
    if (id) {
      fetchEmployeeAndLeaves();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const fetchEmployeeAndLeaves = async () => {
    try {
      setLoading(true);
      setError("");

      const employeeRes = await axios.get(
        `/employee/${id}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }
      );

      if (!employeeRes.data.success || !employeeRes.data.employee) {
        setError("Employee not found");
        setLoading(false);
        return;
      }

      const employeeData = employeeRes.data.employee;
      setEmployee(employeeData);

      const userId = employeeData.userId?._id || employeeData.userId;

      if (!userId) {
        setError("Employee user information not found");
        setLoading(false);
        return;
      }

      const leavesRes = await axios.get(
        `/leave/${userId}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }
      );

      if (leavesRes.data.success) {
        setLeaves(leavesRes.data.leaves || []);
      } else {
        setLeaves([]);
      }
    } catch (error) {
      logger.error("Fetch error:", error);
      setError(error.response?.data?.message || "Failed to fetch leave records");
      setLeaves([]);
    } finally {
      setLoading(false);
    }
  };

  const calculateDays = (startDate, endDate) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    return diffDays;
  };

  const filteredLeaves = leaves.filter(leave => {
    if (!selectedMonth) return true;
    
    const [year, month] = selectedMonth.split('-').map(Number);
    const monthStart = new Date(year, month - 1, 1);
    const monthEnd = new Date(year, month, 0); // Last day of chosen month

    const leaveStart = new Date(leave.startDate);
    const leaveEnd = new Date(leave.endDate);

    // Overlap condition: leave starts before or on monthEnd AND leave ends after or on monthStart
    return leaveStart <= monthEnd && leaveEnd >= monthStart;
  });

  if (loading) {
    return (
      <div className="relative min-h-screen overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#F0F9FF] via-[#F8FAFC] to-[#F1F5F9]"></div>
        <div className="relative p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-[#4F46E5] border-t-transparent"></div>
            <p className="mt-4 text-[#64748B] font-medium">Loading leave history...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Background pattern */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#F0F9FF] via-[#F8FAFC] to-[#F1F5F9]"></div>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 -left-4 w-96 h-96 bg-gradient-to-br from-[#4F46E5]/3 to-transparent rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 -right-4 w-96 h-96 bg-gradient-to-tl from-[#474972]/3 to-transparent rounded-full blur-3xl"></div>
      </div>

      <div className="relative p-6 z-10">
        <div className="max-w-7xl mx-auto">
          {/* Header Section */}
          <div className="mb-8 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push(`${basePath}/employees`)}
                className="p-2.5 bg-white rounded-xl shadow-sm border border-[#E5E7EB] text-[#64748B] hover:text-[#4F46E5] hover:border-[#4F46E5] transition-all"
                title="Back to Employees"
              >
                <FaArrowLeft className="text-sm" />
              </button>
              <div className="flex items-center gap-3">
                <div className="w-1 h-8 bg-gradient-to-b from-[#4F46E5] to-[#7C3AED] rounded-full"></div>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#474972] to-[#585C9C] flex items-center justify-center text-white shadow-lg">
                    <FaCalendarAlt className="text-lg" />
                  </div>
                  <div>
                    <h1 className="text-3xl font-bold text-[#0F172A] tracking-tight">
                      Leave History
                    </h1>
                    <p className="text-sm text-[#64748B] font-medium mt-1">
                      View and track employee leave records
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Employee Info Card */}
          {employee && (
            <div className="mb-6 bg-white/80 backdrop-blur-xl rounded-2xl shadow-lg border border-[#E5E7EB]/60 p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#6366F1] flex items-center justify-center text-white shadow-lg">
                  <FaUser className="text-xl" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1">
                    <h2 className="text-lg font-bold text-[#0F172A]">
                      {employee.userId?.name || "N/A"}
                    </h2>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-[#4F46E5]/10 to-[#6366F1]/10 text-[#4F46E5] font-semibold text-xs border border-[#4F46E5]/20">
                      <FaIdCard className="text-xs" />
                      {employee.employeeId || "N/A"}
                    </span>
                  </div>
                  <p className="text-sm text-[#64748B]">
                    Employee leave records and history
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Month Picker Filter */}
          <div className="mb-6 bg-white/80 backdrop-blur-xl rounded-2xl shadow-sm border border-[#E5E7EB]/60 p-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <FaCalendarAlt className="text-[#474972]" />
                <span className="text-sm font-semibold text-[#1F2937]">Filter by Month</span>
              </div>
              <div className="relative min-w-[200px]">
                <input
                  type="month"
                  value={selectedMonth}
                  max={getMaxMonthValue()}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="w-full px-4 py-2 bg-white border border-[#E5E7EB] rounded-xl text-sm font-medium text-[#1F2937] focus:outline-none focus:ring-2 focus:ring-[#474972]/20 focus:border-[#474972] transition-all cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-6 p-4 bg-gradient-to-r from-[#FEE2E2] to-[#FECACA] border-l-4 border-[#EF4444] rounded-xl flex items-center gap-3">
              <FaExclamationCircle className="text-[#EF4444] text-xl flex-shrink-0" />
              <p className="text-[#991B1B] font-semibold">{error}</p>
            </div>
          )}

          {/* Table Card */}
          {filteredLeaves.length === 0 ? (
            <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-lg border border-[#E5E7EB]/60 p-12 text-center">
              <div className="flex flex-col items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#E5E7EB] to-[#CBD5E1] flex items-center justify-center">
                  <FaCalendarAlt className="text-2xl text-[#64748B]" />
                </div>
                <div>
                  <p className="text-lg font-semibold text-[#0F172A] mb-1">
                    No leave records found
                  </p>
                  <p className="text-sm text-[#64748B]">
                    Leave records will appear here once the employee applies for leave
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-lg border border-[#E5E7EB]/60 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gradient-to-r from-[#474972] to-[#585C9C] text-white">
                      <th className="px-4 py-4 text-left font-semibold uppercase tracking-wider text-xs">
                        S.No
                      </th>
                      <th className="px-4 py-4 text-left font-semibold uppercase tracking-wider text-xs">
                        Leave Type
                      </th>
                      <th className="px-4 py-4 text-left font-semibold uppercase tracking-wider text-xs">
                        From Date
                      </th>
                      <th className="px-4 py-4 text-left font-semibold uppercase tracking-wider text-xs">
                        To Date
                      </th>
                      <th className="px-4 py-4 text-left font-semibold uppercase tracking-wider text-xs">
                        Days
                      </th>
                      <th className="px-4 py-4 text-left font-semibold uppercase tracking-wider text-xs whitespace-nowrap">
                        Applied Date
                      </th>
                      <th className="px-4 py-4 text-left font-semibold uppercase tracking-wider text-xs whitespace-nowrap">
                        Mgr Status
                      </th>
                      <th className="px-4 py-4 text-left font-semibold uppercase tracking-wider text-xs whitespace-nowrap">
                        HR Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]/60">
                    {filteredLeaves.map((leave, index) => (
                      <tr
                        key={leave._id}
                        className="hover:bg-[#F8FAFC]/80 transition-colors duration-200"
                      >
                        <td className="px-4 py-4 font-semibold text-[#0F172A]">
                          {index + 1}
                        </td>
                        <td className="px-4 py-4">
                          <span className="inline-flex items-center px-3 py-1 rounded-lg bg-gradient-to-r from-[#6366F1]/10 to-[#8B5CF6]/10 text-[#6366F1] font-semibold text-xs border border-[#6366F1]/20">
                            {leave.leaveType || "N/A"}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2 text-[#0F172A] font-medium">
                            <FaCalendarCheck className="text-[#474972] text-xs" />
                            <span>
                              {leave.startDate
                                ? new Date(leave.startDate).toLocaleDateString("en-US", {
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                })
                                : "N/A"}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2 text-[#0F172A] font-medium">
                            <FaCalendarTimes className="text-[#EF4444] text-xs" />
                            <span>
                              {leave.endDate
                                ? new Date(leave.endDate).toLocaleDateString("en-US", {
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                })
                                : "N/A"}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2 text-[#0F172A] font-semibold">
                            <FaClock className="text-[#6366F1] text-xs" />
                            <span>
                              {calculateDays(leave.startDate, leave.endDate)} days
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2 text-[#64748B] font-medium">
                            <FaCalendarAlt className="text-xs" />
                            <span>
                              {leave.createdAt
                                ? new Date(leave.createdAt).toLocaleDateString("en-US", {
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                })
                                : "Invalid Date"}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <StatusBadge status={leave.managerStatus || "pending"} />
                        </td>
                        <td className="px-4 py-4">
                          <StatusBadge status={leave.hrStatus || "pending"} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
