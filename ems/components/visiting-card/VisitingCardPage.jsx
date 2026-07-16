"use client";

import { useAuth } from "@/context/AuthContext";
import { useState, useEffect, useRef } from "react";
import axios from "@/utils/axios";
import { FaIdCard, FaDownload, FaPrint, FaSync, FaSearch, FaUser } from "react-icons/fa";
import { useReactToPrint } from "react-to-print";
import { showError } from "@/utils/toast";
import VisitingCard, { VisitingCardFront, VisitingCardBack } from "./VisitingCard";

export default function VisitingCardPage() {
  const { user } = useAuth() || {};
  const [employee, setEmployee] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  
  const [loading, setLoading] = useState(true);
  const [listLoading, setListLoading] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [error, setError] = useState(null);

  const dropdownRef = useRef(null);
  const printRef = useRef(null);
  const pdfFrontRef = useRef(null);
  const pdfBackRef = useRef(null);

  const isAdmin = user?.role === "hr" || user?.role === "superadmin";

  const cardContainerRef = useRef(null);
  const [cardScale, setCardScale] = useState(1);

  useEffect(() => {
    if (!cardContainerRef.current) return;
    
    const handleResize = () => {
      if (cardContainerRef.current) {
        const parentWidth = cardContainerRef.current.offsetWidth;
        if (parentWidth < 450) {
          setCardScale(parentWidth / 450);
        } else {
          setCardScale(1);
        }
      }
    };

    handleResize();
    const observer = new ResizeObserver(handleResize);
    observer.observe(cardContainerRef.current);
    
    window.addEventListener("resize", handleResize);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", handleResize);
    };
  }, [employee, loading]);

  // Close search dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch employees list if HR/Admin
  useEffect(() => {
    const fetchEmployeesList = async () => {
      if (!isAdmin) return;
      try {
        setListLoading(true);
        const res = await axios.get("/employee?status=APPROVED");
        if (res.data.success) {
          setEmployees(res.data.employees || []);
        }
      } catch (err) {
        console.error("Error fetching employees:", err);
      } finally {
        setListLoading(false);
      }
    };
    fetchEmployeesList();
  }, [user, isAdmin]);

  // Fetch current or selected employee card details
  const fetchEmployeeCard = async (empId = null) => {
    try {
      setLoading(true);
      setError(null);

      if (empId) {
        // Fetch specific employee
        const res = await axios.get(`/employee/${empId}`);
        if (res.data.success && res.data.employee) {
          setEmployee(res.data.employee);
        } else {
          setError("Employee record not found.");
        }
      } else {
        // Fetch logged-in user profile
        const userId = user?._id || user?.id;
        if (!userId) {
          setError("User session not found.");
          setLoading(false);
          return;
        }

        try {
          const res = await axios.get(`/employee/user/${userId}`);
          if (res.data.success && res.data.employee) {
            setEmployee(res.data.employee);
          } else {
            setError("Employee profile not found.");
          }
        } catch (err) {
          // If admin doesn't have an employee profile, load the first active employee
          if (isAdmin) {
            const listRes = await axios.get("/employee?status=APPROVED");
            if (listRes.data.success && listRes.data.employees?.length > 0) {
              const firstEmp = listRes.data.employees[0];
              const detailedRes = await axios.get(`/employee/${firstEmp._id}`);
              if (detailedRes.data.success && detailedRes.data.employee) {
                setEmployee(detailedRes.data.employee);
              }
            } else {
              setError("No active employee profiles found in the system.");
            }
          } else {
            setError("Could not load your employee profile.");
          }
        }
      }
    } catch (err) {
      console.error("Error loading profile details:", err);
      setError("Failed to fetch employee details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchEmployeeCard();
    }
  }, [user]);

  // Handle Print Action
  const handlePrint = useReactToPrint({
    contentRef: printRef,
  });

  // Handle PDF Download Action
  const handleDownloadPdf = async () => {
    if (!pdfFrontRef.current || !pdfBackRef.current || !employee) return;
    try {
      const { toPng } = await import("html-to-image");
      const { default: jsPDF } = await import("jspdf");

      // Small delay to ensure clean rendering
      await new Promise((resolve) => setTimeout(resolve, 300));

      const exportOptions = {
        cacheBust: true,
        pixelRatio: 3, // Super high DPI for clean prints
        backgroundColor: "#ffffff",
        quality: 1,
      };

      const frontImage = await toPng(pdfFrontRef.current, exportOptions);
      const backImage = await toPng(pdfBackRef.current, exportOptions);

      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: [88.9, 50.8], // US Standard business card size (3.5" x 2")
        compress: true,
      });

      pdf.addImage(frontImage, "PNG", 0, 0, 88.9, 50.8);
      pdf.addPage([88.9, 50.8], "landscape");
      pdf.addImage(backImage, "PNG", 0, 0, 88.9, 50.8);

      pdf.save(`Visiting_Card_${employee.employeeId || "Employee"}.pdf`);
    } catch (err) {
      console.error("PDF Export Error:", err);
      showError("Failed to export PDF.");
    }
  };

  // Dropdown filtering
  const filteredEmployees = employees.filter(
    (emp) =>
      emp.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.employeeId?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.department?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-6 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-1 h-6 bg-primary rounded-full"></div>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center text-white shadow-sm">
              <FaIdCard className="text-xl" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-[#212121] tracking-tight">Digital Visiting Card</h1>
              <p className="text-sm text-[#64748B] font-normal mt-0.5">
                {isAdmin ? "Search, view, and export corporate visiting cards" : "View and export your professional digital visiting card"}
              </p>
            </div>
          </div>
        </div>

        {/* HR / Admin Employee Selector */}
        {isAdmin && (
          <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-3">
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider">
              Select Employee to View
            </label>
            <div className="relative max-w-md" ref={dropdownRef}>
              <div className="relative">
                <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                <input
                  type="text"
                  placeholder="Search by name, ID, or department..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowDropdown(true);
                  }}
                  onFocus={() => setShowDropdown(true)}
                  className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:bg-white focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all text-sm font-medium text-[#212121]"
                />
              </div>

              {showDropdown && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-xl border border-gray-100 py-2 z-50 max-h-60 overflow-y-auto animate-scale-in">
                  {listLoading ? (
                    <div className="px-4 py-3 text-sm text-gray-400">Loading employees...</div>
                  ) : filteredEmployees.length === 0 ? (
                    <div className="px-4 py-3 text-sm text-gray-400">No active employees found</div>
                  ) : (
                    filteredEmployees.map((emp) => (
                      <button
                        key={emp._id}
                        onClick={() => {
                          setSearchQuery(emp.name);
                          setShowDropdown(false);
                          fetchEmployeeCard(emp._id);
                        }}
                        className="w-full px-4 py-2.5 hover:bg-slate-50 transition-colors flex items-center justify-between text-left border-b border-gray-50 last:border-b-0 cursor-pointer"
                      >
                        <div>
                          <p className="text-sm font-semibold text-gray-800">{emp.name}</p>
                          <p className="text-xs text-gray-400">{emp.department || "General"}</p>
                        </div>
                        <span className="text-xs font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-bold">
                          {emp.employeeId}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Main Interface */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Card Preview Area */}
          <div className="lg:col-span-8 w-full flex flex-col items-center gap-6">
            
            {loading ? (
              <div className="w-full max-w-[450px] aspect-[450/257] bg-white border border-gray-200 rounded-2xl flex flex-col items-center justify-center shadow-sm">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                <p className="text-xs text-gray-400 mt-3 font-medium">Loading visiting card...</p>
              </div>
            ) : error || !employee ? (
              <div className="w-full max-w-[450px] aspect-[450/257] bg-white border border-red-100 rounded-2xl flex flex-col items-center justify-center p-6 text-center shadow-sm">
                <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center text-red-500 mb-3">
                  <FaUser className="text-lg" />
                </div>
                <p className="text-sm font-semibold text-gray-800">Profile Loading Issue</p>
                <p className="text-xs text-gray-400 mt-1">{error || "Ensure profile is created and active"}</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-8 w-full">
                {/* 3D Flippable Visual Container (Scaled for Responsiveness) */}
                <div 
                  ref={cardContainerRef} 
                  className="w-full overflow-visible flex items-center justify-center"
                  style={{ height: `${257 * cardScale}px` }}
                >
                  <div 
                    style={{ 
                      transform: `scale(${cardScale})`, 
                      transformOrigin: "center center",
                      width: "450px",
                      height: "257px",
                      flexShrink: 0
                    }}
                  >
                    <VisitingCard
                      employee={employee}
                      isFlipped={isFlipped}
                      onFlip={() => setIsFlipped(!isFlipped)}
                    />
                  </div>
                </div>

                {/* Flip State Helper Label */}
                <p className="text-[11px] text-[#64748B] font-bold uppercase tracking-wider select-none animate-pulse">
                  Click card to flip • Showing {isFlipped ? "Back" : "Front"} Side
                </p>
              </div>
            )}

            {/* Hidden Export Container for PDF */}
            <div style={{ position: "fixed", left: "-9999px", top: "-9999px" }}>
              <div ref={pdfFrontRef}>
                <VisitingCardFront employee={employee} />
              </div>
              <div ref={pdfBackRef}>
                <VisitingCardBack employee={employee} />
              </div>
            </div>

            {/* Hidden Print Container */}
            <div style={{ display: "none" }}>
              <div ref={printRef} className="flex flex-col gap-10 items-center p-8 bg-white">
                <style type="text/css" media="print">
                  {`@page { size: landscape; margin: 0; }`}
                </style>
                <div className="border border-gray-200 rounded-lg overflow-hidden shadow-sm">
                  <VisitingCardFront employee={employee} />
                </div>
                <div className="print:break-before-page border border-gray-200 rounded-lg overflow-hidden shadow-sm mt-8">
                  <VisitingCardBack employee={employee} />
                </div>
              </div>
            </div>
          </div>

          {/* Quick Actions Panel */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wider border-b border-gray-100 pb-2">
                Card Actions
              </h3>
              
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => setIsFlipped(false)}
                  disabled={loading || !employee}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border cursor-pointer ${
                    !isFlipped && employee
                      ? "bg-primary border-primary text-white"
                      : "bg-white hover:bg-slate-50 text-gray-600 border-gray-200"
                  } disabled:opacity-50`}
                >
                  View Front Side
                </button>

                <button
                  onClick={() => setIsFlipped(true)}
                  disabled={loading || !employee}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border cursor-pointer ${
                    isFlipped && employee
                      ? "bg-primary border-primary text-white"
                      : "bg-white hover:bg-slate-50 text-gray-600 border-gray-200"
                  } disabled:opacity-50`}
                >
                  View Back Side
                </button>

                <button
                  onClick={() => setIsFlipped(!isFlipped)}
                  disabled={loading || !employee}
                  className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 text-gray-600 border border-gray-200 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <FaSync className="text-[10px]" />
                  Flip Card Animation
                </button>
              </div>

              <div className="border-t border-gray-100 pt-4 flex flex-col gap-2">
                <button
                  onClick={handleDownloadPdf}
                  disabled={loading || !employee}
                  className="w-full py-3 px-4 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <FaDownload />
                  Download as PDF
                </button>

                <button
                  onClick={handlePrint}
                  disabled={loading || !employee}
                  className="w-full py-3 px-4 bg-action hover:bg-action-hover text-white rounded-xl text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <FaPrint />
                  Print Card
                </button>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
