"use client";

import axios from "@/utils/axios";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FaBuilding, FaFileAlt, FaPlus, FaSpinner, FaArrowLeft } from "react-icons/fa";

import { useAuth } from "@/context/AuthContext";

export default function AddDepartmentPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [department, setDepartment] = useState({
    dep_name: "",
    description: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const getBasePath = () => {
    if (user?.role === "superadmin") return "/super-admin-dashboard";
    return "/hr-dashboard";
  };

  const basePath = getBasePath();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setDepartment({ ...department, [name]: value });
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const response = await axios.post(
        "/department/add",
        department,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }
      );

      if (response.data.success) {
        setSuccess("Department added successfully!");
        setTimeout(() => {
          router.push(`${basePath}/departments`);
        }, 1500);
      }
    } catch (error) {
      setError(error.response?.data?.error || "Failed to add department");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Background pattern */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#F0F9FF] via-[#F8FAFC] to-[#F1F5F9]"></div>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 -left-4 w-96 h-96 bg-primary/5 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 -right-4 w-96 h-96 bg-secondary/5 rounded-full blur-3xl"></div>
      </div>

      <div className="relative p-6 z-10">
        <div className="max-w-2xl mx-auto">
          {/* Header Section */}
          <div className="mb-8 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push(`${basePath}/departments`)}
                className="p-2.5 bg-white rounded-xl shadow-sm border border-[#E5E7EB] text-[#64748B] hover:text-primary hover:border-primary transition-all"
                title="Back to Departments"
              >
                <FaArrowLeft className="text-sm" />
              </button>
              <div className="flex items-center gap-3">
                <div className="w-1 h-8 bg-primary rounded-full"></div>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-white shadow-lg">
                    <FaPlus className="text-lg" />
                  </div>
                  <div>
                    <h1 className="text-3xl font-bold text-[#0F172A] tracking-tight">
                      Add Department
                    </h1>
                    <p className="text-sm text-[#64748B] font-medium mt-1">
                      Create a new department in your organization
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Form Card */}
          <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-lg border border-[#E5E7EB]/60 p-8">
            {/* Error/Success Messages */}
            {error && (
              <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded-xl">
                <p className="text-red-800 font-semibold text-sm">{error}</p>
              </div>
            )}

            {success && (
              <div className="mb-6 p-4 bg-green-50 border-l-4 border-green-500 rounded-xl">
                <p className="text-green-800 font-semibold text-sm">{success}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Department Name */}
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                  <FaBuilding className="text-primary" />
                  Department Name
                </label>
                <input
                  type="text"
                  name="dep_name"
                  value={department.dep_name}
                  onChange={handleChange}
                  placeholder="Enter department name"
                  className="w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-300 text-sm font-medium text-[#0F172A] placeholder:text-[#94A3B8]"
                  required
                />
              </div>

              {/* Description */}
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                  <FaFileAlt className="text-secondary" />
                  Description
                </label>
                <textarea
                  name="description"
                  value={department.description}
                  onChange={handleChange}
                  placeholder="Enter department description"
                  rows={5}
                  className="w-full px-4 py-3 bg-white/80 backdrop-blur-xl border border-[#E5E7EB]/60 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-secondary/20 focus:border-secondary transition-all duration-300 text-sm font-medium text-[#0F172A] placeholder:text-[#94A3B8] resize-none"
                />
                <p className="text-xs text-[#64748B] font-medium">
                  Provide a brief description of the department's purpose and responsibilities
                </p>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full px-6 py-4 bg-primary hover:bg-primary-hover text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-[1.02] active:scale-100 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <FaSpinner className="animate-spin" />
                    <span>Adding Department...</span>
                  </>
                ) : (
                  <>
                    <FaPlus />
                    <span>Add Department</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
