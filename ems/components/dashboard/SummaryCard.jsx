"use client";

const SummaryCard = ({ icon, text, number, color, bgColor }) => {
  // Use Soft Purple for all cards
  const cardColor = "var(--color-primary-hover)";
  return (
    <div className="group relative bg-white rounded-xl shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden border border-[#E5E7EB] h-full min-w-0">
      {/* Top accent border - Lavender */}
      <div className="relative h-1 overflow-hidden">
        <div 
          className="absolute inset-0 bg-[#D1C4E9]"
        />
      </div>

      <div className="relative p-5 h-full flex flex-col justify-between min-h-[120px] min-w-0">
        {/* Top Section: Icon and Label */}
        <div className="flex items-start justify-between mb-3 overflow-visible min-w-0">
          {/* Icon container */}
          <div className="relative flex-shrink-0 overflow-visible">
            <div 
              className="dashboard-icon-container relative w-12 h-12 min-w-[3rem] min-h-[3rem] shrink-0 rounded-xl flex items-center justify-center text-white text-lg shadow-sm overflow-visible"
              style={{ 
                backgroundColor: bgColor || color || "var(--color-primary-hover)"
              }}
            >
              {icon}
            </div>
          </div>
        </div>
        
        {/* Bottom Section: Label and Number - Stacked to prevent overlap */}
        <div className="flex flex-col min-w-0">
          <p className="text-sm font-medium text-[#212121] mb-2 leading-tight text-truncate-safe" title={text}>
            {text}
          </p>
          <p 
            className="text-2xl font-semibold leading-tight break-words text-truncate-safe"
            style={{ 
              color: cardColor
            }}
            title={number}
          >
            {number}
          </p>
        </div>
      </div>
    </div>
  );
};

export default SummaryCard;
