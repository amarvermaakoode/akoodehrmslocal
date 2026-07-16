import React from "react";
import { FaMapMarkerAlt, FaGlobe, FaEnvelope, FaMobileAlt } from "react-icons/fa";
import { FiMail, FiPhone } from "react-icons/fi";

// --- FRONT CARD COMPONENT ---
export const VisitingCardFront = React.forwardRef(({ employee }, ref) => {
  if (!employee) return null;

  const employeeName = employee.name || employee.userId?.name || "Employee Name";
  const getDepartmentName = (emp) => {
    if (emp.departmentName && emp.departmentName !== "N/A") {
      return emp.departmentName;
    }
    if (emp.department) {
      if (typeof emp.department === "object" && emp.department.dep_name && emp.department.dep_name !== "N/A") {
        return emp.department.dep_name;
      }
      if (typeof emp.department === "string" && emp.department !== "N/A") {
        return emp.department;
      }
    }
    return "General Department";
  };
  const displaySubtitle = getDepartmentName(employee);
  const rawMobile = employee.phoneNumber || employee.pendingContactInfo?.phoneNumber || "--";
  
  let mobileNumber = rawMobile;
  if (mobileNumber !== "--") {
    const cleaned = mobileNumber.trim();
    if (cleaned.startsWith("+91")) {
      mobileNumber = cleaned;
    } else if (cleaned.startsWith("91") && cleaned.length > 2) {
      mobileNumber = `+91 ${cleaned.slice(2).trim()}`;
    } else {
      mobileNumber = `+91 ${cleaned}`;
    }
  }
  const officialEmail = employee.userId?.email || employee.personalEmail || "--";
  const officeNumber = "+91 124 419 7516";

  return (
    <>
      <style dangerouslySetInnerHTML={{__html: `
        @import url('https://fonts.googleapis.com/css2?family=Alata&family=Inter:wght@300;400;500;600;700&display=swap');
      `}} />
      <div
        ref={ref}
        className="relative bg-white border border-gray-200 shadow-sm overflow-hidden"
        style={{
          width: "450px",
          height: "257px",
          minWidth: "450px",
          minHeight: "257px",
          fontFamily: "'Inter', sans-serif",
          boxSizing: "border-box",
        }}
      >
        {/* Top Accent Line - Inset from edges with equal margins */}
        <div
          style={{
            position: "absolute",
            top: "14px",
            left: "24px",
            right: "24px",
            height: "4px",
            backgroundColor: "#474972",
          }}
        />

        {/* Header Section */}
        <div
          style={{
            position: "absolute",
            top: "32px",
            left: "24px",
            right: "24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          {/* Logo, Vertical Separator, and Company Name */}
          <div className="flex items-center gap-3">
            <img
              src="/akoodelogo-dark.png"
              alt="Akoode Logo"
              style={{
                height: "18px",
                width: "auto",
                objectFit: "contain",
              }}
              onError={(e) => {
                e.target.style.display = "none";
              }}
            />
            {/* Vertical Separator Line */}
            <div
              style={{
                width: "1px",
                height: "18px",
                backgroundColor: "#cbd5e1",
              }}
            />
            {/* Company Name */}
            <div
              style={{
                fontFamily: "'Inter', sans-serif",
                fontSize: "10px",
                fontWeight: 500, // Medium font weight
                color: "#474972",
                letterSpacing: "0.2px",
                textTransform: "uppercase",
              }}
            >
              AKOODE TECHNOLOGIES PVT. LTD.
            </div>
          </div>
        </div>

        {/* Employee Information Section */}
        <div
          style={{
            position: "absolute",
            top: "100px",
            left: "24px",
            right: "24px",
          }}
        >
          <h2
            style={{
              fontFamily: "'Alata', sans-serif",
              fontSize: "20px", // Exact 20px size
              fontWeight: 600, // SemiBold weight
              color: "#474972",
              textTransform: "uppercase",
              margin: 0,
              lineHeight: "1.1",
            }}
          >
            {employeeName}
          </h2>
          <p
            style={{
              fontFamily: "'Inter', sans-serif",
              fontSize: "11px",
              fontWeight: 400, // Regular font weight
              color: "#64748b",
              margin: "4px 0 0 0",
            }}
          >
            {displaySubtitle}
          </p>
        </div>

        {/* Bottom Contact Section */}
        {/* Separator Line */}
        <div
          style={{
            position: "absolute",
            top: "205px",
            left: "24px",
            right: "24px",
            height: "1px",
            backgroundColor: "#e2e8f0",
          }}
        />
        
        {/* Left-aligned Compact Contact Block with Strict Vertical Alignment */}
        <div
          style={{
            position: "absolute",
            top: "214px",
            left: "24px",
            right: "24px",
            display: "flex",
            alignItems: "center",
          }}
        >
          {/* Mobile Item */}
          <div style={{ display: "flex", alignItems: "center", gap: "2px", height: "12px" }}>
            <div style={{ width: "12px", height: "12px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <FaMobileAlt className="text-[#474972]" style={{ width: "10px", height: "10px", display: "block" }} />
            </div>
            <span style={{ fontSize: "9px", fontFamily: "'Inter', sans-serif", color: "#374151", lineHeight: "12px" }}>
              {mobileNumber}
            </span>
          </div>
          
          {/* Centered Separator */}
          <span style={{ fontSize: "9px", color: "#cbd5e1", marginLeft: "8px", marginRight: "8px", lineHeight: "12px" }}>|</span>
          
          {/* Office Item */}
          <div style={{ display: "flex", alignItems: "center", gap: "2px", height: "12px" }}>
            <div style={{ width: "12px", height: "12px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <FiPhone className="text-[#474972]" style={{ width: "10px", height: "10px", display: "block" }} />
            </div>
            <span style={{ fontSize: "9px", fontFamily: "'Inter', sans-serif", color: "#374151", lineHeight: "12px" }}>
              {officeNumber}
            </span>
          </div>

          {/* Centered Separator */}
          <span style={{ fontSize: "9px", color: "#cbd5e1", marginLeft: "8px", marginRight: "8px", lineHeight: "12px" }}>|</span>

          {/* Email Item */}
          <div style={{ display: "flex", alignItems: "center", gap: "2px", height: "12px" }}>
            <div style={{ width: "12px", height: "12px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <FiMail className="text-[#474972]" style={{ width: "10px", height: "11px", display: "block" }} />
            </div>
            <span style={{ fontSize: "9px", fontFamily: "'Inter', sans-serif", color: "#374151", lineHeight: "12px" }}>
              {officialEmail}
            </span>
          </div>
        </div>
      </div>
    </>
  );
});

VisitingCardFront.displayName = "VisitingCardFront";

// --- BACK CARD COMPONENT ---
export const VisitingCardBack = React.forwardRef(({ employee }, ref) => {
  return (
    <>
      <style dangerouslySetInnerHTML={{__html: `
        @import url('https://fonts.googleapis.com/css2?family=Alata&family=Inter:wght@300;400;500;600;700&display=swap');
      `}} />
      <div
        ref={ref}
        className="relative bg-white border border-gray-200 shadow-sm overflow-hidden"
        style={{
          width: "450px",
          height: "257px",
          minWidth: "450px",
          minHeight: "257px",
          fontFamily: "'Inter', sans-serif",
          boxSizing: "border-box",
        }}
      >
        {/* Top Accent Line - identical styling to front side */}
        <div
          style={{
            position: "absolute",
            top: "14px",
            left: "24px",
            right: "24px",
            height: "4px",
            backgroundColor: "#474972",
          }}
        />

        {/* Logo on top right */}
        <div
          style={{
            position: "absolute",
            top: "32px",
            right: "24px",
          }}
        >
          <img
            src="/akoodelogo-dark.png"
            alt="Akoode Logo"
            style={{
              height: "18px", // Matches front side height
              width: "auto",
              objectFit: "contain",
            }}
            onError={(e) => {
              e.target.style.display = "none";
            }}
          />
        </div>

        {/* India & USA Addresses (stacked below the logo on the right side) */}
        <div
          style={{
            position: "absolute",
            top: "62px",
            right: "24px",
            display: "flex",
            flexDirection: "column",
            alignItems: "end",
            textAlign: "right",
            gap: "8px",
            width: "300px",
          }}
        >
          {/* India Section */}
          <div className="flex flex-col items-end">
            <div className="flex items-center gap-1 text-[10px] font-bold text-[#474972] mb-0.5">
              <FaMapMarkerAlt className="text-[9px]" />
              <span>INDIA</span>
            </div>
            <div className="text-[8.5px] text-gray-600 leading-normal" style={{ fontFamily: "'Inter', sans-serif" }}>
              <p>UN 616, Tower B4 - Spaze iTech Park</p>
              <p>Sohna Road - Sector 49</p>
              <p>Gurugram 122018 India</p>
            </div>
          </div>

          {/* USA Section */}
          <div className="flex flex-col items-end">
            <div className="flex items-center gap-1 text-[10px] font-bold text-[#474972] mb-0.5">
              <FaMapMarkerAlt className="text-[9px]" />
              <span>USA</span>
            </div>
            <div className="text-[8.5px] text-gray-600 leading-normal" style={{ fontFamily: "'Inter', sans-serif" }}>
              <p>10816 South Olmsted St W</p>
              <p>Jenks, OK 74037, USA</p>
            </div>
          </div>
        </div>

        {/* Bottom Website Block */}
        {/* Separator Line */}
        <div
          style={{
            position: "absolute",
            top: "205px",
            left: "24px",
            right: "24px",
            height: "1px",
            backgroundColor: "#e2e8f0",
          }}
        />
        
        {/* Right-aligned website url */}
        <div
          style={{
            position: "absolute",
            top: "214px",
            right: "24px",
            display: "flex",
            alignItems: "center",
            gap: "4px",
          }}
        >
          <FaGlobe className="text-[#474972]" style={{ fontSize: "11px" }} />
          <a
            href="https://www.akoode.com"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              fontSize: "9px",
              fontFamily: "'Inter', sans-serif",
              color: "#374151",
              textDecoration: "none",
              lineHeight: "1"
            }}
            className="hover:text-[#474972] transition-colors"
          >
            www.akoode.com
          </a>
        </div>
      </div>
    </>
  );
});

VisitingCardBack.displayName = "VisitingCardBack";

// --- FLIPPABLE CONTAINER ---
export default function VisitingCard({ employee, isFlipped, onFlip }) {
  return (
    <div 
      className="perspective-1000 cursor-pointer"
      onClick={onFlip}
      style={{
        width: "450px",
        height: "257px",
      }}
    >
      <div 
        className={`relative w-full h-full duration-700 transform-style-3d ${isFlipped ? "rotate-y-180" : ""}`}
      >
        {/* Front side */}
        <div className="absolute inset-0 backface-hidden z-20">
          <VisitingCardFront employee={employee} />
        </div>

        {/* Back side */}
        <div className="absolute inset-0 backface-hidden rotate-y-180 z-10">
          <VisitingCardBack employee={employee} />
        </div>
      </div>
    </div>
  );
}
