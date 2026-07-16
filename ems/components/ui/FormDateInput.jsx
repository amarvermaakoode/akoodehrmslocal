"use client";
import { useState, useEffect } from "react";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";

import { FaCalendarAlt } from "react-icons/fa";

dayjs.extend(customParseFormat);

/**
 * A custom date input that enforces DD/MM/YYYY format via text entry,
 * with a hybrid calendar selection option.
 */
export default function FormDateInput({
  value,
  onChange,
  name,
  label,
  required = false,
  disabled = false,
  min,
  max,
  className = "",
  placeholder = "DD/MM/YYYY",
  unavailableDates = [], // [{date: 'YYYY-MM-DD', name: 'Holiday Name'}] or ['YYYY-MM-DD']
  weekOffDays = [] // ['SUNDAY', 'SATURDAY']
}) {
  const [displayValue, setDisplayValue] = useState("");
  const [error, setError] = useState("");

  // Sync internal display value when external value changes
  useEffect(() => {
    if (value) {
      const d = dayjs(value, "YYYY-MM-DD");
      if (d.isValid()) {
        setDisplayValue(d.format("DD/MM/YYYY"));
      } else {
        setDisplayValue("");
      }
    } else {
      setDisplayValue("");
    }
  }, [value]);

  const checkIsDisabled = (dateStr) => {
    if (!dateStr) return null;

    const dayName = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"][dayjs(dateStr).day()];
    if (weekOffDays.includes(dayName)) return "Week Off";

    const holidayMatch = unavailableDates.find(d => (typeof d === 'string' ? d : d.date) === dateStr);
    if (typeof holidayMatch === 'string') return "Already Applied";
    if (holidayMatch?.name) return `Holiday: ${holidayMatch.name}`;

    return null;
  };

  const handleTextChange = (e) => {
    let input = e.target.value;
    
    // Only allow numbers and slashes
    input = input.replace(/[^0-9/]/g, "");
    
    // Automatically add slashes
    if (input.length > displayValue.length) { // Only add when typing forward
        if (input.length === 2 || input.length === 5) {
            input += "/";
        }
    }
    
    // Limit to 10 characters
    if (input.length > 10) {
        input = input.substring(0, 10);
    }

    setDisplayValue(input);
    setError("");

    // If we have a full date, try to propagate it
    if (input.length === 10) {
      const parsed = dayjs(input, "DD/MM/YYYY", true);
      if (parsed.isValid()) {
        const formatted = parsed.format("YYYY-MM-DD");
        
        // Check min/max
        if (min && formatted < min) {
            setError(`Date cannot be before ${dayjs(min).format("DD/MM/YYYY")}`);
            return;
        }
        if (max && formatted > max) {
            setError(`Date cannot be after ${dayjs(max).format("DD/MM/YYYY")}`);
            return;
        }

        // Check if disabled
        const disableReason = checkIsDisabled(formatted);
        if (disableReason) {
            setError(disableReason);
            return;
        }

        onChange({
          target: {
            name,
            value: formatted
          }
        });
      } else {
        setError("Invalid date format");
      }
    } else if (input === "") {
        onChange({
            target: {
                name,
                value: ""
            }
        });
    }
  };

  const handleNativeChange = (e) => {
    const val = e.target.value; // YYYY-MM-DD
    if (val) {
        const disableReason = checkIsDisabled(val);
        if (disableReason) {
            setError(disableReason);
            // Optionally reset value to prevent invalid selection
            onChange({ target: { name, value: "" } });
            setDisplayValue("");
            return;
        }

        onChange({
            target: {
                name,
                value: val
            }
        });
        setDisplayValue(dayjs(val).format("DD/MM/YYYY"));
        setError("");
    }
  };

  const handleBlur = () => {
    if (displayValue && displayValue.length < 10) {
      setError("Please complete the date (DD/MM/YYYY)");
    } else if (displayValue === "" && required) {
        setError("This field is required");
    }
  };

  return (
    <div className={`space-y-1 ${className}`}>
      {label && (
        <label className="block text-sm font-medium text-gray-700">
          {label} {required && <span className="text-red-500 font-bold">*</span>}
        </label>
      )}
      <div className="relative group">
        <input
          type="text"
          value={displayValue}
          onChange={handleTextChange}
          onBlur={handleBlur}
          placeholder={placeholder}
          disabled={disabled}
          className={`block w-full border rounded-md pl-3 pr-10 py-2.5 text-gray-700 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all ${
            error ? "border-red-500 ring-red-100 placeholder:text-red-300" : "border-gray-300 hover:border-gray-400"
          } ${disabled ? "bg-gray-50 cursor-not-allowed" : "bg-white"}`}
        />
        
        {/* Calendar Icon — always visible, clickable area handled by the overlay input */}
        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center pointer-events-none">
            <FaCalendarAlt className={`text-base transition-colors ${disabled ? "text-gray-300" : error ? "text-red-400" : "text-gray-400 group-focus-within:text-primary group-hover:text-gray-500"}`} />
        </div>

        {/* Transparent date input layered over the icon to open the native picker on click */}
        <input
            type="date"
            name={`${name}_native`}
            value={value || ""}
            onChange={handleNativeChange}
            min={min}
            max={max}
            disabled={disabled}
            className="absolute right-0 top-0 h-full w-10 opacity-0 cursor-pointer disabled:cursor-not-allowed"
            title="Choose Date"
            tabIndex={-1}
            aria-hidden="true"
        />

        {error && (
            <p className="absolute -bottom-5 left-0 text-[10px] text-red-500 font-medium italic animate-in fade-in slide-in-from-top-1">
                {error}
            </p>
        )}
      </div>
    </div>
  );
}
