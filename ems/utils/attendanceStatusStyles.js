/**
 * Attendance Status Style Utilities
 *
 * Simple style helpers for rendering attendance status in the UI.
 * STATUS tokens match what the backend API returns in the `status` field.
 */

export const STATUS = {
    PRESENT:        "PRESENT",
    LATE:           "LATE",
    WFH:            "WFH",
    APPROVED_LEAVE: "APPROVED_LEAVE",
    LEAVE:          "LEAVE",
    HALF_DAY:       "HALF_DAY",
    ABSENT:         "ABSENT",
    LOP:            "LOP",
    HOLIDAY:        "HOLIDAY",
    WEEKEND_OFF:    "WEEKEND_OFF",
    PENDING:        "PENDING",
    BEFORE_JOINING: "BEFORE_JOINING",
    AUTO_ADJUSTED:  "AUTO_ADJUSTED",
    UNKNOWN:        "UNKNOWN",
};

export function normalizeAttendanceStatus(raw) {
    if (!raw || raw === "--" || raw === "") return STATUS.PENDING;
    const s = String(raw).toUpperCase().trim();

    if (s === "PRESENT" || s === "ON TIME" || s === "ONTIME" || s === "ON_TIME") return STATUS.PRESENT;
    if (s === "LATE") return STATUS.LATE;
    if (s === "WFH") return STATUS.WFH;
    if (s === "APPROVED_LEAVE" || s === "APPROVED LEAVE") return STATUS.APPROVED_LEAVE;
    if (s === "LEAVE" || s === "ON LEAVE" || s === "ON_LEAVE") return STATUS.LEAVE;
    if (s === "HALF_DAY" || s === "HALF DAY" || s === "HALFDAY") return STATUS.HALF_DAY;
    if (s === "LOP" || s === "LOSS_OF_PAY" || s === "ABSENT (LOP)") return STATUS.LOP;
    if (s === "ABSENT") return STATUS.ABSENT;
    if (s === "HOLIDAY") return STATUS.HOLIDAY;
    if (s === "WEEKEND_OFF" || s === "WEEK_OFF" || s === "WEEK OFF") return STATUS.WEEKEND_OFF;
    if (s === "BEFORE_JOINING" || s === "BEFORE JOINING") return STATUS.BEFORE_JOINING;
    if (s === "AUTO_ADJUSTED" || s === "AUTO_ADJUSTED_LEAVE" || s === "AUTO LEAVE" || s.startsWith("LEAVE (AUTO")) return STATUS.AUTO_ADJUSTED;
    if (s === "PENDING" || s === "NOT_CHECKED_IN" || s === "UPCOMING" || s === "PROCESSING" || s === "FUTURE") return STATUS.PENDING;

    return STATUS.ABSENT;
}

export const BADGE_CLASSES = {
    [STATUS.PRESENT]:        "bg-emerald-50 text-emerald-700 border-emerald-200",
    [STATUS.LATE]:           "bg-amber-50 text-amber-700 border-amber-200",
    [STATUS.WFH]:            "bg-sky-50 text-sky-700 border-sky-200",
    [STATUS.APPROVED_LEAVE]: "bg-accent/10 text-secondary border-accent/25",
    [STATUS.LEAVE]:          "bg-accent/10 text-secondary border-accent/25",
    [STATUS.HALF_DAY]:       "bg-accent/15 text-primary border-accent/30",
    [STATUS.ABSENT]:         "bg-red-50 text-red-700 border-red-200",
    [STATUS.LOP]:            "bg-red-50 text-red-700 border-red-200",
    [STATUS.AUTO_ADJUSTED]:  "bg-red-50 text-red-700 border-red-200",
    [STATUS.HOLIDAY]:        "bg-purple-50 text-purple-700 border-purple-200",
    [STATUS.WEEKEND_OFF]:    "bg-slate-100 text-slate-700 border-slate-200",
    [STATUS.PENDING]:        "bg-gray-50 text-gray-400 border-gray-200",
    [STATUS.BEFORE_JOINING]: "bg-gray-50 text-gray-300 border-gray-100",
};

