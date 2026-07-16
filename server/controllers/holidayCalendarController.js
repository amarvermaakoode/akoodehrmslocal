import logger from "../utils/logger.js";

import HolidayCalendar from "../models/HolidayCalendar.js";
import {
    parseExcelFile,
    validateAndInsertHolidays,
} from "../services/holidayCalendarService.js";
import fs from "fs";
/**
 * Upload holiday calendar via Excel file
 * POST /api/holiday-calendar/upload
 */
export const uploadHolidayCalendar = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "No file uploaded. Please upload an .xlsx file.",
            });
        }

        const filePath = req.file.path;

        // Validate file extension
        if (!req.file.originalname.endsWith(".xlsx")) {
            // Clean up uploaded file
            fs.unlinkSync(filePath);
            return res.status(400).json({
                success: false,
                message: "Invalid file format. Only .xlsx files are accepted.",
            });
        }

        // Parse Excel file
        const rows = parseExcelFile(filePath);

        if (!rows || rows.length === 0) {
            fs.unlinkSync(filePath);
            return res.status(400).json({
                success: false,
                message: "The uploaded file is empty or has no valid data rows.",
            });
        }

        // Validate and insert holidays
        const result = await validateAndInsertHolidays(rows, req.user._id);

        // Clean up uploaded file after processing
        fs.unlinkSync(filePath);

        return res.status(200).json({
            success: true,
            inserted: result.inserted,
            skipped: result.skipped,
            errors: result.errors,
            message: `Holiday calendar uploaded successfully. ${result.inserted} inserted, ${result.skipped} skipped.`,
        });
    } catch (error) {
        logger.error("Upload Holiday Calendar Error:", error);

        // Clean up file if it exists
        if (req.file?.path && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }

        return res.status(500).json({
            success: false,
            message: error.message || "Failed to upload holiday calendar.",
        });
    }
};

/**
 * Manually add a single holiday
 * POST /api/holiday-calendar/add
 */
export const addHoliday = async (req, res) => {
    try {
        const { date, name, type } = req.body;

        if (!date || !name) {
            return res.status(400).json({
                success: false,
                message: "Date and Holiday Name are required.",
            });
        }

        const validTypes = ["NATIONAL", "COMPANY", "OPTIONAL"];
        const holidayType = validTypes.includes(type?.toUpperCase())
            ? type.toUpperCase()
            : "NATIONAL";

        // Normalize date to UTC start of day
        const parsedDate = new Date(date);
        if (isNaN(parsedDate.getTime())) {
            return res.status(400).json({
                success: false,
                message: "Invalid date format.",
            });
        }

        const normalizedDate = new Date(
            Date.UTC(
                parsedDate.getFullYear(),
                parsedDate.getMonth(),
                parsedDate.getDate()
            )
        );

        // Check for duplicate
        const existing = await HolidayCalendar.findOne({ date: normalizedDate });
        if (existing) {
            return res.status(409).json({
                success: false,
                message: `A holiday already exists on this date: "${existing.name}"`,
            });
        }

        const holiday = await HolidayCalendar.create({
            date: normalizedDate,
            name: name.trim(),
            type: holidayType,
            createdBy: req.user._id,
        });

        return res.status(201).json({
            success: true,
            message: "Holiday added successfully.",
            holiday,
        });
    } catch (error) {
        logger.error("Add Holiday Error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to add holiday.",
        });
    }
};

/**
 * Get all holidays for a given year
 * GET /api/holiday-calendar/year/:year
 */
export const getHolidaysByYear = async (req, res) => {
    try {
        const { year } = req.params;
        const yearNum = parseInt(year, 10);

        if (isNaN(yearNum) || yearNum < 2000 || yearNum > 2100) {
            return res.status(400).json({
                success: false,
                message: "Invalid year. Please provide a year between 2000 and 2100.",
            });
        }

        const startDate = new Date(Date.UTC(yearNum, 0, 1)); // Jan 1
        const endDate = new Date(Date.UTC(yearNum, 11, 31, 23, 59, 59)); // Dec 31

        const holidays = await HolidayCalendar.find({
            date: { $gte: startDate, $lte: endDate },
        })
            .sort({ date: 1 })
            .select("date name type createdAt");

        return res.status(200).json({
            success: true,
            holidays,
        });
    } catch (error) {
        logger.error("Get Holidays Error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch holidays.",
        });
    }
};

/**
 * Delete a single holiday by ID
 * DELETE /api/holiday-calendar/:id
 */
export const deleteHoliday = async (req, res) => {
    try {
        const { id } = req.params;

        const holiday = await HolidayCalendar.findByIdAndDelete(id);

        if (!holiday) {
            return res.status(404).json({
                success: false,
                message: "Holiday not found.",
            });
        }

        return res.status(200).json({
            success: true,
            message: `Holiday "${holiday.name}" deleted successfully.`,
        });
    } catch (error) {
        logger.error("Delete Holiday Error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to delete holiday.",
        });
    }
};





