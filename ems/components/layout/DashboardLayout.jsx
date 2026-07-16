"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import PrivateRoutes from "@/utils/PrivateRoutes";
import RoleBasedRoutes from "@/utils/RoleBasedRoutes";
import Navbar from "@/components/layout/Navbar";

export default function DashboardLayout({
    children,
    requiredRole,
    sidebar: SidebarComponent,
}) {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [sidebarOpen, setSidebarOpen] = useState(false);

    useEffect(() => {
        if (!loading && !user) {
            router.push("/login");
        }
    }, [user, loading, router]);

    // Close sidebar on route change (handled in Sidebar via onClose)
    const handleSidebarClose = () => setSidebarOpen(false);

    // Prevent UI render if loading or if user doesn't match role (let RoleBasedRoutes handle the actual redirect)
    if (loading) return <p className="p-6 text-center">Loading...</p>;
    if (!user) return null;

    const isAllowed = (
        requiredRole.includes(user.role) || 
        (requiredRole.includes("manager") && user.hasReports)
    );

    if (!isAllowed) return null; // Early return to prevent sidebar flicker

    return (
        <PrivateRoutes>
            <RoleBasedRoutes requiredRole={requiredRole}>

                <div className="flex min-h-screen bg-gray-50 overflow-x-hidden">

                    {/* Sidebar */}
                    {SidebarComponent && (
                        <SidebarComponent
                            isOpen={sidebarOpen}
                            onClose={handleSidebarClose}
                        />
                    )}

                    {/* Main Content — full width on mobile, offset on desktop */}
                    <div className="flex-1 min-w-0 md:ml-64 h-screen flex flex-col overflow-hidden">
                        <Navbar onMenuToggle={() => setSidebarOpen(true)} />
                        <main className="flex-1 overflow-y-auto overflow-x-hidden bg-gray-50">
                            {children}
                        </main>
                    </div>

                </div>
            </RoleBasedRoutes>
        </PrivateRoutes>
    );
}
