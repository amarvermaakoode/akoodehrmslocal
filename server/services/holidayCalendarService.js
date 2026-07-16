import * as XLSX from "xlsx";
import fs from "fs";
import HolidayCalendar from "../models/HolidayCalendar.js";

/**
 * Parse an Excel (.xlsx) file and return rows as JSON.
 * Expected columns: Date, Holiday Name, Type
 */
export const parseExcelFile = (filePath) => {
    const fileBuffer = fs.readFileSync(filePath);
    const workbook = XLSX.read(fileBuffer, { type: "buffer" });

    // Read the first sheet
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];

    // Convert to JSON â€" header row becomes keys
    // cellDates: true tells xlsx to convert date cells to JS Date objects
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: "", raw: false });

    return rows;
};

/**
 * Validate rows and insert holidays into the database.
 * Skips rows with missing required fields and duplicate dates.
 *
 * @param {Array} rows - Parsed Excel rows
 * @param {String} userId - ID of the user performing the upload
 * @returns {{ inserted: number, skipped: number, errors: string[] }}
 */
export const validateAndInsertHolidays = async (rows, userId) => {
    let inserted = 0;
    let skipped = 0;
    const errors = [];

    const validTypes = ["NATIONAL", "COMPANY", "OPTIONAL"];

    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const rowNum = i + 2; // +2 because row 1 is header, data starts at row 2

        // Extract fields â€" support multiple column name formats
        const rawDate = row["Date"] || row["date"] || row["DATE"];
        const name = (row["Holiday Name"] || row["holiday name"] || row["Name"] || row["name"] || "").trim();
        const rawType = (row["Type"] || row["type"] || row["TYPE"] || "NATIONAL").trim().toUpperCase();

        // Validate required fields
        if (!rawDate) {
            errors.push(`Row ${rowNum}: Missing date`);
            skipped++;
            continue;
        }

        if (!name) {
            errors.push(`Row ${rowNum}: Missing holiday name`);
            skipped++;
            continue;
        }

        // Parse date â€" handle multiple formats
        let parsedDate;
        if (typeof rawDate === "number") {
            // Excel serial date number â†' convert using epoch math
            // Excel epoch starts at 1899-12-30, each integer = 1 day
            const excelEpoch = new Date(Date.UTC(1899, 11, 30));
            parsedDate = new Date(excelEpoch.getTime() + rawDate * 86400000);
        } else {
            parsedDate = new Date(rawDate);
        }

        if (isNaN(parsedDate.getTime())) {
            errors.push(`Row ${rowNum}: Invalid date "${rawDate}"`);
            skipped++;
            continue;
        }

        // Normalize date to start of day UTC to avoid timezone issues
        parsedDate = new Date(Date.UTC(
            parsedDate.getFullYear(),
            parsedDate.getMonth(),
            parsedDate.getDate()
        ));

        // Validate type
        const type = validTypes.includes(rawType) ? rawType : "NATIONAL";

        // Try to insert, skip if duplicate
        try {
            await HolidayCalendar.create({
                date: parsedDate,
                name,
                type,
                createdBy: userId,
            });
            inserted++;
        } catch (err) {
            if (err.code === 11000) {
                // Duplicate key error (date already exists)
                skipped++;
            } else {
                errors.push(`Row ${rowNum}: ${err.message}`);
                skipped++;
            }
        }
    }

    return { inserted, skipped, errors };
};


