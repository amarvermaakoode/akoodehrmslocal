import PayslipHeader from './PayslipHeader';
import PayslipEmployeeInfo from './PayslipEmployeeInfo';
import PayslipAttendance from './PayslipAttendance';
import PayslipEarnings from './PayslipEarnings';
import PayslipDeductions from './PayslipDeductions';
import PayslipSummary from './PayslipSummary';
import PayslipFooter from './PayslipFooter';
import StipendPayslipDocument from './StipendPayslipDocument';

const SalaryPayslipDocument = ({ data }) => {
    return (
        <>
            {/* SECTION 1: Header */}
            <PayslipHeader period={data.period} />

            {/* SECTION 2: Employee Details */}
            <PayslipEmployeeInfo employee={data.employee} />

            {/* SECTION 3: Attendance Details */}
            <PayslipAttendance attendance={data.attendance} />

            {/* SECTION 4: Earnings & Deductions Side-by-Side */}
            <div className="border-b border-[#d1d5db]">
                <div className="bg-[#f9fafb] border-b border-t border-[#d1d5db] px-6 py-2.5" style={{ backgroundColor: '#f9fafb' }}>
                    <p className="text-[10px] font-bold text-[#474972] uppercase tracking-widest" style={{ color: '#474972' }}>Earnings &amp; Deductions</p>
                </div>
                <div className="flex flex-row">
                    <PayslipEarnings earnings={data.salary.earnings} />
                    <PayslipDeductions deductions={data.salary.deductions} />
                </div>
            </div>

            {/* SECTION 5: Net Salary */}
            <div className="border-b border-[#d1d5db]">
                <PayslipSummary
                    netSalary={data.salary.netSalary}
                    grossSalary={data.salary.earnings?.total}
                    totalDeductions={data.salary.deductions?.total}
                />
            </div>

            {/* SECTION 6: Footer */}
            <div className="px-6 py-5">
                <PayslipFooter generatedDate={data.salary.generatedAt} />
            </div>
        </>
    );
};

const PayslipDocument = ({ data }) => {
    if (!data) return null;

    const payrollType = data.salary?.payrollType;

    return (
        <div id="payslip-content" className="bg-white text-black font-sans leading-normal">
            {payrollType === "stipend" ? (
                <StipendPayslipDocument data={data} />
            ) : (
                <SalaryPayslipDocument data={data} />
            )}
        </div>
    );
};

export default PayslipDocument;
