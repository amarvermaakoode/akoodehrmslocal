"use client";
import logger from '@/utils/logger';

import dynamic from "next/dynamic";
import axios from "./axios";
import { showSuccess, showError } from "./toast";


export const columns = [
  {
    name: "S.No",
    selector: (row) => row.sno,
    width: "60px",
    cell: (row) => (
      <div className="font-semibold text-[#64748B] text-[11px]">{row.sno}</div>
    ),
  },
  {
    name: "Employee ID",
    selector: (row) => row.employeeId,
    width: "95px",
    grow: 1,
    cell: (row) => (
      <div className="font-semibold text-[#64748B] text-[11px]">{row.employeeId}</div>
    ),
  },
  {
    name: "Image",
    selector: (row) => row.profileImage,
    width: "70px",
    style: { display: 'flex', justifyContent: 'center', alignItems: 'center' },
    headerStyle: { display: 'flex', justifyContent: 'center', alignItems: 'center' },
    cell: (row) => (
      <div className="flex items-center justify-center py-1">
        {row.profileImage}
      </div>
    ),
  },
  {
    name: "Name",
    selector: (row) => row.name,
    width: "130px",
    grow: 2,
    wrap: true,
    cell: (row) => (
      <div className="font-bold text-[#0F172A] text-[12px] whitespace-normal break-words">{row.name}</div>
    ),
  },
  {
    name: "Department",
    selector: (row) => row.dep_name,
    width: "130px",
    grow: 1.5,
    wrap: true,
    cell: (row) => (
      <div className="px-2 py-0.5 bg-primary/10 text-primary rounded-lg text-[10px] font-bold inline-block whitespace-normal break-words max-w-full text-center border border-primary/20">
        {row.dep_name}
      </div>
    ),
  },
  {
    name: "Status",
    selector: (row) => row.status,
    width: "110px",
    grow: 1,
    style: { display: 'flex', justifyContent: 'center', alignItems: 'center' },
    headerStyle: { display: 'flex', justifyContent: 'center', alignItems: 'center' },
    cell: (row) => {
      let bgColor = "bg-green-100 text-green-700 border-green-200";
      if (row.status === "INACTIVE") bgColor = "bg-orange-100 text-orange-700 border-orange-200";
      if (row.status === "TERMINATED") bgColor = "bg-red-100 text-red-700 border-red-200";
      if (row.status === "PENDING") bgColor = "bg-blue-100 text-blue-700 border-blue-200";
      if (row.status === "REJECTED") bgColor = "bg-gray-100 text-gray-700 border-gray-200";
      return (
        <span className={`px-2.5 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider border ${bgColor}`}>
          {row.status || "APPROVED"}
        </span>
      );
    },
  },
  {
    name: "Date of Join",
    selector: (row) => row.joiningDate,
    width: "110px",
    grow: 1,
    cell: (row) => (
      <div className="text-[#64748B] text-[11px] font-semibold">{row.joiningDate}</div>
    ),
  },
  {
    name: "Onboarding Date",
    selector: (row) => row.onboardingDate,
    width: "110px",
    grow: 1,
    cell: (row) => (
      <div className="text-[#64748B] text-[11px] font-semibold">{row.onboardingDate}</div>
    ),
  },
  {
    name: "Actions",
    selector: (row) => row.action,
    width: "100px",
    grow: 1,
    style: { display: 'flex', justifyContent: 'center', alignItems: 'center' },
    headerStyle: { display: 'flex', justifyContent: 'center', alignItems: 'center' },
    cell: (row) => row.action,
  },
];


export const mainEmployeeColumns = [
  {
    name: "S.No",
    selector: (row) => row.sno,
    width: "70px",
    cell: (row) => (
      <div className="font-semibold text-[#64748B] text-[11px]">{row.sno}</div>
    ),
  },
  {
    name: "Employee ID",
    selector: (row) => row.employeeId,
    width: "120px",
    grow: 1,
    cell: (row) => (
      <div className="font-semibold text-[#64748B] text-[11px]">{row.employeeId}</div>
    ),
  },
  {
    name: "Image",
    selector: (row) => row.profileImage,
    width: "80px",
    style: { display: 'flex', justifyContent: 'center', alignItems: 'center' },
    headerStyle: { display: 'flex', justifyContent: 'center', alignItems: 'center' },
    cell: (row) => (
      <div className="flex items-center justify-center py-1">
        {row.profileImage}
      </div>
    ),
  },
  {
    name: "Name",
    selector: (row) => row.name,
    grow: 2,
    wrap: true,
    cell: (row) => (
      <div className="font-bold text-[#0F172A] text-[12px] whitespace-normal break-words">{row.name}</div>
    ),
  },
  {
    name: "Department",
    selector: (row) => row.dep_name,
    grow: 2,
    wrap: true,
    cell: (row) => (
      <div className="px-2 py-0.5 bg-primary/10 text-primary rounded-lg text-[10px] font-bold inline-block whitespace-normal break-words max-w-full text-center border border-primary/20">
        {row.dep_name}
      </div>
    ),
  },
  {
    name: "Date Of Join",
    selector: (row) => row.joiningDate,
    grow: 1.5,
    cell: (row) => (
      <div className="text-[#64748B] text-[11px] font-semibold">{row.joiningDate}</div>
    ),
  },
  {
    name: "Actions",
    selector: (row) => row.action,
    width: "100px",
    grow: 1,
    style: { display: 'flex', justifyContent: 'center', alignItems: 'center' },
    headerStyle: { display: 'flex', justifyContent: 'center', alignItems: 'center' },
    cell: (row) => row.action,
  },
];


