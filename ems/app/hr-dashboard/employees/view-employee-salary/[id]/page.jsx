"use client";
import logger from "@/utils/logger";

import axios from "@/utils/axios";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, useMemo } from "react";
import {
  FaMoneyBillWave,
  FaSearch,
  FaCalendarAlt,
  FaExclamationCircle,
  FaArrowLeft,
  FaFilter,
  FaRegCalendarAlt
} from "react-icons/fa";
import { useAuth } from "@/context/AuthContext";

export default function EmployeeSalaryPage() {
  const { id } = useParams();
  const router = useRouter();
  const { user: currentUser } = useAuth();

  const currentDate = new Date();
  const currentMonthStr = (currentDate.getMonth() + 1).toString().padStart(2, "0");
  const currentYearStr = currentDate.getFullYear().toString();

  const [salaries, setSalaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [selectedYear, setSelectedYear] = useState(currentYearStr);

  const months = [
    { value: "01", label: "January" }, { value: "02", label: "February" }, { value: "03", label: "March" },
    { value: "04", label: "April" }, { value: "05", label: "May" }, { value: "06", label: "June" },
    { value: "07", label: "July" }, { value: "08", label: "August" }, { value: "09", label: "September" },
    { value: "10", label: "October" }, { value: "11", label: "November" }, { value: "12", label: "December" },
  ];

  const years = ["2024", "2025", "2026", "2027"];

  const getBasePath = () => {
    if (currentUser?.role === "superadmin") return "/super-admin-dashboard";
    return "/hr-dashboard";
  };

  const basePath = getBasePath();

  const fetchSalaries = async () => {
    try {
      setLoading(true);
      setError("");
      const response = await axios.get(`/salary/${id}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      if (response.data.success) {
        setSalaries(response.data.salary);
      }
    } catch (error) {
      logger.error("Salary fetch error:", error);
      setError("Failed to fetch salary records");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSalaries();
  }, [id]);

  // Combined Filtering Logic
  const filteredSalaries = useMemo(() => {
    return salaries
      .filter((sal) => {
        const matchesSearch =
          !search ||
          sal.employeeId?.name?.toLowerCase().includes(search.toLowerCase()) ||
          sal.employeeId?.employeeId?.toLowerCase().includes(search.toLowerCase());

        const payDate = sal.payDate ? new Date(sal.payDate) : null;
        if (!payDate) return !selectedMonth && !selectedYear && matchesSearch;

        const salMonth = (payDate.getMonth() + 1).toString().padStart(2, "0");
        const salYear = payDate.getFullYear().toString();

        const matchesMonth = !selectedMonth || salMonth === selectedMonth;
        const matchesYear = !selectedYear || salYear === selectedYear;

        return matchesSearch && matchesMonth && matchesYear;
      })
      .sort((a, b) => new Date(b.payDate) - new Date(a.payDate));
  }, [salaries, search, selectedMonth, selectedYear]);

  const SkeletonRow = () => (
    <tr className="animate-pulse">
      {[...Array(7)].map((_, i) => (
        <td key={i} className="px-6 py-4">
          <div className="h-4 bg-gray-200 rounded w-full"></div>
        </td>
      ))}
    </tr>
  );

  return (
    <div className="relative min-h-screen bg-[#F8FAFC]">
      {/* Background pattern - matching dashboard style */}
      <div className="absolute inset-0 opacity-[0.015] pointer-events-none"
           style={{
             backgroundImage: 'linear-gradient(to right, #212121 1px, transparent 1px), linear-gradient(to bottom, #212121 1px, transparent 1px)',
             backgroundSize: '40px 40px'
           }}></div>

      <div className="relative p-6 z-10 max-w-7xl mx-auto">
        {/* Header Section */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push(`${basePath}/employees`)}
                className="p-2.5 bg-white rounded-2xl shadow-sm border border-[#E5E7EB] text-[#64748B] hover:text-[#4A148C] hover:border-[#4A148C] transition-all group"
              >
                <FaArrowLeft className="text-sm shadow-sm group-hover:-translate-x-0.5 transition-transform" />
              </button>
              <div className="flex items-center gap-3">
                <div className="w-1.5 h-10 bg-[#4A148C] rounded-full shadow-sm"></div>
                <div>
                  <h1 className="text-3xl font-bold text-[#212121] tracking-tight">Salary History</h1>
                  <p className="text-sm text-[#64748B] font-medium mt-0.5">View and manage employee salary records</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
            {/* Search Bar - Left */}
            <div className="relative w-full md:w-96">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <FaSearch className="text-[#94A3B8] text-sm" />
              </div>
              <input
                type="text"
                placeholder="Search by employee name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-white border border-[#E5E7EB] rounded-2xl text-sm font-semibold text-[#0F172A] focus:outline-none focus:ring-4 focus:ring-[#4A148C]/5 focus:border-[#4A148C] shadow-sm transition-all placeholder:text-[#94A3B8]"
              />
            </div>

            {/* Unified Month Picker - Right */}
            <div className="flex items-center gap-2 bg-white p-1.5 rounded-2xl shadow-sm border border-[#E5E7EB] self-start md:self-center">
              <div className="flex items-center gap-2 px-4 py-2 bg-[#F8FAFC] rounded-xl border border-[#F1F5F9]">
                <FaRegCalendarAlt className="text-[#4A148C] text-sm" />
                <div className="flex items-center bg-transparent">
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="bg-transparent border-none text-sm font-bold text-[#0F172A] focus:ring-0 cursor-pointer p-0 pr-8 appearance-none"
                    style={{ backgroundImage: 'none' }}
                  >
                    {months.map((m) => {
                      const isFuture = selectedYear > currentYearStr || (selectedYear === currentYearStr && m.value > currentMonthStr);
                      return (
                        <option key={m.value} value={m.value} disabled={isFuture} className={isFuture ? "text-gray-400" : "text-[#0F172A]"}>
                          {m.label}
                        </option>
                      );
                    })}
                  </select>
                  <div className="h-4 w-px bg-gray-300 mx-2"></div>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="bg-transparent border-none text-sm font-bold text-[#0F172A] focus:ring-0 cursor-pointer p-0 pr-8 appearance-none"
                    style={{ backgroundImage: 'none' }}
                  >
                    {years.map((y) => {
                      const isFuture = y > currentYearStr;
                      return (
                        <option key={y} value={y} disabled={isFuture} className={isFuture ? "text-gray-400" : "text-[#0F172A]"}>
                          {y}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Optional: Clear search button only */}
          {search && (
            <div className="mb-4">
              <button 
                onClick={() => setSearch("")}
                className="text-xs font-bold text-[#4A148C] hover:text-[#4A148C]/80 flex items-center gap-2"
              >
                Clear search
              </button>
            </div>
          )}
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded-xl flex items-center gap-3">
            <FaExclamationCircle className="text-red-500 text-lg flex-shrink-0" />
            <p className="text-red-800 text-sm font-semibold">{error}</p>
          </div>
        )}

        {/* Table Section */}
        <div className="bg-white rounded-2xl shadow-sm border border-[#E5E7EB] overflow-hidden transition-all duration-300">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50/80 border-b border-[#E5E7EB]">
                  <th className="px-6 py-4 text-[11px] font-bold text-[#64748B] uppercase tracking-wider">S.No</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Emp ID</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Fixed Salary</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Allowance</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Deduction</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Net Salary</th>
                  <th className="px-6 py-4 text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Pay Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {loading ? (
                  [...Array(5)].map((_, i) => <SkeletonRow key={i} />)
                ) : filteredSalaries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-20 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center border border-gray-100 mb-2">
                          <FaMoneyBillWave className="text-2xl text-[#CBD5E1]" />
                        </div>
                        <h3 className="text-lg font-bold text-[#0F172A]">No salary records found</h3>
                        <p className="text-sm text-[#64748B] max-w-xs mx-auto">
                          We couldn't find any salary records matching your current filters. Try adjusting your search.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredSalaries.map((salary, index) => (
                    <tr key={salary._id} className="hover:bg-[#F8FAFC] transition-colors group">
                      <td className="px-6 py-5">
                        <span className="text-sm font-bold text-[#212121]">{index + 1}</span>
                      </td>
                      <td className="px-6 py-5">
                        <span className="px-2.5 py-1 rounded-lg bg-[#4A148C]/5 text-[#4A148C] font-bold text-[11px] border border-[#4A148C]/10 ring-1 ring-[#4A148C]/5">
                          {salary.employeeId?.employeeId || "N/A"}
                        </span>
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-[#212121]">₹{salary.basicSalary?.toLocaleString('en-IN') || "0"}</span>
                          <span className="text-[10px] text-[#64748B] font-medium uppercase tracking-tight">Fixed Comp.</span>
                        </div>
                      </td>
                      <td className="px-6 py-5">
                        <span className="text-sm font-semibold text-[#10B981]">₹{salary.allowances?.toLocaleString('en-IN') || "0"}</span>
                      </td>
                      <td className="px-6 py-5">
                        <span className="text-sm font-semibold text-[#EF4444]">₹{salary.deductions?.toLocaleString('en-IN') || "0"}</span>
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex flex-col">
                          <span className="text-base font-extrabold text-[#4A148C]">₹{salary.netSalary?.toLocaleString('en-IN') || "0"}</span>
                          <span className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider">Take Home</span>
                        </div>
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-2.5 text-[#64748B] font-semibold text-sm">
                          <FaCalendarAlt className="text-[#94A3B8] text-xs" />
                          <span>
                            {salary.payDate
                              ? new Date(salary.payDate).toLocaleDateString("en-US", {
                                year: "numeric",
                                month: "short",
                                day: "numeric",
                              })
                              : "N/A"}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
