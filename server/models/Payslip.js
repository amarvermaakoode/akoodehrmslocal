import mongoose from "mongoose";

const payslipSchema = new mongoose.Schema(
    {
        employeeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Employee",
            required: true,
        },
        salaryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "SalaryMonthly",
            required: true,
        },
        month: {
            type: Number,
            required: true,
            min: 1,
            max: 12,
        },
        year: {
            type: Number,
            required: true,
        },
        earnings: {
            fixedSalary: { type: Number, default: 0 },
            earnedSalary: { type: Number, default: 0 },
            incentive: { type: Number, default: 0 },
            bonus: { type: Number, default: 0 },
            other: { type: Number, default: 0 },
            total: { type: Number, default: 0 },
        },
        deductions: {
            pf: { type: Number, default: 0 },
            tax: { type: Number, default: 0 },
            leaveDeduction: { type: Number, default: 0 },
            extraDeduction: { type: Number, default: 0 },
            other: { type: Number, default: 0 },
            total: { type: Number, default: 0 },
        },
        netSalary: {
            type: Number,
            required: true,
        },
        status: {
            type: String,
            enum: ["Pending", "Approved", "Rejected"],
            default: "Pending",
        },
        generatedAt: {
            type: Date,
            default: Date.now,
        },
        payrollType: {
            type: String,
            enum: ["salary", "stipend"],
            default: "salary",
        },
    },
    {
        timestamps: true,
    }
);

payslipSchema.index({ employeeId: 1, month: 1, year: 1 }, { unique: true });

export default mongoose.models.Payslip || mongoose.model("Payslip", payslipSchema);


