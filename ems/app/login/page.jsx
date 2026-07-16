"use client";

import { useState } from "react";
import axios from "@/utils/axios";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import Image from "next/image";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);

  const { login } = useAuth();
  const router = useRouter();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    try {
      const response = await axios.post(
        "/auth/login",
        { email, password }
      );

      if (response.data.success) {
        login(response.data.user, response.data.token);

        switch (response.data.user.role) {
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
      
    } catch (error) {
      setError(
        error.response?.data?.message ||
        "An unexpected error occurred. Please try again."
      );
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[var(--color-primary)] via-[var(--color-primary-hover)] to-[#5E35B1] px-4 py-20 relative overflow-y-auto">
      {/* Animated background elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-primary/20 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-blob"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-primary/20 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-blob animation-delay-2000"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-primary/10 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-blob animation-delay-4000"></div>
      </div>

      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl backdrop-blur-sm relative z-10 animate-fade-in overflow-hidden">
        <div className="bg-[#0c1055] py-8 flex justify-center mb-8">
          <Image
            src="/logo.svg"
            alt="PeopleSphere – by Akoode Technologies"
            width={240}
            height={60}
            priority
            className="object-contain"
          />
        </div>

        <div className="px-10 pb-10">
          <p className="mb-8 text-center text-sm text-[#64748B]">
            Login to continue
          </p>

          {error && (
            <div className="mb-5 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 animate-slide-down">
              {error}
            </div>
          )}

          <form className="space-y-6" onSubmit={handleSubmit}>
            {/* Email */}
            <div>
              <label className="mb-2 block text-sm font-medium text-[#212121]">
                Email Address
              </label>
              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-800 placeholder-gray-400
                         focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:outline-none
                         transition-all duration-200"
                required
              />
            </div>
            {/* Password */}
            <div>
              <label className="mb-2 block text-sm font-medium text-[#212121]">
                Password
              </label>
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-800 placeholder-gray-400
                         focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-hover)]/20 focus:outline-none
                         transition-all duration-200"
                required
              />
            </div>

            {/* Button */}
            <button
              type="submit"
              className="w-full rounded-lg bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-hover)] py-3 text-white font-semibold
                       hover:from-[#5E35B1] hover:to-[var(--color-primary)] active:scale-[0.98] 
                       transition-all duration-200 shadow-lg hover:shadow-xl
                       transform hover:-translate-y-0.5"
            >
              Login
            </button>
          </form>

          {/* Footer text */}
          <p className="mt-6 text-center text-xs text-[#94A3B8]">
            Secure login powered by Akoode Technologies
          </p>
        </div>
      </div>
    </div>
  );
}
