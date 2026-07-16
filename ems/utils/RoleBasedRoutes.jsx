"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

const RoleBasedRoutes = ({ children, requiredRole }) => {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.push("/login");
        return;
      }

      const isAllowed = (
        requiredRole.includes(user.role) || 
        (requiredRole.includes("manager") && user.hasReports)
      );

      if (!isAllowed) {
        // Dynamic Redirection based on role
        switch (user.role) {
          case "superadmin":
            router.push("/super-admin-dashboard");
            break;
          case "hr":
          case "admin":
            router.push("/hr-dashboard");
            break;
          case "manager":
            router.push("/manager-dashboard");
            break;
          default:
            router.push("/employee-dashboard");
            break;
        }
      }
    }
  }, [user, loading, requiredRole, router]);

  if (loading) {
    return <p className="p-6 text-center">Verifying access...</p>;
  }

  const isAllowed = user && (
    requiredRole.includes(user.role) || 
    (requiredRole.includes("manager") && user.hasReports)
  );

  return isAllowed ? children : null;
};

export default RoleBasedRoutes;

