"use client";
import logger from '@/utils/logger';

import React, { useEffect, useState } from "react";
import axios from "@/utils/axios";
import { columns, EmployeeButtons } from "@/utils/EmployeeHelper";
import DataTable from "react-data-table-component";
import { FaUserShield, FaSearch } from "react-icons/fa";
import { formatDateOnlyIST } from "@/utils/dateUtils";

const PendingEmployeesClient = () => {
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(false);
    const [filterText, setFilterText] = useState("");
    const [filteredEmployee, setFilteredEmployee] = useState([]);

    const fetchPendingEmployees = async () => {
        setLoading(true);
        try {
            const response = await axios.get("/employee?status=PENDING");
            if (response.data.success) {
                const data = response.data.employees.map((emp, index) => ({
                    ...emp,
                    sno: index + 1,
                    dep_name: emp.department || "N/A",
                    joiningDate: formatDateOnlyIST(emp.joiningDate),
                    action: (
                        <EmployeeButtons
                            _id={emp._id}
                            status={emp.status}
                            department={emp.department}
                            onActionComplete={() => fetchPendingEmployees()}
                        />
                    ),
                }));
                setEmployees(data);
                setFilteredEmployee(data);
            }
        } catch (error) {
            logger.error("Error fetching pending employees:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchPendingEmployees();
    }, []);

    const handleFilter = (e) => {
        const searchTerm = e.target.value.toLowerCase();
        setFilterText(searchTerm);
        const records = employees.filter((emp) =>
            emp.name.toLowerCase().includes(searchTerm) ||
            emp.employeeId.toLowerCase().includes(searchTerm) ||
            emp.dep_name.toLowerCase().includes(searchTerm)
        );
        setFilteredEmployee(records);
    };

    return (
        <div className="p-6">
            <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-[#111827] flex items-center gap-3">
                        <FaUserShield className="text-primary" />
                        Pending Employee Requests
                    </h1>
                    <p className="text-sm text-[#6B7280] mt-1">
                        Review and approve employee creation requests from HR.
                    </p>
                </div>

                <div className="relative group">
                    <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-[#9CA3AF] group-focus-within:text-primary transition-colors duration-200" />
                    <input
                        type="text"
                        placeholder="Search pending requests..."
                        className="pl-11 pr-4 py-3 bg-white border border-[#E5E7EB] rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary transition-all duration-200 text-sm font-medium text-[#212121] min-w-[300px]"
                        value={filterText}
                        onChange={handleFilter}
                    />
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#F3F4F6] shadow-sm overflow-hidden">
                <DataTable
                    columns={columns}
                    data={filteredEmployee}
                    pagination
                    progressPending={loading}
                    highlightOnHover
                    customStyles={{
                        table: {
                            style: {
                                width: '100%',
                                minWidth: '100%',
                            },
                        },
                        tableWrapper: {
                            style: {
                                width: '100%',
                                minWidth: '100%',
                            },
                        },
                        header: {
                            style: {
                                display: 'none',
                            },
                        },
                        headRow: {
                            style: {
                                width: '100%',
                                minWidth: '100%',
                                backgroundColor: '#F9FAFB',
                                borderTopWidth: '0px',
                                borderBottomWidth: '1px',
                                borderBottomColor: '#F3F4F6',
                                minHeight: '52px',
                            },
                        },
                        headCells: {
                            style: {
                                color: '#4B5563',
                                fontSize: '12px',
                                fontWeight: '600',
                                textTransform: 'uppercase',
                                letterSpacing: '0.05em',
                                paddingLeft: '24px',
                                paddingRight: '24px',
                            },
                        },
                        rows: {
                            style: {
                                minHeight: '64px',
                                '&:not(:last-of-type)': {
                                    borderBottomWidth: '1px',
                                    borderBottomColor: '#F3F4F6',
                                },
                                '&:hover': {
                                    backgroundColor: '#F9FAFB',
                                    transition: 'all 0.2s ease',
                                },
                            },
                        },
                        cells: {
                            style: {
                                paddingLeft: '24px',
                                paddingRight: '24px',
                                color: '#474972',
                                fontSize: '14px',
                            },
                        },
                        pagination: {
                            style: {
                                borderTopWidth: '1px',
                                borderTopColor: '#F3F4F6',
                                minHeight: '56px',
                                color: '#6B7280',
                            },
                        },
                    }}
                />
            </div>
        </div>
    );
};

export default PendingEmployeesClient;


