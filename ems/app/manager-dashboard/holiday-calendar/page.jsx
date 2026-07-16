import HolidayCalendarView from "@/components/attendance/HolidayCalendarView";

export const metadata = {
    title: "Holiday Calendar | Manager Dashboard",
    description: "View upcoming company holidays",
};

export default function ManagerHolidayCalendarPage() {
    return <HolidayCalendarView />;
}
