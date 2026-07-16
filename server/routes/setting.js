import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import { changePassword, uploadProfilePhoto, deleteProfilePhoto } from "../controllers/settingController.js";
import { photoUpload } from "../lib/fileUpload.js";

const router = express.Router();

router.put("/change-password", authMiddleware, changePassword);
router.post(
  "/upload-profile-photo",
  authMiddleware,
  (req, res, next) => {

    next();
  },
  photoUpload,
  uploadProfilePhoto
);
router.delete("/delete-profile-photo", authMiddleware, deleteProfilePhoto);

export default router;
