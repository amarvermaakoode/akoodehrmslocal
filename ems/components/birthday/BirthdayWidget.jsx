"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import axios from "@/utils/axios";
import UserAvatar from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";

// ── Brand palette ─────────────────────────────────────────────────────────────
const B = {
  deep:    "#2A2B41",
  primary: "#474972",
  hover:   "#4C4E81",
  mid:     "#595C9C",
  accent:  "#646CAC",
  soft:    "#7782B8",
  light:   "#919EC9",
};

const AUTO_SLIDE_MS = 4000;

// ── Gender-based wish message ─────────────────────────────────────────────────
function getBirthdayMessage(gender) {
  const g = (gender || "").toLowerCase();
  if (g === "female") {
    return "Wish her warmly and make her feel special by sharing your love, good wishes, and the beautiful experiences you've had with her.";
  }
  if (g === "male") {
    return "Wish him warmly and make him feel special by sharing your love, good wishes, and the beautiful experiences you've had with him.";
  }
  // Unknown / not set — neutral fallback
  return "Wish them warmly and make them feel special by sharing your love, good wishes, and the beautiful experiences you've had together.";
}

// ── Large watermark cake SVG (matches reference illustration) ─────────────────
function WatermarkCake({ size = 110 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden
    >
      {/* Plate / base */}
      <rect x="10" y="72" width="80" height="8" rx="4"
        stroke="white" strokeWidth="2.5" fill="none" />
      {/* Cake body */}
      <rect x="18" y="42" width="64" height="30" rx="5"
        stroke="white" strokeWidth="2.5" fill="none" />
      {/* Frosting wave on cake */}
      <path d="M18 50 Q26 44 34 50 Q42 56 50 50 Q58 44 66 50 Q74 56 82 50"
        stroke="white" strokeWidth="2" fill="none" />
      {/* Candle holders */}
      <rect x="32" y="28" width="6" height="14" rx="3"
        stroke="white" strokeWidth="2" fill="none" />
      <rect x="47" y="28" width="6" height="14" rx="3"
        stroke="white" strokeWidth="2" fill="none" />
      <rect x="62" y="28" width="6" height="14" rx="3"
        stroke="white" strokeWidth="2" fill="none" />
      {/* Flames */}
      <ellipse cx="35" cy="25" rx="3" ry="4.5"
        stroke="white" strokeWidth="1.8" fill="none" />
      <ellipse cx="50" cy="25" rx="3" ry="4.5"
        stroke="white" strokeWidth="1.8" fill="none" />
      <ellipse cx="65" cy="25" rx="3" ry="4.5"
        stroke="white" strokeWidth="1.8" fill="none" />
      {/* Decorative dots on cake side */}
      <circle cx="30" cy="58" r="2" stroke="white" strokeWidth="1.5" />
      <circle cx="40" cy="62" r="1.5" stroke="white" strokeWidth="1.5" />
      <circle cx="55" cy="57" r="2" stroke="white" strokeWidth="1.5" />
      <circle cx="68" cy="61" r="1.5" stroke="white" strokeWidth="1.5" />
    </svg>
  );
}

// ── Chevron SVGs ──────────────────────────────────────────────────────────────
function ChevronLeft() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none"
      stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}
function ChevronRight() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none"
      stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

// ── Star badge SVG ────────────────────────────────────────────────────────────
function StarBadge() {
  return (
    <svg width="8" height="8" viewBox="0 0 24 24" fill="white" aria-hidden>
      <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" />
    </svg>
  );
}

// ── Loading skeleton — matches the gradient card shape ────────────────────────
function BirthdayWidgetSkeleton() {
  return (
    <div
      className="relative overflow-hidden rounded-2xl animate-pulse"
      style={{
        background: `linear-gradient(135deg, ${B.hover} 0%, ${B.mid} 55%, ${B.accent} 100%)`,
        minHeight: "120px",
      }}
    >
      <div className="p-5 flex items-center gap-4">
        <div className="w-16 h-16 rounded-full shrink-0"
          style={{ background: "rgba(255,255,255,0.2)" }} />
        <div className="flex-1 space-y-2.5">
          <div className="h-3 w-24 rounded-full" style={{ background: "rgba(255,255,255,0.25)" }} />
          <div className="h-4 w-36 rounded-full" style={{ background: "rgba(255,255,255,0.3)" }} />
          <div className="h-3 w-28 rounded-full" style={{ background: "rgba(255,255,255,0.2)" }} />
          <div className="h-3 w-20 rounded-full" style={{ background: "rgba(255,255,255,0.15)" }} />
        </div>
      </div>
    </div>
  );
}

