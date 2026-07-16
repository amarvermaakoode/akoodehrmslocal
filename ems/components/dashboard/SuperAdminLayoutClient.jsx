"use client";

import SuperAdminSidebar from "@/components/dashboard/SuperAdminSidebar";
import DashboardLayout from "@/components/layout/DashboardLayout";

export default function SuperAdminLayoutClient({ children }) {
    return (
        <DashboardLayout
            requiredRole={["superadmin"]}
            sidebar={SuperAdminSidebar}
        >
            {children}
        </DashboardLayout>
    );
}
