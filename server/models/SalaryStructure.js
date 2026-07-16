import mongoose from "mongoose";

const salaryStructureSchema = new mongoose.Schema(
    {
        employeeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Employee",
            required: true,
            unique: true,
        },
        fixedSalary: {
            type: Number,
            required: false, // Optional for backward compatibility
        },
        basicSalary: {
            type: Number,
            required: true,
        },
        houseRentAllowance: {
            type: Number,
            required: true,
            default: 0,
        },
        allowances: {
            type: Number,
            required: true,
            default: 0,
        },
        deductions: {
            type: Number,
            required: true,
            default: 0,
        },
        grossSalary: {
            type: Number,
            required: true,
        },
        salaryPerDay: {
            type: Number,
            required: true,
        },
        effectiveFrom: {
            type: Date,
            required: true,
            default: Date.now,
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
    },
    {
        timestamps: true,
    }
);

export default mongoose.models.SalaryStructure || mongoose.model("SalaryStructure", salaryStructureSchema);


