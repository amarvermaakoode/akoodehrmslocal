const StatBox = ({ label, value, color = '#111827' }) => (
    <div className="flex-1 min-w-[140px] text-center py-5 px-4 border-r border-[#e5e7eb] last:border-r-0">
        <p className="text-[8px] font-semibold text-[#6b7280] uppercase tracking-wider mb-1.5">{label}</p>
        <p className="text-[10px] font-bold" style={{ color }}>{value ?? "-"}</p>
    </div>
);

const PayslipAttendance = ({ attendance }) => {

    return (
        <div className="mb-0">
            <div className="bg-[#f9fafb] border-b border-t border-[#d1d5db] px-6 py-2.5" style={{ backgroundColor: '#f9fafb' }}>
                <p className="text-[10px] font-bold text-[#474972] uppercase tracking-widest" style={{ color: '#474972' }}>Attendance Details</p>
            </div>

            <div className="flex flex-wrap border-b border-[#e5e7eb]">
                {/* <StatBox label="Present Days" value={attendance.presentDays} color="#059669" />
                <StatBox label="WFH Days" value={breakdown.wfh ?? 0} color="#0284c7" />
                <StatBox label="Paid Leave" value={attendance.paidLeaveDays ?? attendance.leaveDays} color="#474972" />
                <StatBox label="Absent Days" value={attendance.absentDays} color="#ef4444" /> */}
                <StatBox label="LOP Days" value={attendance.lopDays} color="#d97706" />
                <StatBox label="Paid Days" value={attendance.paidDays} color="#111827" />
            </div>
        </div>
    );
};

export default PayslipAttendance;
