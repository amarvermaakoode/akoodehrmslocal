"use client";
import React from 'react';
import PayslipDocument from '@/components/Payslip/PayslipDocument';
import PayslipDownloadButton from '@/components/Payslip/PayslipDownloadButton';
import { Printer, X } from 'lucide-react';

const PayslipView = ({ payroll, onClose, autoPrint }) => {
    if (!payroll) return null;

    React.useEffect(() => {
        if (autoPrint) {
            const timer = setTimeout(() => {
                window.print();
            }, 500);
            return () => clearTimeout(timer);
        }
    }, [autoPrint]);

    // Robust mapping from SalaryMonthly (payroll) to Modular Component structure
    const mapPayrollToData = (p) => {
        const emp = p.employeeId || {};
        const monthNum = p.month;
        const yearNum = p.year;

        // ─── Numeric helper: prevents NaN/undefined propagation ───────────────
        const n = (v) => parseFloat(Number(v || 0).toFixed(2));

        // ─── STEP 1: Gross Salary (source of truth) ───────────────────────────
        // Prefer grossSalary; fall back to fixedSalary for older records
        const grossSalary = n(p.grossSalary || p.fixedSalary);

        // ─── STEP 2: Structured Salary Components ─────────────────────────────
        // Use stored values when present (V2 records); compute from revised rules otherwise
        const basicSalaryStored = n(p.basicSalary);
        const hraStored = n(p.hra);
        const cityCompensatoryAllowanceStored = n(p.cityCompensatoryAllowance);

        let basicSalary = 0;
        let hra = 0;
        let cityCompensatoryAllowance = 0;

        if (basicSalaryStored || hraStored || cityCompensatoryAllowanceStored) {
            basicSalary = basicSalaryStored;
            hra = hraStored;
            cityCompensatoryAllowance = cityCompensatoryAllowanceStored;
        } else {
            // Apply new calculation rules
            if (p.payrollType === "stipend") {
                basicSalary = 0;
                hra = 0;
                cityCompensatoryAllowance = 0;
            } else if (grossSalary <= 30000) {
                basicSalary = n(Math.min(grossSalary, Math.max(15000, grossSalary * 0.65)));
                hra = n(grossSalary - basicSalary);
                cityCompensatoryAllowance = 0;
            } else {
                basicSalary = n(grossSalary * 0.65);
                hra = n(basicSalary * 0.50);
                cityCompensatoryAllowance = n(grossSalary - basicSalary - hra);
            }
        }

        // ─── STEP 3: Incentive & Extra Deduction ──────────────────────────────
        const incentive      = n(p.incentive);
        const extraDeduction = n(p.extraDeduction);

        // ─── STEP 4: LOP Deduction ────────────────────────────────────────────
        // NOTE: Mongoose returns schema-default 0 for unset fields on old records.
        // Using || (not ??) so that a schema-default 0 falls through to the
        // reliable legacy fields (deductionAmount / lopAmount).
        const lopDeduction = n(p.lopDeduction) || n(p.lopAmount) || n(p.deductionAmount);

        // ─── STEP 5: Aggregate Totals ─────────────────────────────────────────
        // Always compute fresh from resolved components — never rely on stored
        // totalEarnings / totalDeductions whose schema default of 0 would
        // silently corrupt old records when read via ??.
        const totalEarnings   = n(grossSalary + incentive);
        const totalDeductions = n(lopDeduction + extraDeduction);
        const netSalary       = n(Math.max(0, totalEarnings - totalDeductions));

        const cleanValue = (val) => {
            if (!val || val === "-" || val === "undefined" || val === "null" || String(val).trim() === "") return "N/A";
            return val;
        };

        return {
            employee: {
                name: emp.name || "N/A",
                employeeId: emp.employeeId || "N/A",
                department: emp.department?.dep_name || (typeof emp.department === 'string' ? emp.department : "N/A"),
                designation: emp.designation || "N/A",
                joiningDate: emp.joiningDate,
                onboardingDate: emp.onboardingDate,
                bankName: cleanValue(emp.bankName),
                accountNumber: cleanValue(emp.accountNumber),
                pan: cleanValue(emp.panNumber || emp.pan),
                ifsc: cleanValue(emp.bankIFSC || emp.ifsc),
                uan: cleanValue(emp.uanNumber || emp.uan),
                pfNumber: cleanValue(emp.pfNumber)
            },
            attendance: {
                totalWorkingDays: p.totalWorkingDays || new Date(yearNum, monthNum, 0).getDate(),
                presentDays: p.payableDays || (p.totalWorkingDays - (p.lopDays || 0)),
                absentDays: p.lopDays || 0,
                lopDays: p.lopDays || 0,
                paidDays: p.payableDays || (p.totalWorkingDays - (p.lopDays || 0)),
                breakdown: p.attendanceBreakdown || {}
            },
            salary: {
                payrollType: p.payrollType || "salary",
                stipendAmount: p.stipendAmount || p.fixedSalary || 0,
                earnings: {
                    grossSalary,
                    basicSalary,
                    hra,
                    cityCompensatoryAllowance,
                    incentive,
                    total: totalEarnings // C
                },
                deductions: {
                    lopDeduction,
                    extraDeduction,
                    total: totalDeductions // D
                },
                netSalary: netSalary, // C - D
                perDaySalary: p.perDaySalary || p.salaryPerDay || 0,
                generatedAt: p.createdAt || new Date()
            },
            period: {
                month: monthNum,
                year: yearNum,
                monthName: new Date(yearNum, monthNum - 1).toLocaleString('default', { month: 'long' })
            }
        };
    };

    const data = mapPayrollToData(payroll);

    return (
        <div className="flex flex-col bg-gray-100/50 p-4 md:p-8 w-full max-w-[950px] max-h-[90vh] overflow-hidden rounded-xl border border-black/10 shadow-2xl print:p-0 print:bg-white print:max-w-none print:max-h-none print:shadow-none print:border-none print:static">
            <style jsx global>{`
                @media print {
                    @page { 
                        size: A4;
                        margin: 0mm !important; 
                    }
                    html, body {
                        height: 100%;
                        margin: 0 !important;
                        padding: 0 !important;
                        overflow: hidden !important;
                    }
                    body { 
                        padding: 1.5cm !important;
                        background: white !important;
                    }
                    .print-hidden, nav, footer, button, .no-print, .action-bar {
                        display: none !important;
                    }
                }
            `}</style>

            {/* Header Actions - Outside the Slip area */}
            <div className="flex justify-center gap-3 mb-6 print:hidden action-bar">
                <button
                    onClick={() => window.print()}
                    className="px-6 py-2.5 bg-black text-white rounded-lg hover:bg-black/90 text-sm font-medium transition-all active:scale-95 flex items-center gap-2"
                >
                    <Printer size={16} />
                    Print
                </button>
                <PayslipDownloadButton
                    elementId="payslip-content"
                    fileName={`Payslip_${data.employee.employeeId}_${data.period.monthName}_${data.period.year}`}
                    className="px-6 py-2.5 bg-white text-black border border-black/20 rounded-lg hover:bg-gray-50 text-sm font-medium transition-all active:scale-95 flex items-center gap-2"
                />
                {onClose && (
                    <button
                        onClick={onClose}
                        className="px-6 py-2.5 bg-white text-black border border-black/20 rounded-lg hover:bg-gray-50 text-sm font-medium transition-all active:scale-95 flex items-center gap-2"
                    >
                        <X size={16} />
                        Close
                    </button>
                )}
            </div>

            {/* Standard Payslip Content Area - Scrollable on screen */}
            <div className="flex-1 overflow-y-auto bg-white border border-black/20 p-0 max-w-[800px] mx-auto w-full shadow-sm print:p-0 print:border-none print:shadow-none print:overflow-visible print:max-w-none">
                <PayslipDocument data={data} />
            </div>
        </div>
    );
};

export default PayslipView;
