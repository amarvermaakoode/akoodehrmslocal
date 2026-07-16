"use client";
import logger from '@/utils/logger';

import { useRouter } from "next/navigation";
import axios from "@/utils/axios";
import { FaEdit, FaTrash } from "react-icons/fa";
import { showSuccess, showError } from "./toast";

export const columns = [
  {
    name: "S.No",
    selector: (row) => row.sno,
    width: "80px",
  },
  {
    name: "Department Name",
    selector: (row) => row.dep_name,
    sortable: true,
    grow: 2,
  },
  {
    name: "Action",
    cell: (row) => row.action,
    width: "200px",
  },
];

import { useAuth } from "@/context/AuthContext";
import { useState } from "react";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { FaExclamationTriangle } from "react-icons/fa";

export const DepartmentButtons = ({ _id, onDepartmentDelete }) => {
  const router = useRouter();
  const { user } = useAuth();
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const getBasePath = () => {
    if (user?.role === "superadmin") return "/super-admin-dashboard";
    return "/hr-dashboard";
  };

  const basePath = getBasePath();

  const handleDelete = async () => {
    setLoading(true);
    try {
      const res = await axios.delete(
        `/department/${_id}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }
      );

      if (res.data.success) {
        onDepartmentDelete(_id); // update UI
        showSuccess("Department deleted successfully");
        setIsDeleteModalOpen(false);
      } else {
        showError(res.data.message || "Failed to delete department");
      }
    } catch (error) {
      logger.error("Delete department error:", error);
      const errorMessage = error.response?.data?.message || error.response?.data?.error || error.message || "Failed to delete department";
      showError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-2 justify-center">
      <button
        className="group flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-[#22C55E] to-[#16A34A] text-white rounded-lg text-xs font-semibold shadow-sm hover:shadow-md transition-all duration-300 transform hover:scale-105 active:scale-95"
        onClick={() =>
          router.push(`${basePath}/departments/edit-department/${_id}`)
        }
        title="Edit Department"
      >
        <FaEdit className="text-[10px]" />
        <span>Edit</span>
      </button>

      <button
        className="group flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-[#EF4444] to-[#DC2626] text-white rounded-lg text-xs font-semibold shadow-sm hover:shadow-md transition-all duration-300 transform hover:scale-105 active:scale-95"
        onClick={() => setIsDeleteModalOpen(true)}
        title="Delete Department"
      >
        <FaTrash className="text-[10px]" />
        <span>Delete</span>
      </button>

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDelete}
        loading={loading}
        title="Delete Department"
        description="Are you sure you want to delete this department? This will also delete all employees, leaves, and salaries associated with this department."
        confirmText="Yes, Delete"
        confirmColor="bg-red-600 hover:bg-red-700"
        icon={<FaTrash className="text-red-600" />}
        warningText="This action is permanent and cannot be undone."
      />
    </div>
  );
};


