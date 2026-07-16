import mongoose from "mongoose";

const performanceSchema = new mongoose.Schema(
    {
        employee: {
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
        // Section A: System-Derived Data (Stored Snapshot)
        attendanceConsistency: {
            type: Number,
            default: 0,
        },
        punctuality: {
            type: Number,
            default: 0,
        },
        attendanceStats: {
            present: { type: Number, default: 0 },
            absent: { type: Number, default: 0 },
            late: { type: Number, default: 0 },
            leave: { type: Number, default: 0 },
        },
        // Section B: Manager Evaluation (Manual)
        workQuality: {
            type: Number,
            min: 1,
            max: 5,
            default: 3,
        },
        communicationBehavior: {
            type: Number,
            min: 1,
            max: 5,
            default: 3,
        },
        remarks: {
            type: String,
            default: "",
        },
        strengths: {
            type: String,
            default: "",
        },
        areasOfImprovement: {
            type: String,
            default: "",
        },
        // Aggregated Metrics
        overallScore: {
            type: Number,
            default: 0,
        },
        rating: {
            type: Number,
            default: 0,
        },
        // Status lifecycle:
        // Draft → Submitted → Published (visible to employee)
        // Submitted → Returned → (manager edits) → Submitted → Published
        // "Final" kept for legacy backwards-compatibility with old records
        status: {
            type: String,
            enum: ["Draft", "Submitted", "Published", "Returned", "Final"],
            default: "Draft",
        },
        // Manager who created/last edited the review
        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },
        lastReviewed: {
            type: Date,
            default: Date.now,
        },
        // Submission audit
        submittedAt: {
            type: Date,
        },
        submittedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },
        // HR publication audit
        publishedAt: {
            type: Date,
        },
        publishedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },
        // Return audit (most recent return)
        returnReason: {
            type: String,
            default: "",
        },
        // Full return history for audit trail
        returnHistory: [
            {
                returnedAt: { type: Date, default: Date.now },
                returnedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
                reason: { type: String, default: "" },
            }
        ],
        // Section C: Reporting Manager Reviews (Dynamic Role)
        reportingManagerReviews: [
            {
                reviewerId: { type: mongoose.Schema.Types.ObjectId, ref: "Employee" },
                rating: { type: Number, min: 1, max: 5 },
                comment: { type: String, default: "" },
                reviewedAt: { type: Date, default: Date.now }
            }
        ],
    },
    { timestamps: true }
);

// Prevent duplicate reviews for the same employee/month/year
performanceSchema.index({ employee: 1, month: 1, year: 1 }, { unique: true });

export default mongoose.models.Performance || mongoose.model("Performance", performanceSchema);
