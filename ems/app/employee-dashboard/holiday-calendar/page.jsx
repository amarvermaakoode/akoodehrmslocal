import HolidayCalendarView from "@/components/attendance/HolidayCalendarView";

export const metadata = {
    title: "Holiday Calendar | Employee Dashboard",
    description: "View upcoming company holidays",
};

export default function EmployeeHolidayCalendarPage() {
    return <HolidayCalendarView />;
}
