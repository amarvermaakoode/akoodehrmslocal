"use client";

import IndividualAttendanceView from "@/components/attendance/IndividualAttendanceView";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function AttendanceContent() {
    const searchParams = useSearchParams();
    const employeeId = searchParams.get("employeeId");

    return (
        <div className="bg-[#F4F5F7] min-h-screen selection:bg-primary/10">
            <IndividualAttendanceView 
                employeeId={employeeId} 
                title={employeeId ? "Employee Attendance" : "My Attendance"} 
            />
        </div>
    );
}

export default function MyAttendancePage() {
    return (
        <Suspense fallback={
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
        }>
            <AttendanceContent />
        </Suspense>
    );
}
