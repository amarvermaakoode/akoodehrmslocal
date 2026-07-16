import React from 'react';

const Tabs = ({ tabs, activeTab, onTabChange }) => {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="border-b border-gray-200">
        <div className="flex overflow-x-auto hide-scrollbar gap-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            
            return (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                className={`flex items-center gap-2 px-5 py-3 text-sm font-medium transition-all duration-200 whitespace-nowrap border-b-2 ${
                  isActive
                    ? "text-primary border-primary bg-primary/5"
                    : "text-[#64748B] border-transparent hover:text-[#212121] hover:border-gray-300 hover:bg-gray-50 bg-white"
                }`}
              >
                {Icon && <Icon className="text-base" />}
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Tabs;
