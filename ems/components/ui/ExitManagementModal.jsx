"use client";
import React, { useState, useEffect } from "react";
import axios from "@/utils/axios";
import { showSuccess, showError } from "@/utils/toast";
import { FaTimesCircle, FaCloudUploadAlt, FaCalendarAlt, FaBriefcase, FaDollarSign, FaBox, FaExclamationTriangle } from "react-icons/fa";

const RETURN_STATUS_OPTIONS = ["Returned", "Not Returned", "Damaged", "Lost"];

const calculateEmploymentDurationObj = (joiningDate, lastWorkingDate) => {
  if (!joiningDate || !lastWorkingDate) return { years: 0, months: 0, days: 0 };
  const start = new Date(joiningDate);
  const end = new Date(lastWorkingDate);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return { years: 0, months: 0, days: 0 };
  
  let years = end.getFullYear() - start.getFullYear();
  let months = end.getMonth() - start.getMonth();
  let days = end.getDate() - start.getDate();
  
  if (days < 0) {
    months -= 1;
    const prevMonthEnd = new Date(end.getFullYear(), end.getMonth(), 0).getDate();
    days += prevMonthEnd;
  }
  
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  
  return {
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: Math.max(0, days)
  };
};

const formatDurationObj = (dur) => {
  if (!dur) return "0 days";
  const parts = [];
  if (dur.years > 0) parts.push(`${dur.years} yr${dur.years > 1 ? 's' : ''}`);
  if (dur.months > 0) parts.push(`${dur.months} mo${dur.months > 1 ? 's' : ''}`);
  if (dur.days > 0) parts.push(`${dur.days} day${dur.days > 1 ? 's' : ''}`);
  return parts.length > 0 ? parts.join(', ') : '0 days';
};

