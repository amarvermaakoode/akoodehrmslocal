import mongoose from "mongoose";

/**
 * LeavePolicy â€" Singleton document for company-wide leave settings.
 * Only one document should exist in this collection.
 */
const leavePolicySchema = new mongoose.Schema({
    weeklyOffDays: {
        type: [String],
        enum: ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"],
        default: ["SATURDAY", "SUNDAY"],
    },
    sandwichRuleEnabled: {
        type: Boolean,
        default: true,
    },
    sickLeaveQuota: {
        type: Number,
        default: 7,
    },
    casualLeaveQuota: {
        type: Number,
        default: 10,
    },
    earnedLeaveThreshold: {
        type: Number,
        default: 20,
    },
    updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
    },
    updatedAt: {
        type: Date,
        default: Date.now,
    },
});

const LeavePolicy =
    mongoose.models.LeavePolicy ||
    mongoose.model("LeavePolicy", leavePolicySchema);

export default LeavePolicy;


