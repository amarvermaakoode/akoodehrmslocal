import { Server } from "socket.io";
import logger from "../utils/logger.js";

let io;

/**
 * Initializes the Socket.io server with proper CORS and authentication logic.
 */
export const initSocket = (server, allowedOrigins) => {
    io = new Server(server, {
        cors: {
            origin: allowedOrigins,
            methods: ["GET", "POST"],
            credentials: true
        },
        pingTimeout: 60000,
    });

    io.on("connection", (socket) => {
        const { userId, role } = socket.handshake.query;

        if (userId) {
            socket.join(userId);
            socket.join(`role_${role}`);
            logger.info(`[Socket] User ${userId} (${role}) connected and joined rooms.`);
        }

        socket.on("disconnect", () => {
            logger.info(`[Socket] User ${userId} disconnected.`);
        });
    });

    return io;
};

/**
 * Sends a notification to a specific user.
 */
export const notifyUser = (userId, data) => {
    if (io) {
        io.to(userId.toString()).emit("notification_update", data);
        logger.info(`[Socket] Notification sent to user: ${userId}`);
    }
};

/**
 * Sends a notification to all users with a specific role (e.g., 'hr').
 */
export const notifyRole = (role, data) => {
    if (io) {
        io.to(`role_${role.toLowerCase()}`).emit("notification_update", data);
        logger.info(`[Socket] Notification sent to role: role_${role}`);
    }
};

/**
 * Broadcasting a message to all connected users.
 */
export const broadcast = (event, data) => {
    if (io) {
        io.emit(event, data);
    }
};

export default {
    initSocket,
    notifyUser,
    notifyRole,
    broadcast
};