// ── Mini cake icon for header badge ──────────────────────────────────────────
function HeaderCakeIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
      stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8" />
      <path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1" />
      <path d="M2 21h20" />
      <path d="M7 8v3M12 8v3M17 8v3" />
      <path d="M7 4a1 1 0 0 1 1-1 1 1 0 0 1 1 1" />
      <path d="M12 4a1 1 0 0 1 1-1 1 1 0 0 1 1 1" />
    </svg>
  );
}

// ── Main widget ───────────────────────────────────────────────────────────────
export default function BirthdayWidget() {
  const { user } = useAuth();
  const [birthdays, setBirthdays]       = useState([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState(false);
  const [activeIndex, setActiveIndex]   = useState(0);
  const [isHovered, setIsHovered]       = useState(false);
  // The logged-in user's employee _id — used to detect self-birthday
  const [myEmployeeId, setMyEmployeeId] = useState(null);
  const timerRef = useRef(null);

  // ── Fetch birthdays + resolve logged-in employee's _id in parallel ──────────
  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const userId = user?._id || user?.id;
        const [bdayRes, profileRes] = await Promise.all([
          axios.get("/birthday/today"),
          userId
            ? axios.get(`/employee/user/${userId}`).catch(() => null)
            : Promise.resolve(null),
        ]);
        if (bdayRes.data.success) setBirthdays(bdayRes.data.birthdays || []);
        const empId = profileRes?.data?.employee?._id?.toString();
        if (empId) setMyEmployeeId(empId);
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user]);

  // ── Carousel ────────────────────────────────────────────────────────────────
  const next = useCallback(() => {
    setActiveIndex((i) => (i + 1) % birthdays.length);
  }, [birthdays.length]);

  const prev = useCallback(() => {
    setActiveIndex((i) => (i - 1 + birthdays.length) % birthdays.length);
  }, [birthdays.length]);

  const startTimer = useCallback(() => {
    if (birthdays.length <= 1) return;
    timerRef.current = setInterval(next, AUTO_SLIDE_MS);
  }, [birthdays.length, next]);

  const stopTimer = useCallback(() => clearInterval(timerRef.current), []);

  useEffect(() => {
    startTimer();
    return stopTimer;
  }, [startTimer, stopTimer]);

  if (loading) return <BirthdayWidgetSkeleton />;
  if (error || birthdays.length === 0) return null;

  const emp = birthdays[activeIndex];
  // True when the currently-displayed birthday card belongs to the logged-in employee
  const isSelf = myEmployeeId && emp._id?.toString() === myEmployeeId;

  return (
    <div
      className="relative overflow-hidden rounded-2xl transition-all duration-300 select-none"
      style={{
        /* Reference: rich gradient from left-deep to right-lighter purple-blue */
        background: `linear-gradient(125deg, ${B.hover} 0%, ${B.mid} 40%, ${B.accent} 75%, ${B.soft} 100%)`,
        boxShadow: isHovered
          ? `0 10px 36px rgba(42,43,65,0.45), 0 2px 8px rgba(42,43,65,0.25)`
          : `0 4px 20px rgba(42,43,65,0.30), 0 1px 4px rgba(42,43,65,0.15)`,
        minHeight: "120px",
      }}
      onMouseEnter={() => { setIsHovered(true);  stopTimer(); }}
      onMouseLeave={() => { setIsHovered(false); startTimer(); }}
    >

      {/* ── Decorative layer: abstract soft circles (reference BG) ─────────── */}

      {/* Large orb — top-left bleed */}
      <div aria-hidden style={{
        position: "absolute", top: -50, left: -50,
        width: 180, height: 180, borderRadius: "50%",
        background: "radial-gradient(circle, rgba(255,255,255,0.07) 0%, transparent 70%)",
        pointerEvents: "none",
      }} />

      {/* Medium orb — bottom-center */}
      <div aria-hidden style={{
        position: "absolute", bottom: -30, left: "35%",
        width: 140, height: 140, borderRadius: "50%",
        background: "radial-gradient(circle, rgba(255,255,255,0.05) 0%, transparent 70%)",
        pointerEvents: "none",
      }} />

      {/* Small orb — top-right area (behind cake) */}
      <div aria-hidden style={{
        position: "absolute", top: -20, right: 80,
        width: 100, height: 100, borderRadius: "50%",
        background: "radial-gradient(circle, rgba(255,255,255,0.06) 0%, transparent 70%)",
        pointerEvents: "none",
      }} />

      {/* Diagonal shimmer stripe */}
      <div aria-hidden style={{
        position: "absolute", inset: 0,
        background: "linear-gradient(110deg, transparent 30%, rgba(255,255,255,0.03) 50%, transparent 70%)",
        pointerEvents: "none",
      }} />

      {/* ── Large watermark cake — right side, exactly like reference ──────── */}
      <div
        aria-hidden
        style={{
          position: "absolute",
          right: -8,
          top: "50%",
          transform: "translateY(-50%)",
          opacity: 0.13,
          pointerEvents: "none",
          lineHeight: 0,
        }}
      >
        <WatermarkCake size={115} />
      </div>

      {/* ── Confetti dots — scattered decorative, small circles ─────────────── */}
      {[
        { top: "12%", left: "22%",  size: 4 },
        { top: "70%", left: "30%",  size: 3 },
        { top: "20%", left: "55%",  size: 3 },
        { top: "75%", left: "60%",  size: 4 },
        { top: "40%", left: "72%",  size: 3 },
        { top: "15%", left: "80%",  size: 3 },
        { top: "60%", left: "82%",  size: 4 },
      ].map((dot, i) => (
        <div
          key={i}
          aria-hidden
          style={{
            position: "absolute",
            top: dot.top,
            left: dot.left,
            width: dot.size,
            height: dot.size,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.18)",
            pointerEvents: "none",
          }}
        />
      ))}

      {/* ── Left nav arrow — vertically centered, outside content ──────────── */}
      {birthdays.length > 1 && (
        <button
          onClick={prev}
          aria-label="Previous birthday"
          className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 flex items-center justify-center
                     transition-all duration-150 active:scale-90"
          style={{
            width: 28,
            height: 28,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.18)",
            border: "1.5px solid rgba(255,255,255,0.30)",
            backdropFilter: "blur(4px)",
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.28)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.18)"; }}
        >
          <ChevronLeft />
        </button>
      )}

      {/* ── Right nav arrow ──────────────────────────────────────────────────── */}
      {birthdays.length > 1 && (
        <button
          onClick={next}
          aria-label="Next birthday"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 flex items-center justify-center
                     transition-all duration-150 active:scale-90"
          style={{
            width: 28,
            height: 28,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.18)",
            border: "1.5px solid rgba(255,255,255,0.30)",
            backdropFilter: "blur(4px)",
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.28)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.28)"; }}
          onMouseOut={(e)   => { e.currentTarget.style.background = "rgba(255,255,255,0.18)"; }}
        >
          <ChevronRight />
        </button>
      )}

      {/* ── Main content ─────────────────────────────────────────────────────── */}
      <div
        className="relative z-10 flex flex-col"
        style={{ padding: "14px 44px 12px 14px" }}  /* right padding clears the cake watermark + arrow */
      >

        {/* ── Header: icon badge + "TODAY'S BIRTHDAYS" + count ─────────────── */}
        <div className="flex items-center gap-2 mb-3">
          <div
            className="flex items-center justify-center shrink-0"
            style={{
              width: 26, height: 26, borderRadius: 7,
              background: "rgba(255,255,255,0.18)",
              border: "1px solid rgba(255,255,255,0.28)",
            }}
          >
            <HeaderCakeIcon />
          </div>

          <span
            style={{
              fontSize: "10.5px",
              fontWeight: 700,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "rgba(255,255,255,0.90)",
            }}
          >
            Today&apos;s Birthdays
          </span>

          {birthdays.length > 1 && (
            <span
              className="flex items-center justify-center text-[10px] font-bold rounded-full"
              style={{
                width: 18, height: 18,
                background: "rgba(255,255,255,0.25)",
                border: "1px solid rgba(255,255,255,0.35)",
                color: "#ffffff",
                flexShrink: 0,
              }}
            >
              {birthdays.length}
            </span>
          )}
        </div>

        {/* ── Person row — animated on slide ───────────────────────────────── */}
        <div
          key={`${emp._id ?? emp.employeeId}-${activeIndex}`}
          className="flex items-center gap-3.5"
          style={{ animation: "bdaySlide 0.30s ease-out" }}
        >
          {/* Avatar: white ring, soft shadow, star badge */}
          <div className="relative shrink-0">
            {/* White outer ring */}
            <div
              style={{
                padding: "2.5px",
                borderRadius: "50%",
                background: "rgba(255,255,255,0.90)",
                width: 64,
                height: 64,
                boxShadow: "0 4px 14px rgba(0,0,0,0.22)",
                flexShrink: 0,
              }}
            >
              <div className="w-full h-full rounded-full overflow-hidden"
                style={{ background: B.primary }}>
                <UserAvatar
                  image={emp.profileImage}
                  name={emp.name}
                  className="w-full h-full"
                  fallbackBg="bg-[#EDE7F6]"
                  fallbackText="text-[#474972]"
                />
              </div>
            </div>
            {/* Star badge — bottom-right */}
            <span
              aria-hidden
              style={{
                position: "absolute", bottom: 0, right: 0,
                width: 18, height: 18, borderRadius: "50%",
                background: `linear-gradient(135deg, ${B.mid}, ${B.soft})`,
                border: "2px solid white",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}
            >
              <StarBadge />
            </span>
          </div>

          {/* Text block */}
          <div className="flex-1 min-w-0">
            {/* Name — bold, pure white, largest */}
            <p
              className="font-bold leading-tight truncate"
              style={{ color: "#FFFFFF", fontSize: "15px", letterSpacing: "0.01em" }}
            >
              {emp.name}
            </p>

            {/* Designation — semi-bold, soft white */}
            <p
              className="leading-snug truncate mt-0.5"
              style={{ color: "rgba(255,255,255,0.82)", fontSize: "12.5px", fontWeight: 500 }}
            >
              {emp.designation}
            </p>

            {/* Department — muted lavender-white */}
            {emp.department && (
              <p
                className="leading-snug truncate"
                style={{ color: "rgba(255,255,255,0.60)", fontSize: "11.5px", fontWeight: 400 }}
              >
                {emp.department}
              </p>
            )}

            {/* Self-birthday: celebratory footer row */}
            {isSelf && (
              <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                <span
                  aria-hidden
                  style={{
                    display: "inline-block", width: 5, height: 5,
                    borderRadius: "50%", background: "rgba(255,255,255,0.70)",
                    flexShrink: 0,
                  }}
                />
                <span style={{ fontSize: "10.5px", fontWeight: 600, color: "rgba(255,255,255,0.80)", letterSpacing: "0.04em", whiteSpace: "nowrap" }}>
                  Celebrating Today
                </span>
                <span aria-hidden style={{ display: "inline-block", width: 1, height: 11, background: "rgba(255,255,255,0.30)", flexShrink: 0 }} />
                <span style={{ fontSize: "10.5px", fontWeight: 600, color: "rgba(255,255,255,0.88)", whiteSpace: "nowrap" }}>
                  Happy Birthday! 🎉
                </span>
              </div>
            )}

            {/* Other viewers: gender-based warm wish */}
            {!isSelf && (
              <p
                style={{
                  marginTop: "6px",
                  fontSize: "11px",
                  fontWeight: 400,
                  lineHeight: 1.55,
                  color: "rgba(255,255,255,0.72)",
                  display: "-webkit-box",
                  WebkitLineClamp: 3,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                }}
              >
                {getBirthdayMessage(emp.gender)}
              </p>
            )}
          </div>
        </div>

        {/* ── Pagination dots — centered, below content ─────────────────────── */}
        {birthdays.length > 1 && (
          <div className="flex items-center justify-center gap-1.5 mt-3">
            {birthdays.map((_, i) => (
              <button
                key={i}
                onClick={() => setActiveIndex(i)}
                aria-label={`Go to birthday ${i + 1}`}
                style={{
                  borderRadius: "9999px",
                  height: "5px",
                  width: i === activeIndex ? "20px" : "5px",
                  background: i === activeIndex
                    ? "rgba(255,255,255,0.95)"
                    : "rgba(255,255,255,0.30)",
                  border: "none",
                  padding: 0,
                  cursor: "pointer",
                  transition: "all 0.3s ease",
                  flexShrink: 0,
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* ── Keyframes ────────────────────────────────────────────────────────── */}
      <style>{`
        @keyframes bdaySlide {
          from { opacity: 0; transform: translateX(12px); }
          to   { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}
