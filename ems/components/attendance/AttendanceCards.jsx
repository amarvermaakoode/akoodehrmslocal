"use client";

import {
    FaCheckCircle,
    FaTimesCircle,
    FaClock,
    FaUmbrellaBeach,
    FaArrowUp,
    FaArrowDown,
} from "react-icons/fa";

export default function AttendanceCards({ data = {}, onCardClick = null, selectedStatus = null }) {
    const summary = {
        present: data?.present ?? 0,
        absent: data?.absent ?? 0,
        late: data?.late ?? 0,
        leave: data?.leave ?? 0,
        wfh: data?.wfh ?? 0,
    };

    const stats = [
        {
            title: "Present Days",
            status: "Present",
            count: summary.present,
            icon: <FaCheckCircle />,
            color: "bg-emerald-50 text-emerald-600 border-emerald-100",
            accent: "bg-emerald-500",
            trend: "+2",
            isPositive: true,
            note: `Includes ${summary.late} late and ${summary.wfh} WFH`,
        },
        {
            title: "Absent",
            status: "Absent",
            count: summary.absent,
            icon: <FaTimesCircle />,
            color: "bg-rose-50 text-rose-600 border-rose-100",
            accent: "bg-rose-500",
            trend: "-1",
            isPositive: true,
        },
        {
            title: "Late Marks",
            status: "Late",
            count: summary.late,
            icon: <FaClock />,
            color: "bg-amber-50 text-amber-600 border-amber-100",
            accent: "bg-amber-500",
            trend: "+3",
            isPositive: true,
            note: "Subset of present employees",
        },
        {
            title: "WFH",
            status: "WFH",
            count: summary.wfh,
            icon: <FaClock />,
            color: "bg-accent/10 text-action border-accent/25",
            accent: "bg-action",
            trend: "0",
            isPositive: true,
            note: "Included in present employees",
        },
        {
            title: "Leave",
            status: "Leave",
            count: summary.leave,
            icon: <FaUmbrellaBeach />,
            color: "bg-amber-50 text-amber-600 border-amber-100",
            accent: "bg-amber-500",
            trend: "0",
            isPositive: true,
            note: "Excluded from present employees",
        },
    ];

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
            {stats.map((item) => {
                const isActive = selectedStatus === item.status;
                return (
                    <div
                        key={item.title}
                        onClick={() => onCardClick?.(item.status)}
                        className={`bg-white p-5 rounded-2xl border transition-all group relative overflow-hidden ${
                            onCardClick ? "cursor-pointer hover:-translate-y-1 hover:shadow-md" : ""
                        } ${
                            isActive 
                            ? "border-primary shadow-md ring-1 ring-primary/20 bg-primary/[0.02]" 
                            : "border-gray-100 shadow-sm"
                        }`}
                    >
                        {/* Accent Line */}
                        <div className={`absolute top-0 left-0 right-0 h-1 ${item.accent}`}></div>

                        <div className="flex items-center justify-between mb-4">
                            <div className={`p-2.5 rounded-xl ${item.color} flex items-center justify-center`}>
                                {item.icon}
                            </div>
                            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-50 border border-gray-100">
                                <span className={`text-[10px] font-bold flex items-center gap-0.5 ${item.trend === "0" ? "text-gray-400" : item.isPositive ? "text-emerald-500" : "text-rose-500"
                                    }`}>
                                    {item.trend !== "0" && (item.isPositive ? <FaArrowUp size={8} /> : <FaArrowDown size={8} />)}
                                    {item.trend === "0" ? "Stable" : `${Math.abs(parseInt(item.trend))}%`}
                                </span>
                            </div>
                        </div>
                        <div>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">
                                {item.title}
                            </p>
                            <div className="flex items-baseline gap-2">
                                <h2 className={`text-3xl font-bold transition-colors font-sans tracking-tight ${
                                    isActive ? "text-primary" : "text-gray-900 group-hover:text-primary"
                                }`}>
                                    {item.count}
                                </h2>
                                <span className="text-[10px] font-medium text-gray-400">Employees</span>
                            </div>
                            <p className="text-[10px] text-gray-400 mt-1">{item.note}</p>
                        </div>
                        
                        {isActive && (
                            <div className="absolute top-2 right-2">
                                <span className="flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                                </span>
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
