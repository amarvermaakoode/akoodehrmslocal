"use client";

import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function UnauthorizedPage() {
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // Redirect to appropriate dashboard if user has valid role
    if (user) {
      if (user.role === "superadmin") {
        router.push("/super-admin-dashboard");
      } else if (user.role === "hr") {
        router.push("/hr-dashboard");
      } else if (user.role === "manager") {
        router.push("/manager-dashboard");
      } else if (user.role === "employee") {
        router.push("/employee-dashboard");
      }
    }
  }, [user, router]);

  return (
    <div className="flex h-screen items-center justify-center bg-gradient-to-b from-teal-600 via-teal-500 to-teal-100 px-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-10 shadow-2xl text-center">
        <div className="mb-6">
          <div className="mx-auto w-24 h-24 rounded-full bg-red-100 flex items-center justify-center mb-4">
            <svg
              className="w-12 h-12 text-red-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <h1 className="text-4xl font-bold text-gray-800 mb-2">403</h1>
          <h2 className="text-2xl font-semibold text-gray-700 mb-4">
            Access Denied
          </h2>
          <p className="text-gray-600 mb-6">
            You don't have permission to access this page. Please contact your administrator if you believe this is an error.
          </p>
        </div>

        <div className="space-y-3">
          <Link
            href="/login"
            className="block w-full rounded-lg bg-teal-600 py-3 text-white font-semibold hover:bg-teal-700 active:scale-[0.99] transition-all duration-200"
          >
            Go to Login
          </Link>

          {user && (
            <Link
              href={
                user.role === "superadmin"
                  ? "/super-admin-dashboard"
                  : user.role === "hr"
                    ? "/hr-dashboard"
                    : user.role === "manager"
                      ? "/manager-dashboard"
                      : "/employee-dashboard"
              }
              className="block w-full rounded-lg bg-gray-200 py-3 text-gray-700 font-semibold hover:bg-gray-300 active:scale-[0.99] transition-all duration-200"
            >
              Go to Dashboard
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
