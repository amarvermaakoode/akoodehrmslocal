"use client";

const StatCard = ({
    icon,
    title,
    value,
    subtitle = "",
    topRightLabel = "",
    color = "",
    gradient = "",
    trend = 0,
    onClick = null,
    showProgress = false,
    progressValue = 70,
    statusText = "",
    actionText = "",
    hoverColor = ""
}) => {
    const isStringValue = typeof value === "string";
    const isLongValue = isStringValue && value.length > 10;

    return (
        <div
            className={`group relative bg-white rounded-xl shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden border border-[#E5E7EB] min-w-0 ${onClick ? "cursor-pointer" : ""}`}
            onMouseEnter={(e) => { if (onClick && hoverColor) e.currentTarget.style.borderColor = hoverColor.includes('gradient') ? '#7E57C2' : hoverColor; }}
            onMouseLeave={(e) => { if (onClick) e.currentTarget.style.borderColor = "#E5E7EB"; }}
            onClick={onClick}
        >
            <div 
                className="h-1 relative overflow-hidden transition-all duration-300 group-hover:h-1.5" 
                style={{ backgroundColor: color ? `${color}20` : "#F3E5F5" }}
            >
                <div 
                    className="absolute inset-0 w-full h-full transition-transform duration-500 transform -translate-x-full group-hover:translate-x-0"
                    style={{ background: hoverColor || color || "var(--color-primary-hover)" }}
                />
            </div>

            <div className={`relative p-5 z-10 flex flex-col min-w-0 ${showProgress ? "pb-12 h-[164px]" : actionText ? "pb-12 h-[155px]" : "h-[140px]"}`}>
                <div className="flex items-start justify-between mb-3 h-10 flex-shrink-0 overflow-visible min-w-0">
                    <div
                        className="dashboard-icon-container relative w-10 h-10 min-w-[2.5rem] min-h-[2.5rem] shrink-0 rounded-xl flex items-center justify-center text-white text-base shadow-sm transition-transform group-hover:scale-110 duration-300 overflow-visible"
                        style={{
                            background: gradient || color || "var(--color-primary-hover)"
                        }}
                    >
                        {icon}
                    </div>

                    {topRightLabel ? (
                        <div className="text-[10px] font-bold uppercase tracking-widest text-[#94A3B8] text-right leading-tight max-w-[96px] text-truncate-safe" title={topRightLabel}>
                            {topRightLabel}
                        </div>
                    ) : (
                        !!trend && (
                            <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold flex-shrink-0 ${trend > 0 ? "bg-green-50 text-green-600" : "bg-red-50 text-red-600"}`}>
                                <span>{trend > 0 ? "+" : "-"}</span>
                                <span>{Math.abs(trend)}%</span>
                            </div>
                        )
                    )}
                </div>

                <div className="flex-grow flex flex-col justify-start min-h-0 px-1 min-w-0">
                    <p className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest mb-3 flex-shrink-0 text-truncate-safe" title={title}>{title}</p>
 
                    <div className="flex items-baseline gap-2 mb-2 flex-shrink-0 min-w-0">
                        <h3
                            className={`font-bold tracking-tight transition-colors duration-300 leading-tight text-[#1E293B] ${isLongValue ? "text-2xl" : "text-3xl"} text-truncate-safe`}
                            title={value}
                        >
                            {value}
                        </h3>
                    </div>

                    {subtitle && (
                        <p className="text-[10px] text-[#94A3B8] font-medium leading-relaxed flex-shrink-0 text-truncate-safe" title={subtitle}>{subtitle}</p>
                    )}

                    {!showProgress && statusText && (
                        <p className="text-xs text-[#94A3B8] mt-1 flex-shrink-0 text-truncate-safe" title={statusText}>{statusText}</p>
                    )}
                </div>

                {showProgress && (
                    <div className="absolute bottom-10 left-5 right-5 h-1.5 bg-[#F8FAFC] rounded-full overflow-hidden border border-[#F1F5F9]">
                        <div
                            className="h-full rounded-full transition-all duration-1000 ease-out"
                            style={{
                                width: `${progressValue}%`,
                                backgroundColor: "#D1C4E9"
                            }}
                        />
                    </div>
                )}

                {actionText && (
                    <div className="absolute bottom-4 right-4 flex items-center gap-2 group/action">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 pointer-events-none">
                            {actionText}
                        </span>
                        <div className="w-8 h-8 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center group-hover:bg-purple-600 group-hover:border-purple-600 transition-all duration-300 shadow-sm">
                            <svg className="w-4 h-4 text-gray-400 group-hover:text-white transition-colors transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M9 5l7 7-7 7" />
                            </svg>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default StatCard;