export const CALENDAR_CELL_CLASSES = {
    [STATUS.PRESENT]:        { bg: "bg-emerald-50 border-emerald-200", text: "text-emerald-700", dot: "bg-emerald-500" },
    [STATUS.LATE]:           { bg: "bg-amber-50 border-amber-300",     text: "text-amber-700",   dot: "bg-amber-500"  },
    [STATUS.WFH]:            { bg: "bg-sky-50 border-sky-200",         text: "text-sky-700",     dot: "bg-sky-500"    },
    [STATUS.APPROVED_LEAVE]: { bg: "bg-accent/10 border-accent/25",    text: "text-secondary",   dot: "bg-secondary"  },
    [STATUS.LEAVE]:          { bg: "bg-accent/10 border-accent/25",    text: "text-secondary",   dot: "bg-secondary"  },
    [STATUS.HALF_DAY]:       { bg: "bg-accent/15 border-accent/30",    text: "text-primary",     dot: "bg-accent"     },
    [STATUS.ABSENT]:         { bg: "bg-red-50 border-red-300",         text: "text-red-700",     dot: "bg-red-500"    },
    [STATUS.LOP]:            { bg: "bg-red-50 border-red-300",         text: "text-red-700",     dot: "bg-red-500"    },
    [STATUS.AUTO_ADJUSTED]:  { bg: "bg-red-50 border-red-300",         text: "text-red-700",     dot: "bg-red-500"    },
    [STATUS.HOLIDAY]:        { bg: "bg-purple-50 border-purple-200",   text: "text-purple-700",  dot: "bg-purple-500" },
    [STATUS.WEEKEND_OFF]:    { bg: "bg-slate-100 border-slate-200",    text: "text-slate-600",   dot: "bg-slate-400"  },
    [STATUS.PENDING]:        { bg: "bg-gray-50 border-gray-100",       text: "text-gray-300",    dot: ""              },
    [STATUS.BEFORE_JOINING]: { bg: "bg-gray-50 border-gray-100",       text: "text-gray-200",    dot: ""              },
};

export const STATUS_LABELS = {
    [STATUS.PRESENT]:        "Present",
    [STATUS.LATE]:           "Late",
    [STATUS.WFH]:            "WFH",
    [STATUS.APPROVED_LEAVE]: "On Leave",
    [STATUS.LEAVE]:          "On Leave",
    [STATUS.HALF_DAY]:       "Half Day",
    [STATUS.ABSENT]:         "Absent",
    [STATUS.LOP]:            "LOP (Unpaid)",
    [STATUS.AUTO_ADJUSTED]:  "Absent",
    [STATUS.HOLIDAY]:        "Holiday",
    [STATUS.WEEKEND_OFF]:    "Week Off",
    [STATUS.PENDING]:        "—",
    [STATUS.BEFORE_JOINING]: "",
};

export function getStatusBadgeClasses(rawStatus) {
    const token = normalizeAttendanceStatus(rawStatus);
    return BADGE_CLASSES[token] ?? BADGE_CLASSES[STATUS.ABSENT];
}

export function getStatusLabel(rawStatus) {
    const token = normalizeAttendanceStatus(rawStatus);
    if (token === STATUS.BEFORE_JOINING) return "";
    return STATUS_LABELS[token] ?? "Absent";
}

export function getCalendarCellStyle(rawStatus) {
    const token = normalizeAttendanceStatus(rawStatus);
    return CALENDAR_CELL_CLASSES[token] ?? CALENDAR_CELL_CLASSES[STATUS.ABSENT];
}

export function resolveRecordStatus(record) {
    if (!record) return null;
    return record.status || null;
}

export function debugAttendanceRecord() {}
