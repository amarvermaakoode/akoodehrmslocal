"use client";

import React, { useState, useEffect } from "react";
import { SERVER_BASE_URL } from "../../config/apiConfig";

/**
 * A highly robust, globally unified reusable Avatar component.
 * Prevents flexbox compression, vertical squishing, and WebKit compositor clipping offsets.
 */
const UserAvatar = ({ 
    image, 
    name, 
    className = "h-10 w-10", 
    ringClass = "",
    fallbackBg = "bg-[#EDE7F6]",
    fallbackText = "text-primary"
}) => {
    const [imgError, setImgError] = useState(false);
    
    // Reset error state if image changes
    useEffect(() => {
        setImgError(false);
    }, [image]);

    const getInitials = (name) => {
        if (!name) return "?";
        return name.trim().charAt(0).toUpperCase();
    };

    // Clean and sanitize the image URL path
    const getImageUrl = () => {
        if (!image) return null;
        
        let cleanPath = image;
        
        // Handle full URLs (starts with http/https)
        if (image.startsWith("http")) {
            try {
                const url = new URL(image);
                // If it points to localhost/127.0.0.1, extract path to avoid localhost dependency
                if (url.hostname.includes("localhost") || url.hostname.includes("127.0.0.1")) {
                    const uploadsIdx = url.pathname.indexOf("/uploads/");
                    if (uploadsIdx !== -1) {
                        cleanPath = url.pathname.slice(uploadsIdx + 1); // e.g. "uploads/filename.jpg"
                    } else {
                        cleanPath = url.pathname.split("/").pop();
                    }
                } else {
                    return image; // Keep remote third-party/production URLs
                }
            } catch (e) {
                cleanPath = image.split("/").pop();
            }
        }
        
        // Strip leading slashes to prevent double slashes
        const cleanPathStr = cleanPath.startsWith("/") ? cleanPath.slice(1) : cleanPath;
        
        // Make sure we don't double-prefix uploads/
        if (cleanPathStr.startsWith("uploads/")) {
            return `${SERVER_BASE_URL}/${cleanPathStr}`;
        }
        return `${SERVER_BASE_URL}/uploads/${cleanPathStr}`;
    };

    const imageUrl = getImageUrl();

    if (imageUrl && !imgError) {
        return (
            <div className={`relative shrink-0 ${className} ${ringClass}`}>
                <img
                    src={imageUrl}
                    alt={name || "User profile"}
                    onError={() => setImgError(true)}
                    className="w-full h-full block bg-gray-50"
                    style={{
                        borderRadius: "50%",
                        objectFit: "cover",
                        objectPosition: "center",
                    }}
                />
            </div>
        );
    }

    return (
        <div className={`relative shrink-0 ${className} ${ringClass}`}>
            <div 
                className={`w-full h-full flex items-center justify-center font-bold text-xs uppercase shadow-sm ${fallbackBg} ${fallbackText}`}
                style={{
                    borderRadius: "50%",
                }}
            >
                {getInitials(name)}
            </div>
        </div>
    );
};

export default UserAvatar;
