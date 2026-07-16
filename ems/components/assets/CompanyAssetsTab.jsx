"use client";
import { useState, useEffect } from "react";
import axios from "@/utils/axios";
import { SERVER_BASE_URL } from "@/config/apiConfig";
import { showSuccess, showError } from "@/utils/toast";
import {
  FaBox, FaPlus, FaEdit, FaTrash, FaTimes, FaHistory,
  FaCloudUploadAlt, FaCheck, FaLock, FaHourglassHalf,
  FaEye, FaTag, FaUser, FaInfoCircle, FaShieldAlt,
  FaSearchPlus, FaSearchMinus, FaDownload,
  FaChevronDown, FaChevronUp, FaClipboardCheck,
  FaExpand, FaCompress,
} from "react-icons/fa";
import ConfirmModal from "@/components/ui/ConfirmModal";

// ─── Constants ────────────────────────────────────────────────────────────────
const ASSET_TYPES = [
  "Laptop", "Desktop", "Monitor", "Mobile", "SIM Card",
  "ID Card", "Access Card", "Headset", "Other",
];

const STATUS_CONFIG = {
  Draft:           { label: "Draft",           bg: "bg-gray-100 text-gray-600"    },
  PendingApproval: { label: "Pending Review",   bg: "bg-amber-100 text-amber-700"  },
  Approved:        { label: "Approved",         bg: "bg-green-100 text-green-700"  },
  Rejected:        { label: "Rejected",         bg: "bg-red-100 text-red-700"      },
};

const RETURN_STATUS_CONFIG = {
  Allocated: { label: "Allocated", bg: "bg-blue-100 text-blue-700"     },
  Returned:  { label: "Returned",  bg: "bg-green-100 text-green-700"   },
  Damaged:   { label: "Damaged",   bg: "bg-orange-100 text-orange-700" },
  Lost:      { label: "Lost",      bg: "bg-red-100 text-red-700"       },
};

const EMPTY_FORM = {
  assetType: "", assetName: "", brandModel: "",
  assetId: "", allocationDate: "", assetCondition: "",
  remarks: "", approvalRemarks: "",
};

const EMPLOYEE_LOCKED_FIELDS = ["assetType", "assetName", "assetId", "allocationDate"];

