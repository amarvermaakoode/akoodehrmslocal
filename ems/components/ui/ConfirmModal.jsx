"use client";

import { FaExclamationTriangle, FaTimes } from "react-icons/fa";
import { createPortal } from "react-dom";

const ConfirmModal = ({ 
    isOpen, 
    onClose, 
    onConfirm, 
    title, 
    description, 
    confirmText = "Confirm", 
    confirmColor = "bg-red-600 hover:bg-red-700", 
    icon, 
    warningText,
    loading = false
}) => {
    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div 
                className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
                onClick={loading ? undefined : onClose}
            />
            
            {/* Modal Content */}
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden transform transition-all animate-in fade-in zoom-in duration-200">
                <div className="p-6">
                    {/* Header */}
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-xl">
                                {icon}
                            </div>
                            <h3 className="text-xl font-bold text-slate-900">{title}</h3>
                        </div>
                        <button 
                            onClick={onClose}
                            disabled={loading}
                            className="p-2 hover:bg-slate-50 rounded-lg transition-colors text-slate-400 hover:text-slate-600 disabled:opacity-50"
                        >
                            <FaTimes />
                        </button>
                    </div>

                    {/* Body */}
                    <div className="space-y-4">
                        <p className="text-slate-600 leading-relaxed text-sm">
                            {description}
                        </p>
                        
                        {warningText && (
                            <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 flex gap-3">
                                <FaExclamationTriangle className="text-amber-500 mt-1 flex-shrink-0" />
                                <p className="text-xs font-medium text-slate-700">
                                    {warningText}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Footer */}
                    <div className="mt-8 flex gap-3">
                        <button
                            disabled={loading}
                            onClick={onClose}
                            className="flex-1 px-4 py-3 bg-white border border-slate-200 text-slate-600 font-semibold rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            disabled={loading}
                            onClick={onConfirm}
                            className={`flex-1 px-4 py-3 text-white font-semibold rounded-xl transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2 ${confirmColor} disabled:opacity-50`}
                        >
                            {loading ? (
                                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                confirmText
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default ConfirmModal;
