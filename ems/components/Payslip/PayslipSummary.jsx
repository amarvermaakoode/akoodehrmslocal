
const numberToWords = (num) => {
    if (!num || num === 0) return 'Zero Rupees Only';
    const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
        'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
        'Seventeen', 'Eighteen', 'Nineteen'];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    const inWords = (n) => {
        if (n < 20) return a[n];
        if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + a[n % 10] : '');
        if (n < 1000) return a[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' ' + inWords(n % 100) : '');
        if (n < 100000) return inWords(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 !== 0 ? ' ' + inWords(n % 1000) : '');
        if (n < 10000000) return inWords(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 !== 0 ? ' ' + inWords(n % 100000) : '');
        return inWords(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 !== 0 ? ' ' + inWords(n % 10000000) : '');
    };

    const result = inWords(Math.round(num));
    return result ? result + ' Rupees Only' : 'Zero Rupees Only';
};

const fmt = (val) => new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
}).format(Math.round(val || 0));

const SummaryStat = ({ label, value, textColor = '#ffffff' }) => (
    <div className="rounded-lg px-4 py-2.5 border border-[#d1d5db]" style={{ backgroundColor: 'rgba(255,255,255,0.1)' }}>
        <p className="text-[8px] font-semibold uppercase tracking-[0.15em]" style={{ color: 'rgba(255,255,255,0.7)' }}>{label}</p>
        <p className="mt-0.5 text-xs font-bold" style={{ color: textColor }}>{fmt(value)}</p>
    </div>
);

const PayslipSummary = ({ netSalary, grossSalary = 0, totalDeductions = 0 }) => {
    // Always derive from formula: Net Salary = Total Earnings (C) - Total Deductions (D)
    const derivedNetSalary = netSalary !== undefined 
        ? netSalary 
        : parseFloat(Math.max(0, (grossSalary || 0) - (totalDeductions || 0)).toFixed(2));
    const roundedNet = Math.round(derivedNetSalary);

    return (
        <div className="w-full bg-[#474972] text-white px-6 py-4" style={{ backgroundColor: '#474972', color: '#ffffff' }}>
            <div className="flex flex-col gap-1.5 md:flex-row md:items-end md:justify-between">
                <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#c7d2fe]" style={{ color: '#c7d2fe' }}>Net Salary Payable (C - D)</p>
                    <p className="text-[9px] text-[#a5b4fc] mt-0.5 italic" style={{ color: '#a5b4fc' }}>{numberToWords(roundedNet)}</p>
                </div>
                <div className="text-left md:text-right">
                    <p className="text-[9px] uppercase tracking-[0.2em]" style={{ color: 'rgba(255,255,255,0.7)' }}>Take Home</p>
                    <p className="text-[15px] font-bold tracking-tight" style={{ color: '#ffffff' }}>{fmt(roundedNet)}</p>
                </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-3">
                <SummaryStat label="Total Earnings (C)" value={grossSalary} textColor="#ffffff" />
                <SummaryStat label="Total Deductions (D)" value={totalDeductions} textColor="#fecdd3" />
                <SummaryStat label="Net Salary Payable" value={roundedNet} textColor="#a7f3d0" />
            </div>
        </div>
    );
};

export default PayslipSummary;
