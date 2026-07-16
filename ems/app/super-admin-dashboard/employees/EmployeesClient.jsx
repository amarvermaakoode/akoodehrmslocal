"use client";
import logger from '@/utils/logger';

import Link from "next/link";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import axios from "@/utils/axios";
import { SERVER_BASE_URL } from "@/config/apiConfig";
import { mainEmployeeColumns, inactiveEmployeeColumns, terminatedEmployeeColumns, EmployeeButtons } from "@/utils/EmployeeHelper";
import { FaSearch, FaUserPlus, FaUsers, FaUserTimes } from "react-icons/fa";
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
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            </div>
        </div>
    ),
});

export default function EmployeesClient() {
    const searchParams = useSearchParams();
    const roleFilter = searchParams.get("role");
    const [employees, setEmployees] = useState([]);
    const [empLoading, setEmpLoading] = useState(false);
    const [filteredEmployee, setFilteredEmployee] = useState([]);
    const [statusFilter, setStatusFilter] = useState("APPROVED");

    const fetchEmployees = async () => {
        setEmpLoading(true);
        try {
            const response = await axios.get(
                `/employee?status=${statusFilter}`
            );

            if (response.data.success) {

                let sno = 1;
                const data = response.data.employees.map((emp) => ({
                    _id: emp._id,
                    sno: sno++,
                    employeeId: emp.employeeId,
                    dep_name: emp.department,
                    name: emp.name,
                    role: emp.role, // Ensure role is included for filtering
                    status: emp.status,
                    joiningDate: formatDateOnlyIST(emp.joiningDate),
                    onboardingDate: formatDateOnlyIST(emp.onboardingDate),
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
                    action: <EmployeeButtons _id={emp._id} status={emp.status} department={emp.department} onActionComplete={() => fetchEmployees()} />,
                }));

                setEmployees(data);
                
                // Apply initial role filter if present in URL
                if (roleFilter) {
                    setFilteredEmployee(data.filter(emp => emp.role?.toLowerCase() === roleFilter.toLowerCase()));
                } else {
                    setFilteredEmployee(data);
                }
            }
        } catch (error) {
            logger.error("Error fetching employees:", error);
        } finally {
            setEmpLoading(false);
        }
    };

    useEffect(() => {
        fetchEmployees();
    }, [statusFilter]);

    // Re-filter when employees data or roleFilter changes
    useEffect(() => {
        if (roleFilter) {
            setFilteredEmployee(employees.filter(emp => emp.role?.toLowerCase() === roleFilter.toLowerCase()));
        } else {
            setFilteredEmployee(employees);
        }
    }, [roleFilter, employees]);


    const handleFilter = (e) => {
        const searchTerm = e.target.value.toLowerCase();
        const records = employees.filter(
            (emp) =>
                emp.name.toLowerCase().includes(searchTerm) ||
                emp.dep_name.toLowerCase().includes(searchTerm) ||
                emp.employeeId.toLowerCase().includes(searchTerm)
        );
        setFilteredEmployee(records);
    };

    const customTheme = {
        table: {
            style: {
                width: "100%",
                minWidth: "100%",
            },
        },
        tableWrapper: {
            style: {
                width: "100%",
                minWidth: "100%",
            },
        },
        headRow: {
            style: {
                width: "100%",
                minWidth: "100%",
            },
        },
        rows: {
            style: {
                minHeight: "52px",
                fontSize: "11px",
                "&:not(:last-of-type)": {
                    borderBottom: "1px solid #F1F5F9",
                },
                "&:hover": {
                    backgroundColor: "#F8FAFC",
                },
            },
        },
        headCells: {
            style: {
                fontSize: "11px",
                fontWeight: "700",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                color: "#474972",
                backgroundColor: "#F8FAFC",
                paddingTop: "8px",
                paddingBottom: "8px",
                paddingLeft: "10px",
                paddingRight: "10px",
                borderBottom: "1px solid #E5E7EB",
                overflow: "visible",
                whiteSpace: "normal",
                wordBreak: "break-word",
            },
        },
        cells: {
            style: {
                paddingTop: "8px",
                paddingBottom: "8px",
                paddingLeft: "10px",
                paddingRight: "10px",
                color: "#212121",
                display: "flex",
                alignItems: "center",
            },
        },
        pagination: {
            style: {
                borderTop: "1px solid #E5E7EB",
                paddingTop: "12px",
                paddingBottom: "12px",
            },
        },
    };

    const getColumns = () => {
        if (statusFilter === "INACTIVE") return inactiveEmployeeColumns;
        if (statusFilter === "TERMINATED") return terminatedEmployeeColumns;
        return mainEmployeeColumns;
    };

    return (
        <div className="relative min-h-screen bg-gray-50">
            <div className="relative p-6 md:p-8">
                {/* Header Section */}
                <div className="mb-8">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-1 h-6 bg-primary rounded-full"></div>
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center text-white shadow-sm">
                                <FaUsers className="text-xl" />
                            </div>
                            <div>
                                <h1 className="text-3xl font-bold text-[#212121] tracking-tight">
                                    All Employees
                                </h1>
                                <p className="text-sm text-[#64748B] font-normal mt-0.5">
                                    System-wide employee management and oversight
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Search and Add Section */}
                <div className="mb-8 flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between">
                    <div className="flex flex-col sm:flex-row gap-4 flex-1 max-w-2xl">
                        <div className="relative flex-1">
                            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#94A3B8]">
                                <FaSearch className="text-sm" />
                            </div>
                            <input
                                type="text"
                                placeholder="Search employees..."
                                onChange={handleFilter}
                                className="w-full pl-12 pr-4 py-3 bg-white border border-[#E5E7EB] rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary transition-all duration-200 text-sm font-normal text-[#212121] placeholder:text-[#94A3B8]"
                            />
                        </div>

                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="px-4 py-3 bg-white border border-[#E5E7EB] rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary transition-all duration-200 text-sm font-medium text-[#212121] min-w-[200px]"
                        >
                            <option value="APPROVED">Active Employees</option>
                            <option value="PENDING">Pending Approval</option>
                            <option value="INACTIVE">Inactive Employees</option>
                            <option value="TERMINATED">Terminated Employees</option>
                            <option value="ALL">All Employees</option>
                        </select>
                    </div>

                    <div className="flex items-center gap-3">
                        <Link
                            href="/super-admin-dashboard/employees/add-employee"
                            className="flex items-center gap-2 px-6 py-3 bg-primary hover:bg-primary-hover text-white rounded-xl text-sm font-semibold shadow-sm hover:shadow-md transition-all duration-200"
                        >
                            <FaUserPlus className="text-lg" />
                            <span>Add Employee</span>
                        </Link>
                    </div>
                </div>

                {/* Data Table Section */}
                <div className="bg-white rounded-xl shadow-sm border border-[#E5E7EB] overflow-hidden">
                    {empLoading ? (
                        <div className="p-20 text-center">
                            <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-primary border-t-transparent"></div>
                            <p className="mt-4 text-sm text-[#64748B] font-medium tracking-wide">Fetching system records...</p>
                        </div>
                    ) : (
                        <DataTable
                            columns={getColumns()}
                            data={filteredEmployee}
                            pagination
                            paginationPerPage={10}
                            paginationRowsPerPageOptions={[10, 20, 30, 50]}
                            customStyles={customTheme}
                            highlightOnHover
                            pointerOnHover
                            responsive
                            noDataComponent={
                                <div className="p-20 text-center">
                                    <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
                                        <FaUsers className="text-3xl text-[#D1C4E9]" />
                                    </div>
                                    <p className="text-base font-semibold text-[#212121]">No employees found</p>
                                    <p className="text-sm text-[#64748B] mt-1">Try adjusting your search criteria</p>
                                </div>
                            }
                        />
                    )}
                </div>
            </div>
        </div>
    );
}