// HR sectioned layout config — order determines display priority
const HR_SECTIONS = [
  { key: "PendingApproval", label: "Pending Review", urgent: true,
    border: "border-gray-100", header: "bg-gray-50/30", countBg: "bg-amber-50 text-amber-700 border border-amber-200" },
  { key: "Approved",        label: "Approved",          urgent: false,
    border: "border-gray-100", header: "bg-gray-50/30", countBg: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
  { key: "Rejected",        label: "Rejected",          urgent: false,
    border: "border-gray-100", header: "bg-gray-50/30", countBg: "bg-rose-50 text-rose-700 border border-rose-200" },
];

// ─── Formatters ───────────────────────────────────────────────────────────────
const fmt     = (d) => d ? new Date(d).toLocaleDateString("en-IN",
  { day: "2-digit", month: "short", year: "numeric" }) : "—";
const fmtTime = (d) => d ? new Date(d).toLocaleString("en-IN",
  { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

// ─── Status Badge Component ───────────────────────────────────────────────────
function StatusBadge({ status }) {
  let styles = "bg-slate-50 text-slate-600 border-slate-200";
  let dotColor = "bg-slate-400";
  let label = status;

  if (status === "PendingApproval" || status === "Pending Review") {
    styles = "bg-amber-50 text-amber-700 border-amber-100";
    dotColor = "bg-amber-500 animate-pulse";
    label = "Pending Review";
  } else if (status === "Approved") {
    styles = "bg-emerald-50 text-emerald-700 border-emerald-100";
    dotColor = "bg-emerald-500";
    label = "Approved";
  } else if (status === "Rejected") {
    styles = "bg-rose-50 text-rose-700 border-rose-100";
    dotColor = "bg-rose-500";
    label = "Rejected";
  } else if (status === "Draft") {
    styles = "bg-slate-50 text-slate-600 border-slate-200";
    dotColor = "bg-slate-400";
    label = "Draft";
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-[10px] font-bold border ${styles} uppercase tracking-tighter`}>
      <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${dotColor}`}></span>
      {label}
    </span>
  );
}

// ─── Clickable Summary Card ──────────────────────────────────────────────────
function ClickableSummaryCard({ icon, text, number, onClick, isActive }) {
  return (
    <button
      onClick={onClick}
      className={`group relative text-left bg-white rounded-xl shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden border ${
        isActive ? "border-primary ring-2 ring-primary/10 bg-primary/[0.01]" : "border-[#E5E7EB]"
      } h-full min-w-0 w-full cursor-pointer hover:-translate-y-0.5 active:scale-[0.98] focus:outline-none`}
    >
      {/* Top accent border - Lavender */}
      <div className="relative h-1 overflow-hidden">
        <div className="absolute inset-0 bg-[#D1C4E9]" />
      </div>

      <div className="relative p-5 h-full flex flex-col justify-between min-h-[120px] min-w-0">
        {/* Top Section: Icon */}
        <div className="flex items-start justify-between mb-3 overflow-visible min-w-0">
          <div className="relative flex-shrink-0 overflow-visible">
            <div 
              className="dashboard-icon-container relative w-12 h-12 min-w-[3rem] min-h-[3rem] shrink-0 rounded-xl flex items-center justify-center text-white text-lg shadow-sm overflow-visible bg-[#7E57C2]"
            >
              {icon}
            </div>
          </div>
        </div>
        
        {/* Bottom Section: Label and Number */}
        <div className="flex flex-col min-w-0">
          <p className="text-sm font-medium text-[#212121] mb-2 leading-tight text-truncate-safe" title={text}>
            {text}
          </p>
          <p 
            className="text-2xl font-semibold leading-tight break-words text-truncate-safe"
            style={{ color: "var(--color-primary-hover)" }}
            title={number}
          >
            {number}
          </p>
        </div>
      </div>
    </button>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function CompanyAssetsTab({ employee, currentUserRole }) {
  const isHR       = ["hr", "superadmin"].includes(currentUserRole?.toLowerCase());
  const employeeId = employee?._id;

  // Data
  const [assets, setAssets]   = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Active sections
  const [employeeFilter, setEmployeeFilter] = useState("all");
  const [activeSection, setActiveSection] = useState("all");

  // Add/Edit form
  const [showForm, setShowForm]         = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [form, setForm]                 = useState(EMPTY_FORM);
  const [photoFile, setPhotoFile]       = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [saving, setSaving]             = useState(false);

  // HR detail panel (read-only)
  const [viewingAsset, setViewingAsset] = useState(null);

  // HR review modal
  const [reviewingAsset, setReviewingAsset] = useState(null);

  // HR section collapse
  const [collapsed, setCollapsed] = useState(new Set());

  // Audit logs cache
  const [auditLogs, setAuditLogs] = useState({});

  // Delete
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting]         = useState(false);

  // Image viewer
  const [imgSrc, setImgSrc] = useState(null);

  // ─── Fetch ─────────────────────────────────────────────────────────────────
  const fetchAssets = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`/assets/employee/${employeeId}`);
      if (res.data.success) setAssets(res.data.assets || []);
    } catch {
      showError("Failed to load assets.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (employeeId) fetchAssets(); }, [employeeId]);

  // ─── Summary counters ──────────────────────────────────────────────────────
  const summary = assets.reduce(
    (acc, a) => {
      acc.total++;
      if      (a.status === "PendingApproval") acc.pending++;
      else if (a.status === "Approved")        { acc.approved++; a.returnStatus !== "Allocated" ? acc.returned++ : acc.pendingRecovery++; }
      else if (a.status === "Rejected")        acc.rejected++;
      return acc;
    },
    { total: 0, pending: 0, approved: 0, rejected: 0, returned: 0, pendingRecovery: 0 }
  );

  // ─── Permissions ───────────────────────────────────────────────────────────
  const canEdit   = (a) => isHR || a.status === "Draft" || a.status === "Rejected";
  const canDelete = (a) => isHR || a.status === "Draft";
  const canSubmit = (a) => !isHR && (a.status === "Draft" || a.status === "Rejected");

  // ─── Audit cache ───────────────────────────────────────────────────────────
  const loadAudit = async (assetId) => {
    if (auditLogs[assetId]) return auditLogs[assetId];
    try {
      const res = await axios.get(`/assets/${assetId}/audit`);
      if (res.data.success) {
        setAuditLogs((p) => ({ ...p, [assetId]: res.data.logs }));
        return res.data.logs;
      }
    } catch { /* non-blocking */ }
    return [];
  };

  const invalidateAudit = (id) => {
    if (!id) return;
    setAuditLogs((p) => { const n = { ...p }; delete n[id]; return n; });
  };

  // ─── Detail panel ──────────────────────────────────────────────────────────
  const openViewDetails = async (asset) => {
    setViewingAsset(asset);
    if (!auditLogs[asset._id]) await loadAudit(asset._id);
  };

  // ─── Section toggle ────────────────────────────────────────────────────────
  const toggleSection = (key) =>
    setCollapsed((p) => { const n = new Set(p); n.has(key) ? n.delete(key) : n.add(key); return n; });

  // ─── Form open ─────────────────────────────────────────────────────────────
  const openAddForm = () => {
    setViewingAsset(null);
    setEditingAsset(null);
    setForm(EMPTY_FORM);
    setPhotoFile(null);
    setPhotoPreview(null);
    setShowForm(true);
  };

  const openEditForm = (asset) => {
    setViewingAsset(null);
    setEditingAsset(asset);
    setForm({
      assetType:       asset.assetType       || "",
      assetName:       asset.assetName       || "",
      brandModel:      asset.brandModel      || "",
      assetId:         asset.assetId         || "",
      allocationDate:  asset.allocationDate  ? asset.allocationDate.substring(0, 10) : "",
      assetCondition:  asset.assetCondition  || "",
      remarks:         asset.remarks         || "",
      approvalRemarks: asset.approvalRemarks || "",
    });
    setPhotoFile(null);
    setPhotoPreview(asset.assetPhoto ? `${SERVER_BASE_URL}/uploads/${asset.assetPhoto}` : null);
    setShowForm(true);
  };

  const isFieldLocked = (f) => !isHR && editingAsset?.status === "Approved" && EMPLOYEE_LOCKED_FIELDS.includes(f);
  const isPhotoLocked = ()  => !isHR && editingAsset?.status === "Approved";

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const buildFD = () => {
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => { if (v) fd.append(k, v); });
    if (photoFile) fd.append("assetPhoto", photoFile);
    return fd;
  };

  // ─── Save (draft / edit) ───────────────────────────────────────────────────
  const handleSave = async () => {
    if (!form.assetType || !form.assetName || !form.allocationDate) {
      showError("Asset Type, Asset Name, and Allocation Date are required."); return;
    }
    try {
      setSaving(true);
      const fd = buildFD();
      if (!editingAsset) fd.append("employeeId", employeeId);
      const res = editingAsset
        ? await axios.put(`/assets/${editingAsset._id}`, fd, { headers: { "Content-Type": "multipart/form-data" } })
        : await axios.post("/assets", fd,                 { headers: { "Content-Type": "multipart/form-data" } });
      if (res.data.success) {
        showSuccess(editingAsset ? "Asset updated." : "Asset saved as draft.");
        invalidateAudit(editingAsset?._id);
        setShowForm(false);
        fetchAssets();
      }
    } catch (err) { showError(err.response?.data?.message || "Failed to save."); }
    finally       { setSaving(false); }
  };

  // ─── Submit for approval (employee) ───────────────────────────────────────
  const handleSubmit = async (asset) => {
    try {
      await axios.patch(`/assets/${asset._id}/submit`);
      showSuccess("Asset submitted for approval.");
      fetchAssets();
    } catch (err) { showError(err.response?.data?.message || "Failed to submit."); }
  };

  // ─── Delete ────────────────────────────────────────────────────────────────
  const handleDelete  = (asset) => setDeleteTarget(asset);
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await axios.delete(`/assets/${deleteTarget._id}`);
      showSuccess("Asset deleted.");
      setDeleteTarget(null);
      fetchAssets();
    } catch (err) { showError(err.response?.data?.message || "Failed to delete."); }
    finally       { setDeleting(false); }
  };

  // ─── Loading ───────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">

      {/* ── Summary counters ─────────────────────────────────────────────── */}
      {summary.total > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {isHR ? (
            <>
              <ClickableSummaryCard
                icon={<FaBox />}
                text="Total Assets"
                number={summary.total}
                isActive={activeSection === "all"}
                onClick={() => {
                  setActiveSection("all");
                  setCollapsed(new Set());
                  setTimeout(() => {
                    document.getElementById("hr-sections-container")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }, 100);
                }}
              />
              <ClickableSummaryCard
                icon={<FaHourglassHalf />}
                text="Pending Review"
                number={summary.pending}
                isActive={activeSection === "PendingApproval"}
                onClick={() => {
                  setActiveSection("PendingApproval");
                  setCollapsed((prev) => {
                    const next = new Set(prev);
                    next.delete("PendingApproval");
                    return next;
                  });
                  setTimeout(() => {
                    document.getElementById("section-PendingApproval")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }, 100);
                }}
              />
              <ClickableSummaryCard
                icon={<FaCheck />}
                text="Approved"
                number={summary.approved}
                isActive={activeSection === "Approved"}
                onClick={() => {
                  setActiveSection("Approved");
                  setCollapsed((prev) => {
                    const next = new Set(prev);
                    next.delete("Approved");
                    return next;
                  });
                  setTimeout(() => {
                    document.getElementById("section-Approved")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }, 100);
                }}
              />
              <ClickableSummaryCard
                icon={<FaTimes />}
                text="Rejected"
                number={summary.rejected}
                isActive={activeSection === "Rejected"}
                onClick={() => {
                  setActiveSection("Rejected");
                  setCollapsed((prev) => {
                    const next = new Set(prev);
                    next.delete("Rejected");
                    return next;
                  });
                  setTimeout(() => {
                    document.getElementById("section-Rejected")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }, 100);
                }}
              />
            </>
          ) : (
            <>
              <ClickableSummaryCard
                icon={<FaBox />}
                text="Total Assets"
                number={summary.total}
                isActive={employeeFilter === "all"}
                onClick={() => setEmployeeFilter("all")}
              />
              <ClickableSummaryCard
                icon={<FaCheck />}
                text="Approved"
                number={summary.approved}
                isActive={employeeFilter === "Approved"}
                onClick={() => setEmployeeFilter("Approved")}
              />
              <ClickableSummaryCard
                icon={<FaBox />}
                text="Returned"
                number={summary.returned}
                isActive={employeeFilter === "Returned"}
                onClick={() => setEmployeeFilter("Returned")}
              />
              <ClickableSummaryCard
                icon={<FaHourglassHalf />}
                text="Pending Recovery"
                number={summary.pendingRecovery}
                isActive={employeeFilter === "PendingRecovery"}
                onClick={() => setEmployeeFilter("PendingRecovery")}
              />
            </>
          )}
        </div>
      )}

      {/* ── Header ───────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-500 shadow-sm">
            <FaBox size={18} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#0F172A] flex items-center gap-2">
              Company Assets
            </h2>
            <p className="text-xs text-[#64748B]">Assigned devices and inventory checklist</p>
          </div>
        </div>
        
        <button
          onClick={openAddForm}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary-hover transition-all active:scale-95 shadow-sm self-start sm:self-center"
        >
          <FaPlus size={11} /> Add Asset
        </button>
      </div>

      {/* ── Add / Edit / Verification Form ───────────────────────────────── */}
      {showForm && (
        <div className="bg-slate-50 rounded-2xl border border-slate-200 p-6 space-y-5">
          {/* Form header */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-slate-700">
                {isHR
                  ? (editingAsset?.status === "PendingApproval" ? "Asset Verification" : (editingAsset ? "Edit Asset" : "Add Asset"))
                  : (editingAsset ? "Edit Asset" : "New Asset")}
              </h4>
              {isHR && editingAsset?.status === "PendingApproval" && (
                <p className="text-xs text-slate-400 mt-0.5">
                  Reviewing submission from{" "}
                  <span className="font-semibold text-slate-600">
                    {employee?.name || employee?.userId?.name}
                  </span>
                </p>
              )}
            </div>
            <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-rose-500 transition-colors p-1 flex-shrink-0">
              <FaTimes />
            </button>
          </div>

          {/* Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">
                Asset Type <span className="text-rose-500">*</span>
              </label>
              <select
                value={form.assetType}
                onChange={(e) => setForm((p) => ({ ...p, assetType: e.target.value }))}
                disabled={isFieldLocked("assetType")}
                className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
              >
                <option value="">Select Type</option>
                {ASSET_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">
                Asset Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text" placeholder="e.g. ThinkPad X1 Carbon"
                value={form.assetName}
                onChange={(e) => setForm((p) => ({ ...p, assetName: e.target.value }))}
                disabled={isFieldLocked("assetName")}
                className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">Brand / Model</label>
              <input
                type="text" placeholder="e.g. Lenovo ThinkPad"
                value={form.brandModel}
                onChange={(e) => setForm((p) => ({ ...p, brandModel: e.target.value }))}
                className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">Asset ID / Serial No.</label>
              <input
                type="text" placeholder="e.g. SN2024001"
                value={form.assetId}
                onChange={(e) => setForm((p) => ({ ...p, assetId: e.target.value }))}
                disabled={isFieldLocked("assetId")}
                className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">
                Allocation Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={form.allocationDate}
                onChange={(e) => setForm((p) => ({ ...p, allocationDate: e.target.value }))}
                disabled={isFieldLocked("allocationDate")}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">Asset Condition</label>
              <input
                type="text" placeholder="e.g. New, Good, Refurbished"
                value={form.assetCondition}
                onChange={(e) => setForm((p) => ({ ...p, assetCondition: e.target.value }))}
                className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">Remarks</label>
              <textarea rows={2} placeholder="Any additional notes..."
                value={form.remarks}
                onChange={(e) => setForm((p) => ({ ...p, remarks: e.target.value }))}
                className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium resize-none"
              />
            </div>

            {/* Photo upload */}
            {!isPhotoLocked() && (
              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">Asset Photo</label>
                <div className="flex items-center gap-4">
                  <label className="relative cursor-pointer flex items-center gap-2 px-4 py-2.5 border border-dashed border-gray-300 hover:border-primary rounded-xl text-sm text-slate-500 hover:text-primary transition-all bg-white">
                    <FaCloudUploadAlt />
                    <span className="truncate max-w-[180px]">{photoFile ? photoFile.name : "Upload Photo"}</span>
                    <input type="file" accept="image/*" onChange={handlePhotoChange} className="absolute inset-0 opacity-0 cursor-pointer w-full h-full" />
                  </label>
                  {photoPreview && (
                    <img
                      src={photoPreview} alt="Asset preview"
                      title="Click to enlarge"
                      onClick={() => setImgSrc(photoPreview)}
                      className="w-16 h-16 rounded-xl object-cover border border-gray-200 shadow-sm cursor-pointer hover:opacity-80 transition-opacity"
                    />
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Form footer */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-slate-200">
            <button
              onClick={() => setShowForm(false)}
              className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-sm transition-colors"
            >
              Cancel
            </button>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              {/* Save Changes / Save Draft */}
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-5 py-2.5 bg-slate-700 hover:bg-slate-800 text-white font-bold rounded-xl text-sm transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {saving && <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                {editingAsset ? "Save Changes" : "Save Draft"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Employee: flat list ───────────────────────────────────────────── */}
      {!isHR && (
        assets.length === 0 && !showForm ? (
          <EmptyState />
        ) : (
          <div className="space-y-3">
            {(() => {
              const filtered = assets.filter((asset) => {
                if (employeeFilter === "all") return true;
                if (employeeFilter === "Approved") return asset.status === "Approved";
                if (employeeFilter === "Returned") return asset.status === "Approved" && asset.returnStatus && asset.returnStatus !== "Allocated";
                if (employeeFilter === "PendingRecovery") return asset.status === "Approved" && asset.returnStatus === "Allocated";
                return true;
              });

              if (filtered.length === 0) {
                return (
                  <div className="text-center py-12 text-slate-400 bg-white border border-gray-100 rounded-2xl shadow-sm">
                    <p className="text-sm font-medium">No assets matching the selected filter.</p>
                  </div>
                );
              }

              return filtered.map((asset) => (
                <AssetCard
                  key={asset._id}
                  asset={asset}
                  isHR={false}
                  canEdit={canEdit(asset)}
                  canDelete={canDelete(asset)}
                  canSubmit={canSubmit(asset)}
                  onEdit={() => openEditForm(asset)}
                  onDelete={() => handleDelete(asset)}
                  onSubmit={() => handleSubmit(asset)}
                  onImageClick={setImgSrc}
                />
              ));
            })()}
          </div>
        )
      )}

      {/* ── HR: sectioned list ────────────────────────────────────────────── */}
      {isHR && (
        assets.length === 0 && !showForm ? (
          <EmptyState />
        ) : (
          <div id="hr-sections-container" className="space-y-4">
            {HR_SECTIONS.map((sec) => {
              const sectionAssets = assets.filter((a) => a.status === sec.key);
              if (sectionAssets.length === 0) return null;
              const isCollapsed = collapsed.has(sec.key);

              return (
                <div key={sec.key} id={`section-${sec.key}`} className="rounded-2xl border border-gray-100 overflow-hidden bg-white shadow-sm">
                  {/* Section header / toggle */}
                  <button
                    onClick={() => toggleSection(sec.key)}
                    className={`w-full flex items-center justify-between px-5 py-3.5 bg-gray-50/30 hover:bg-gray-50 transition-colors ${!isCollapsed ? "border-b border-gray-100" : ""}`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        {sec.label}
                      </span>
                      <span className={`min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-black flex items-center justify-center ${sec.countBg}`}>
                        {sectionAssets.length}
                      </span>
                      {sec.urgent && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-100 uppercase tracking-tighter">
                          <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse"></span>
                          Action Required
                        </span>
                      )}
                    </div>
                    {isCollapsed
                      ? <FaChevronDown size={11} className="text-slate-400" />
                      : <FaChevronUp   size={11} className="text-slate-400" />}
                  </button>

                  {/* Section cards */}
                  {!isCollapsed && (
                    <div className="p-4 space-y-3 bg-white">
                      {sectionAssets.map((asset) => (
                        <AssetCard
                          key={asset._id}
                          asset={asset}
                          isHR={true}
                          canEdit={canEdit(asset)}
                          canDelete={canDelete(asset)}
                          canSubmit={false}
                          onViewDetails={() => openViewDetails(asset)}
                          onEdit={() => openEditForm(asset)}
                          onDelete={() => handleDelete(asset)}
                          onReview={() => setReviewingAsset(asset)}
                          onImageClick={setImgSrc}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {/* ── HR Asset Detail Panel ─────────────────────────────────────────── */}
      {viewingAsset && (
        <AssetDetailPanel
          asset={viewingAsset}
          employee={employee}
          logs={auditLogs[viewingAsset._id] || []}
          onClose={() => setViewingAsset(null)}
          onImageClick={setImgSrc}
        />
      )}

      {/* ── HR Asset Review Modal ─────────────────────────────────────────── */}
      {reviewingAsset && (
        <AssetReviewModal
          asset={reviewingAsset}
          employee={employee}
          onClose={() => setReviewingAsset(null)}
          onImageClick={setImgSrc}
          onApprove={async (remarks, notes) => {
            try {
              await axios.patch(`/assets/${reviewingAsset._id}/approve`, {
                approvalRemarks: remarks,
                verificationNotes: notes
              });
              showSuccess("Asset approved successfully.");
              invalidateAudit(reviewingAsset._id);
              setReviewingAsset(null);
              fetchAssets();
            } catch (err) {
              showError(err.response?.data?.message || "Failed to approve.");
            }
          }}
          onReject={async (rejectionRemark) => {
            try {
              await axios.patch(`/assets/${reviewingAsset._id}/reject`, {
                rejectionRemark
              });
              showSuccess("Asset rejected successfully.");
              invalidateAudit(reviewingAsset._id);
              setReviewingAsset(null);
              fetchAssets();
            } catch (err) {
              showError(err.response?.data?.message || "Failed to reject.");
            }
          }}
        />
      )}

      {/* ── Delete Confirmation ───────────────────────────────────────────── */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete Asset"
        description={`Are you sure you want to delete "${deleteTarget?.assetName}"? This action cannot be undone.`}
        confirmText="Delete"
        confirmColor="bg-rose-600 hover:bg-rose-700"
        icon={<FaTrash className="text-rose-500" />}
        loading={deleting}
      />

      {/* ── Image Viewer ──────────────────────────────────────────────────── */}
      {imgSrc && <ImageViewer src={imgSrc} onClose={() => setImgSrc(null)} />}
    </div>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────
function EmptyState() {
  return (
    <div className="text-center py-16 text-slate-400">
      <FaBox className="mx-auto text-4xl mb-3 opacity-30" />
      <p className="text-sm font-medium">No assets recorded yet.</p>
      <p className="text-xs mt-1 text-slate-300">Click "Add Asset" to record a company asset.</p>
    </div>
  );
}

// ─── Asset Card ───────────────────────────────────────────────────────────────
function AssetCard({
  asset, isHR, canEdit, canDelete, canSubmit,
  onViewDetails, onEdit, onDelete, onSubmit, onReview, onImageClick,
}) {
  const isApproved = asset.status === "Approved";
  const isPending  = asset.status === "PendingApproval";
  const thumbUrl = asset.assetPhoto ? `${SERVER_BASE_URL}/uploads/${asset.assetPhoto}` : null;

  return (
    <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden hover:shadow-md transition-all duration-300">
      <div className="p-5">
        <div className="flex items-start justify-between gap-4">

          {/* Thumbnail */}
          <div
            className={`w-14 h-14 rounded-xl flex-shrink-0 overflow-hidden border border-gray-100 shadow-sm ${thumbUrl ? "cursor-pointer" : ""}`}
            title={thumbUrl ? "Click to enlarge" : undefined}
            onClick={() => thumbUrl && onImageClick?.(thumbUrl)}
          >
            {thumbUrl ? (
              <img src={thumbUrl} alt={asset.assetName} className="w-full h-full object-cover hover:scale-105 transition-transform duration-200" />
            ) : (
              <div className="w-full h-full bg-slate-150 flex items-center justify-center text-slate-300">
                <FaBox size={22} />
              </div>
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-0.5">
              <h4 className="text-sm font-bold text-slate-800">{asset.assetName}</h4>
              <StatusBadge status={asset.status} />
              {isApproved && asset.returnStatus && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-bold border border-blue-100 bg-blue-50 text-blue-700 uppercase tracking-tighter">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mr-1.5"></span>
                  {asset.returnStatus}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 font-medium">
              {asset.assetType}{asset.brandModel ? ` · ${asset.brandModel}` : ""}
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-1 mt-1.5 text-[11px] text-slate-400">
              {asset.assetId && <span>ID: <strong className="text-slate-600">{asset.assetId}</strong></span>}
              <span>Allocated: <strong className="text-slate-600">{fmt(asset.allocationDate)}</strong></span>
              {asset.assetCondition && <span>Condition: <strong className="text-slate-600">{asset.assetCondition}</strong></span>}
              {isHR && asset.submittedAt && <span>Submitted: <strong className="text-slate-600">{fmt(asset.submittedAt)}</strong></span>}
            </div>
            {asset.status === "Rejected" && asset.rejectionRemark && (
              <p className="text-[11px] text-rose-600 mt-1.5 font-medium">Rejection reason: {asset.rejectionRemark}</p>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col items-end gap-2 flex-shrink-0">
            {isHR ? (
              <div className="flex items-center gap-1.5">
                <button onClick={onViewDetails} title="View Details"
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white hover:bg-gray-50 text-slate-600 text-[11px] font-bold rounded-lg border border-gray-200 transition-colors"
                >
                  <FaEye size={11} /> View
                </button>
                {isPending ? (
                  <button onClick={onReview} title="Review Submission"
                    className="flex items-center gap-1.5 px-2.5 py-1.5 bg-primary hover:bg-primary-hover text-white text-[11px] font-bold rounded-lg transition-colors shadow-sm"
                  >
                    <FaClipboardCheck size={11} /> Review
                  </button>
                ) : (
                  <button onClick={onEdit} title="Edit Approved Asset"
                    className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-gray-200 text-slate-600 hover:bg-gray-50 text-[11px] font-bold rounded-lg transition-colors"
                  >
                    <FaEdit size={11} /> Edit
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="flex items-center gap-1.5">
                  {canEdit   && <button onClick={onEdit}   title="Edit"   className="w-8 h-8 flex items-center justify-center rounded-lg bg-white border border-gray-200 text-slate-600 hover:bg-gray-50 transition-colors"><FaEdit  size={12} /></button>}
                  {canDelete && <button onClick={onDelete} title="Delete" className="w-8 h-8 flex items-center justify-center rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors"><FaTrash size={12} /></button>}
                </div>
                {canSubmit && (
                  <button onClick={onSubmit}
                    className="px-3 py-1.5 bg-primary text-white text-xs font-bold rounded-lg hover:bg-primary-hover transition-colors whitespace-nowrap"
                  >
                    Submit for Approval
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Approval metadata strip */}
      {isApproved && asset.approvedByName && (
        <div className="border-t border-gray-100 px-5 py-2.5 bg-gray-50/50">
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-[11px]">
            <span className="text-slate-700 font-semibold flex items-center gap-1">
              <FaCheck size={9} className="text-emerald-500" /> Approved By: {asset.approvedByName}
            </span>
            <span className="text-slate-500">On: {fmtTime(asset.approvedAt)}</span>
            {asset.approvalRemarks && <span className="text-slate-500">Remarks: {asset.approvalRemarks}</span>}
          </div>
        </div>
      )}

      {/* Employee-only status notices */}
      {!isHR && isPending && (
        <div className="border-t border-gray-100 px-5 py-2.5 bg-gray-50/50 flex items-center gap-2.5">
          <FaHourglassHalf className="text-amber-500 flex-shrink-0" size={12} />
          <p className="text-xs text-slate-600 font-medium">Submitted for approval. Awaiting HR review — no changes can be made at this time.</p>
        </div>
      )}
      {!isHR && isApproved && (
        <div className="border-t border-gray-100 px-5 py-2.5 bg-gray-50/50 flex items-center gap-2.5">
          <FaLock className="text-emerald-500 flex-shrink-0" size={12} />
          <p className="text-xs text-slate-600 font-medium">This asset has been verified and approved by HR. Further modifications are not allowed.</p>
        </div>
      )}
    </div>
  );
}

// ─── HR Asset Detail Panel ────────────────────────────────────────────────────
function AssetDetailPanel({ asset, employee, logs, onClose, onImageClick }) {
  const statusCfg = STATUS_CONFIG[asset.status]              || { label: asset.status,       bg: "bg-gray-100 text-gray-600" };
  const returnCfg = RETURN_STATUS_CONFIG[asset.returnStatus] || { label: asset.returnStatus, bg: "bg-gray-100 text-gray-600" };
  const isApproved = asset.status === "Approved";
  const isPending  = asset.status === "PendingApproval";
  const isReturned = asset.returnStatus && asset.returnStatus !== "Allocated";
  const photoUrl   = asset.assetPhoto ? `${SERVER_BASE_URL}/uploads/${asset.assetPhoto}` : null;

  const Field = ({ label, value, span = 1 }) => (
    <div className={span === 2 ? "col-span-2" : ""}>
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">{label}</p>
      <p className="text-sm font-semibold text-slate-700">{value || "—"}</p>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-2xl my-8 overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <FaBox />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">{asset.assetName}</h3>
              <div className="flex items-center gap-2 mt-0.5">
                <StatusBadge status={asset.status} />
                {isApproved && <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${returnCfg.bg}`}>{returnCfg.label}</span>}
              </div>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-rose-500 transition-colors p-1">
            <FaTimes size={18} />
          </button>
        </div>

        <div className="overflow-y-auto max-h-[72vh]">

          {/* Asset photo — clickable */}
          {photoUrl && (
            <div className="px-6 pt-5">
              <div
                className="relative group cursor-pointer rounded-2xl overflow-hidden border border-gray-100 bg-slate-50"
                onClick={() => onImageClick?.(photoUrl)}
              >
                <img src={photoUrl} alt={asset.assetName} className="w-full max-h-52 object-contain" />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                  <FaSearchPlus className="text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" size={22} />
                </div>
              </div>
              <p className="text-[10px] text-slate-400 text-center mt-1.5">Click image to enlarge</p>
            </div>
          )}

          {/* Asset Info */}
          <div className="px-6 py-5 space-y-4">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2"><FaTag /> Asset Information</p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <Field label="Asset Type"        value={asset.assetType} />
              <Field label="Asset Name"        value={asset.assetName} />
              <Field label="Brand / Model"     value={asset.brandModel} />
              <Field label="Asset ID / Serial" value={asset.assetId} />
              <Field label="Allocation Date"   value={fmt(asset.allocationDate)} />
              <Field label="Asset Condition"   value={asset.assetCondition} />
              {asset.remarks && <Field label="Remarks" value={asset.remarks} span={2} />}
            </div>
          </div>

          {/* Submission Info */}
          <div className="px-6 py-5 border-t border-gray-100 space-y-4">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2"><FaUser /> Submission Information</p>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Submitted By"  value={employee?.name || employee?.userId?.name} />
              <Field label="Employee ID"   value={employee?.employeeId} />
              <Field label="Submitted On"  value={asset.submittedAt ? fmtTime(asset.submittedAt) : "Not yet submitted"} />
            </div>
          </div>

          {/* Approval / Rejection Info */}
          {(isApproved || asset.status === "Rejected") && (
            <div className="px-6 py-5 border-t space-y-4 border-gray-100 bg-gray-50/30">
              <p className={`text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 ${isApproved ? "text-emerald-600" : "text-rose-600"}`}>
                <FaShieldAlt /> {isApproved ? "Approval Information" : "Rejection Information"}
              </p>
              <div className="grid grid-cols-2 gap-4">
                {isApproved ? (
                  <>
                    <Field label="Approved By"      value={asset.approvedByName} />
                    <Field label="Approved On"      value={fmtTime(asset.approvedAt)} />
                    {asset.approvalRemarks && <Field label="Approval Remarks" value={asset.approvalRemarks} span={2} />}
                    {asset.verificationNotes && <Field label="Verification Notes" value={asset.verificationNotes} span={2} />}
                  </>
                ) : (
                  <Field label="Rejection Reason" value={asset.rejectionRemark} span={2} />
                )}
              </div>
            </div>
          )}

          {/* Return Info */}
          {isApproved && isReturned && (
            <div className="px-6 py-5 border-t border-gray-100 space-y-4">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2"><FaInfoCircle /> Return Information</p>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Return Status"    value={asset.returnStatus} />
                <Field label="Return Date"      value={fmt(asset.returnDate)} />
                <Field label="Return Condition" value={asset.returnCondition} />
                <Field label="Verified By"      value={asset.returnVerifiedByName} />
                {asset.returnRemarks && <Field label="Return Remarks" value={asset.returnRemarks} span={2} />}
              </div>
            </div>
          )}

          {/* Audit History */}
          <div className="px-6 py-5 border-t border-gray-100 space-y-3">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2"><FaHistory /> Audit History</p>
            {logs.length === 0 ? (
              <p className="text-xs text-slate-400">No audit entries yet.</p>
            ) : (
              <ol className="space-y-2.5">
                {logs.map((log) => (
                  <li key={log._id} className="flex items-start gap-3 text-xs">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 flex-shrink-0" />
                    <div>
                      <span className="font-bold text-slate-700">{log.action}</span>
                      <span className="text-slate-400"> by {log.performedByName} </span>
                      <span className="capitalize text-slate-400">({log.performedByRole})</span>
                      {log.remarks && <span className="text-slate-500"> — {log.remarks}</span>}
                      <p className="text-[10px] text-slate-400 mt-0.5">{fmtTime(log.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-4 border-t border-gray-100 bg-slate-50/50">
          <button onClick={onClose} className="px-5 py-2.5 bg-white border border-gray-200 text-slate-600 hover:bg-gray-50 font-bold rounded-xl text-sm transition-colors">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── HR Asset Review Modal ────────────────────────────────────────────────────
function AssetReviewModal({ asset, employee, onClose, onApprove, onReject, onImageClick }) {
  const [reviewForm, setReviewForm] = useState({
    approvalRemarks: "",
    verificationNotes: "",
    rejectionRemark: "",
  });

  const photoUrl = asset.assetPhoto ? `${SERVER_BASE_URL}/uploads/${asset.assetPhoto}` : null;

  const Field = ({ label, value }) => (
    <div>
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">{label}</p>
      <p className="text-sm font-semibold text-slate-700">{value || "—"}</p>
    </div>
  );

  const handleApprove = () => {
    onApprove(reviewForm.approvalRemarks, reviewForm.verificationNotes);
  };

  const handleReject = () => {
    if (!reviewForm.rejectionRemark.trim()) {
      showError("Rejection remarks are mandatory for rejecting this asset.");
      return;
    }
    onReject(reviewForm.rejectionRemark);
  };

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-3xl my-8 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
              <FaClipboardCheck size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">Asset Verification</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Employee: <span className="font-semibold text-slate-600">{employee?.name || employee?.userId?.name || "Employee"}</span> · Status: <span className="font-semibold text-amber-600">Pending Review</span>
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-rose-500 transition-colors p-1">
            <FaTimes size={18} />
          </button>
        </div>

        <div className="overflow-y-auto max-h-[72vh] grid grid-cols-1 md:grid-cols-2">
          {/* Left Column: Submitted Details & Image Preview */}
          <div className="p-6 border-r border-gray-100 space-y-5">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <FaTag /> Submitted Details
            </p>

            {/* Photo preview */}
            {photoUrl ? (
              <div className="space-y-1">
                <div
                  className="relative group cursor-pointer rounded-xl overflow-hidden border border-gray-100 bg-slate-50"
                  onClick={() => onImageClick?.(photoUrl)}
                  title="Click to enlarge"
                >
                  <img src={photoUrl} alt={asset.assetName} className="w-full max-h-40 object-contain mx-auto" />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                    <FaSearchPlus className="text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" size={18} />
                  </div>
                </div>
                <p className="text-[9px] text-slate-400 text-center">Click image to enlarge</p>
              </div>
            ) : (
              <div className="w-full h-32 bg-slate-50 rounded-xl border border-gray-100 flex flex-col items-center justify-center text-slate-300">
                <FaBox size={24} />
                <p className="text-[10px] mt-1 font-medium">No photo uploaded</p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <Field label="Asset Type" value={asset.assetType} />
              <Field label="Asset Name" value={asset.assetName} />
              <Field label="Brand / Model" value={asset.brandModel} />
              <Field label="Asset ID" value={asset.assetId} />
              <Field label="Allocation Date" value={fmt(asset.allocationDate)} />
              <Field label="Condition" value={asset.assetCondition} />
              <div className="col-span-2">
                <Field label="Remarks" value={asset.remarks} />
              </div>
            </div>
          </div>

          {/* Right Column: HR Review Form */}
          <div className="p-6 bg-slate-50/50 space-y-4">
            <p className="text-[10px] font-bold text-primary uppercase tracking-widest flex items-center gap-2">
              <FaShieldAlt /> HR Review Section
            </p>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">
                Approval Remarks (Optional)
              </label>
              <textarea
                rows={2}
                value={reviewForm.approvalRemarks}
                onChange={(e) => setReviewForm(p => ({ ...p, approvalRemarks: e.target.value }))}
                placeholder="Remarks when approving this asset..."
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium resize-none bg-white"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">
                Verification Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={reviewForm.verificationNotes}
                onChange={(e) => setReviewForm(p => ({ ...p, verificationNotes: e.target.value }))}
                placeholder="Verification checklist or auditing notes..."
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/10 focus:border-primary font-medium resize-none bg-white"
              />
            </div>

            <div className="pt-2 border-t border-gray-100">
              <label className="block text-[10px] font-bold text-rose-500 uppercase tracking-wide mb-1.5">
                Rejection Remarks (Mandatory for rejection)
              </label>
              <textarea
                rows={2}
                value={reviewForm.rejectionRemark}
                onChange={(e) => setReviewForm(p => ({ ...p, rejectionRemark: e.target.value }))}
                placeholder="Reason for rejection (e.g. invalid photo, incorrect ID)..."
                className="w-full px-3 py-2 border border-red-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/10 focus:border-rose-500 font-medium resize-none bg-white"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-slate-50/50">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-white border border-gray-200 text-slate-600 hover:bg-gray-50 font-bold rounded-xl text-sm transition-colors"
          >
            Cancel
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={handleReject}
              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-sm transition-colors shadow-sm"
            >
              Reject Asset
            </button>
            <button
              onClick={handleApprove}
              className="px-5 py-2.5 bg-primary hover:bg-primary-hover text-white font-bold rounded-xl text-sm transition-colors shadow-sm"
            >
              Approve Asset
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Image Viewer ─────────────────────────────────────────────────────────────
function ImageViewer({ src, onClose }) {
  const [scale, setScale] = useState(1);
  const [downloading, setDownloading] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const zoom = (delta) =>
    setScale((s) => Math.min(3, Math.max(0.25, parseFloat((s + delta).toFixed(2)))));

  const handleDownload = async () => {
    try {
      setDownloading(true);
      const res  = await fetch(src);
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement("a");
      a.href     = url;
      a.download = src.split("/").pop().split("?")[0] || "asset-image";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      window.open(src, "_blank"); // fallback
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[500] bg-black/95 flex flex-col select-none" onClick={onClose}>

      {/* Controls */}
      <div
        className="flex items-center justify-between px-6 py-3 bg-black/40 backdrop-blur-sm flex-shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2">
          <button
            onClick={() => zoom(-0.25)}
            disabled={scale <= 0.25}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors disabled:opacity-30"
          >
            <FaSearchMinus size={12} />
          </button>
          <span className="text-white text-xs font-bold min-w-[44px] text-center">
            {Math.round(scale * 100)}%
          </span>
          <button
            onClick={() => zoom(0.25)}
            disabled={scale >= 3}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors disabled:opacity-30"
          >
            <FaSearchPlus size={12} />
          </button>
          <div className="w-px h-5 bg-white/20 mx-1" />
          
          <button
            onClick={toggleFullscreen}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-lg transition-colors"
          >
            {isFullscreen ? <FaCompress size={11} /> : <FaExpand size={11} />}
            {isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          </button>

          <button
            onClick={handleDownload}
            disabled={downloading}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50"
          >
            <FaDownload size={11} />
            {downloading ? "Downloading…" : "Download"}
          </button>
        </div>
        <button
          onClick={onClose}
          className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/10 hover:bg-rose-500 text-white transition-colors"
        >
          <FaTimes size={14} />
        </button>
      </div>

      {/* Image */}
      <div
        className="flex-1 overflow-auto flex items-center justify-center p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={src}
          alt="Asset"
          style={{ transform: `scale(${scale})`, transformOrigin: "center", transition: "transform 0.15s ease" }}
          className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
          draggable={false}
        />
      </div>

      <p className="text-center text-white/25 text-[11px] pb-3 flex-shrink-0">
        Press ESC or click outside to close
      </p>
    </div>
  );
}


