"use client";
import { useAuth } from "@/context/AuthContext";

import DashboardLayout from "@/components/layout/DashboardLayout";
import ManagerSidebar from "@/components/dashboard/ManagerSidebar";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function ManagerLayoutClient({ children }) {
    const { user, loading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!loading && user) {
            const isManager = user.role === "manager" || user.hasReports;
            if (!isManager) {
                // Determine correct dashboard
                switch (user.role) {
                    case "superadmin": router.push("/super-admin-dashboard"); break;
                    case "hr":
                    case "admin": router.push("/hr-dashboard"); break;
                    default: router.push("/employee-dashboard");
                }
            }
        }
    }, [user, loading, router]);

    if (loading) return <p className="p-6 text-center">Loading Manager Workspace...</p>;
    
    const isManager = user && (user.role === "manager" || user.hasReports);
    if (!isManager) return null;

    return (
        <DashboardLayout
            requiredRole={["manager"]}
            sidebar={ManagerSidebar}
        >
            {children}
        </DashboardLayout>
    );
}

