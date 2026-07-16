import logger from "../utils/logger.js";

import jwt from "jsonwebtoken";
import User from "../models/User.js";
const verifyUser = async (req, res, next) => {
  try {
    // Guard: fail fast if JWT_KEY is not configured
    if (!process.env.JWT_KEY) {
      logger.error("[Auth] FATAL: JWT_KEY environment variable is not set.");
      return res.status(500).json({
        success: false,
        message: "Server misconfiguration: JWT_KEY is not set.",
      });
    }

    const authHeader = req.headers.authorization;
    const token = authHeader?.split(" ")[1];

    if (!token) {

      return res.status(401).json({
        success: false,
        message: "Token not provided",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_KEY);

    // FIXED HERE
    const user = await User.findById(decoded.id).select("-password");

    if (!user) {

      return res.status(401).json({
        success: false,
        message: "User not found",
      });
    }

    req.user = user; // âœ... CRITICAL
    next();
  } catch (error) {
    logger.error("[Auth] Middleware Error:", error.message);
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

export default verifyUser;