export default function ExitManagementModal({ isOpen, onClose, employeeId, action, onActionComplete }) {
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form Fields
  const [exitType, setExitType] = useState("");
  const [terminationCategory, setTerminationCategory] = useState("");
  const [lastWorkingDay, setLastWorkingDay] = useState("");
  const [reason, setReason] = useState("");
  const [rehireEligibility, setRehireEligibility] = useState("");
  const [settlementAmount, setSettlementAmount] = useState("");
  const [settlementStatus, setSettlementStatus] = useState("Pending");
  const [settlementDate, setSettlementDate] = useState("");
  const [settlementRemarks, setSettlementRemarks] = useState("");

  // Files
  const [files, setFiles] = useState({});

  // Asset verification
  const [approvedAssets, setApprovedAssets] = useState([]);
  const [assetReturns, setAssetReturns] = useState({}); // { [assetId]: { returnStatus, returnDate, returnCondition, returnRemarks, returnPhoto } }
  const [savingReturn, setSavingReturn] = useState({}); // { [assetId]: bool }

  useEffect(() => {
    if (!isOpen || !employeeId) return;

    const fetchEmployee = async () => {
      try {
        setLoading(true);
        const res = await axios.get(`/employee/${employeeId}`);
        if (res.data.success && res.data.employee) {
          setEmployee(res.data.employee);
        } else {
          showError("Employee not found.");
          onClose();
        }
      } catch (err) {
        showError("Failed to fetch employee details.");
        onClose();
      } finally {
        setLoading(false);
      }
    };

    const fetchApprovedAssets = async () => {
      try {
        const res = await axios.get(`/assets/employee/${employeeId}`);
        if (res.data.success) {
          const approved = (res.data.assets || []).filter((a) => a.status === "Approved");
          setApprovedAssets(approved);
          // Pre-fill return state from existing returnStatus
          const initial = {};
          approved.forEach((a) => {
            initial[a._id] = {
              returnStatus: a.returnStatus === "Allocated" ? "" : a.returnStatus,
              returnDate: a.returnDate ? a.returnDate.substring(0, 10) : "",
              returnCondition: a.returnCondition || "",
              returnRemarks: a.returnRemarks || "",
              returnPhoto: null,
            };
          });
          setAssetReturns(initial);
        }
      } catch {
        // Non-blocking — assets section just stays empty
      }
    };

    fetchEmployee();
    fetchApprovedAssets();
  }, [isOpen, employeeId]);

  if (!isOpen) return null;

  const durationObj = employee && lastWorkingDay 
    ? calculateEmploymentDurationObj(employee.joiningDate, lastWorkingDay)
    : { years: 0, months: 0, days: 0 };

  const handleFileChange = (e, fieldName) => {
    if (e.target.files && e.target.files[0]) {
      setFiles((prev) => ({
        ...prev,
        [fieldName]: e.target.files[0],
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validation
    if (action === "deactivate") {
      if (!exitType || !lastWorkingDay || !reason) {
        showError("Please fill in all required fields.");
        return;
      }
    } else {
      if (!terminationCategory || !lastWorkingDay || !reason || !rehireEligibility) {
        showError("Please fill in all required fields.");
        return;
      }
    }

    try {
      setSubmitting(true);
      const formData = new FormData();
      formData.append("lastWorkingDay", lastWorkingDay);
      formData.append("reason", reason);
      formData.append("settlementAmount", settlementAmount || 0);
      formData.append("settlementStatus", settlementStatus);
      if (settlementDate) formData.append("settlementDate", settlementDate);
      formData.append("settlementRemarks", settlementRemarks);

      if (action === "deactivate") {
        formData.append("exitType", exitType);
        if (files.resignationLetter) formData.append("resignationLetter", files.resignationLetter);
        if (files.clearanceForm) formData.append("clearanceForm", files.clearanceForm);
        if (files.settlementDocuments) formData.append("settlementDocuments", files.settlementDocuments);
      } else {
        formData.append("terminationCategory", terminationCategory);
        formData.append("rehireEligibility", rehireEligibility);
        if (files.warningLetters) formData.append("warningLetters", files.warningLetters);
        if (files.terminationLetter) formData.append("terminationLetter", files.terminationLetter);
        if (files.investigationDocuments) formData.append("investigationDocuments", files.investigationDocuments);
      }

      const endpoint = action === "deactivate" ? "deactivate" : "terminate";
      const res = await axios.patch(`/employee/${employeeId}/${endpoint}`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      if (res.data.success) {
        showSuccess(`Employee ${action === "deactivate" ? "deactivated" : "terminated"} successfully.`);
        if (onActionComplete) onActionComplete();
        onClose();
      }
    } catch (err) {
      showError(err.response?.data?.message || `Failed to process employee exit.`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden my-8 animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white ${action === 'deactivate' ? 'bg-orange-500' : 'bg-rose-600'}`}>
              <FaBriefcase />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800">
                {action === "deactivate" ? "Deactivate Employee" : "Terminate Employee"}
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                {employee ? `${employee.name} (${employee.employeeId})` : "Loading..."}
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="text-slate-400 hover:text-rose-500 transition-colors"
          >
            <FaTimesCircle size={22} />
          </button>
        </div>

        {loading ? (
          <div className="p-16 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-primary border-t-transparent"></div>
            <p className="mt-4 text-sm text-[#64748B]">Loading employee files...</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-8">
            
            {/* Section 1: Exit Details */}
            <div className="bg-slate-50/50 rounded-2xl border border-slate-100 p-5 space-y-4">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <FaCalendarAlt /> Exit Classification
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {action === "deactivate" ? (
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-2">
                      Exit Type <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      value={exitType}
                      onChange={(e) => setExitType(e.target.value)}
                      className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium"
                    >
                      <option value="">Select Exit Type</option>
                      <option value="Resigned">Resigned</option>
                      <option value="Retired">Retired</option>
                      <option value="Contract Completed">Contract Completed</option>
                      <option value="Absconded">Absconded</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-2">
                      Termination Category <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      value={terminationCategory}
                      onChange={(e) => setTerminationCategory(e.target.value)}
                      className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium"
                    >
                      <option value="">Select Category</option>
                      <option value="Performance Issue">Performance Issue</option>
                      <option value="Policy Violation">Policy Violation</option>
                      <option value="Misconduct">Misconduct</option>
                      <option value="Absenteeism">Absenteeism</option>
                      <option value="Business Decision">Business Decision</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-2">
                    Last Working Day <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={lastWorkingDay}
                    onChange={(e) => setLastWorkingDay(e.target.value)}
                    className="w-full px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-2">
                    {action === "deactivate" ? "Exit Reason" : "Detailed Reason"} <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={3}
                    placeholder="Provide details for this exit action..."
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-2">
                    Employment Duration
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={lastWorkingDay ? formatDurationObj(durationObj) : "Select last working day"}
                    className="w-full px-4 py-2.5 bg-slate-100 border border-gray-200 rounded-xl text-sm font-semibold text-slate-600 focus:outline-none"
                  />
                </div>

                {action === "terminate" && (
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-2">
                      Rehire Eligibility <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      value={rehireEligibility}
                      onChange={(e) => setRehireEligibility(e.target.value)}
                      className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium"
                    >
                      <option value="">Select Eligibility</option>
                      <option value="Eligible">Eligible</option>
                      <option value="Not Eligible">Not Eligible</option>
                    </select>
                  </div>
                )}

              </div>
            </div>

            {/* Section 2: Settlement Details */}
            <div className="bg-slate-50/50 rounded-2xl border border-slate-100 p-5 space-y-4">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <FaDollarSign /> Full & Final Settlement Details
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-2">
                    Settlement Amount (₹)
                  </label>
                  <input
                    type="number"
                    placeholder="Enter amount"
                    value={settlementAmount}
                    onChange={(e) => setSettlementAmount(e.target.value)}
                    className="w-full px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-2">
                    Settlement Status
                  </label>
                  <select
                    value={settlementStatus}
                    onChange={(e) => setSettlementStatus(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Partially Paid">Partially Paid</option>
                    <option value="Paid">Paid</option>
                    <option value="Not Applicable">Not Applicable</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-2">
                    Settlement Date
                  </label>
                  <input
                    type="date"
                    value={settlementDate}
                    onChange={(e) => setSettlementDate(e.target.value)}
                    className="w-full px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium"
                  />
                </div>

                <div className="md:col-span-3">
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-2">
                    Settlement Remarks
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Final settlement remarks, adjustments, deductions, etc."
                    value={settlementRemarks}
                    onChange={(e) => setSettlementRemarks(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Documents Upload */}
            <div className="bg-slate-50/50 rounded-2xl border border-slate-100 p-5 space-y-4">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <FaCloudUploadAlt /> Supporting Documents (Optional)
              </h4>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {action === "deactivate" ? (
                  <>
                    <FileCard 
                      label="Resignation Letter" 
                      fieldName="resignationLetter" 
                      selectedFile={files.resignationLetter} 
                      onChange={handleFileChange} 
                    />
                    <FileCard 
                      label="Clearance Form" 
                      fieldName="clearanceForm" 
                      selectedFile={files.clearanceForm} 
                      onChange={handleFileChange} 
                    />
                    <FileCard 
                      label="Settlement Documents" 
                      fieldName="settlementDocuments" 
                      selectedFile={files.settlementDocuments} 
                      onChange={handleFileChange} 
                    />
                  </>
                ) : (
                  <>
                    <FileCard 
                      label="Warning Letters" 
                      fieldName="warningLetters" 
                      selectedFile={files.warningLetters} 
                      onChange={handleFileChange} 
                    />
                    <FileCard 
                      label="Termination Letter" 
                      fieldName="terminationLetter" 
                      selectedFile={files.terminationLetter} 
                      onChange={handleFileChange} 
                    />
                    <FileCard 
                      label="Investigation Docs" 
                      fieldName="investigationDocuments" 
                      selectedFile={files.investigationDocuments} 
                      onChange={handleFileChange} 
                    />
                  </>
                )}
              </div>
            </div>

            {/* Section 4: Asset Verification */}
            {approvedAssets.length > 0 && (
              <div className="bg-slate-50/50 rounded-2xl border border-slate-100 p-5 space-y-4">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                  <FaBox /> Asset Verification ({approvedAssets.length})
                </h4>

                {/* Summary row */}
                {(() => {
                  const returned = Object.values(assetReturns).filter((r) => r.returnStatus === "Returned").length;
                  const pending  = approvedAssets.length - returned;
                  return (
                    <div className="flex flex-wrap gap-3 text-xs font-semibold">
                      <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-full">
                        Total: {approvedAssets.length}
                      </span>
                      <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full">
                        Returned: {returned}
                      </span>
                      <span className={`px-3 py-1 rounded-full ${pending > 0 ? "bg-amber-100 text-amber-700" : "bg-green-100 text-green-700"}`}>
                        Pending: {pending}
                      </span>
                    </div>
                  );
                })()}

                <div className="space-y-4">
                  {approvedAssets.map((asset) => {
                    const ret = assetReturns[asset._id] || {};
                    const isSaving = savingReturn[asset._id];
                    const fmt = (d) => d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

                    const handleReturnField = (field, value) => {
                      setAssetReturns((prev) => ({
                        ...prev,
                        [asset._id]: { ...prev[asset._id], [field]: value },
                      }));
                    };

                    const saveReturn = async () => {
                      if (!ret.returnStatus) {
                        showError("Select a return status for " + asset.assetName);
                        return;
                      }
                      try {
                        setSavingReturn((prev) => ({ ...prev, [asset._id]: true }));
                        const fd = new FormData();
                        fd.append("returnStatus",    ret.returnStatus);
                        if (ret.returnDate)      fd.append("returnDate",      ret.returnDate);
                        if (ret.returnCondition) fd.append("returnCondition", ret.returnCondition);
                        if (ret.returnRemarks)   fd.append("returnRemarks",   ret.returnRemarks);
                        if (ret.returnPhoto)     fd.append("returnPhoto",     ret.returnPhoto);
                        await axios.patch(`/assets/${asset._id}/return`, fd, {
                          headers: { "Content-Type": "multipart/form-data" },
                        });
                        showSuccess(`${asset.assetName} return status saved.`);
                      } catch (err) {
                        showError(err.response?.data?.message || "Failed to save return.");
                      } finally {
                        setSavingReturn((prev) => ({ ...prev, [asset._id]: false }));
                      }
                    };

                    return (
                      <div key={asset._id} className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-bold text-slate-700">{asset.assetName}</p>
                            <p className="text-xs text-slate-400">
                              {asset.assetType}{asset.assetId ? ` · ${asset.assetId}` : ""} · Allocated {fmt(asset.allocationDate)}
                            </p>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex-shrink-0 ${
                            ret.returnStatus === "Returned" ? "bg-green-100 text-green-700"
                            : ret.returnStatus ? "bg-orange-100 text-orange-700"
                            : "bg-blue-100 text-blue-700"
                          }`}>
                            {ret.returnStatus || "Allocated"}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1">
                              Return Status <span className="text-rose-500">*</span>
                            </label>
                            <select
                              value={ret.returnStatus || ""}
                              onChange={(e) => handleReturnField("returnStatus", e.target.value)}
                              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium"
                            >
                              <option value="">Select status</option>
                              {RETURN_STATUS_OPTIONS.map((s) => (
                                <option key={s} value={s}>{s}</option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1">Return Date</label>
                            <input
                              type="date"
                              value={ret.returnDate || ""}
                              onChange={(e) => handleReturnField("returnDate", e.target.value)}
                              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1">Return Condition</label>
                            <input
                              type="text"
                              placeholder="e.g. Good, Damaged screen"
                              value={ret.returnCondition || ""}
                              onChange={(e) => handleReturnField("returnCondition", e.target.value)}
                              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1">Return Remarks</label>
                            <input
                              type="text"
                              placeholder="Optional remarks..."
                              value={ret.returnRemarks || ""}
                              onChange={(e) => handleReturnField("returnRemarks", e.target.value)}
                              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium"
                            />
                          </div>

                          <div className="md:col-span-2 flex items-center justify-between gap-3">
                            <label className="relative cursor-pointer flex items-center gap-2 px-3 py-2 border border-dashed border-gray-300 hover:border-primary rounded-xl text-xs text-slate-400 hover:text-primary transition-all bg-white">
                              <FaCloudUploadAlt />
                              <span className="truncate max-w-[160px]">
                                {ret.returnPhoto ? ret.returnPhoto.name : "Return Photo (optional)"}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleReturnField("returnPhoto", e.target.files?.[0] || null)}
                                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={saveReturn}
                              disabled={isSaving}
                              className="flex items-center gap-2 px-4 py-2 bg-primary text-white text-xs font-bold rounded-xl hover:bg-primary-hover transition-colors disabled:opacity-50"
                            >
                              {isSaving && <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                              Save Return
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Pending assets warning */}
                {Object.values(assetReturns).some((r) => !r.returnStatus || r.returnStatus === "Not Returned") && (
                  <div className="flex items-center gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5">
                    <FaExclamationTriangle className="flex-shrink-0" />
                    Some assets have not been returned. You can still proceed — ensure physical verification is completed.
                  </div>
                )}
              </div>
            )}

            {/* Footer Buttons */}
            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-6 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-sm transition-colors duration-200 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`px-8 py-2.5 text-white font-bold rounded-xl text-sm transition-colors duration-200 flex items-center gap-2 shadow-lg disabled:opacity-50 ${action === 'deactivate' ? 'bg-orange-500 hover:bg-orange-600 shadow-orange-500/20' : 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20'}`}
              >
                {submitting ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                    <span>Processing...</span>
                  </>
                ) : (
                  <span>{action === "deactivate" ? "Confirm Deactivation" : "Confirm Termination"}</span>
                )}
              </button>
            </div>

          </form>
        )}

      </div>
    </div>
  );
}

function FileCard({ label, fieldName, selectedFile, onChange }) {
  return (
    <div className="relative group border border-dashed border-gray-300 hover:border-primary hover:bg-white rounded-xl p-4 transition-all duration-200 flex flex-col items-center justify-center text-center h-32 bg-slate-50/50">
      <input
        type="file"
        id={fieldName}
        accept=".pdf, image/*"
        onChange={(e) => onChange(e, fieldName)}
        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
      />
      <FaCloudUploadAlt className="text-slate-400 group-hover:text-primary transition-colors text-2xl mb-1.5" />
      <span className="text-[11px] font-bold text-slate-700 max-w-full truncate">{label}</span>
      <span className="text-[9px] text-slate-400 mt-1 max-w-full truncate px-2">
        {selectedFile ? selectedFile.name : "PDF or Image (Max 5MB)"}
      </span>
    </div>
  );
}