export const fetchDepartments = async () => {
  let departments
  try {
    const response = await axios.get(
      "/department",
      {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      }
    );

    if (response.data.success) {
      departments = response.data.departments;
    }
  } catch (error) {
    if (error.response && !error.response.data.message) {
      showError(error.response.data.error);
    }
    showError("Failed to fetch departments");
  }
  return departments;
};



// Employee for salary form

export const getEmployees = async (id) => {
  try {
    const response = await axios.get(
      `/employee/department/${id}`,
      {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      }
    );

    if (response.data.success) {
      return response.data.employees || [];
    }
  } catch (error) {
    logger.error("Failed to fetch Employees", error);
    showError("Failed to fetch Employees");
  }

  return []; // ✅ NEVER return undefined
};

import { useRouter, useSearchParams } from "next/navigation";
import { FaEye, FaEdit, FaMoneyBillWave, FaCalendarAlt, FaChartLine, FaUserSlash, FaUserCheck, FaUserTimes, FaTrashAlt, FaCheck, FaTimes, FaIdBadge } from "react-icons/fa";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import LifecycleModal from "@/components/ui/LifecycleModal";
import ExitManagementModal from "@/components/ui/ExitManagementModal";
import TableActionMenu from "@/components/common/TableActionMenu";
// Lazy load heavy components
const CardPreviewModal = dynamic(() => import("@/components/id-card/CardPreviewModal"), { 
    ssr: false,
    loading: () => null 
});

