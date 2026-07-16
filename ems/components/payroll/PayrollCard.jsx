import React from "react";

const PayrollCard = ({
    title,
    value,
    icon,
    subtitle,
    trend,
    color = "text-primary"
}) => {
    return (
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm transition-all hover:shadow-md">
            <div className="flex justify-between items-start mb-2">
                <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider">{title}</h3>
                {icon && <div className={`p-2 bg-gray-50 rounded-lg ${color}`}>{icon}</div>}
            </div>

            <div className="mt-2">
                <p className="text-2xl font-bold text-gray-900">{value}</p>

                {(subtitle || trend) && (
                    <div className="flex items-center mt-1 text-sm">
                        {trend && (
                            <span className={`font-medium mr-2 ${trend.startsWith('+') ? 'text-green-600' : 'text-red-600'}`}>
                                {trend}
                            </span>
                        )}
                        {subtitle && <span className="text-gray-400">{subtitle}</span>}
                    </div>
                )}
            </div>
        </div>
    );
};

export default PayrollCard;
