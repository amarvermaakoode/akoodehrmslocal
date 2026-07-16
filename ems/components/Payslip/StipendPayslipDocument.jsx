import React from 'react';
import PayslipHeader from './PayslipHeader';
import PayslipFooter from './PayslipFooter';
import PayslipEmployeeInfo from './PayslipEmployeeInfo';
import { formatDateOnlyIST } from "@/utils/dateUtils";

const fmt = (val) => new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
}).format(Math.round(val || 0));

const numberToWords = (num) => {
    if (!num || num === 0) return 'Zero Rupees Only';
    const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
        'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
        'Seventeen', 'Eighteen', 'Nineteen'];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    const inWords = (n) => {
        if (n < 20) return a[n];
        if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + a[n % 10] : '');
        if (n < 1000) return a[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' ' + inWords(n % 100) : '');
        if (n < 100000) return inWords(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 !== 0 ? ' ' + inWords(n % 1000) : '');
        if (n < 10000000) return inWords(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 !== 0 ? ' ' + inWords(n % 100000) : '');
        return inWords(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 !== 0 ? ' ' + inWords(n % 10000000) : '');
    };

    const result = inWords(Math.round(num));
    return result ? result + ' Rupees Only' : 'Zero Rupees Only';
};

const Cell = ({ label, value }) => (
    <div className="py-4 px-4">
        <p className="text-[8px] font-semibold text-[#6b7280] uppercase tracking-wider">{label}</p>
        <p className="text-[9.5px] font-medium text-[#111827] mt-1 break-words">{value || "-"}</p>
    </div>
);

const StatBox = ({ label, value, color = '#111827' }) => (
    <div className="flex-1 min-w-[140px] text-center py-5 px-4 border-r border-[#e5e7eb] last:border-r-0">
        <p className="text-[8px] font-semibold text-[#6b7280] uppercase tracking-wider mb-1.5">{label}</p>
        <p className="text-[10px] font-bold" style={{ color }}>{value ?? "-"}</p>
    </div>
);

const SummaryStat = ({ label, value, textColor = '#ffffff' }) => (
    <div className="rounded-lg px-4 py-2.5 border border-[#d1d5db]" style={{ backgroundColor: 'rgba(255,255,255,0.1)' }}>
        <p className="text-[8px] font-semibold uppercase tracking-[0.15em]" style={{ color: 'rgba(255,255,255,0.7)' }}>{label}</p>
        <p className="mt-0.5 text-xs font-bold" style={{ color: textColor }}>{fmt(value)}</p>
    </div>
);

