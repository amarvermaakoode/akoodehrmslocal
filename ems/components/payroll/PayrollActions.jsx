"use client";
import React from "react";
import { useRouter } from "next/navigation";
import TableActionMenu from "../common/TableActionMenu";
import { 
    HiOutlineEye, 
    HiOutlinePrinter, 
    HiOutlineAdjustments, 
    HiOutlineCheckCircle, 
    HiOutlineXCircle 
} from "react-icons/hi";

const PayrollActions = ({ record, basePath, onApprove, onOpenPayslip, onEditAdjustments, approvingId }) => {
    const router = useRouter();

    const isApproved = record.status === "Approved" || record.isApproved;
    const isRejected = record.status === "Rejected";
    const isPending = record.status === "Pending" || (!isApproved && !isRejected);

    const actionItems = [
        {
            label: "View",
            icon: <HiOutlineEye />,
            onClick: () => router.push(`${basePath}/payslip/${record.employeeId?._id}/${record.month}/${record.year}`),
            show: true
        },
        {
            label: "Print",
            icon: <HiOutlinePrinter />,
            onClick: () => onOpenPayslip(record, true),
            show: true
        },
        {
            label: "Adjust",
            icon: <HiOutlineAdjustments />,
            onClick: () => onEditAdjustments(record),
            show: isPending,
            className: "text-action hover:text-primary"
        },
        {
            label: isApproved ? "Approved" : (approvingId === record._id ? "Approving..." : "Approve"),
            icon: <HiOutlineCheckCircle />,
            onClick: () => onApprove(record._id),
            show: !isRejected,
            disabled: isApproved || approvingId === record._id,
            className: isApproved ? "text-emerald-600" : "text-amber-600 hover:text-amber-800"
        },
        {
            label: "Rejected",
            icon: <HiOutlineXCircle />,
            onClick: () => {},
            show: isRejected,
            disabled: true,
            className: "text-red-600"
        }
    ];

    return (
        <div className="flex items-center justify-center">
            <TableActionMenu items={actionItems} />
        </div>
    );
};

export default PayrollActions;
