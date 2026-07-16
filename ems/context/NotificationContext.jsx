"use client";
import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import axios from "@/utils/axios";
import { useAuth } from "./AuthContext";
import { useSocket } from "./SocketContext";
import { toast } from "react-toastify";
import logger from "@/utils/logger";

const NotificationContext = createContext(null);

export const NotificationProvider = ({ children }) => {
    const { user } = useAuth();
    const socket = useSocket();
    const [notificationCount, setNotificationCount] = useState(0);
    const [refreshTrigger, setRefreshTrigger] = useState(0);

    const fetchNotificationCount = useCallback(async () => {
        try {
            if (!user) return;
            const token = localStorage.getItem("token");
            const response = await axios.get("/leave/notification-count", {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (response.data.success) {
                setNotificationCount(response.data.count);
            }
        } catch (error) {
            if (error?.message !== "Network Error") {
                logger.error("Error fetching notification count:", error.message || error);
            }
        }
    }, [user]);

    useEffect(() => {
        if (user) {
            fetchNotificationCount();
        } else {
            setNotificationCount(0);
        }
    }, [user, fetchNotificationCount]);

    useEffect(() => {
        if (socket && user) {
            const handleNotification = (data) => {
                // Increment refreshTrigger to notify other components to refetch lists/stats
                setRefreshTrigger((prev) => prev + 1);
                
                // Refetch count
                fetchNotificationCount();

                // Suppress toast notifications for the actor who initiated the change, but still update badge counts
                const isActor = data && data.actorId && (data.actorId === user?._id || data.actorId === user?.id);
                if (data && data.message && !isActor) {
                    toast.info(data.message, {
                        position: "top-right",
                        autoClose: 5000,
                        hideProgressBar: false,
                        closeOnClick: true,
                        pauseOnHover: true,
                        draggable: true,
                    });
                }
            };

            socket.on("notification_update", handleNotification);

            return () => {
                socket.off("notification_update", handleNotification);
            };
        }
    }, [socket, user, fetchNotificationCount]);

    return (
        <NotificationContext.Provider value={{ notificationCount, refreshTrigger, fetchNotificationCount }}>
            {children}
        </NotificationContext.Provider>
    );
};

export const useNotification = () => {
    const context = useContext(NotificationContext);
    if (!context) {
        throw new Error("useNotification must be used within a NotificationProvider");
    }
    return context;
};
