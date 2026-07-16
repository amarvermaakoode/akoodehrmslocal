import logger from "../utils/logger.js";

import LeaveBalance from "../models/LeaveBalance.js";
/**
 * LEAVE BALANCE SERVICE
 * 
 * Purpose: Manage monthly leave balance tracking
 * - Initialize balance records on-demand
 * - Consume balance when leaves are approved
 * - Classify leaves as paid or LWP based on balance
 * 
 * SAFETY: Does NOT modify attendance schema or existing attendance logic
 */

/**
 * Initialize leave balance for an employee for a specific month
 * Creates a new record if it doesn't exist
 * 
 * @param {ObjectId} employeeId - Employee's MongoDB ObjectId
 * @param {Number} month - Month (1-12)
 * @param {Number} year - Year (e.g., 2026)
 * @returns {Object} Leave balance record
 */
export const initializeLeaveBalance = async (employeeId, month, year) => {
    try {
        // Try to find existing balance record
        let leaveBalance = await LeaveBalance.findOne({
            employeeId,
            year,
            month,
        });

        // If not found, create new record with default values
        if (!leaveBalance) {
            leaveBalance = await LeaveBalance.create({
                employeeId,
                year,
                month,
                accrued: 1,    // Default: 1 day per month
                used: 0,       // No leaves used yet
                remaining: 1,  // Full balance available
            });
        }

        return leaveBalance;
    } catch (error) {
        logger.error("Error initializing leave balance:", error);
        throw error;
    }
};

/**
 * Consume leave balance for a specific day
 * Deducts specified amount from the balance if available
 * 
 * @param {ObjectId} employeeId - Employee's MongoDB ObjectId
 * @param {Number} month - Month (1-12)
 * @param {Number} year - Year (e.g., 2026)
 * @param {Number} amount - Amount to consume (default 1)
 * @returns {Object} { hasBalance: boolean, balance: LeaveBalance }
 */
export const consumeLeaveBalance = async (employeeId, month, year, amount = 1) => {
    try {
        // Initialize balance if not exists
        const leaveBalance = await initializeLeaveBalance(employeeId, month, year);

        // Check if balance is available
        if (leaveBalance.remaining >= amount) {
            // Deduct from balance
            leaveBalance.used += amount;
            // remaining is updated in pre-save hook
            await leaveBalance.save();

            return {
                hasBalance: true,
                balance: leaveBalance,
            };
        } else {
            // No balance available or insufficient - will be LWP
            return {
                hasBalance: false,
                balance: leaveBalance,
            };
        }
    } catch (error) {
        logger.error("Error consuming leave balance:", error);
        throw error;
    }
};

/**
 * Restore leave balance (when leave is rejected/cancelled)
 * Adds specified amount back to the balance
 * 
 * @param {ObjectId} employeeId - Employee's MongoDB ObjectId
 * @param {Number} month - Month (1-12)
 * @param {Number} year - Year (e.g., 2026)
 * @param {Number} amount - Amount to restore (default 1)
 * @returns {Object} Updated leave balance
 */
export const restoreLeaveBalance = async (employeeId, month, year, amount = 1) => {
    try {
        const leaveBalance = await initializeLeaveBalance(employeeId, month, year);

        // Only restore if leaves were previously used
        if (leaveBalance.used >= amount) {
            leaveBalance.used -= amount;
            // remaining is updated in pre-save hook
            await leaveBalance.save();
        } else if (leaveBalance.used > 0) {
            // Partial restore if needed (safety)
            leaveBalance.used = 0;
            await leaveBalance.save();
        }

        return leaveBalance;
    } catch (error) {
        logger.error("Error restoring leave balance:", error);
        throw error;
    }
};

/**
 * Get leave balance for an employee for a specific month
 * 
 * @param {ObjectId} employeeId - Employee's MongoDB ObjectId
 * @param {Number} month - Month (1-12)
 * @param {Number} year - Year (e.g., 2026)
 * @returns {Object} Leave balance record or null
 */
export const getLeaveBalance = async (employeeId, month, year) => {
    try {
        return await LeaveBalance.findOne({
            employeeId,
            year,
            month,
        });
    } catch (error) {
        logger.error("Error getting leave balance:", error);
        throw error;
    }
};

/**
 * Get all leave balances for an employee for a year
 * 
 * @param {ObjectId} employeeId - Employee's MongoDB ObjectId
 * @param {Number} year - Year (e.g., 2026)
 * @returns {Array} Array of leave balance records
 */
export const getYearlyLeaveBalance = async (employeeId, year) => {
    try {
        return await LeaveBalance.find({
            employeeId,
            year,
        }).sort({ month: 1 });
    } catch (error) {
        logger.error("Error getting yearly leave balance:", error);
        throw error;
    }
};





