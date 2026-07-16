import HRSidebar from "@/components/dashboard/HRSidebar";
import DashboardLayout from "@/components/layout/DashboardLayout";

export default function AdminLayoutClient({ children }) {
  return (
    <DashboardLayout
      requiredRole={["hr"]}
      sidebar={HRSidebar}
    >
      {children}
    </DashboardLayout>
  );
}
