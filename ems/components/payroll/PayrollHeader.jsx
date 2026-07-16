"use client";
import React from "react";
import { FaMoneyBillWave, FaDownload } from "react-icons/fa";
import { isFutureMonth } from "@/utils/dateUtils";

const PayrollHeader = ({
    selectedMonth,
    setSelectedMonth,
    selectedYear,
    setSelectedYear,
    handleGeneratePayroll,
    generating,
    downloadPayrollPDF,
    downloadingPDF,
    payrollRecordsCount,
    months,
    years,
    hasExistingRecords,
    onOpenMissingBankDetails
}) => {
    return (
        <div className="flex flex-col lg:flex-row justify-between items-center mb-8 gap-4">
            <div>
                <h1 className="text-2xl font-bold text-gray-800">Payroll Management</h1>
                <p className="text-gray-500 text-sm">Manage employee salaries and generate payslips</p>
            </div>

            <div className="flex items-center gap-2.5 bg-white p-2 rounded-xl shadow-sm border border-gray-100 flex-wrap md:flex-nowrap w-full lg:w-auto justify-start lg:justify-end">
                <div className="flex items-center gap-1.5">
                    <select
                        value={selectedMonth}
                        onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                        className="px-2.5 h-9 border border-gray-300 rounded-lg text-xs font-semibold focus:ring-[#4A148C] focus:border-[#4A148C] outline-none bg-white cursor-pointer"
                    >
                        {months.map((m) => (
                            <option 
                                key={m.value} 
                                value={m.value}
                                disabled={isFutureMonth(m.value, selectedYear)}
                            >
                                {m.label}
                            </option>
                        ))}
                    </select>

                    <select
                        value={selectedYear}
                        onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                        className="px-2.5 h-9 border border-gray-300 rounded-lg text-xs font-semibold focus:ring-[#4A148C] focus:border-[#4A148C] outline-none bg-white cursor-pointer"
                    >
                        {years.map((y) => (
                            <option key={y} value={y}>{y}</option>
                        ))}
                    </select>
                </div>

                <button
                    onClick={handleGeneratePayroll}
                    disabled={generating}
                    className={`px-3.5 h-9 bg-[#4A148C] hover:bg-[#380B6B] text-white rounded-lg hover:shadow-sm transition-all text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${generating ? "opacity-70 cursor-not-allowed" : ""}`}
                >
                    {generating ? <span className="animate-spin text-sm">⌛</span> : <FaMoneyBillWave className="text-sm shrink-0" />}
                    {generating ? "Processing..." : (hasExistingRecords ? "Regenerate Payroll" : "Generate Payslip")}
                </button>

                <button
                    onClick={downloadPayrollPDF}
                    disabled={downloadingPDF || payrollRecordsCount === 0}
                    className="px-3.5 h-9 bg-gray-600 hover:bg-gray-700 text-white rounded-lg hover:shadow-sm transition-all text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                >
                    {downloadingPDF ? <span className="text-sm">⌛</span> : <FaDownload className="text-sm shrink-0" />}
                    {downloadingPDF ? "Preparing..." : "Download Report"}
                </button>

                <button
                    onClick={onOpenMissingBankDetails}
                    className="px-3.5 h-9 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 rounded-lg hover:shadow-sm transition-all text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                    <span className="text-sm shrink-0">⚠️</span>
                    Missing Bank Details
                </button>
            </div>
        </div>
    );
};

export default PayrollHeader;
