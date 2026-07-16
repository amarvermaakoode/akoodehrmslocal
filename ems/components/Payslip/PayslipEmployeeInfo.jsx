import { formatDateOnlyIST } from "@/utils/dateUtils";

const Cell = ({ label, value }) => (
    <div className="py-4 px-4">
        <p className="text-[8px] font-semibold text-[#6b7280] uppercase tracking-wider">{label}</p>
        <p className="text-[9.5px] font-medium text-[#111827] mt-1 break-words">{value || "N/A"}</p>
    </div>
);

const PayslipEmployeeInfo = ({ employee }) => {
    const formatDate = (date) => formatDateOnlyIST(date);

    const cleanValue = (val) => {
        if (!val || val === "-" || val === "undefined" || val === "null" || String(val).trim() === "") return "N/A";
        return val;
    };

    const getMaskedAccountNumber = (accNum) => {
        const cleaned = cleanValue(accNum);
        if (cleaned === "N/A") return "N/A";
        if (cleaned.startsWith("XXXXXX")) return cleaned;
        return `XXXXXX${String(cleaned).slice(-4)}`;
    };

    const depName = typeof employee.department === 'string' 
        ? employee.department 
        : (employee.department?.dep_name || employee.departmentName || "N/A");
    const isResearchAndInnovation = depName === "Research & Innovation" || depName === "Research and Innovation";

    return (
        <div className="mb-0">
            <div className="bg-[#f9fafb] border-b border-t border-[#d1d5db] px-6 py-2.5" style={{ backgroundColor: '#f9fafb' }}>
                <p className="text-[10px] font-bold text-[#474972] uppercase tracking-widest" style={{ color: '#474972' }}>Employee Details</p>
            </div>

            <div className="w-full text-left">
                {/* Row 1 */}
                <div className="flex border-b border-[#e5e7eb] align-top w-full">
                    <div className="border-r border-[#e5e7eb] w-1/4 flex-1"><Cell label="Employee Name" value={cleanValue(employee.name)} /></div>
                    <div className="border-r border-[#e5e7eb] w-1/4 flex-1"><Cell label="Date of Joining" value={formatDate(employee.onboardingDate)} /></div>
                    <div className="border-r border-[#e5e7eb] w-1/4 flex-1"><Cell label="Employee ID" value={cleanValue(employee.employeeId)} /></div>
                    <div className="w-1/4 flex-1"><Cell label="Department" value={cleanValue(depName)} /></div>
                </div>

                {/* Row 2 */}
                <div className="flex border-b border-[#e5e7eb] align-top w-full">
                    <div className="border-r border-[#e5e7eb] w-1/4 flex-1"><Cell label="Designation" value={cleanValue(employee.designation)} /></div>
                    <div className="border-r border-[#e5e7eb] w-1/4 flex-1"><Cell label="Payment Mode" value="Bank Transfer" /></div>
                    <div className="border-r border-[#e5e7eb] w-1/4 flex-1"><Cell label="Bank Name" value={cleanValue(employee.bankName)} /></div>
                    <div className="w-1/4 flex-1"><Cell label="Account Number" value={getMaskedAccountNumber(employee.accountNumber)} /></div>
                </div>

                {/* Row 3 */}
                <div className="flex align-top w-full">
                    {isResearchAndInnovation ? (
                        <>
                            <div className="border-r border-[#e5e7eb] w-1/3 flex-1"><Cell label="Bank IFSC" value={cleanValue(employee.ifsc || employee.bankIFSC)} /></div>
                            <div className="border-r border-[#e5e7eb] w-1/3 flex-1"><Cell label="PAN Number" value={cleanValue(employee.pan)} /></div>
                            <div className="w-1/3 flex-1"><Cell label="UAN Number" value={cleanValue(employee.uan || employee.uanNumber)} /></div>
                        </>
                    ) : (
                        <>
                            <div className="border-r border-[#e5e7eb] w-1/4 flex-1"><Cell label="Bank IFSC" value={cleanValue(employee.ifsc || employee.bankIFSC)} /></div>
                            <div className="border-r border-[#e5e7eb] w-1/4 flex-1"><Cell label="PAN Number" value={cleanValue(employee.pan)} /></div>
                            <div className="border-r border-[#e5e7eb] w-1/4 flex-1"><Cell label="UAN Number" value={cleanValue(employee.uan || employee.uanNumber)} /></div>
                            <div className="w-1/4 flex-1"><Cell label="PF Number" value={cleanValue(employee.pfNumber)} /></div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PayslipEmployeeInfo;
