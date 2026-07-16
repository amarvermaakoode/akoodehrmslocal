import logger from "../utils/logger.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1. Find user by email ONLY
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // 2. Check if account is active
    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: "Your account is deactivated. Please contact admin.",
      });
    }

    // LifeCycle Check: Block access if deactivated or deleted
    // Use dynamic import to avoid circular dependency if Employee model is used
    const Employee = (await import("../models/Employee.js")).default;
    const employee = await Employee.findOne({ userId: user._id });

    if (employee && (employee.isDeleted === true || employee.status === "TERMINATED")) {
      return res.status(403).json({
        success: false,
        message: "Your account has been terminated. Please contact admin.",
      });
    }

    if (employee && employee.status === "PENDING") {
      return res.status(403).json({
        success: false,
        message: "Your account is pending approval. Please contact admin.",
      });
    }

    if (employee && (employee.status === "REJECTED" || employee.status === "INACTIVE")) {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive. Please contact admin.",
      });
    }

    // 3. Compare password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    // 3️⃣ Generate token
    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_KEY,
      { expiresIn: "10d" }
    );

    // Check if user has reports (either as direct manager or reporting manager)
    let hasReports = false;
    if (["manager", "hr", "superadmin", "admin"].includes(user.role)) {
      hasReports = true;
    } else if (employee) {
      const reportsCount = await Employee.countDocuments({
        $or: [
          { reportingManagerId: employee._id },
          { managerId: user._id }
        ]
      });
      hasReports = employee.isReportingManager || reportsCount > 0;
    }

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        profileImage: user.profileImage,
        hasReports: hasReports,
        employeeId: employee ? employee._id : null,
      },
    });
  } catch (error) {
    logger.error("Error in login function:", error);
    return res.status(500).json({
      success: false,
      message: "Server error",
      error: error.message,
    });
  }
};


const verify = async (req, res) => {
  try {
    const user = req.user;
    const Employee = (await import("../models/Employee.js")).default;
    const employee = await Employee.findOne({ userId: user._id });

    let hasReports = false;
    if (["manager", "hr", "superadmin", "admin"].includes(user.role)) {
      hasReports = true;
    } else if (employee) {
      const reportsCount = await Employee.countDocuments({
        $or: [
          { reportingManagerId: employee._id },
          { managerId: user._id }
        ]
      });
      hasReports = employee.isReportingManager || reportsCount > 0;
    }

    return res.status(200).json({
      success: true,
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        profileImage: req.user.profileImage,
        hasReports: hasReports,
        employeeId: employee ? employee._id : null
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

const updateProfile = async (req, res) => {
  try {
    const { name } = req.body;
    const userId = req.user._id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (name) user.name = name;
    if (req.file) user.profileImage = req.file.filename;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        profileImage: user.profileImage
      }
    });
  } catch (error) {
    logger.error("Update Profile Error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

const getAdmins = async (req, res) => {
  try {
    const admins = await User.find({ role: "hr" }).select("-password");
    return res.status(200).json({
      success: true,
      message: "Admins fetched successfully",
      admins,
    });
  } catch (error) {
    logger.error("Get Admins Error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

const getAdminById = async (req, res) => {
  try {
    const { id } = req.params;
    const admin = await User.findById(id).select("-password");
    if (!admin) {
      return res.status(404).json({ success: false, message: "Admin not found" });
    }
    return res.status(200).json({
      success: true,
      message: "Admin fetched successfully",
      admin,
    });
  } catch (error) {
    logger.error("Get Admin By ID Error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

const registerAdmin = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ success: false, message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new User({
      name,
      email,
      password: hashedPassword,
      role: "hr",
      isActive: true,
    });

    await newUser.save();

    return res.status(201).json({
      success: true,
      message: "HR Admin registered successfully",
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
      },
    });
  } catch (error) {
    logger.error("Register Admin Error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

const updateAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, password } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: "Admin not found" });
    }

    if (name) user.name = name;
    if (email) user.email = email;
    if (password) {
      user.password = await bcrypt.hash(password, 10);
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Admin updated successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    logger.error("Update Admin Error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

const toggleAdminStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({ success: false, message: "Admin not found" });
    }

    user.isActive = !user.isActive;
    await user.save();

    return res.status(200).json({
      success: true,
      message: `Admin ${user.isActive ? "activated" : "deactivated"} successfully`,
      isActive: user.isActive,
    });
  } catch (error) {
    logger.error("Toggle Admin Status Error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

export { login, verify, updateProfile, getAdmins, getAdminById, registerAdmin, updateAdmin, toggleAdminStatus };





