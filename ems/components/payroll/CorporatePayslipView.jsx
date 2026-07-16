"use client";

import React from 'react';
import PayslipDocument from '@/components/Payslip/PayslipDocument';
import PayslipDownloadButton from '@/components/Payslip/PayslipDownloadButton';
import { Printer, X } from 'lucide-react';

const CorporatePayslipView = ({ data, onClose }) => {
    if (!data) return null;

    return (
        <div className="flex flex-col bg-gray-100/50 p-4 md:p-8 w-full max-w-[950px] max-h-[90vh] overflow-hidden rounded-xl border border-black/10 shadow-2xl print:p-0 print:bg-white print:max-w-none print:max-h-none print:shadow-none print:border-none print:static">
            <style jsx global>{`
                @media print {
                    @page { 
                        size: A4;
                        margin: 0mm !important; 
                    }
                    html, body {
                        height: 100%;
                        margin: 0 !important;
                        padding: 0 !important;
                        overflow: hidden !important;
                    }
                    body { 
                        padding: 1.5cm !important;
                        background: white !important;
                    }
                    .print-hidden, nav, footer, button, .no-print {
                        display: none !important;
                    }
                }
            `}</style>

            {/* Header Actions - Outside the Slip area */}
            <div className="flex justify-center gap-3 mb-6 print:hidden action-bar">
                <button
                    onClick={() => window.print()}
                    className="px-6 py-2.5 bg-black text-white rounded-lg hover:bg-black/90 text-sm font-medium transition-all active:scale-95 flex items-center gap-2"
                >
                    <Printer size={16} />
                    Print
                </button>
                <PayslipDownloadButton
                    elementId="payslip-content"
                    fileName={`Payslip_${data.employee.employeeId}_${data.period.monthName}_${data.period.year}`}
                    className="px-6 py-2.5 bg-white text-black border border-black/20 rounded-lg hover:bg-gray-50 text-sm font-medium transition-all active:scale-95 flex items-center gap-2"
                />
                {onClose && (
                    <button
                        onClick={onClose}
                        className="px-6 py-2.5 bg-white text-black border border-black/20 rounded-lg hover:bg-gray-50 text-sm font-medium transition-all active:scale-95 flex items-center gap-2"
                    >
                        <X size={16} />
                        Close
                    </button>
                )}
            </div>

            {/* Standard Payslip Content Area - Scrollable on screen */}
            <div className="flex-1 overflow-y-auto bg-white border border-black/20 p-0 md:p-0 max-w-[800px] mx-auto w-full shadow-sm print:p-0 print:border-none print:shadow-none print:overflow-visible print:max-w-none">
                <PayslipDocument data={data} />
            </div>
        </div>
    );
};

export default CorporatePayslipView;
