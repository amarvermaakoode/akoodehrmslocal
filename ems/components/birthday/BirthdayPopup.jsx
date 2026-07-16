"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import axios from "@/utils/axios";
import UserAvatar from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";

// ── Brand palette ────────────────────────────────────────────────────────────
const B = {
  deep:    "#2A2B41",
  primary: "#474972",
  hover:   "#4C4E81",
  mid:     "#595C9C",
  accent:  "#646CAC",
  soft:    "#7782B8",
  light:   "#919EC9",
};

// Text roles on the dark popup card
// All values are absolute hex — no transparency tricks that lose legibility
const PT = {
  eyebrow:  "#B8C0DC",   // "PeopleSphere HRMS" label — soft but readable
  heading:  "#FFFFFF",   // "Happy Birthday!" — pure white
  name:     "#FFFFFF",   // employee name — pure white
  desig:    "#D0D6EE",   // designation — near-white lavender
  dept:     "#A8B2D0",   // department — light slate lavender, clear on dark
  message:  "#C4CCDF",   // body message — slightly dimmer but fully readable
  btn:      "#FFFFFF",   // button text
};

// ── Confetti (brand purples + indigo/sky accents) ─────────────────────────────
const CONFETTI_COLORS = [
  B.light, B.soft, B.accent, B.mid,
  "#A5B4FC", "#C4B5FD", "#818CF8", "#6366F1",
  "#93C5FD", "#BAE6FD",
];
const PARTICLE_COUNT = 68;

function randomBetween(a, b) { return a + Math.random() * (b - a); }

function createParticles() {
  return Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
    id: i,
    x:        randomBetween(5, 95),
    delay:    randomBetween(0, 1.4),
    duration: randomBetween(2.8, 4.2),
    size:     randomBetween(5, 11),
    color:    CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    rotation: randomBetween(0, 360),
    driftX:   randomBetween(-50, 50),
    shape:    i % 3 === 0 ? "circle" : i % 3 === 1 ? "square" : "ribbon",
  }));
}

function ConfettiCanvas({ running }) {
  const particles = useRef(createParticles()).current;
  if (!running) return null;
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-2xl" aria-hidden>
      {particles.map((p) => (
        <span
          key={p.id}
          style={{
            position: "absolute",
            left: `${p.x}%`,
            top: "-10px",
            width:  p.shape === "ribbon" ? `${p.size * 0.35}px` : `${p.size}px`,
            height: p.shape === "ribbon" ? `${p.size * 2.8}px`  : `${p.size}px`,
            background: p.color,
            borderRadius: p.shape === "circle" ? "50%" : p.shape === "square" ? "2px" : "1px",
            opacity: 0,
            animation: `bdayConfettiFall ${p.duration}s ease-in ${p.delay}s forwards`,
            transform: `rotate(${p.rotation}deg)`,
            "--drift-x": `${p.driftX}px`,
          }}
        />
      ))}
      <style>{`
        @keyframes bdayConfettiFall {
          0%   { opacity: 0.9; transform: translateY(0)     translateX(0)               rotate(0deg);   }
          100% { opacity: 0;   transform: translateY(310px) translateX(var(--drift-x))  rotate(520deg); }
        }
      `}</style>
    </div>
  );
}

// ── SVG helpers ───────────────────────────────────────────────────────────────
function CakeSVG({ size = 38 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8" />
      <path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1" />
      <path d="M2 21h20" />
      <path d="M7 8v3M12 8v3M17 8v3" />
      <path d="M7 4a1 1 0 0 1 1-1 1 1 0 0 1 1 1 1 1 0 0 1 1-1 1 1 0 0 1 1 1" />
      <path d="M12 4a1 1 0 0 1 1-1 1 1 0 0 1 1 1 1 1 0 0 1 1-1 1 1 0 0 1 1 1" />
    </svg>
  );
}

function StarSVG({ size = 11 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#fff" aria-hidden>
      <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" />
    </svg>
  );
}

// ── Storage key ───────────────────────────────────────────────────────────────
const STORAGE_KEY = "birthday_popup_seen_";

