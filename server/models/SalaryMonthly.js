import mongoose from "mongoose";

/**
 * SALARY MONTHLY COLLECTION
 * 
 * Purpose: Store immutable monthly salary snapshots for payroll records
 * - Generated from salary calculation service
 * - One record per employee per month
 * - Cannot be modified once created (immutable)
 * 
 * SAFETY: This is a NEW collection for payroll snapshots
 */

const salaryMonthlySchema = new mongoose.Schema(
    {
        employeeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Employee",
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

        // Salary components
        basicSalary: {
            type: Number,
            required: false, // Optional for backward compatibility with old records
            default: 0,
        },
        houseRentAllowance: {
            type: Number,
            required: false,
            default: 0,
        },
        allowances: {
            type: Number,
            required: false,
            default: 0,
        },
        grossSalary: {
            type: Number,
            required: true,
            min: 0,
        },

        // Attendance summary
        totalWorkingDays: {
            type: Number,
            default: 0,
        },
        presentDays: {
            type: Number,
            default: 0,
        },

        payableDays: {
            type: Number,
            default: 0,
        },
        paidDays: {
            type: Number,
            default: 0,
        },

        lopDays: {
            type: Number,
            default: 0,
        },

        // Deductions
        lopAmount: {
            type: Number,
            required: true,
            min: 0,
            default: 0,
        },

        // Final salary
        netSalary: {
            type: Number,
            required: true,
            min: 0,
        },

        // New fields for updated Salary Calculation
        deductionAmount: {
            type: Number,
            default: 0,
        },
        salaryPerDay: {
            type: Number,
            default: 0,
        },
        hra: {
            type: Number,
            default: 0,
        },
        cityCompensatoryAllowance: {
            type: Number,
            default: 0,
        },
        lopDeduction: {
            type: Number,
            default: 0,
        },
        totalDeductions: {
            type: Number,
            default: 0,
        },
        totalEarnings: {
            type: Number,
            default: 0,
        },
        salaryStructureVersion: {
            type: Number,
            default: 2,
        },
        // Dynamic Adjustment Fields
        fixedSalary: {
            type: Number,
            default: 0,
        },
        earnedSalary: {
            type: Number,
            default: 0,
        },
        paidLeaveDays: {
            type: Number,
            default: 0,
        },
        absentDays: {
            type: Number,
            default: 0,
        },
        unpaidLeaveDays: {
            type: Number,
            default: 0,
        },
        incentive: {
            type: Number,
            default: 0,
        },
        extraDeduction: {
            type: Number,
            default: 0,
        },

        // Audit fields
        generatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: false, // Optional - can be system-generated
        },

        generatedAt: {
            type: Date,
            required: true,
            default: Date.now,
        },

        // Additional metadata (optional)
        perDaySalary: {
            type: Number,
            default: 0,
        },

        attendanceBreakdown: {
            type: Object,
            required: false,
        },

        // Immutability flag
        isLocked: {
            type: Boolean,
            default: true, // This locks the snapshot from being manually mutated
        },
        
        isFinalized: {
            type: Boolean,
            default: false, // This locks it from being recalculated via calculation service
        },
        finalizedAt: Date,
        finalizedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        
        explanation: {
            type: [Object],
            default: []
        },

        // WFH tracking
        wfhDays: {
            type: Number,
            default: 0,
        },

        // Regeneration audit tracking
        regeneratedAt: {
            type: Date,
            default: null,
        },
        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
        payrollVersion: {
            type: Number,
            default: 1,
        },
        history: [
            {
                field: { type: String, required: true },
                previousValue: { type: mongoose.Schema.Types.Mixed },
                newValue: { type: mongoose.Schema.Types.Mixed },
                timestamp: { type: Date, default: Date.now },
                updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
                reason: { type: String, default: "" },
                source: { type: String, default: "REGENERATION" }
            }
        ],

        // Approval fields
        status: {
            type: String,
            enum: ["Pending", "Approved", "Rejected"],
            default: "Pending",
        },
        rejectionReason: {
            type: String,
            default: null,
        },
        isApproved: {
            type: Boolean,
            default: false,
        },
        approvedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
        approvedAt: {
            type: Date,
            default: null,
        },
        stipendAmount: {
            type: Number,
            required: false,
        },
        payrollType: {
            type: String,
            enum: ["salary", "stipend"],
            default: "salary",
        },
    },
    {
        timestamps: true, // Adds createdAt and updatedAt
    }
);

// Unique index: One salary record per employee per month
salaryMonthlySchema.index({ employeeId: 1, month: 1, year: 1 }, { unique: true });

// Index for querying by employee
salaryMonthlySchema.index({ employeeId: 1, year: 1 });

// Prevent updates to locked records
// Prevent updates to locked records
salaryMonthlySchema.pre("save", async function () {
    // If document exists and is locked, prevent modifications
    if (!this.isNew && this.isLocked) {
        throw new Error("Cannot modify locked salary record. Salary snapshots are immutable.");
    }
});

// Prevent deletion of locked records
salaryMonthlySchema.pre("remove", async function () {
    if (this.isLocked) {
        throw new Error("Cannot delete locked salary record. Salary snapshots are immutable.");
    }
});

export default mongoose.models.SalaryMonthly || mongoose.model("SalaryMonthly", salaryMonthlySchema);


