"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.push("/login");
      } else {
        switch (user.role) {
          case "superadmin":
            router.push("/super-admin-dashboard");
            break;
          case "hr":
            router.push("/hr-dashboard");
            break;
          case "manager":
            router.push("/manager-dashboard");
            break;
          default:
            router.push("/employee-dashboard");
        }
      }
    }
  }, [user, loading, router]);

  return (
    <div className="flex h-screen w-full items-center justify-center bg-white">
      <div className="flex flex-col items-center gap-4">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-[var(--color-primary)] border-t-transparent shadow-md"></div>
        <p className="text-gray-500 font-medium animate-pulse">Redirecting you...</p>
      </div>
    </div>
  );
}
