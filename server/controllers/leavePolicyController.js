import logger from "../utils/logger.js";

import { getLeavePolicy } from "../services/sandwichRuleService.js";
import LeavePolicy from "../models/LeavePolicy.js";
/**
 * Get current leave policy settings
 * GET /api/leave-policy
 */
export const getLeavePolicyHandler = async (req, res) => {
    try {
        const policy = await getLeavePolicy();
        return res.status(200).json({
            success: true,
            policy,
        });
    } catch (error) {
        logger.error("Get Leave Policy Error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch leave policy.",
        });
    }
};

/**
 * Update leave policy settings
 * PUT /api/leave-policy
 */
export const updateLeavePolicyHandler = async (req, res) => {
    try {
        const { weeklyOffDays, sandwichRuleEnabled } = req.body;

        // Validate weeklyOffDays
        const validDays = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
        if (weeklyOffDays) {
            const invalid = weeklyOffDays.filter(d => !validDays.includes(d));
            if (invalid.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: `Invalid day(s): ${invalid.join(", ")}. Valid values: ${validDays.join(", ")}`,
                });
            }
        }

        // Find or create policy
        let policy = await LeavePolicy.findOne();
        if (!policy) {
            policy = new LeavePolicy();
        }

        // Update fields
        if (weeklyOffDays !== undefined) policy.weeklyOffDays = weeklyOffDays;
        if (sandwichRuleEnabled !== undefined) policy.sandwichRuleEnabled = sandwichRuleEnabled;
        policy.updatedBy = req.user._id;
        policy.updatedAt = new Date();

        await policy.save();

        return res.status(200).json({
            success: true,
            message: "Leave policy updated successfully.",
            policy,
        });
    } catch (error) {
        logger.error("Update Leave Policy Error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to update leave policy.",
        });
    }
};





