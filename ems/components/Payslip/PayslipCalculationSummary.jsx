import React from 'react';

const fmt = (val) => new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
}).format(Math.round(val || 0));

const CalcBox = ({ label, value, isCurrency = false }) => (
    <div className="flex-1 min-w-[120px] text-center py-3 px-4 border-r border-[#e5e7eb] last:border-r-0 bg-white">
        <p className="text-[10px] font-semibold text-[#6b7280] uppercase tracking-wider mb-1">{label}</p>
        <p className="text-lg font-bold text-[#111827]">{isCurrency ? fmt(value) : value}</p>
    </div>
);

const PayslipCalculationSummary = ({ salary, attendance }) => {
    // Determine days in month from the backend response or fallback to 30
    const daysInMonth = salary?.daysInMonth || 30;
    const perDaySalary = salary?.salaryPerDay || (salary?.earnings?.fixedSalary / daysInMonth);

    return (
        <div className="mb-0">
            <div className="bg-[#f9fafb] border-b border-t border-[#d1d5db] px-6 py-2">
                <p className="text-xs font-bold text-[#474972] uppercase tracking-widest">Salary Calculation Summary</p>
            </div>
            <div className="flex flex-wrap border-b border-[#e5e7eb]">
                <CalcBox label="Monthly Salary" value={salary?.earnings?.fixedSalary} isCurrency />
                <CalcBox label="Days in Month" value={daysInMonth} />

                {/* <CalcBox label="Paid Days" value={attendance?.paidDays} />
                <CalcBox label="Earned Salary" value={salary?.earnings?.earnedSalary !== undefined ? salary?.earnings?.earnedSalary : salary?.earnings?.total} isCurrency /> */}
            </div>
        </div>
    );
};

export default PayslipCalculationSummary;
