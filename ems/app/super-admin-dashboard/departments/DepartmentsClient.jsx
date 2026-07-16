"use client";
import logger from '@/utils/logger';

import Link from "next/link";
import { useState, useEffect } from "react";
import axios from "@/utils/axios";
import { FaSearch, FaPlus, FaBuilding } from "react-icons/fa";
import dynamic from "next/dynamic";
import { DepartmentButtons } from "@/utils/DepartmentHelpers";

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

export default function DepartmentsClient() {
    const [departments, setDepartments] = useState([]);
    const [depLoading, setDepLoading] = useState(false);
    const [filteredDepartments, setFilteredDepartments] = useState([]);

    const fetchDepartments = async () => {
        setDepLoading(true);
        try {
            const response = await axios.get(
                "/department",
                {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem("token")}`,
                    },
                }
            );

            if (response.data.success) {
                let sno = 1;
                const data = response.data.departments.map((dep) => ({
                    _id: dep._id,
                    sno: sno++,
                    dep_name: dep.dep_name,
                    action: <DepartmentButtons _id={dep._id} onDepartmentDelete={onDepartmentDelete} />,
                }));
                setDepartments(data);
                setFilteredDepartments(data);
            }
        } catch (error) {
            logger.error("Error fetching departments:", error);
        } finally {
            setDepLoading(false);
        }
    };

    const onDepartmentDelete = () => {
        fetchDepartments();
    };

    useEffect(() => {
        fetchDepartments();
    }, []);

    const filterDepartments = (e) => {
        const records = departments.filter((dep) =>
            dep.dep_name.toLowerCase().includes(e.target.value.toLowerCase())
        );
        setFilteredDepartments(records);
    };

    const columns = [
        {
            name: "S No",
            selector: (row) => row.sno,
            width: "80px",
            sortable: true,
        },
        {
            name: "Department Name",
            selector: (row) => row.dep_name,
            sortable: true,
            grow: 2,
        },
        {
            name: "Action",
            cell: (row) => row.action,
            center: "true",
            width: "200px",
        },
    ];

    const customTheme = {
        rows: {
            style: {
                minHeight: "56px",
                fontSize: "14px",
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
                fontSize: "12px",
                fontWeight: "700",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                color: "#474972",
                backgroundColor: "#F8FAFC",
                paddingTop: "16px",
                paddingBottom: "16px",
                borderBottom: "1px solid #E5E7EB",
            },
        },
        cells: {
            style: {
                paddingTop: "14px",
                paddingBottom: "14px",
                color: "#212121",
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

    return (
        <div className="relative min-h-screen bg-gray-50">
            <div className="relative p-6 md:p-8">
                {/* Header Section */}
                <div className="mb-8">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-1 h-6 bg-primary rounded-full"></div>
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center text-white shadow-sm">
                                <FaBuilding className="text-xl" />
                            </div>
                            <div>
                                <h1 className="text-3xl font-bold text-[#212121] tracking-tight">
                                    Manage Departments
                                </h1>
                                <p className="text-sm text-[#64748B] font-normal mt-0.5">
                                    View and manage organizational structure
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Search and Add Section */}
                <div className="mb-8 flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between">
                    <div className="relative flex-1 max-w-md">
                        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#94A3B8]">
                            <FaSearch className="text-sm" />
                        </div>
                        <input
                            type="text"
                            placeholder="Search departments..."
                            onChange={filterDepartments}
                            className="w-full pl-12 pr-4 py-3 bg-white border border-[#E5E7EB] rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary transition-all duration-200 text-sm font-normal text-[#212121] placeholder:text-[#94A3B8]"
                        />
                    </div>

                    <Link
                        href="/super-admin-dashboard/departments/add-department"
                        className="flex items-center gap-2 px-6 py-3 bg-primary hover:bg-primary-hover text-white rounded-xl text-sm font-semibold shadow-sm hover:shadow-md transition-all duration-200"
                    >
                        <FaPlus className="text-base" />
                        <span>Add Department</span>
                    </Link>
                </div>

                {/* Data Table Section */}
                <div className="bg-white rounded-xl shadow-sm border border-[#E5E7EB] overflow-hidden">
                    {depLoading ? (
                        <div className="p-20 text-center">
                            <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-primary border-t-transparent"></div>
                            <p className="mt-4 text-sm text-[#64748B] font-medium tracking-wide">Fetching departments...</p>
                        </div>
                    ) : (
                        <DataTable
                            columns={columns}
                            data={filteredDepartments}
                            pagination
                            paginationPerPage={10}
                            paginationRowsPerPageOptions={[10, 20, 30, 50]}
                            customStyles={customTheme}
                            highlightOnHover
                            pointerOnHover
                            noDataComponent={
                                <div className="p-20 text-center">
                                    <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
                                        <FaBuilding className="text-3xl text-[#D1C4E9]" />
                                    </div>
                                    <p className="text-base font-semibold text-[#212121]">No departments found</p>
                                    <p className="text-sm text-[#64748B] mt-1">Try adding a new department to get started</p>
                                </div>
                            }
                        />
                    )}
                </div>
            </div>
        </div>
    );
}


