import { SERVER_BASE_URL } from '@/config/apiConfig';
import { FaFileAlt, FaCheckCircle, FaTimesCircle, FaClock, FaEye, FaUpload } from 'react-icons/fa';


const DocumentCard = ({ 
  name, 
  icon: Icon = FaFileAlt, 
  status, 
  remarks,
  path, 
  onUpload, 
  onView,
  uploading
}) => {
  const getStatusBadge = (status) => {
    switch (status) {
      case "Verified":
        return {
          color: "bg-green-100 text-green-700 border-green-200",
          icon: <FaCheckCircle className="mr-1" />,
          label: "Verified"
        };
      case "Rejected":
        return {
          color: "bg-red-100 text-red-700 border-red-200",
          icon: <FaTimesCircle className="mr-1" />,
          label: "Rejected"
        };
      case "Pending":
      default:
        return {
          color: "bg-amber-100 text-amber-700 border-amber-200",
          icon: <FaClock className="mr-1" />,
          label: "Pending"
        };
    }
  };

  const badge = path ? getStatusBadge(status) : null;

  return (
    <div className="border border-gray-100 rounded-2xl p-4 hover:border-primary hover:bg-primary/5 transition-all duration-300 group shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center text-gray-400 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
            <Icon size={20} />
          </div>
          <div>
            <h3 className="font-bold text-[#212121] text-xs">{name}</h3>
            {path ? (
              <>
                <div className={`mt-0.5 inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-bold border ${badge.color}`}>
                  {badge.icon}
                  {badge.label}
                </div>
                {status === "Rejected" && remarks && (
                  <p className="text-[9px] text-rose-600 mt-1 font-medium bg-rose-50 px-2 py-0.5 rounded-lg border border-rose-100">
                    Reason: {remarks}
                  </p>
                )}
              </>
            ) : (
              <p className="text-[10px] text-[#64748B] mt-0.5">Not Uploaded</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {path && (
            <button
              type="button"
              onClick={() => onView ? onView(path) : window.open(`${SERVER_BASE_URL}/uploads/${encodeURIComponent(path)}`, '_blank')}
              className="p-2 text-[#64748B] hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
              title="View Document"
            >
              <FaEye size={18} />
            </button>
          )}
          <label className={`flex items-center gap-2 px-4 py-2 bg-primary text-white text-xs font-bold rounded-xl hover:bg-primary-hover transition-all shadow-sm cursor-pointer ${uploading ? 'opacity-50 cursor-not-allowed' : ''}`}>
             <FaUpload size={14} />
            {uploading ? "Uploading..." : path ? "Replace" : "Upload"}
            <input
              type="file"
              className="hidden"
              onChange={onUpload}
              disabled={uploading}
              accept=".pdf,image/*"
            />
          </label>
        </div>
      </div>
    </div>
  );
};

export default DocumentCard;
