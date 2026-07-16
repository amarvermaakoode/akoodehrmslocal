import cron from 'node-cron';
import Employee from '../models/Employee.js';
import logger from '../utils/logger.js';
import dayjs from 'dayjs';
import { getEmployeeLeaveBalanceSummary } from '../services/leaveBalanceSummaryService.js';

const syncEmployeeLeaveBalance = async (employee, targetDate, creditCycle) => {
    const summary = await getEmployeeLeaveBalanceSummary(employee._id, targetDate);

    employee.casualLeaveBalance = summary.casual.remaining;
    employee.sickLeaveBalance = summary.sick.remaining;
    employee.earnedLeaveBalance = summary.earned.remaining;
    employee.lastCLCreditQuarter = creditCycle;
    employee.lastCLCreditCycle = creditCycle;
    await employee.save();
};

const syncActiveEmployeeLeaveBalances = async (targetDate, creditCycle) => {
    const employees = await Employee.find({
        status: 'APPROVED',
        isDeleted: { $ne: true },
        $or: [
            { lastCLCreditQuarter: { $ne: creditCycle } },
            { lastCLCreditCycle: { $ne: creditCycle } },
            { lastCLCreditQuarter: { $exists: false } },
            { lastCLCreditCycle: { $exists: false } }
        ]
    });

    let syncedCount = 0;
    for (const employee of employees) {
        await syncEmployeeLeaveBalance(employee, targetDate, creditCycle);
        syncedCount += 1;
    }

    return syncedCount;
};

/**
 * QUARTERLY CASUAL LEAVE CREDIT JOB
 * 
 * Annual Reset: Jan 10th
 * Quarterly Increments: Apr 1st, Jul 1st, Oct 1st
 */
export const setupLeaveCron = () => {
    // 1. Annual Reset: 10th of January at 00:00
    cron.schedule('0 0 10 1 *', async () => {
        logger.info(`[Cron] Starting Annual CL Reset Job (Jan 10th)...`);
        try {
            const currentYear = dayjs().year();
            const currentQuarterStr = `${currentYear}-Q1`;
            const syncedCount = await syncActiveEmployeeLeaveBalances(dayjs().toDate(), currentQuarterStr);
            logger.info(`[Cron] Successfully synced leave balances for ${syncedCount} employees.`);
        } catch (error) {
            logger.error('[Cron] Error during Annual CL Reset:', error);
        }
    });

    // 2. Quarterly Increments: 1st of April, July, October at 00:00
    cron.schedule('0 0 1 4,7,10 *', async () => {
        const now = dayjs();
        const month = now.month() + 1; // 1-12
        const year = now.year();
        let quarter = 1;
        if (month >= 4 && month <= 6) quarter = 2;
        else if (month >= 7 && month <= 9) quarter = 3;
        else if (month >= 10 && month <= 12) quarter = 4;
        
        const currentQuarterStr = `${year}-Q${quarter}`;
        
        logger.info(`[Cron] Starting Quarterly CL Credit Job for quarter ${currentQuarterStr}...`);
        try {
            const syncedCount = await syncActiveEmployeeLeaveBalances(now.toDate(), currentQuarterStr);
            logger.info(`[Cron] Successfully synced leave balances for ${syncedCount} employees.`);
        } catch (error) {
            logger.error('[Cron] Error during Quarterly CL Credit:', error);
        }
    });

    logger.info('[Cron] Quarterly CL Credit Jobs scheduled (Jan 10, Apr 1, Jul 1, Oct 1).');
};
