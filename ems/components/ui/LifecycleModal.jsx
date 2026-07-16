"use client";

import { FaExclamationTriangle, FaTimes, FaUserSlash, FaUserTimes, FaUserCheck, FaKey } from "react-icons/fa";
import { createPortal } from "react-dom";

const LifecycleModal = ({ isOpen, onClose, onConfirm, action, employeeName }) => {
    if (!isOpen) return null;

    const config = {
        deactivate: {
            title: "Deactivate Employee",
            message: `Are you sure you want to deactivate ${employeeName}? They will no longer be able to log in to the system.`,
            confirmText: "Yes, Deactivate",
            confirmColor: "bg-orange-600 hover:bg-orange-700",
            icon: <FaUserSlash className="text-orange-600" />,
            warning: "Account will be disabled, but records remain in the main list."
        },
        terminate: {
            title: "Terminate Employee",
            message: `Are you sure you want to permanently terminate ${employeeName}? This action will move them to the archives.`,
            confirmText: "Yes, Terminate",
            confirmColor: "bg-red-600 hover:bg-red-700",
            icon: <FaUserTimes className="text-red-600" />,
            warning: "CRITICAL: This will remove the employee from the active directory."
        },
        restore: {
            title: "Restore Employee",
            message: `Do you want to restore ${employeeName} to active status?`,
            confirmText: "Yes, Restore",
            confirmColor: "bg-green-600 hover:bg-green-700",
            icon: <FaUserCheck className="text-green-600" />,
            warning: "This will grant the employee immediate login access."
        },
        activate: {
            title: "Activate Employee",
            message: `Do you want to activate ${employeeName}? Their login access will be restored immediately.`,
            confirmText: "Yes, Activate",
            confirmColor: "bg-green-600 hover:bg-green-700",
            icon: <FaUserCheck className="text-green-600" />,
            warning: "This will enable all dashboard functionalities for this user."
        },
        approve: {
            title: "Approve Employee",
            message: `Are you sure you want to approve ${employeeName}? This will activate their account and send an onboarding email.`,
            confirmText: "Yes, Approve",
            confirmColor: "bg-green-600 hover:bg-green-700",
            icon: <FaUserCheck className="text-green-600" />,
            warning: "This will grant the employee immediate access to the system."
        },
        reject: {
            title: "Reject Employee",
            message: `Are you sure you want to reject the creation request for ${employeeName}?`,
            confirmText: "Yes, Reject",
            confirmColor: "bg-red-600 hover:bg-red-700",
            icon: <FaUserTimes className="text-red-600" />,
            warning: "This request will be marked as rejected and the employee will not be created."
        },
        resetPassword: {
            title: "Reset Password",
            message: `Are you sure you want to reset the password for ${employeeName}?`,
            confirmText: "Yes, Reset Password",
            confirmColor: "bg-action hover:bg-action-hover",
            icon: <FaKey className="text-action" />,
            warning: "A new password will be generated and emailed to them immediately."
        }
    }[action];

    if (!config) return null;

    return createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div 
                className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
                onClick={onClose}
            />
            
            {/* Modal Content */}
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden transform transition-all animate-in fade-in zoom-in duration-200">
                <div className="p-6">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-xl">
                                {config.icon}
                            </div>
                            <h3 className="text-xl font-bold text-slate-900">{config.title}</h3>
                        </div>
                        <button 
                            onClick={onClose}
                            className="p-2 hover:bg-slate-50 rounded-lg transition-colors text-slate-400 hover:text-slate-600"
                        >
                            <FaTimes />
                        </button>
                    </div>

                    <div className="space-y-4">
                        <p className="text-slate-600 leading-relaxed">
                            {config.message}
                        </p>
                        
                        <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 flex gap-3">
                            <FaExclamationTriangle className="text-amber-500 mt-1 flex-shrink-0" />
                            <p className="text-sm font-medium text-slate-700">
                                {config.warning}
                            </p>
                        </div>
                    </div>

                    <div className="mt-8 flex gap-3">
                        <button
                            onClick={onClose}
                            className="flex-1 px-4 py-3 bg-white border border-slate-200 text-slate-600 font-semibold rounded-xl hover:bg-slate-50 transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={onConfirm}
                            className={`flex-1 px-4 py-3 text-white font-semibold rounded-xl transition-all shadow-lg active:scale-95 ${config.confirmColor}`}
                        >
                            {config.confirmText}
                        </button>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default LifecycleModal;
