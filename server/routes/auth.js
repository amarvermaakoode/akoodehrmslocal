import express from "express";
import { login, verify, updateProfile, getAdmins, getAdminById, registerAdmin, updateAdmin, toggleAdminStatus } from "../controllers/authController.js";
import verifyUser from "../middleware/authMiddleware.js";
import { photoUpload } from "../lib/fileUpload.js";

const router = express.Router();

router.post("/login", login);
router.get("/verify", verifyUser, verify);
router.get("/admins", verifyUser, getAdmins);
router.get("/admins/:id", verifyUser, getAdminById);
router.post("/register", verifyUser, registerAdmin);
router.put("/admins/:id", verifyUser, updateAdmin);
router.patch("/admins/:id/status", verifyUser, toggleAdminStatus);
router.put("/update-profile", verifyUser, photoUpload, updateProfile);

export default router;


