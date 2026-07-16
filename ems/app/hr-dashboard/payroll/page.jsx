"use client";
import logger from '@/utils/logger';
import React, { useState, useEffect } from "react";
import axios from "@/utils/axios";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "react-toastify";
import PayrollCard from "@/components/payroll/PayrollCard";
import PayslipView from "@/components/payroll/PayslipView";
import PayrollActions from "@/components/payroll/PayrollActions";
import AdjustmentModal from "@/components/payroll/AdjustmentModal";
import ReleasePayslipsModal from "@/components/payroll/ReleasePayslipsModal";
import { FaMoneyBillWave, FaDownload } from "react-icons/fa";
import { API_BASE_URL } from "@/config/apiConfig";

import ConfirmModal from "@/components/ui/ConfirmModal";
import { FaExclamationTriangle } from "react-icons/fa";

import PayrollHeader from "@/components/payroll/PayrollHeader";

const PayrollPage = () => {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [payrollList, setPayrollList] = useState([]);
    const [loading, setLoading] = useState(false);       // table data fetch
    const [generating, setGenerating] = useState(false); // generate button only
    
    // Concurrency / confirmation states
    const [confirmModalOpen, setConfirmModalOpen] = useState(false);
    const [successModalOpen, setSuccessModalOpen] = useState(false);
    const [successSummary, setSuccessSummary] = useState(null);

    // Missing bank details modal states
    const [missingBankModalOpen, setMissingBankModalOpen] = useState(false);
    const [missingBankEmployees, setMissingBankEmployees] = useState([]);
    const [loadingMissingBank, setLoadingMissingBank] = useState(false);
    
    // Check for query params, default to previous month for HR context or current
    const paramMonth = searchParams.get("month");
    const paramYear = searchParams.get("year");

    const [selectedMonth, setSelectedMonth] = useState(paramMonth ? parseInt(paramMonth) : new Date().getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState(paramYear ? parseInt(paramYear) : new Date().getFullYear());
    const [modalOpen, setModalOpen] = useState(false);
    const [selectedPayslip, setSelectedPayslip] = useState(null);
    const [adjustmentRecord, setAdjustmentRecord] = useState(null);
    const [autoPrint, setAutoPrint] = useState(false);
    const [approvingId, setApprovingId] = useState(null);
    const [releaseModalOpen, setReleaseModalOpen] = useState(false);
    const [downloadingPDF, setDownloadingPDF] = useState(false);
    const [payrollSummary, setPayrollSummary] = useState(null); // last generation summary

    const months = [
        { value: 1, label: "January" }, { value: 2, label: "February" }, { value: 3, label: "March" },
        { value: 4, label: "April" }, { value: 5, label: "May" }, { value: 6, label: "June" },
        { value: 7, label: "July" }, { value: 8, label: "August" }, { value: 9, label: "September" },
        { value: 10, label: "October" }, { value: 11, label: "November" }, { value: 12, label: "December" },
    ];

    const years = [2024, 2025, 2026, 2027];

    // Sync state changes back to URL for persistence on refresh
    useEffect(() => {
        const params = new URLSearchParams(searchParams);
        params.set("month", selectedMonth.toString());
        params.set("year", selectedYear.toString());
        
        // Update URL without full page reload
        const newUrl = `${window.location.pathname}?${params.toString()}`;
        window.history.replaceState({ ...window.history.state, as: newUrl, url: newUrl }, "", newUrl);
    }, [selectedMonth, selectedYear, searchParams]);

    useEffect(() => {
        fetchPayrollData();
    }, [selectedMonth, selectedYear]);

    const fetchPayrollData = async () => {
        setLoading(true);
        try {
            const response = await axios.get(
                `/payroll/month/${selectedMonth}/${selectedYear}`
            );
            if (response.data.success) {
                setPayrollList(response.data.data);
            } else {
                setPayrollList([]);
            }
        } catch (error) {
            if (error.response && error.response.status !== 404) {
                logger.error("Error fetching payroll:", error);
                toast.error("Failed to fetch payroll data");
            } else {
                setPayrollList([]);
            }
        } finally {
            setLoading(false);
        }
    };

    const handleGeneratePayroll = () => {
        const hasApproved = payrollList.some(
            (record) => record.status === "Approved" || record.isApproved
        );

        if (hasApproved) {
            setConfirmModalOpen(true);
        } else {
            runPayrollBatch();
        }
    };

    const runPayrollBatch = async () => {
        setGenerating(true);
        setConfirmModalOpen(false);
        try {
            const response = await axios.post(
                "/payroll/batch",
                {
                    month: selectedMonth,
                    year: selectedYear
                }
            );

            if (response.data.success) {
                const {
                    processedCount = 0,
                    updatedCount = 0,
                    upToDateCount = 0,
                    duplicatesCreated = 0,
                    skippedCount = 0,
                    skippedEmployees = [],
                    periodLabel
                } = response.data;

                setSuccessSummary({
                    processedCount,
                    updatedCount,
                    upToDateCount,
                    duplicatesCreated,
                    skippedCount,
                    skippedEmployees
                });
                setSuccessModalOpen(true);
                fetchPayrollData();
            }
        } catch (error) {
            const status = error.response?.status;
            const serverMsg = error.response?.data?.message;

            if (status === 400) {
                toast.error(serverMsg || "Payroll can only be generated after the month is completed.");
            } else {
                logger.error("Error generating payroll:", error);
                toast.error(serverMsg || "Failed to generate payroll");
            }
        } finally {
            setGenerating(false);
        }
    };

    const handleApprove = async (payrollId) => {
        setApprovingId(payrollId);
        try {
            const response = await axios.patch(
                `/payroll/${payrollId}/approve`,
                {}
            );
            if (response.data.success) {
                toast.success("Salary slip approved successfully!");
                fetchPayrollData();
            }
        } catch (error) {
            logger.error("Error approving payroll:", error);
            toast.error(error.response?.data?.message || "Failed to approve salary slip");
        } finally {
            setApprovingId(null);
        }
    };

    const downloadPayrollPDF = async () => {
        setDownloadingPDF(true);
        try {
            const token = localStorage.getItem("token");
            const response = await fetch(
                `${API_BASE_URL}/payroll/download-pdf?month=${selectedMonth}&year=${selectedYear}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!response.ok) throw new Error("Failed to download PDF");

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `payroll-report-${months[selectedMonth - 1].label}-${selectedYear}.pdf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            toast.success("Payroll PDF downloaded successfully!");
        } catch (error) {
            logger.error("Error downloading PDF:", error);
            toast.error("Failed to download payroll PDF");
        } finally {
            setDownloadingPDF(false);
        }
    };

    const openPayslip = (payroll, print = false) => {
        setSelectedPayslip(payroll);
        setAutoPrint(print);
        setModalOpen(true);
    };

    const handleOpenMissingBankModal = async () => {
        setMissingBankModalOpen(true);
        setLoadingMissingBank(true);
        try {
            const response = await axios.get("/payroll/missing-bank-details");
            if (response.data.success) {
                setMissingBankEmployees(response.data.data);
            } else {
                setMissingBankEmployees([]);
            }
        } catch (error) {
            logger.error("Error fetching missing bank employees:", error);
            toast.error("Failed to fetch employees with missing bank details");
            setMissingBankEmployees([]);
        } finally {
            setLoadingMissingBank(false);
        }
    };

    const totalPayrollCost = payrollList.reduce((acc, curr) => acc + (curr.netSalary || 0), 0);
    const totalEmployeesPaid = payrollList.length;
    const totalDeductions = payrollList.reduce((acc, curr) => acc + (curr.deductionAmount || curr.lopAmount || 0), 0);
    const averageSalary = totalEmployeesPaid > 0 ? totalPayrollCost / totalEmployeesPaid : 0;
    const approvedCount = payrollList.filter((p) => p.status === "Approved").length;
    const pendingRecords = payrollList.filter((p) => p.status !== "Approved" && p.status !== "Rejected");

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0,
        }).format(Math.round(amount || 0));
    };

    return (
        <div className="p-6">
            <PayrollHeader
                selectedMonth={selectedMonth}
                setSelectedMonth={setSelectedMonth}
                selectedYear={selectedYear}
                setSelectedYear={setSelectedYear}
                handleGeneratePayroll={handleGeneratePayroll}
                generating={generating}
                downloadPayrollPDF={downloadPayrollPDF}
                downloadingPDF={downloadingPDF}
                payrollRecordsCount={payrollList.length}
                months={months}
                years={years}
                hasExistingRecords={payrollList.length > 0}
                onOpenMissingBankDetails={handleOpenMissingBankModal}
            />

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                <PayrollCard
                    title="Total Payroll Cost"
                    value={formatCurrency(totalPayrollCost)}
                    icon={<span className="text-xl">💰</span>}
                    color="text-green-600 bg-green-50"
                />
                <PayrollCard
                    title="Employees Paid"
                    value={totalEmployeesPaid}
                    icon={<span className="text-xl">👥</span>}
                    color="text-action bg-accent/10"
                />
                <PayrollCard
                    title="Total Deductions (LOP)"
                    value={formatCurrency(totalDeductions)}
                    icon={<span className="text-xl">📉</span>}
                    color="text-red-600 bg-red-50"
                />
                <PayrollCard
                    title="Average Net Salary"
                    value={formatCurrency(averageSalary)}
                    icon={<span className="text-xl">📊</span>}
                    color="text-[#4A148C] bg-[#4A148C]/10"
                />
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="p-6 border-b border-gray-100 flex justify-between items-start">
                    <div>
                        <h2 className="text-lg font-semibold text-gray-800">
                            Payroll Records — {months[selectedMonth - 1].label} {selectedYear}
                        </h2>
                        <p className="text-xs text-gray-500 mt-1">
                            {approvedCount} of {payrollList.length} slips approved
                        </p>
                        {/* Info chip: clarifies eligibility scope */}
                        <p className="text-xs text-[#4A148C] mt-2 font-medium">
                            Showing payroll for employees active in {months[selectedMonth - 1].label} {selectedYear}
                        </p>
                        {/* Last generation summary breakdown */}
                        {payrollSummary && (
                            <div className="flex flex-wrap gap-2 mt-2">
                                {payrollSummary.generatedCount > 0 && (
                                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                                        ✅ {payrollSummary.generatedCount} Generated
                                    </span>
                                )}
                                {payrollSummary.alreadyGeneratedCount > 0 && (
                                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-accent/15 text-secondary">
                                        ⭐ {payrollSummary.alreadyGeneratedCount} Already Processed
                                    </span>
                                )}
                                {payrollSummary.ineligibleCount > 0 && (
                                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">
                                        ⛔ {payrollSummary.ineligibleCount} Ineligible
                                    </span>
                                )}
                                {payrollSummary.failedCount > 0 && (
                                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                                        ❌ {payrollSummary.failedCount} Failed
                                    </span>
                                )}
                            </div>
                        )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                        <span className="text-xs font-medium bg-[#4A148C]/10 text-[#4A148C] px-3 py-1 rounded-full shrink-0">
                            {payrollList.length} Records Found
                        </span>
                        {pendingRecords.length > 0 && (
                            <button
                                onClick={() => setReleaseModalOpen(true)}
                                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#474972] hover:bg-[#4C4E81] text-white rounded-lg shadow-sm transition-all active:scale-95 shrink-0"
                            >
                                ✓ Release Payslips
                            </button>
                        )}
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-gray-50 text-gray-600 uppercase text-xs tracking-wider">
                            <tr>
                                <th className="p-4 font-medium border-b">Employee Name</th>
                                <th className="p-4 font-medium border-b">Rec ID</th>
                                <th className="p-4 font-medium border-b text-right">Gross Salary</th>
                                <th className="p-4 font-medium border-b text-center">LOP Days</th>
                                <th className="p-4 font-medium border-b text-right">Deduction</th>
                                <th className="p-4 font-medium border-b text-right">Net Salary</th>
                                <th className="p-4 font-medium border-b text-center">Status</th>
                                <th className="p-4 font-medium border-b text-center">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="text-sm divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={7} className="p-8 text-center text-gray-500">Loading payroll data...</td>
                                </tr>
                            ) : payrollList.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="p-8 text-center text-gray-500">
                                        No payroll records found for this month. Click "Generate Payslip" to begin.
                                    </td>
                                </tr>
                            ) : (
                                payrollList.map((record) => (
                                    <tr key={record._id} className="hover:bg-gray-50 transition-colors group">
                                        <td className="p-4 font-medium text-gray-900 flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-[#4A148C]/10 text-[#4A148C] flex items-center justify-center text-xs font-bold">
                                                {record.employeeId?.name?.charAt(0)}
                                            </div>
                                            {record.employeeId?.name}
                                        </td>
                                        <td className="p-4 text-gray-500">{record.employeeId?.employeeId}</td>
                                        <td className="p-4 text-right font-medium text-gray-700">{formatCurrency(record.grossSalary)}</td>
                                        <td className="p-4 text-center">
                                            <span className={`px-2 py-1 rounded-md text-xs font-medium ${record.lopDays > 0 ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}>
                                                {record.lopDays}
                                            </span>
                                        </td>
                                        <td className="p-4 text-right text-red-600">{formatCurrency(record.deductionAmount || record.lopAmount || 0)}</td>
                                        <td className="p-4 text-right font-bold text-gray-900">{formatCurrency(record.netSalary)}</td>
                                        <td className="p-4 text-center">
                                            <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                                                record.status === "Approved" ? "bg-emerald-100 text-emerald-700" :
                                                record.status === "Rejected" ? "bg-red-100 text-red-700" :
                                                "bg-amber-100 text-amber-700"
                                            }`}>
                                                {record.status || "Pending"}
                                            </span>
                                        </td>
                                        <td className="p-4 text-center">
                                            <PayrollActions 
                                                record={record} 
                                                basePath="/hr-dashboard" 
                                                onApprove={handleApprove} 
                                                onOpenPayslip={openPayslip} 
                                                onEditAdjustments={(rec) => setAdjustmentRecord(rec)}
                                                approvingId={approvingId} 
                                            />
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {modalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-hidden">
                    <div className="w-full max-w-4xl max-h-[95vh] flex items-center justify-center animate-in fade-in zoom-in duration-200">
                        <PayslipView
                            payroll={selectedPayslip}
                            onClose={() => setModalOpen(false)}
                            autoPrint={autoPrint}
                        />
                    </div>
                </div>
            )}

            {adjustmentRecord && (
                <AdjustmentModal
                    record={adjustmentRecord}
                    onClose={() => setAdjustmentRecord(null)}
                    onSave={fetchPayrollData}
                />
            )}

            {releaseModalOpen && (
                <ReleasePayslipsModal
                    pendingRecords={pendingRecords}
                    onClose={() => setReleaseModalOpen(false)}
                    onSuccess={fetchPayrollData}
                    monthLabel={months[selectedMonth - 1].label}
                    year={selectedYear}
                />
            )}

            <ConfirmModal
                isOpen={confirmModalOpen}
                onClose={() => setConfirmModalOpen(false)}
                onConfirm={runPayrollBatch}
                title="Regenerate Payroll"
                description="Payroll for this month has already been generated and some records may be approved. Regeneration will recalculate payroll using the latest attendance, leave, WFH, and payroll data. Do you want to continue?"
                confirmText="Regenerate"
                confirmColor="bg-[#4A148C] hover:bg-[#380B6B]"
                icon={<span className="text-amber-500 text-xl">⚠️</span>}
                loading={generating}
            />

            {successModalOpen && successSummary && (
                <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
                    <div 
                        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
                        onClick={() => setSuccessModalOpen(false)}
                    />
                    <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden transform transition-all animate-in fade-in zoom-in duration-200">
                        <div className="p-6">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-xl text-emerald-500">
                                    ✅
                                </div>
                                <h3 className="text-xl font-bold text-slate-900 font-sans">Payroll Regeneration Completed</h3>
                            </div>
                            
                            <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-100 font-medium text-slate-700 text-sm font-sans">
                                <div className="flex justify-between">
                                    <span className="font-semibold text-slate-900">Generated:</span>
                                    <span className="font-bold text-emerald-600">{(successSummary.updatedCount || 0) + (successSummary.upToDateCount || 0)} Employees</span>
                                </div>
                                <div className="flex justify-between border-t border-slate-100 pt-2">
                                    <span className="font-semibold text-slate-900">Skipped:</span>
                                    <span className="font-bold text-amber-600">{successSummary.skippedCount || 0} Employees</span>
                                </div>
                                
                                {successSummary.skippedEmployees && successSummary.skippedEmployees.length > 0 && (
                                    <div className="border-t border-slate-200 pt-3 mt-2">
                                        <p className="font-bold text-slate-900 mb-2">Skipped Employees:</p>
                                        <div className="max-h-36 overflow-y-auto space-y-2 pr-1">
                                            {successSummary.skippedEmployees.map((emp, i) => (
                                                <div key={i} className="text-xs bg-amber-50 border border-amber-100 p-2 rounded-lg text-slate-800">
                                                    <div className="flex justify-between font-semibold">
                                                        <span>{emp.name}</span>
                                                        <span className="text-[10px] text-slate-500">{emp.employeeId}</span>
                                                    </div>
                                                    <div className="text-[10px] text-amber-600 mt-0.5 font-medium">
                                                        Reason: {emp.reason}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="mt-6">
                                <button
                                    onClick={() => setSuccessModalOpen(false)}
                                    className="w-full px-4 py-3 bg-[#4A148C] text-white font-semibold rounded-xl hover:bg-[#380B6B] transition-colors shadow-lg active:scale-95 font-sans"
                                >
                                    OK
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {missingBankModalOpen && (
                <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
                    <div 
                        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
                        onClick={() => setMissingBankModalOpen(false)}
                    />
                    <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden transform transition-all animate-in fade-in zoom-in duration-200">
                        {/* Header */}
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-amber-50 to-orange-50/30">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center text-xl text-amber-600 animate-pulse">
                                    ⚠️
                                </div>
                                <div>
                                    <h3 className="text-xl font-bold text-slate-900 font-sans">Missing Bank Account Details</h3>
                                    <p className="text-xs text-slate-500 mt-0.5">Active employees who will be skipped during payroll generation</p>
                                </div>
                            </div>
                            <button 
                                onClick={() => setMissingBankModalOpen(false)}
                                className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 p-2 rounded-full transition-colors"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Content */}
                        <div className="flex-1 overflow-y-auto p-6">
                            {loadingMissingBank ? (
                                <div className="flex flex-col items-center justify-center py-20">
                                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#4A148C] mb-4"></div>
                                    <p className="text-sm text-slate-500">Fetching employees list...</p>
                                </div>
                            ) : missingBankEmployees.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-16 text-center">
                                    <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center text-3xl mb-4">
                                        ✨
                                    </div>
                                    <h4 className="text-lg font-bold text-slate-900">All Set!</h4>
                                    <p className="text-sm text-slate-500 mt-1 max-w-sm">
                                        All active employees have a bank account number configured in their profiles.
                                    </p>
                                </div>
                            ) : (
                                <div className="border border-slate-100 rounded-xl overflow-hidden shadow-sm">
                                    <table className="w-full text-left border-collapse">
                                        <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] tracking-wider font-semibold">
                                            <tr>
                                                <th className="p-4 border-b">Employee</th>
                                                <th className="p-4 border-b">Employee ID</th>
                                                <th className="p-4 border-b">Department</th>
                                                <th className="p-4 border-b">Designation</th>
                                            </tr>
                                        </thead>
                                        <tbody className="text-sm divide-y divide-slate-100">
                                            {missingBankEmployees.map((emp) => (
                                                <tr key={emp._id} className="hover:bg-slate-50/50 transition-colors">
                                                    <td className="p-4 flex items-center gap-3">
                                                        <div className="w-8 h-8 rounded-full bg-[#4A148C]/10 text-[#4A148C] flex items-center justify-center text-xs font-bold shrink-0">
                                                            {emp.name?.charAt(0)}
                                                        </div>
                                                        <div>
                                                            <div className="font-semibold text-slate-900">{emp.name}</div>
                                                            <div className="text-xs text-slate-500">{emp.email}</div>
                                                        </div>
                                                    </td>
                                                    <td className="p-4 text-slate-700 font-medium">{emp.employeeId || "—"}</td>
                                                    <td className="p-4">
                                                        <span className="px-2.5 py-1 rounded-md text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100">
                                                            {emp.department || "—"}
                                                        </span>
                                                    </td>
                                                    <td className="p-4 text-slate-600 font-medium">{emp.designation || "—"}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="p-4 bg-slate-50 border-t border-gray-100 flex justify-between items-center">
                            <span className="text-xs text-slate-500 font-medium">
                                {!loadingMissingBank && `${missingBankEmployees.length} employees missing details`}
                            </span>
                            <button
                                onClick={() => setMissingBankModalOpen(false)}
                                className="px-5 py-2.5 bg-slate-900 text-white font-semibold rounded-xl hover:bg-slate-800 transition-colors text-sm shadow-md active:scale-95"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PayrollPage;


