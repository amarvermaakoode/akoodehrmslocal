"use client";

import React from 'react';

export default function KPICard({ icon, title, value, subtitle, color, trend, href }) {
    const iconColorClasses = {
        emerald: "bg-emerald-50 text-emerald-600",
        blue: "bg-accent/10 text-action",
        purple: "bg-purple-50 text-primary",
        amber: "bg-amber-50 text-amber-600",
    };
    
    const CardContent = () => (
        <>
            <div className="flex items-start justify-between mb-4 gap-3 overflow-visible min-w-0">
                <div className={`dashboard-icon-container p-3 rounded-lg min-w-[2.75rem] min-h-[2.75rem] shrink-0 overflow-visible ${iconColorClasses[color] || iconColorClasses.purple} transform transition-transform duration-300 group-hover:scale-110 shadow-sm`}>
                    {icon}
                </div>
                {trend && (
                    <span className="text-xs font-semibold px-2 py-1 bg-gray-50 border border-gray-100 rounded-full text-[#64748B] whitespace-nowrap shrink-0">
                        {trend}
                    </span>
                )}
            </div>
            <h3 className="text-sm font-medium text-[#64748B] mb-1 text-truncate-safe" title={title}>{title}</h3>
            {typeof value === "string" || typeof value === "number" ? (
                <p className="text-3xl font-bold text-[#212121] mb-1 text-truncate-safe" title={String(value)}>{value}</p>
            ) : (
                <div className="mb-2 min-w-0">{value}</div>
            )}
            <p className="text-xs text-[#64748B] text-truncate-safe" title={subtitle}>{subtitle}</p>
        </>
    );
    
    const cls = "block h-full bg-white border border-gray-100 rounded-xl p-6 shadow-sm transform transition-all duration-300 hover:shadow-md hover:-translate-y-1 cursor-pointer group";
    
    if (href) return <a href={href} className={cls}><CardContent /></a>;
    return <div className={cls}><CardContent /></div>;
}
