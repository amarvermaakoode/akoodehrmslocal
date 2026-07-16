"use client";
import logger from '@/utils/logger';

import { useEffect, useState } from "react";
import { FaCalendarAlt, FaBuilding, FaSearch } from "react-icons/fa";
import axios from "@/utils/axios";

export default function AttendanceFilters({ filters = {}, setFilters = () => { } }) {
    const [departments, setDepartments] = useState([]);
    
    useEffect(() => {
        const fetchDepartments = async () => {
            try {
                const response = await axios.get("/department", {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem("token")}`,
                    },
                });
                if (response.data.success) {
                    setDepartments(response.data.departments);
                }
            } catch (error) {
                logger.error("Error fetching departments:", error);
            }
        };
        fetchDepartments();
    }, []);

    const update = (key, value) => {
        setFilters((prev) => {
            const newFilters = { ...(prev || {}), [key]: value };
            
            // Logic: If picking a specific date, it implies DAILY view.
            // If picking Month/Year, it might imply MONTHLY view if date is cleared.
            // Requirement says: "Date filter and month filter should not conflict"
            // "If specific date selected -> show that day's data"
            // "If month selected -> show full month summary"
            
            if (key === "date" && value) {
                // When a specific date is chosen, we still keep the month/year context 
                // but the prompt says they shouldn't conflict. 
                // We'll let the Page handle the priority (Date > Month).
            }
            
            return newFilters;
        });
    };

    const clearDate = () => update("date", "");

    const months = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];

    const currentYear = new Date().getFullYear();
    const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

    const now = new Date();
    const currentMonth = now.getMonth() + 1;

    return (
        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 flex flex-col gap-5">
            <div className="flex gap-6 flex-wrap items-center">
                {/* Date Picker */}
                <div className="flex-1 min-w-[200px]">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1.5 block">
                        Filter by Date
                    </label>
                    <div className="relative">
                        <FaCalendarAlt className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            type="date"
                            className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all hover:border-gray-300"
                            value={filters.date || ""}
                            onChange={(e) => update("date", e.target.value)}
                            max={new Date().toISOString().split("T")[0]}
                        />
                    </div>
                </div>

                <div className="flex-1 min-w-[200px]">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1.5 block">
                        Department
                    </label>
                    <div className="relative">
                        <FaBuilding className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <select
                            className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all hover:border-gray-300 appearance-none"
                            value={filters.department || "all"}
                            onChange={(e) => update("department", e.target.value)}
                        >
                            <option value="all">All Departments</option>
                            {departments.map((dep) => (
                                <option key={dep._id} value={dep.dep_name}>
                                    {dep.dep_name}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="flex-[1.5] min-w-[300px]">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1.5 block">
                        Search Employee
                    </label>
                    <div className="relative">
                        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search by name or employee ID..."
                            className="w-full pl-10 pr-4 py-2.5 bg-gray-100/50 border border-transparent rounded-lg text-sm focus:bg-white focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                            value={filters.search || ""}
                            onChange={(e) => update("search", e.target.value)}
                        />
                    </div>
                </div>
            </div>

            {/* Active Filters Display */}
            {(filters.date || filters.department !== "all" || filters.search) && (
                <div className="flex flex-wrap gap-2 pt-4 border-t border-gray-50">
                    {filters.date && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 text-primary rounded-lg text-[10px] font-bold border border-primary/20">
                            DATE: {filters.date}
                            <button onClick={() => update("date", "")} className="hover:text-primary ml-1">Ã—</button>
                        </span>
                    )}
                    {filters.department !== "all" && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 text-primary rounded-lg text-[10px] font-bold border border-primary/20">
                            DEPT: {filters.department}
                            <button onClick={() => update("department", "all")} className="hover:text-primary ml-1">Ã—</button>
                        </span>
                    )}
                    {filters.search && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 text-primary rounded-lg text-[10px] font-bold border border-primary/20">
                            SEARCH: {filters.search}
                            <button onClick={() => update("search", "")} className="hover:text-primary ml-1">Ã—</button>
                        </span>
                    )}
                </div>
            )}
        </div>
    );
}


