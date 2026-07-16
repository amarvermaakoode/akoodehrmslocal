import mongoose from "mongoose";

/**
 * LEAVE BALANCE COLLECTION
 * 
 * Purpose: Track monthly leave balance for each employee
 * - Accrued: Monthly leave credit (default 1 per month)
 * - Used: Leaves consumed from balance
 * - Remaining: Available balance (accrued - used)
 * 
 * SAFETY: This is a NEW collection. Does NOT modify attendance or employee schema.
 */

const leaveBalanceSchema = new mongoose.Schema(
    {
        employeeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Employee",
            required: true,
        },

        year: {
            type: Number,
            required: true,
        },

        month: {
            type: Number,
            required: true,
            min: 1,
            max: 12,
        },

        accrued: {
            type: Number,
            default: 1,
            min: 0,
        },

        used: {
            type: Number,
            default: 0,
            min: 0,
        },

        remaining: {
            type: Number,
            default: 1,
            min: 0,
        },
    },
    {
        timestamps: true
    }
);

// Unique index: One balance record per employee per month
leaveBalanceSchema.index({ employeeId: 1, year: 1, month: 1 }, { unique: true });

// Virtual to calculate remaining balance
leaveBalanceSchema.pre("save", function () {
    this.remaining = this.accrued - this.used;
});

export default mongoose.models.LeaveBalance || mongoose.model("LeaveBalance", leaveBalanceSchema);


