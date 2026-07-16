import logger from "../utils/logger.js";

import User from "../models/User.js";
import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const changePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: "Old password is incorrect" });
    }

    const samePassword = await bcrypt.compare(newPassword, user.password);
    if (samePassword) {
      return res.status(400).json({ success: false, message: "New password must be different from old password" });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    await user.save();

    return res.status(200).json({ success: true, message: "Password updated successfully" });
  } catch (error) {
    logger.error("Change Password Error:", error);
    return res.status(500).json({ success: false, message: "Server error while changing password" });
  }
};

/**
 * Upload / update profile photo for the logged-in user.
 * Works for ALL roles: employee, manager, hr, superadmin.
 * The new filename is stored in User.profileImage and returned so
 * the client can update its local state immediately.
 */
const uploadProfilePhoto = async (req, res) => {
  try {
    const uploadedFile = req.file;

    if (!uploadedFile) {
      return res.status(400).json({ success: false, message: "No image file uploaded" });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    // Construct full file URL for response, but store only the filename in DB to avoid localhost/host dependency
    const fileUrl = `${req.protocol}://${req.get("host")}/uploads/${uploadedFile.filename}`;

    user.profileImage = uploadedFile.filename;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Profile photo updated successfully",
      profileImage: fileUrl,
    });
  } catch (error) {
    logger.error("Upload Profile Photo Error:", error);
    return res.status(500).json({ success: false, message: "Server error while updating profile photo" });
  }
};

/**
 * Remove profile photo for the logged-in user.
 * Clears User.profileImage and deletes the physical file.
 */
const deleteProfilePhoto = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (user.profileImage) {
      try {
        // Extract filename from the URL
        const filename = user.profileImage.split("/").pop();
        const filePath = path.join(__dirname, "..", "uploads", filename);

        // Delete the file if it exists
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      } catch (err) {
        logger.error("File Deletion Error:", err);
        // Continue even if file deletion fails
      }
    }

    user.profileImage = "";
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Profile photo removed successfully",
    });
  } catch (error) {
    logger.error("Delete Profile Photo Error:", error);
    return res.status(500).json({ success: false, message: "Server error while removing profile photo" });
  }
};

export { changePassword, uploadProfilePhoto, deleteProfilePhoto };