const StipendPayslipDocument = ({ data }) => {
    if (!data) return null;

    const { employee, attendance, salary, period } = data;
    
    const stipendAmount = salary.stipendAmount || salary.earnings?.fixedSalary || 0;
    const lopDeduction = salary.deductions?.lopDeduction || 0;
    const extraDeduction = salary.deductions?.extraDeduction || 0;
    const incentive = salary.earnings?.incentive || 0;
    const netSalary = salary.netSalary || 0;

    return (
        <div className="bg-white text-black font-sans leading-normal">
            {/* SECTION 1: Header */}
            <PayslipHeader period={period} isStipend={true} />

            {/* SECTION 2: Employee Details */}
            <PayslipEmployeeInfo employee={employee} />

            {/* SECTION 3: Attendance Details */}
            <div className="mb-0">
                <div className="bg-[#f9fafb] border-b border-t border-[#d1d5db] px-6 py-2.5" style={{ backgroundColor: '#f9fafb' }}>
                    <p className="text-[10px] font-bold text-[#474972] uppercase tracking-widest" style={{ color: '#474972' }}>Attendance Details</p>
                </div>

                <div className="flex flex-wrap border-b border-[#e5e7eb]">
                    <StatBox label="Total Working Days" value={attendance.totalWorkingDays} color="#111827" />
                    <StatBox label="Present / Paid Days" value={attendance.paidDays} color="#059669" />
                    <StatBox label="LOP Days" value={attendance.lopDays} color="#d97706" />
                </div>
            </div>

            {/* SECTION 4: Stipend Details Table */}
            <div className="mb-0">
                <div className="bg-[#f9fafb] border-b border-t border-[#d1d5db] px-6 py-2.5" style={{ backgroundColor: '#f9fafb' }}>
                    <p className="text-[10px] font-bold text-[#474972] uppercase tracking-widest" style={{ color: '#474972' }}>Stipend Details</p>
                </div>

                <table className="w-full text-left border-collapse" style={{ borderCollapse: 'collapse', borderSpacing: 0 }}>
                    <thead>
                        <tr>
                            <th className="py-2.5 px-6 text-[8.5px] font-bold text-[#6b7280] uppercase text-left border-b border-[#e5e7eb] bg-[#f9fafb]" style={{ backgroundColor: '#f9fafb' }}>Description</th>
                            <th className="py-2.5 px-6 text-[8.5px] font-bold text-[#6b7280] uppercase text-right border-b border-[#e5e7eb] bg-[#f9fafb]" style={{ backgroundColor: '#f9fafb' }}>Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr className="border-b border-[#e5e7eb]">
                            <td className="py-3 px-6 text-[9px] text-[#474972] font-medium">Monthly Stipend</td>
                            <td className="py-3 px-6 text-[9px] text-right text-[#111827] font-semibold">{fmt(stipendAmount)}</td>
                        </tr>
                        {lopDeduction > 0 && (
                            <tr className="border-b border-[#e5e7eb]">
                                <td className="py-3 px-6 text-[9px] text-[#474972] font-medium">Attendance Adjustment (LOP)</td>
                                <td className="py-3 px-6 text-[9px] text-right text-[#e11d48] font-semibold">-{fmt(lopDeduction)}</td>
                            </tr>
                        )}
                        {incentive > 0 && (
                            <tr className="border-b border-[#e5e7eb]">
                                <td className="py-3 px-6 text-[9px] text-[#474972] font-medium">Incentive</td>
                                <td className="py-3 px-6 text-[9px] text-right text-[#059669] font-semibold">{fmt(incentive)}</td>
                            </tr>
                        )}
                        {extraDeduction > 0 && (
                            <tr className="border-b border-[#e5e7eb]">
                                <td className="py-3 px-6 text-[9px] text-[#474972] font-medium">Extra Deduction</td>
                                <td className="py-3 px-6 text-[9px] text-right text-[#e11d48] font-semibold">-{fmt(extraDeduction)}</td>
                            </tr>
                        )}
                        <tr className="bg-[#f9fafb]">
                            <td className="py-3 px-6 text-[9px] text-[#474972] font-bold uppercase tracking-wider">Total Net Stipend</td>
                            <td className="py-3 px-6 text-[9px] text-right text-[#111827] font-bold">{fmt(netSalary)}</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            {/* SECTION 5: Highlighted Summary Box */}
            <div className="border-b border-[#d1d5db]">
                <div className="w-full bg-[#474972] text-white px-6 py-4" style={{ backgroundColor: '#474972', color: '#ffffff' }}>
                    <div className="flex flex-col gap-1.5 md:flex-row md:items-end md:justify-between">
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-widest text-[#c7d2fe]" style={{ color: '#c7d2fe' }}>Net Stipend Payable</p>
                            <p className="text-[9px] text-[#a5b4fc] mt-0.5 italic" style={{ color: '#a5b4fc' }}>{numberToWords(netSalary)}</p>
                        </div>
                        <div className="text-left md:text-right">
                            <p className="text-[9px] uppercase tracking-[0.2em]" style={{ color: 'rgba(255,255,255,0.7)' }}>Take Home Stipend</p>
                            <p className="text-[15px] font-bold tracking-tight" style={{ color: '#ffffff' }}>{fmt(netSalary)}</p>
                        </div>
                    </div>

                    <div className="mt-4 grid gap-3 md:grid-cols-3">
                        <SummaryStat label="Monthly Stipend" value={stipendAmount} textColor="#ffffff" />
                        <SummaryStat label="Total Deductions" value={lopDeduction + extraDeduction} textColor="#fecdd3" />
                        <SummaryStat label="Net Stipend Payable" value={netSalary} textColor="#a7f3d0" />
                    </div>
                </div>
            </div>

            {/* SECTION 6: Footer */}
            <div className="px-6 py-5">
                <PayslipFooter generatedDate={salary.generatedAt} />
            </div>
        </div>
    );
};

export default StipendPayslipDocument;
