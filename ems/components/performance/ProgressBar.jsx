"use client";

import React from 'react';

const ProgressBar = ({ label, value, max = 100, color = "var(--color-primary)" }) => {
    const percentage = (value / max) * 100;

    return (
        <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-semibold text-[#64748B] uppercase tracking-wider">{label}</span>
                <span className="text-sm font-bold text-[#212121]">{value}/{max}</span>
            </div>
            <div className="h-2.5 w-full bg-[#E5E7EB] rounded-full overflow-hidden flex">
                {/* Multi-segment look like in reference */}
                <div
                    className="h-full transition-all duration-500 ease-out rounded-full"
                    style={{
                        width: `${percentage}%`,
                        backgroundColor: color,
                        boxShadow: `0 0 10px ${color}40`
                    }}
                ></div>
            </div>
        </div>
    );
};

export default ProgressBar;
