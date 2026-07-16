"use client";

import IndividualAttendanceView from "@/components/attendance/IndividualAttendanceView";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function AttendanceContent() {
    const searchParams = useSearchParams();
    const employeeId = searchParams.get("employeeId");

    return (
        <div className="bg-[#F4F5F7] min-h-screen">
            <IndividualAttendanceView 
                employeeId={employeeId} 
                title={employeeId ? "Employee Attendance" : "My Attendance"} 
            />
        </div>
    );
}

export default function AttendancePage() {
    return (
        <Suspense fallback={<div className="p-10 text-center text-primary">Loading...</div>}>
            <AttendanceContent />
        </Suspense>
    );
}
