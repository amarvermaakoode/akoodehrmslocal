import logger from "../utils/logger.js";

import User from "../models/User.js";
import bcrypt from "bcryptjs";
import connectToDatabase from "../db/db.js";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
// Load environment variables from .env file
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const createSuperAdmin = async () => {
    try {
        await connectToDatabase();

        // DEFAULT CREDENTIALS - YOU CAN CHANGE THESE
        const adminEmail = "superadmin@example.com";
        const adminPassword = "superadmin123";
        const adminName = "Ultimate Admin";

        // Check if user already exists
        const existingUser = await User.findOne({ email: adminEmail });
        if (existingUser) {

            process.exit(0);
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(adminPassword, 10);

        // Create user
        const superAdmin = new User({
            name: adminName,
            email: adminEmail,
            password: hashedPassword,
            role: "superadmin",
            employeeId: "SA001" // Unique ID for superadmin
        });

        await superAdmin.save();




        process.exit(0);
    } catch (error) {
        logger.error("âŒ Error creating Super Admin:", error.message);
        process.exit(1);
    }
};

createSuperAdmin();





