"use client";
import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { HiDotsVertical } from "react-icons/hi";

/**
 * Enhanced Table Action Menu component.
 * Uses Portals to escape overflow containers and includes smart positioning.
 */
const TableActionMenu = ({ items = [], buttonClassName = "" }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0, openUpward: false });
    const menuRef = useRef(null);
    const buttonRef = useRef(null);

    const visibleItems = items.filter(item => item.show !== false);

    // Re-calculate position whenever it opens
    const updatePosition = () => {
        if (buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect();
            const ITEM_HEIGHT = 40; // Approx height per item
            const PADDING = 16;
            const estimatedHeight = (visibleItems.length * ITEM_HEIGHT) + PADDING;
            const spaceBelow = window.innerHeight - rect.bottom;
            const shouldOpenUpward = spaceBelow < estimatedHeight && rect.top > estimatedHeight;

            setDropdownPos({
                top: shouldOpenUpward 
                    ? rect.top + window.scrollY - 8 
                    : rect.bottom + window.scrollY + 8,
                left: rect.right + window.scrollX - 192, // align right edge to button
                openUpward: shouldOpenUpward
            });
        }
    };

    useEffect(() => {
        if (isOpen) {
            updatePosition();
            const handleEvents = () => setIsOpen(false);
            
            // Close on scroll, resize or click outside
            window.addEventListener("scroll", handleEvents, true);
            window.addEventListener("resize", handleEvents);
            document.addEventListener("mousedown", handleOutsideClick);

            return () => {
                window.removeEventListener("scroll", handleEvents, true);
                window.removeEventListener("resize", handleEvents);
                document.removeEventListener("mousedown", handleOutsideClick);
            };
        }
    }, [isOpen]);

    const handleOutsideClick = (event) => {
        if (buttonRef.current && buttonRef.current.contains(event.target)) return;
        setIsOpen(false);
    };

    const handleAction = (onClick, disabled) => {
        if (disabled) return;
        onClick();
        setIsOpen(false);
    };

    return (
        <>
            <button
                ref={buttonRef}
                onClick={() => setIsOpen(!isOpen)}
                className={`flex items-center justify-center w-8 h-8 rounded-full hover:bg-gray-100 transition-colors focus:outline-none focus:ring-2 focus:ring-purple-500/50 ${buttonClassName}`}
                aria-haspopup="true"
                aria-expanded={isOpen}
            >
                <HiDotsVertical className="w-5 h-5 text-gray-500" />
            </button>

            {isOpen && typeof document !== "undefined" && createPortal(
                <div
                    style={{
                        position: "absolute",
                        top: dropdownPos.top,
                        left: dropdownPos.left,
                        zIndex: 9999,
                        transform: dropdownPos.openUpward ? "translateY(-100%)" : "none"
                    }}
                    className="w-48 rounded-lg shadow-xl bg-white ring-1 ring-black ring-opacity-5 animate-in fade-in zoom-in duration-100 origin-top-right employee-viewdetail"
                    onMouseDown={(e) => e.stopPropagation()}
                >
                    <div className="py-1 flex flex-col" role="menu">
                        {visibleItems.map((item, index) => (
                            <React.Fragment key={index}>
                                {item.divider}
                                <button
                                    onClick={() => handleAction(item.onClick, item.disabled)}
                                    disabled={item.disabled}
                                    className={`flex items-center gap-2 px-4 py-2.5 text-sm text-left transition-colors whitespace-nowrap
                                        ${item.disabled 
                                            ? "text-gray-400 cursor-not-allowed" 
                                            : "text-gray-700 hover:bg-gray-50 hover:text-purple-700"}
                                        ${item.className || ""}`}
                                    role="menuitem"
                                >
                                    <span className="flex-shrink-0 text-base">{item.icon}</span>
                                    <span className="font-medium">{item.label}</span>
                                </button>
                            </React.Fragment>
                        ))}
                    </div>
                </div>,
                document.body
            )}
        </>
    );
};

export default TableActionMenu;
