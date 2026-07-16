"use client";

import { useRouter, usePathname } from "next/navigation";
import { FaEye, FaSyncAlt, FaCheckDouble, FaInfoCircle } from "react-icons/fa";
import { formatDate } from "@/utils/dateUtils";

import StatusBadge from "@/components/leaves/StatusBadge";

// Re-export the StatusBadge component
export { StatusBadge };



const formatToCustomDate = (dateString) => {
  if (!dateString) return "—";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return dateString;
  const day = date.getDate();
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const month = months[date.getMonth()];
  const year = date.getFullYear().toString().slice(-2);
  return `${day} ${month} ${year}`;
};

export const columns = [
  {
    name: "S.No",
    selector: (row) => row.sno,
    width: "80px",
    cell: (row) => (
      <div className="font-semibold text-[#64748B] text-xs">{row.sno}</div>
    ),
  },
  {
    name: "Emp ID",
    selector: (row) => row.employeeId,
    width: "95px",
    cell: (row) => (
      <div className="font-medium text-[#0F172A] text-xs">{row.employeeId}</div>
    ),
  },
  {
    name: "Name",
    selector: (row) => row.name,
    width: "120px",
    grow: 2,
    wrap: true,
    cell: (row) => (
      <div className="font-bold text-[#0F172A] text-xs">{row.name}</div>
    ),
  },
  {
    name: "Category",
    selector: (row) => row.leaveType,
    width: "120px",
    grow: 1,
    cell: (row) => (
      <div className="px-3 py-1 bg-gradient-to-r from-[#6366F1]/10 to-[#8B5CF6]/10 text-[#6366F1] rounded-lg text-[10px] font-bold inline-block border border-[#6366F1]/20 uppercase">
        {row.leaveType}
      </div>
    ),
  },
  {
    name: "Dates",
    selector: (row) => row.startDate,
    width: "165px",
    grow: 2,
    cell: (row) => (
      <div className="flex flex-col gap-0.5">
        <div className="font-medium text-[#64748B] text-[10px]">
          {formatToCustomDate(row.originalData?.startDate)} - {formatToCustomDate(row.originalData?.endDate)}
        </div>
        <div className="text-[9px] font-bold text-[#F59E0B]">
          {row.days} {row.days === 1 ? "DAY" : "DAYS"}
        </div>
      </div>
    ),
  },
  {
    name: "MGR Status",
    width: "115px",
    cell: (row) => {
      const role = row.originalData?.requestedByRole?.toUpperCase();
      if (role === "MANAGER" || role === "HR" || role === "SUPERADMIN") {
        return null;
      }
      return <StatusBadge status={row.originalData?.managerStatus} />;
    },
  },
  {
    name: "HR Status",
    width: "115px",
    cell: (row) => {
      if (row.originalData?.approvalType === "ADMIN_ONLY") return null;
      return <StatusBadge status={row.originalData?.hrStatus} />;
    },
  },
  {
    name: "Actions",
    selector: (row) => row.action,
    width: "95px",
    cell: (row) => row.action,
  },
];

export const hrColumns = [...columns];
export const managerColumns = [...columns];
export const superAdminColumns = [...columns];

export const LeaveButtons = ({ id, leave }) => {
  const router = useRouter();
  const pathname = usePathname();

  const handleView = () => {
    let path = "/hr-dashboard/leaves/view-leave";
    if (pathname.includes("manager-dashboard")) path = "/manager-dashboard/time-requests/view";
    if (pathname.includes("super-admin-dashboard")) path = "/super-admin-dashboard/leaves/view";
    if (pathname.includes("employee-dashboard/team-time-requests")) path = "/employee-dashboard/team-time-requests/view";

    router.push(`${path}/${id}`);
  };

  return (
    <div className="flex items-center justify-center w-full">
      <button
        className="group flex items-center gap-1.5 px-3 py-1.5 bg-primary hover:bg-primary-hover text-white rounded-lg text-[10px] font-bold shadow-sm hover:shadow-md transition-all duration-300 transform hover:scale-105 active:scale-95"
        onClick={handleView}
      >
        <FaEye className="text-xs" />
        <span>VIEW</span>
      </button>
    </div>
  );
};

export const ManagerLeaveButtons = LeaveButtons;
export const SuperAdminLeaveButtons = LeaveButtons;