export const EmployeeButtons = ({ _id, status, department, onActionComplete }) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalAction, setModalAction] = useState(null);
  const idCardOpen = searchParams?.get("idCard") === _id;

  const deptStr = typeof department === 'string' 
    ? department 
    : (department?.dep_name || "");
  const cleanDept = deptStr.trim().toLowerCase();
  const isResearchInnovation = cleanDept === "research & innovation" || cleanDept === "research and innovation";

  // Determine base path based on role
  const getBasePath = () => {
    if (user?.role === "superadmin") return "/super-admin-dashboard";
    return "/hr-dashboard";
  };

  const basePath = getBasePath();

  const handleAction = (action) => {
    switch (action) {
      case "view": router.push(`${basePath}/employees/view-employee/${_id}`); break;
      case "edit": router.push(`${basePath}/employees/edit-employee/${_id}`); break;
      case "salary": router.push(`${basePath}/employees/view-employee-salary/${_id}`); break;
      case "performance": router.push(`${basePath}/employees/performance/${_id}`); break;
      case "leave": router.push(`${basePath}/employees/view-employee-leave/${_id}`); break;
      case "attendance": router.push(`${basePath}/attendance/${_id}`); break;
      case "deactivate": 
      case "terminate": 
      case "restore": 
      case "activate":
      case "approve":
      case "reject":
        setModalAction(action);
        setModalOpen(true);
        break;
      case "idcard":
        const params = new URLSearchParams(searchParams.toString());
        params.set("idCard", _id);
        router.push(`?${params.toString()}`, { scroll: false });
        break;
      case "remove": handleLifecycleAction("remove-from-team"); break;
      default: break;
    }
  };

  const handleLifecycleAction = async (action) => {
    setModalOpen(false);
    try {
      const statusMap = {
        deactivate: "INACTIVE",
        terminate: "TERMINATED",
        restore: "APPROVED",
        activate: "APPROVED",
        approve: "APPROVED",
        reject: "REJECTED"
      };

      if (action === "approve") {
        await axios.patch(`/employee/${_id}/approve`, {}, {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        });
        showSuccess("Employee has been approved.");
        if (onActionComplete) onActionComplete();
        return;
      }

      if (action === "reject") {
        await axios.patch(`/employee/${_id}/reject`, {}, {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        });
        showSuccess("Employee request has been rejected.");
        if (onActionComplete) onActionComplete();
        return;
      }

      const response = await axios.patch(`/employee/${_id}/status`, { 
        status: statusMap[action] 
      }, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      if (response.data.success) {
        if (onActionComplete) onActionComplete();
        else window.location.reload();
      }
    } catch (error) {
      logger.error("[Lifecycle Error]", error);
      showError(error.response?.data?.message || `Failed to ${action} employee`);
    }
  };

  const menuItems = [
    { label: "View Details", icon: <FaEye className="text-[#64748B]" />, onClick: () => handleAction("view"), show: true },
    { label: "Edit Employee", icon: <FaEdit className="text-[#64748B]" />, onClick: () => handleAction("edit"), show: true },
    { label: "Salary Structure", icon: <FaMoneyBillWave className="text-[#64748B]" />, onClick: () => handleAction("salary"), show: true },
    { label: "Performance", icon: <FaChartLine className="text-[#64748B]" />, onClick: () => handleAction("performance"), show: true },
    { label: "Leaves", icon: <FaCalendarAlt className="text-[#64748B]" />, onClick: () => handleAction("leave"), show: true },
    { label: "Attendance", icon: <FaCalendarAlt className="text-[#64748B]" />, onClick: () => handleAction("attendance"), show: true },
    { label: "View ID Card", icon: <FaIdBadge className="text-teal-600" />, onClick: () => handleAction("idcard"), show: true, divider: true },
  ];

  if (user?.role === "superadmin" || user?.role === "hr") {
    if (status === "APPROVED") {
      menuItems.push(
        { label: "Deactivate Employee", icon: <FaUserSlash className="text-orange-500" />, onClick: () => handleAction("deactivate"), show: true, divider: true },
        { label: "Terminate Employee", icon: <FaUserTimes className="text-red-600" />, onClick: () => handleAction("terminate"), show: true }
      );
    } else if (status === "INACTIVE") {
      menuItems.push(
        { label: "Activate", icon: <FaUserCheck className="text-green-600" />, onClick: () => handleAction("activate"), show: true, divider: true },
        { label: "Terminate Employee", icon: <FaUserTimes className="text-red-600" />, onClick: () => handleAction("terminate"), show: true }
      );
    }
  }

  if (user?.role === "superadmin" && status === "PENDING") {
    menuItems.push(
      { label: "Approve", icon: <FaCheck className="text-green-500" />, onClick: () => handleAction("approve"), show: true, divider: true },
      { label: "Reject", icon: <FaTimes className="text-red-500" />, onClick: () => handleAction("reject"), show: true }
    );
  }

  if (user?.role === "manager") {
    menuItems.push(
      { label: "Remove from Team", icon: <FaTrashAlt className="text-red-500" />, onClick: () => handleAction("remove"), show: true, divider: true }
    );
  }

  return (
    <>
      <TableActionMenu items={menuItems} />
      
      {modalOpen && (modalAction === "deactivate" || modalAction === "terminate") ? (
        <ExitManagementModal
          isOpen={modalOpen}
          onClose={() => {
            setModalOpen(false);
            setModalAction(null);
          }}
          employeeId={_id}
          action={modalAction}
          onActionComplete={onActionComplete}
        />
      ) : (
        <LifecycleModal 
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          onConfirm={() => handleLifecycleAction(modalAction)}
          action={modalAction}
          employeeName="this employee"
        />
      )}

      <CardPreviewModal 
        employeeId={_id} 
        isOpen={idCardOpen} 
        onClose={() => {
          const params = new URLSearchParams(searchParams.toString());
          params.delete("idCard");
          router.push(`?${params.toString()}`, { scroll: false });
        }} 
      />
    </>
  );
};

export const formatDuration = (duration) => {
  if (!duration) return "N/A";
  if (typeof duration === "string") return duration;
  if (typeof duration === "object") {
    const { years = 0, months = 0, days = 0 } = duration;
    const parts = [];
    if (years > 0) parts.push(`${years} yr${years > 1 ? 's' : ''}`);
    if (months > 0) parts.push(`${months} mo${months > 1 ? 's' : ''}`);
    if (days > 0) parts.push(`${days} day${days > 1 ? 's' : ''}`);
    return parts.length > 0 ? parts.join(', ') : '0 days';
  }
  return "N/A";
};

