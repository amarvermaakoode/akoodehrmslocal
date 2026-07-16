import path from "path";
import { fileURLToPath } from "url";
import logger from "./utils/logger.js";

import dotenv from "dotenv";
dotenv.config();

import express from "express";
import compression from "compression";
import { createServer } from "http";
import { initSocket } from "./lib/socketService.js";
import cors from "cors";
import authRoutes from "./routes/auth.js";
import departmentRoutes from "./routes/department.js";
import employeeRoutes from "./routes/employee.js";
import salaryStructureRoutes from "./routes/salaryStructureRoutes.js";
import salaryRoutes from "./routes/salary.js";
import leaveRoutes from "./routes/leave.js";
import settingRoutes from "./routes/setting.js";
import dashboardRoutes from "./routes/dashboard.js";
import attendanceRoutes from "./routes/attendance.js";
import performanceRoutes from "./routes/performance.js";
import payrollRoutes from "./routes/payrollRoutes.js";
import payslipRoutes from "./routes/payslipRoutes.js";
import managerRoutes from "./routes/manager.js";
import holidayCalendarRoutes from "./routes/holidayCalendar.js";
import leavePolicyRoutes from "./routes/leavePolicy.js";
import idCardRoutes from "./routes/idCardRoutes.js";
import auditRoutes from "./audit/auditRoutes.js";
import workReportRoutes from "./routes/workReport.js";
import birthdayRoutes from "./routes/birthday.js";
import companyAssetRoutes from "./routes/companyAssets.js";
import connectToDatabase from "./db/db.js";
import { startAutoCheckOutJob, startELCreditJob, startAttendanceSyncJob, startPendingLeaveDetectionJob, startMonthEndFreezeJob } from "./services/cronService.js";
import { setupLeaveCron } from "./cron/leaveCron.js";
import { setupBirthdayCron } from "./cron/birthdayCron.js";
import { runDataCleanup } from "./maintenance/maintenanceService.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

connectToDatabase().then(() => {
    // Run maintenance tasks after DB connection only if enabled via environment flag (Goal 2)
    if (process.env.ENABLE_MAINTENANCE === "true") {
        runDataCleanup();
    } else {
        logger.info("[Maintenance] Startup cleanup is disabled (ENABLE_MAINTENANCE !== true).");
    }

    // Safe, non-blocking execution of audit log retention cleanup (Goal 8)
    import("./audit/auditService.js").then(({ runAuditLogRetentionCleanup }) => {
        setImmediate(() => {
            runAuditLogRetentionCleanup().catch(() => {});
        });
    }).catch(err => {
        logger.error("[AuditService] Failed to load audit cleanup on startup:", err);
    });
});

startAutoCheckOutJob();
startELCreditJob();
startAttendanceSyncJob();
startPendingLeaveDetectionJob();
startMonthEndFreezeJob();
setupLeaveCron();
setupBirthdayCron();

const app = express();
const server = createServer(app);

app.set("trust proxy", true);

// Gzip compress all responses (JSON APIs, static files). WebSocket upgrade
// requests are not affected — compression only applies to HTTP responses.
app.use(compression({
  level: 6,          // balance speed vs. ratio (default 6)
  threshold: 1024,   // skip compressing tiny responses < 1 KB
}));

app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true, limit: "5mb" }));

const allowedOrigins = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.split(",").map((origin) => origin.trim())
  : ["http://localhost:3000", "http://localhost:3001", "https://hrms.akoode.in"];

// Always ensure localhost is allowed for development
if (!allowedOrigins.includes("http://localhost:3000")) allowedOrigins.push("http://localhost:3000");
if (!allowedOrigins.includes("http://localhost:3001")) allowedOrigins.push("http://localhost:3001");

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// API-specific middleware to enforce UTF-8 encoding
app.use("/api", (req, res, next) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  next();
});

// Serve static files from the uploads directory.
// PDFs stay uncached (no-store) so payslips are never served stale.
// Images get a 5-minute cache with must-revalidate so the browser can
// avoid a round-trip while still fetching a fresh copy after profile updates.
app.use("/uploads", (req, res, next) => {
  const ext = path.extname(req.url.split("?")[0]).toLowerCase();
  if (ext === ".pdf") {
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
  } else if ([".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg"].includes(ext)) {
    // 5-minute cache — short enough to reflect profile photo changes quickly
    res.setHeader("Cache-Control", "public, max-age=300, must-revalidate");
  } else {
    res.setHeader("Cache-Control", "no-store");
  }
  next();
}, express.static(path.join(__dirname, "uploads")));

// Initialize Sockets
initSocket(server, allowedOrigins);


app.use("/api/auth", authRoutes);
app.use("/api/department", departmentRoutes);
app.use("/api/employee", employeeRoutes);
app.use("/api/salary", salaryRoutes);
app.use("/api/salary-structure", salaryStructureRoutes);
app.use("/api/leave", leaveRoutes);
app.use("/api/setting", settingRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/performance", performanceRoutes);
app.use("/api/payroll", payrollRoutes);
app.use("/api/payslip", payslipRoutes);
app.use("/api/manager", managerRoutes);
app.use("/api/holiday-calendar", holidayCalendarRoutes);
app.use("/api/leave-policy", leavePolicyRoutes);
app.use("/api/idcard", idCardRoutes);
app.use("/api/audit", auditRoutes);
app.use("/api/work-report", workReportRoutes);
app.use("/api/birthday", birthdayRoutes);
app.use("/api/assets", companyAssetRoutes);

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    logger.error(`[Server] Port ${PORT} is already in use. Kill the existing process and restart.`);
    logger.error(`[Server] Run: (Get-NetTCPConnection -LocalPort ${PORT}) | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }`);
    process.exit(1);
  } else {
    logger.error("[Server] Unexpected server error:", err);
    throw err;
  }
});

// Global error handler
app.use((err, req, res, next) => {
  if (err.code === "LIMIT_UNEXPECTED_FILE") {
    logger.error("[MULTER ERROR]", { error: err.message, field: err.field });
    return res.status(400).json({
      success: false,
      message: `Invalid file field: "${err.field}". Expected "photo" or "document".`,
    });
  }
  logger.error("[GLOBAL ERROR]", { error: err.message, stack: err.stack });
  res.status(500).json({ success: false, message: err.message || "Internal Server Error" });
});
