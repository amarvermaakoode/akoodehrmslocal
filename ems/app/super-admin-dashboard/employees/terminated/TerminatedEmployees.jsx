"use client";
import logger from '@/utils/logger';

import Link from "next/link";
import { useState, useEffect } from "react";
import axios from "@/utils/axios";
import { SERVER_BASE_URL } from "@/config/apiConfig";
import { terminatedEmployeeColumns, EmployeeButtons } from "@/utils/EmployeeHelper";
import { FaSearch, FaUserTimes, FaArrowLeft } from "react-icons/fa";
import dynamic from "next/dynamic";
import { formatDateOnlyIST } from "@/utils/dateUtils";
import UserAvatar from "@/components/ui/UserAvatar";

const DataTable = dynamic(() => import("react-data-table-component"), {
    ssr: false,
    loading: () => (
        <div className="bg-white rounded-xl shadow-sm border border-[#E5E7EB] p-8">
            <div className="animate-pulse space-y-4">
                <div className="h-4 bg-gray-200 rounded w-full"></div>
                <div className="h-4 bg-gray-200 rounded w-full"></div>
                <div className="h-4 bg-gray-200 rounded w-full"></div>
            </div>
        </div>
    ),
});

export default function TerminatedEmployees() {
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(false);
    const [filteredEmployee, setFilteredEmployee] = useState([]);

    const fetchTerminatedEmployees = async () => {
        setLoading(true);
        try {
            const response = await axios.get(
                `/employee?status=TERMINATED`
            );

            if (response.data.success) {

                let sno = 1;
                const data = response.data.employees.map((emp) => ({
                    _id: emp._id,
                    sno: sno++,
                    employeeId: emp.employeeId,
                    dep_name: emp.department,
                    name: emp.name,
                    status: emp.status,
                    joiningDate: formatDateOnlyIST(emp.joiningDate),
                    exitType: emp.exitDetails?.exitType || "N/A",
                    terminationCategory: emp.exitDetails?.terminationCategory || "N/A",
                    lastWorkingDay: emp.exitDetails?.lastWorkingDay ? formatDateOnlyIST(emp.exitDetails.lastWorkingDay) : "N/A",
                    employmentDurationRaw: emp.exitDetails?.employmentDuration,
                    settlementStatus: emp.exitDetails?.settlementDetails?.status || "N/A",
                    profileImage: (
                        <UserAvatar
                            image={emp.image}
                            name={emp.name}
                            className="w-10 h-10"
                            ringClass="ring-2 ring-white shadow-md"
                        />
                    ),
                    action: <EmployeeButtons _id={emp._id} status={emp.status} department={emp.department} onActionComplete={() => fetchTerminatedEmployees()} />,
                }));

                setEmployees(data);
                setFilteredEmployee(data);
            }
        } catch (error) {
            logger.error("Error fetching terminated employees:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTerminatedEmployees();
    }, []);

    const handleFilter = (e) => {
        const searchTerm = e.target.value.toLowerCase();
        const records = employees.filter(
            (emp) =>
                emp.name.toLowerCase().includes(searchTerm) ||
                emp.employeeId.toLowerCase().includes(searchTerm)
        );
        setFilteredEmployee(records);
    };

    const customTheme = {
        rows: {
            style: {
                minHeight: "56px",
                fontSize: "14px",
                "&:not(:last-of-type)": {
                    borderBottom: "1px solid #F1F5F9",
                },
            },
        },
        headCells: {
            style: {
                fontSize: "12px",
                fontWeight: "700",
                textTransform: "uppercase",
                color: "#474972",
                backgroundColor: "#F8FAFC",
                paddingTop: "16px",
                paddingBottom: "16px",
            },
        },
    };

    return (
        <div className="relative min-h-screen bg-gray-50">
            <div className="relative p-6 md:p-8">
                {/* Header Section */}
                <div className="mb-8 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Link
                            href="/super-admin-dashboard/employees"
                            className="p-2 hover:bg-white rounded-lg transition-colors group"
                        >
                            <FaArrowLeft className="text-gray-400 group-hover:text-primary transition-colors" />
                        </Link>
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-xl bg-red-600 flex items-center justify-center text-white shadow-sm">
                                <FaUserTimes className="text-xl" />
                            </div>
                            <div>
                                <h1 className="text-3xl font-bold text-[#212121] tracking-tight">
                                    Terminated Employees
                                </h1>
                                <p className="text-sm text-[#64748B] font-normal mt-0.5">
                                    Historical records of employees removed from the system
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Filter Section */}
                <div className="mb-8 max-w-md">
                    <div className="relative">
                        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#94A3B8]">
                            <FaSearch className="text-sm" />
                        </div>
                        <input
                            type="text"
                            placeholder="Search terminated records..."
                            onChange={handleFilter}
                            className="w-full pl-12 pr-4 py-3 bg-white border border-[#E5E7EB] rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary transition-all duration-200 text-sm font-normal text-[#212121] placeholder:text-[#94A3B8]"
                        />
                    </div>
                </div>

                {/* Data Table Section */}
                <div className="bg-white rounded-xl shadow-sm border border-[#E5E7EB] overflow-hidden">
                    {loading ? (
                        <div className="p-20 text-center">
                            <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-red-500 border-t-transparent"></div>
                            <p className="mt-4 text-sm text-[#64748B]">Searching archives...</p>
                        </div>
                    ) : (
                        <DataTable
                            columns={terminatedEmployeeColumns}
                            data={filteredEmployee}
                            pagination
                            customStyles={customTheme}
                            noDataComponent={
                                <div className="p-20 text-center">
                                    <FaUserTimes className="text-4xl text-red-100 mx-auto mb-4" />
                                    <p className="text-base font-semibold text-[#212121]">No terminated records</p>
                                    <p className="text-sm text-[#64748B] mt-1">Great! No employees have been terminated.</p>
                                </div>
                            }
                        />
                    )}
                </div>
            </div>
        </div>
    );
}


