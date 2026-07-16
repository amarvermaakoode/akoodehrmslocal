import { formatDateIST } from "@/utils/dateUtils";

const PayslipFooter = ({ generatedDate }) => {
    return (
        <div className="mt-3 pt-3 border-t border-[#d1d5db]">
            <p className="text-[7.5px] text-[#6b7280] italic mb-3 text-center">
                * All amounts are in Indian Rupees (INR). Net salary is based on the generated payroll snapshot for this month.
            </p>

            <div className="flex justify-between items-end mt-3">
                <div className="text-center">
                    <div className="w-36 border-t border-[#9ca3af] pt-2">
                        <p className="text-[7.5px] font-semibold text-[#474972] uppercase tracking-wider">Employee Signature</p>
                    </div>
                </div>
                <div className="text-center">
                    <div className="w-36 border-t border-[#9ca3af] pt-2">
                        <p className="text-[7.5px] font-semibold text-[#474972] uppercase tracking-wider">HR / Authorized Signatory</p>
                    </div>
                </div>
            </div>

            <div className="text-center mt-3">
                <p className="text-[7.5px] text-[#9ca3af]">
                    This is a system-generated document and does not require a physical signature.
                </p>
                <p className="text-[7.5px] text-[#6b7280] mt-1">
                    To verify this payslip, please contact:{' '}
                    <a href="mailto:hr@akoode.in" style={{ color: '#474972', textDecoration: 'none' }}>hr@akoode.in</a>
                </p>
                {generatedDate && (
                    <p className="text-[7.5px] text-[#9ca3af] mt-1">
                        Generated on: {formatDateIST(generatedDate)}
                    </p>
                )}
            </div>
        </div>
    );
};

export default PayslipFooter;
