import logger from "../utils/logger.js";

import mongoose from "mongoose";
const connectToDatabase = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URL, {
      serverSelectionTimeoutMS: 10000, 
      connectTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });
    logger.info("INFO: Connected to MongoDB database");
  } catch (error) {
    logger.error("FATAL: Database connection error:", { detail: error.message });
    process.exit(1); 
  }
};

export default connectToDatabase;