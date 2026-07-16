"use client";

import { AreaChart, Area, ResponsiveContainer } from "recharts";

const MiniChartCard = ({ title, value, data, color, gradient }) => {
  // Ensure data is in correct format
  const chartData = data.map((item, index) => ({
    name: index,
    value: typeof item === 'object' ? item.value : item
  }));

  return (
    <div className="group relative bg-white rounded-xl shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden border border-[#E5E7EB]">
      {/* Compact accent bar - Lavender */}
      <div 
        className="h-1 relative overflow-hidden bg-[#D1C4E9]"
      />

      <div className="relative p-4 z-10">
        {/* Compact Header */}
        <div className="mb-3">
          <p className="text-[9px] font-medium text-[#64748B] mb-1.5 uppercase tracking-wide">{title}</p>
          <p 
            className="text-lg font-semibold leading-tight"
            style={{ 
              color: "var(--color-primary-hover)"
            }}
          >
            {value}
          </p>
        </div>

        {/* Compact Mini Sparkline Chart */}
        <div className="h-12 -mx-2">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
              <defs>
                <linearGradient id={`gradient-purple`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-primary-hover)" stopOpacity={0.3} />
                  <stop offset="50%" stopColor="var(--color-primary-hover)" stopOpacity={0.15} />
                  <stop offset="100%" stopColor="var(--color-primary-hover)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="value"
                stroke="var(--color-primary-hover)"
                strokeWidth={1.5}
                fill={`url(#gradient-purple)`}
                dot={false}
                animationDuration={1000}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default MiniChartCard;
