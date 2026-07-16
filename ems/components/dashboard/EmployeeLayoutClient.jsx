import DashboardLayout from "@/components/layout/DashboardLayout";
import EmployeeSidebar from "@/components/dashboard/EmployeeSidebar";

export default function EmployeeLayoutClient({ children }) {
  return (
    <DashboardLayout
      requiredRole={["employee", "manager", "hr", "admin", "superadmin"]}
      sidebar={EmployeeSidebar}
    >
      {children}
    </DashboardLayout>
  );
}
