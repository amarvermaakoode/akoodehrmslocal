const fmt = (val) => new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
}).format(Math.round(val || 0));

const Row = ({ label, value, isTotal }) => (
    <tr className={isTotal ? 'bg-[#f9fafb]' : ''} style={isTotal ? { backgroundColor: '#f9fafb' } : undefined}>
        <td className={`py-2.5 px-4 text-[8.5px] border-b border-[#e5e7eb] ${isTotal ? 'font-bold text-[#111827]' : 'text-[#474972]'}`}>
            {label}
        </td>
        <td className={`py-2.5 px-4 text-[8.5px] text-right border-b border-[#e5e7eb] ${isTotal ? 'font-bold text-[#474972]' : 'font-medium text-[#111827]'}`}>
            {fmt(value)}
        </td>
    </tr>
);

const PayslipEarnings = ({ earnings }) => {
    return (
        <div className="flex-1 border-r border-[#e5e7eb]">
            {/* Sub-header */}
            <div className="bg-[#474972] text-white px-4 py-3" style={{ backgroundColor: '#474972', color: '#ffffff' }}>
                <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#ffffff' }}>Earnings</p>
            </div>
            <table className="w-full border-collapse" style={{ borderCollapse: 'collapse', borderSpacing: 0 }}>
                <thead>
                    <tr>
                        <th className="py-2 px-4 text-[8.5px] font-bold text-[#6b7280] uppercase text-left border-b border-[#e5e7eb] bg-[#f9fafb]" style={{ backgroundColor: '#f9fafb' }}>Component</th>
                        <th className="py-2 px-4 text-[8.5px] font-bold text-[#6b7280] uppercase text-right border-b border-[#e5e7eb] bg-[#f9fafb]" style={{ backgroundColor: '#f9fafb' }}>Amount</th>
                    </tr>
                </thead>
                <tbody>
                    {/* SECTION 1: FIXED SALARY STRUCTURE (A) */}
                    <Row label="Basic Salary" value={earnings.basicSalary} />
                    <Row label="House Rent Allowance (HRA)" value={earnings.hra} />
                    <Row label="City Compensatory Allowance (CCA)" value={earnings.cityCompensatoryAllowance} />
                    <Row label="Gross Salary (A)" value={earnings.grossSalary} isTotal />

                    {/* SECTION 2: INCENTIVE (B) */}
                    <Row label="Incentive (B)" value={Number(earnings.incentive || 0)} />

                    {/* SECTION 3: TOTAL EARNINGS (C) */}
                    <Row label="Total Earnings (C)" value={earnings.total} isTotal />
                </tbody>
            </table>
        </div>
    );
};

export default PayslipEarnings;
