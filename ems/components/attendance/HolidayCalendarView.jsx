"use client";

import logger from '@/utils/logger';
import axios from "@/utils/axios";
import { useEffect, useState, useCallback } from "react";
import { FaCalendarAlt } from "react-icons/fa";

export default function HolidayCalendarView() {
    const [holidays, setHolidays] = useState([]);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [loading, setLoading] = useState(true);

    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    const headers = { Authorization: `Bearer ${token}` };

    // Fetch holidays for selected year
    const fetchHolidays = useCallback(async () => {
        try {
            setLoading(true);
            const res = await axios.get(`/holiday-calendar/year/${selectedYear}`, { headers });
            if (res.data.success) {
                setHolidays(res.data.holidays);
            }
        } catch (err) {
            logger.error("Fetch holidays error:", err);
        } finally {
            setLoading(false);
        }
    }, [selectedYear]);

    useEffect(() => {
        fetchHolidays();
    }, [fetchHolidays]);

    // Format date for display
    const formatDate = (dateStr) => {
        const d = new Date(dateStr);
        return d.toLocaleDateString("en-IN", {
            weekday: "short",
            year: "numeric",
            month: "short",
            day: "numeric",
            timeZone: "UTC",
        });
    };

    // Generate year options
    const currentYear = new Date().getFullYear();
    const yearOptions = [];
    for (let y = currentYear - 2; y <= currentYear + 5; y++) {
        yearOptions.push(y);
    }

    // Type badge colors
    const typeBadge = (type) => {
        const styles = {
            NATIONAL: "bg-blue-50 text-blue-700 border-blue-200",
            COMPANY: "bg-emerald-50 text-emerald-700 border-emerald-200",
            OPTIONAL: "bg-amber-50 text-amber-700 border-amber-200",
        };
        return styles[type] || styles.NATIONAL;
    };

    return (
        <div className="relative min-h-screen bg-[#F4F5F7]">
            <div className="relative p-6">
                {/* Header */}
                <div className="mb-6">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-1 h-6 bg-primary rounded-full"></div>
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary border border-primary/20">
                                <FaCalendarAlt className="text-base" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-semibold text-[#212121] tracking-tight">
                                    Holiday Calendar
                                </h1>
                                <p className="text-xs text-[#64748B] font-normal mt-0.5">
                                    View scheduled company holidays for the selected year
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Year Selector + Table */}
                <div className="bg-white rounded-xl shadow-sm border border-[#E5E7EB] overflow-hidden">
                    {/* Table Header */}
                    <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
                        <div className="flex items-center gap-3">
                            <h2 className="text-base font-semibold text-[#212121]">
                                Holiday List
                            </h2>
                            <span className="px-2.5 py-0.5 bg-primary/10 text-primary text-xs font-semibold rounded-full border border-primary/10">
                                {holidays.length} {holidays.length === 1 ? "holiday" : "holidays"}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <label className="text-xs text-[#64748B] font-medium">Year:</label>
                            <select
                                value={selectedYear}
                                onChange={(e) => setSelectedYear(Number(e.target.value))}
                                className="px-3 py-1.5 bg-white border border-[#E5E7EB] rounded-lg text-sm text-[#212121] font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer"
                            >
                                {yearOptions.map((y) => (
                                    <option key={y} value={y}>
                                        {y}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Table Content */}
                    {loading ? (
                        <div className="p-12 text-center">
                            <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-primary border-t-transparent"></div>
                            <p className="mt-3 text-sm text-[#64748B] font-normal">Loading holidays...</p>
                        </div>
                    ) : holidays.length === 0 ? (
                        <div className="p-12 text-center">
                            <FaCalendarAlt className="mx-auto text-3xl text-primary/30 mb-3" />
                            <p className="text-sm text-[#64748B] font-normal">
                                No holidays found for {selectedYear}
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="bg-[#F4F5F7] border-b border-[#E5E7EB]">
                                        <th className="text-left text-xs font-semibold text-[#212121] uppercase tracking-wider px-6 py-3">
                                            #
                                        </th>
                                        <th className="text-left text-xs font-semibold text-[#212121] uppercase tracking-wider px-6 py-3">
                                            Date
                                        </th>
                                        <th className="text-left text-xs font-semibold text-[#212121] uppercase tracking-wider px-6 py-3">
                                            Holiday Name
                                        </th>
                                        <th className="text-left text-xs font-semibold text-[#212121] uppercase tracking-wider px-6 py-3">
                                            Type
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {holidays.map((h, idx) => (
                                        <tr
                                            key={h._id}
                                            className="border-b border-[#F1F5F9] hover:bg-[#F4F5F7] transition-colors"
                                        >
                                            <td className="px-6 py-4 text-sm text-[#64748B]">
                                                {idx + 1}
                                            </td>
                                            <td className="px-6 py-4 text-sm text-[#212121] font-medium">
                                                {formatDate(h.date)}
                                            </td>
                                            <td className="px-6 py-4 text-sm text-[#212121]">
                                                {h.name}
                                            </td>
                                            <td className="px-6 py-4">
                                                <span
                                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${typeBadge(
                                                        h.type
                                                    )}`}
                                                >
                                                    {h.type}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
