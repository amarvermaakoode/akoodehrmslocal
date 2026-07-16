"use client";

import { FaCheckCircle, FaTimesCircle, FaExclamationTriangle, FaInfoCircle, FaTimes } from "react-icons/fa";
import { createPortal } from "react-dom";

/**
 * StatusModal - A reusable modal for showing success, error, or info messages.
 * Matches the project's design system (ConfirmModal style).
 */
const StatusModal = ({ 
    isOpen, 
    onClose, 
    title, 
    message, 
    type = "success", // success, error, warning, info
    confirmText = "OK"
}) => {
    if (!isOpen) return null;

    const typeConfig = {
        success: {
            icon: <FaCheckCircle className="text-emerald-500" />,
            iconBg: "bg-emerald-50",
            buttonColor: "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200",
            titleColor: "text-emerald-900"
        },
        error: {
            icon: <FaTimesCircle className="text-rose-500" />,
            iconBg: "bg-rose-50",
            buttonColor: "bg-rose-600 hover:bg-rose-700 shadow-rose-200",
            titleColor: "text-rose-900"
        },
        warning: {
            icon: <FaExclamationTriangle className="text-amber-500" />,
            iconBg: "bg-amber-50",
            buttonColor: "bg-amber-600 hover:bg-amber-700 shadow-amber-200",
            titleColor: "text-amber-900"
        },
        info: {
            icon: <FaInfoCircle className="text-action" />,
            iconBg: "bg-accent/10",
            buttonColor: "bg-action hover:bg-action-hover shadow-accent/20",
            titleColor: "text-primary"
        }
    };

    const config = typeConfig[type] || typeConfig.success;

    return createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div 
                className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity animate-in fade-in duration-300"
                onClick={onClose}
            />
            
            {/* Modal Content */}
            <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden transform transition-all animate-all duration-300 scale-100 opacity-100 hover:shadow-primary/5">
                <div className="p-8">
                    {/* Header with Icon */}
                    <div className="flex flex-col items-center text-center mb-6">
                        <div className={`w-16 h-16 rounded-2xl ${config.iconBg} flex items-center justify-center text-3xl mb-4 shadow-inner`}>
                            {config.icon}
                        </div>
                        <h3 className={`text-2xl font-bold tracking-tight ${config.titleColor}`}>{title}</h3>
                    </div>

                    {/* Body */}
                    <div className="mb-8">
                        <p className="text-slate-600 text-center leading-relaxed font-medium">
                            {message}
                        </p>
                    </div>

                    {/* Footer */}
                    <button
                        onClick={onClose}
                        className={`w-full py-4 text-white font-bold rounded-2xl transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2 ${config.buttonColor}`}
                    >
                        {confirmText}
                    </button>
                </div>
                
                {/* Close Button (Top Corner) */}
                <button 
                    onClick={onClose}
                    className="absolute top-4 right-4 p-2.5 hover:bg-slate-50 rounded-xl transition-colors text-slate-400 hover:text-slate-600"
                >
                    <FaTimes size={14} />
                </button>
            </div>
        </div>,
        document.body
    );
};

export default StatusModal;