export const inactiveEmployeeColumns = [
  {
    name: "S.No",
    selector: (row) => row.sno,
    width: "70px",
    cell: (row) => (
      <div className="font-semibold text-[#64748B] text-[11px]">{row.sno}</div>
    ),
  },
  {
    name: "Employee ID",
    selector: (row) => row.employeeId,
    width: "120px",
    grow: 1,
    cell: (row) => (
      <div className="font-semibold text-[#64748B] text-[11px]">{row.employeeId}</div>
    ),
  },
  {
    name: "Employee Name",
    selector: (row) => row.name,
    grow: 2,
    wrap: true,
    cell: (row) => (
      <div className="font-bold text-[#0F172A] text-[12px] whitespace-normal break-words">{row.name}</div>
    ),
  },
  {
    name: "Exit Type",
    selector: (row) => row.exitType,
    grow: 1.5,
    cell: (row) => (
      <div className="text-[#64748B] text-[11px] font-semibold">{row.exitType}</div>
    ),
  },
  {
    name: "Last Working Day",
    selector: (row) => row.lastWorkingDay,
    grow: 1.5,
    cell: (row) => (
      <div className="text-[#64748B] text-[11px] font-semibold">{row.lastWorkingDay}</div>
    ),
  },
  {
    name: "Employment Duration",
    selector: (row) => row.employmentDuration,
    grow: 2,
    cell: (row) => (
      <div className="text-[#64748B] text-[11px] font-semibold">{formatDuration(row.employmentDurationRaw)}</div>
    ),
  },
  {
    name: "Settlement Status",
    selector: (row) => row.settlementStatus,
    grow: 1.5,
    cell: (row) => {
      let bgColor = "bg-amber-100 text-amber-700 border-amber-200";
      if (row.settlementStatus === "Paid") bgColor = "bg-green-100 text-green-700 border-green-200";
      if (row.settlementStatus === "Partially Paid") bgColor = "bg-orange-100 text-orange-700 border-orange-200";
      if (row.settlementStatus === "Unpaid") bgColor = "bg-rose-100 text-rose-700 border-rose-200";
      if (row.settlementStatus === "Not Applicable") bgColor = "bg-slate-100 text-slate-700 border-slate-200";
      return (
        <span className={`px-2.5 py-0.5 rounded-lg text-[9px] font-black uppercase border tracking-wider ${bgColor}`}>
          {row.settlementStatus}
        </span>
      );
    },
  },
  {
    name: "Actions",
    selector: (row) => row.action,
    width: "100px",
    grow: 1,
    style: { display: 'flex', justifyContent: 'center', alignItems: 'center' },
    headerStyle: { display: 'flex', justifyContent: 'center', alignItems: 'center' },
    cell: (row) => row.action,
  },
];

export const terminatedEmployeeColumns = [
  {
    name: "S.No",
    selector: (row) => row.sno,
    width: "70px",
    cell: (row) => (
      <div className="font-semibold text-[#64748B] text-[11px]">{row.sno}</div>
    ),
  },
  {
    name: "Employee ID",
    selector: (row) => row.employeeId,
    width: "120px",
    grow: 1,
    cell: (row) => (
      <div className="font-semibold text-[#64748B] text-[11px]">{row.employeeId}</div>
    ),
  },
  {
    name: "Employee Name",
    selector: (row) => row.name,
    grow: 2,
    wrap: true,
    cell: (row) => (
      <div className="font-bold text-[#0F172A] text-[12px] whitespace-normal break-words">{row.name}</div>
    ),
  },
  {
    name: "Termination Category",
    selector: (row) => row.terminationCategory,
    grow: 1.5,
    cell: (row) => (
      <div className="text-[#64748B] text-[11px] font-semibold">{row.terminationCategory}</div>
    ),
  },
  {
    name: "Last Working Day",
    selector: (row) => row.lastWorkingDay,
    grow: 1.5,
    cell: (row) => (
      <div className="text-[#64748B] text-[11px] font-semibold">{row.lastWorkingDay}</div>
    ),
  },
  {
    name: "Employment Duration",
    selector: (row) => row.employmentDuration,
    grow: 2,
    cell: (row) => (
      <div className="text-[#64748B] text-[11px] font-semibold">{formatDuration(row.employmentDurationRaw)}</div>
    ),
  },
  {
    name: "Settlement Status",
    selector: (row) => row.settlementStatus,
    grow: 1.5,
    cell: (row) => {
      let bgColor = "bg-amber-100 text-amber-700 border-amber-200";
      if (row.settlementStatus === "Paid") bgColor = "bg-green-100 text-green-700 border-green-200";
      if (row.settlementStatus === "Partially Paid") bgColor = "bg-orange-100 text-orange-700 border-orange-200";
      if (row.settlementStatus === "Unpaid") bgColor = "bg-rose-100 text-rose-700 border-rose-200";
      if (row.settlementStatus === "Not Applicable") bgColor = "bg-slate-100 text-slate-700 border-slate-200";
      return (
        <span className={`px-2.5 py-0.5 rounded-lg text-[9px] font-black uppercase border tracking-wider ${bgColor}`}>
          {row.settlementStatus}
        </span>
      );
    },
  },
  {
    name: "Actions",
    selector: (row) => row.action,
    width: "100px",
    grow: 1,
    style: { display: 'flex', justifyContent: 'center', alignItems: 'center' },
    headerStyle: { display: 'flex', justifyContent: 'center', alignItems: 'center' },
    cell: (row) => row.action,
  },
];