export default function BirthdayPopup() {
  const { user } = useAuth();
  const [show, setShow]             = useState(false);
  const [birthdayEmp, setBirthdayEmp] = useState(null);
  const [confetti, setConfetti]     = useState(false);

  const todayKey = () => {
    const d = new Date();
    return `${STORAGE_KEY}${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  };

  const checkAndShow = useCallback(async () => {
    if (!user) return;

    // sessionStorage is cleared on tab close / after logout+redirect, so each
    // fresh login session gets a clean check. This allows the popup to reappear
    // after logout+login on the same birthday date, while still preventing it
    // from firing repeatedly during the same active session (e.g. page refresh).
    const key = todayKey();
    if (typeof window !== "undefined" && sessionStorage.getItem(key)) return;

    try {
      const [birthdayRes, profileRes] = await Promise.all([
        axios.get("/birthday/today"),
        axios.get(`/employee/user/${user._id || user.id}`).catch(() => null),
      ]);

      if (!birthdayRes.data.success || !profileRes?.data?.success) return;

      const empId = profileRes.data.employee?._id?.toString();
      if (!empId) return;

      const myBirthday = birthdayRes.data.birthdays.find(
        (b) => b._id?.toString() === empId
      );
      if (!myBirthday) return;

      setBirthdayEmp(myBirthday);
      setShow(true);
      setConfetti(true);
      if (typeof window !== "undefined") sessionStorage.setItem(key, "1");
      setTimeout(() => setConfetti(false), 4800);
    } catch {
      // Non-critical — silent
    }
  }, [user]);

  useEffect(() => {
    const t = setTimeout(checkAndShow, 1200);
    return () => clearTimeout(t);
  }, [checkAndShow]);

  const close = () => setShow(false);

  if (!show || !birthdayEmp) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      style={{ background: "rgba(14,15,26,0.75)", backdropFilter: "blur(6px)" }}
      onClick={(e) => e.target === e.currentTarget && close()}
      aria-modal
      role="dialog"
      aria-labelledby="bday-popup-title"
    >
      <div
        className="relative w-full max-w-sm overflow-hidden"
        style={{
          borderRadius: "20px",
          // Lighter range: #474972 → #595C9C so content reads against #2A2B41 bg
          background: `linear-gradient(158deg, ${B.primary} 0%, ${B.mid} 55%, ${B.hover} 100%)`,
          border: `1px solid ${B.light}30`,
          boxShadow: `0 24px 60px rgba(42,43,65,0.7), 0 0 0 1px ${B.light}18`,
          animation: "bdayPopIn 0.42s cubic-bezier(0.34,1.56,0.64,1)",
        }}
      >
        <ConfettiCanvas running={confetti} />

        {/* Decorative orb — top right */}
        <div aria-hidden style={{
          position: "absolute", top: -48, right: -48,
          width: 170, height: 170, borderRadius: "50%",
          background: `radial-gradient(circle, ${B.accent}30 0%, transparent 68%)`,
          pointerEvents: "none",
        }} />

        {/* Decorative orb — bottom left */}
        <div aria-hidden style={{
          position: "absolute", bottom: -36, left: -36,
          width: 130, height: 130, borderRadius: "50%",
          background: `radial-gradient(circle, ${B.soft}25 0%, transparent 68%)`,
          pointerEvents: "none",
        }} />

        {/* Close button */}
        <button
          onClick={close}
          aria-label="Close birthday popup"
          className="absolute top-3.5 right-3.5 z-20 flex items-center justify-center w-8 h-8 rounded-full transition-all duration-150 active:scale-90"
          style={{ background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.2)", color: "#fff" }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.22)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.12)"; }}
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* Content */}
        <div className="relative z-10 flex flex-col items-center text-center px-6 pt-8 pb-6">

          {/* Cake icon — floating */}
          <div
            className="mb-3 flex items-center justify-center"
            style={{ animation: "bdayFloat 2.2s ease-in-out infinite alternate" }}
          >
            <div
              className="flex items-center justify-center rounded-2xl"
              style={{
                width: 62,
                height: 62,
                background: `linear-gradient(135deg, ${B.accent}, ${B.soft})`,
                boxShadow: `0 8px 24px ${B.mid}60`,
              }}
            >
              <CakeSVG size={33} />
            </div>
          </div>

          {/* Dot row separator */}
          <div className="flex gap-2.5 mb-5" aria-hidden>
            {[B.light, B.soft, B.accent, B.soft, B.light].map((c, i) => (
              <span
                key={i}
                style={{
                  display: "inline-block",
                  width:  i === 2 ? 8 : 5,
                  height: i === 2 ? 8 : 5,
                  borderRadius: "50%",
                  background: c,
                  opacity: i === 2 ? 1 : 0.6,
                  animation: `bdayPulse ${1.2 + i * 0.15}s ease-in-out infinite alternate`,
                }}
              />
            ))}
          </div>

          {/* Avatar */}
          <div className="relative mb-4">
            <div style={{
              padding: "2.5px",
              borderRadius: "50%",
              background: `linear-gradient(135deg, ${B.soft}, ${B.light})`,
              width: 84,
              height: 84,
            }}>
              <div className="w-full h-full rounded-full overflow-hidden" style={{ background: B.hover }}>
                <UserAvatar
                  image={birthdayEmp.profileImage}
                  name={birthdayEmp.name}
                  className="w-full h-full"
                />
              </div>
            </div>
            <div style={{
              position: "absolute", bottom: -2, right: -2,
              width: 24, height: 24, borderRadius: "50%",
              background: `linear-gradient(135deg, ${B.accent}, ${B.soft})`,
              border: `2px solid ${B.primary}`,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <StarSVG size={11} />
            </div>
          </div>

          {/* Eyebrow + heading */}
          <div className="mb-2" style={{ animation: "bdaySlideUp 0.45s ease-out 0.15s both" }}>
            <p style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.18em",
              textTransform: "uppercase", color: PT.eyebrow, marginBottom: "4px" }}>
              PeopleSphere HRMS
            </p>
            <h2
              id="bday-popup-title"
              style={{ fontSize: "22px", fontWeight: 900, color: PT.heading,
                letterSpacing: "-0.01em", lineHeight: 1.2, margin: 0 }}
            >
              Happy Birthday!
            </h2>
          </div>

          {/* Name + designation + department */}
          <div className="mb-4" style={{ animation: "bdaySlideUp 0.45s ease-out 0.25s both" }}>
            <p style={{ fontSize: "15.5px", fontWeight: 700, color: PT.name,
              lineHeight: 1.3, marginBottom: "3px" }}>
              {birthdayEmp.name}
            </p>
            <p style={{ fontSize: "13px", fontWeight: 500, color: PT.desig, lineHeight: 1.4 }}>
              {birthdayEmp.designation}
            </p>
            {birthdayEmp.department && (
              <p style={{ fontSize: "12px", fontWeight: 400, color: PT.dept,
                lineHeight: 1.4, marginTop: "2px" }}>
                {birthdayEmp.department}
              </p>
            )}
          </div>

          {/* Message */}
          <p
            style={{
              fontSize: "13px", lineHeight: 1.65, color: PT.message,
              maxWidth: "255px", marginBottom: "20px",
              animation: "bdaySlideUp 0.45s ease-out 0.35s both",
            }}
          >
            Wishing you continued success, growth, and happiness. Thank you for being a valued member of our team.
          </p>

          {/* CTA */}
          <button
            onClick={close}
            style={{
              width: "100%",
              padding: "11px 0",
              borderRadius: "12px",
              background: `linear-gradient(135deg, ${B.mid}, ${B.accent})`,
              boxShadow: `0 4px 16px ${B.mid}55`,
              fontSize: "14px",
              fontWeight: 700,
              color: PT.btn,
              letterSpacing: "0.03em",
              border: "none",
              cursor: "pointer",
              transition: "box-shadow 0.2s, transform 0.1s",
              animation: "bdaySlideUp 0.45s ease-out 0.42s both",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.boxShadow = `0 6px 22px ${B.mid}70`; }}
            onMouseLeave={(e) => { e.currentTarget.style.boxShadow = `0 4px 16px ${B.mid}55`; }}
            onMouseDown={(e)  => { e.currentTarget.style.transform = "scale(0.975)"; }}
            onMouseUp={(e)    => { e.currentTarget.style.transform = "scale(1)"; }}
          >
            Thank You
          </button>
        </div>

        {/* Bottom accent bar */}
        <div aria-hidden style={{
          height: "3px",
          background: `linear-gradient(90deg, ${B.mid}, ${B.accent}, ${B.soft}, ${B.light})`,
        }} />

        <style>{`
          @keyframes bdayPopIn {
            0%   { opacity: 0; transform: scale(0.74) translateY(14px); }
            100% { opacity: 1; transform: scale(1)    translateY(0); }
          }
          @keyframes bdayFloat {
            0%   { transform: translateY(0px); }
            100% { transform: translateY(-7px); }
          }
          @keyframes bdayPulse {
            0%   { transform: scale(1);    opacity: 0.5; }
            100% { transform: scale(1.3);  opacity: 1; }
          }
          @keyframes bdaySlideUp {
            from { opacity: 0; transform: translateY(10px); }
            to   { opacity: 1; transform: translateY(0); }
          }
        `}</style>
      </div>
    </div>
  );
}
