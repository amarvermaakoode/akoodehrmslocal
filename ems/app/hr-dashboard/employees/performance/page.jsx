"use client";

import Link from 'next/link';
import { FaUsers, FaArrowLeft, FaClock, FaClipboardCheck } from 'react-icons/fa';

export default function PerformanceOverviewPage() {
    return (
        <div className="p-8 bg-[#F4F5F7] min-h-screen">
            <div className="max-w-4xl mx-auto">
                <div className="mb-8 flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-[#212121]">Performance Overview</h1>
                        <p className="text-sm text-[#64748B]">Review, approve, and publish employee performance reviews.</p>
                    </div>
                    <Link
                        href="/hr-dashboard/employees"
                        className="flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
                    >
                        <FaArrowLeft className="text-xs" />
                        Back to Employee List
                    </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                    {/* Approval Queue Card */}
                    <Link
                        href="/hr-dashboard/employees/performance/queue"
                        className="group bg-white rounded-2xl p-8 shadow-sm border border-[#E5E7EB] hover:border-primary/30 hover:shadow-md transition-all"
                    >
                        <div className="flex items-start gap-4">
                            <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center flex-shrink-0 group-hover:bg-primary/10 transition-colors">
                                <FaClock className="text-2xl text-blue-500 group-hover:text-primary transition-colors" />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-[#212121] mb-1">Approval Queue</h2>
                                <p className="text-sm text-[#64748B]">Review, edit, and publish performance reviews submitted by Managers.</p>
                                <span className="inline-block mt-3 text-xs font-bold text-primary uppercase tracking-wider">
                                    View Queue →
                                </span>
                            </div>
                        </div>
                    </Link>

                    {/* Employee Performance Card */}
                    <Link
                        href="/hr-dashboard/employees"
                        className="group bg-white rounded-2xl p-8 shadow-sm border border-[#E5E7EB] hover:border-primary/30 hover:shadow-md transition-all"
                    >
                        <div className="flex items-start gap-4">
                            <div className="w-14 h-14 bg-primary/10 rounded-2xl flex items-center justify-center flex-shrink-0 group-hover:bg-primary/20 transition-colors">
                                <FaUsers className="text-2xl text-primary" />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-[#212121] mb-1">Employee Performance</h2>
                                <p className="text-sm text-[#64748B]">View individual performance summaries for any employee.</p>
                                <span className="inline-block mt-3 text-xs font-bold text-primary uppercase tracking-wider">
                                    Browse Employees →
                                </span>
                            </div>
                        </div>
                    </Link>
                </div>

                {/* Workflow Guide */}
                <div className="bg-white rounded-2xl p-8 shadow-sm border border-[#E5E7EB]">
                    <div className="flex items-center gap-3 mb-6">
                        <FaClipboardCheck className="text-primary text-xl" />
                        <h2 className="text-lg font-bold text-[#212121]">Review Workflow</h2>
                    </div>
                    <div className="flex flex-col md:flex-row items-start gap-4">
                        {[
                            { step: "1", title: "Manager Creates", desc: "Manager creates a draft review and fills in evaluation details.", color: "bg-amber-50 border-amber-200 text-amber-700" },
                            { step: "2", title: "Manager Submits", desc: "Manager submits the review to HR. The review is locked for the manager.", color: "bg-blue-50 border-blue-200 text-blue-700" },
                            { step: "3", title: "HR Reviews", desc: "HR views, edits if needed, and either publishes or returns the review.", color: "bg-violet-50 border-violet-200 text-violet-700" },
                            { step: "4", title: "Employee Views", desc: "Only after HR publishes, the employee can see their performance review.", color: "bg-emerald-50 border-emerald-200 text-emerald-700" },
                        ].map((item) => (
                            <div key={item.step} className="flex-1 flex flex-col items-center text-center">
                                <div className={`w-10 h-10 rounded-full border-2 flex items-center justify-center font-black text-sm mb-3 ${item.color}`}>
                                    {item.step}
                                </div>
                                <p className="text-sm font-bold text-[#212121] mb-1">{item.title}</p>
                                <p className="text-xs text-[#64748B] leading-relaxed">{item.desc}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
