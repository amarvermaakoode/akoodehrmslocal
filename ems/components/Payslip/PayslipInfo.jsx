import React from 'react';

const fmt = (val) => new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
}).format(Math.round(val || 0));

const PayslipInfo = ({ lopDays, perDaySalary, lopAmount }) => {
    return (
        <div className="bg-[#f9fafb] border-t border-[#d1d5db] px-6 py-4">
            <div className="flex flex-col gap-2">
                <p className="text-[10px] font-bold text-[#4b5563] uppercase tracking-widest mb-1">Info (Not in B)</p>
                <div className="flex items-center justify-between bg-white border border-[#e5e7eb] rounded-lg px-4 py-3 shadow-sm">
                    <div className="flex flex-col">
                        <span className="text-xs font-semibold text-[#1f2937]">LOP Impact</span>
                        <span className="text-[10px] text-[#6b7280] font-medium uppercase tracking-wider">
                            Formula: {lopDays} Day(s) × {fmt(perDaySalary)} / Day
                        </span>
                    </div>
                    <div className="text-right">
                        <span className="text-sm font-bold text-[#e11d48]">{fmt(lopAmount)}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PayslipInfo;
