"use client";

import React from 'react';

export default function SkeletonCard() {
    return (
        <div className="bg-white rounded-xl shadow-sm animate-pulse overflow-hidden border border-[#E5E7EB]">
            <div className="h-1 bg-[#D1C4E9]"></div>
            <div className="p-5">
                <div className="flex flex-col">
                    <div className="w-12 h-12 bg-[#E5E7EB] rounded-xl mb-3"></div>
                    <div className="h-3 bg-[#E5E7EB] rounded w-24 mb-2"></div>
                    <div className="h-6 bg-[#E5E7EB] rounded w-16"></div>
                </div>
            </div>
        </div>
    );
}
