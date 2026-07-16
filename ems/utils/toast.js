import { toast } from "react-toastify";

const ToastContent = ({ title, message }) => (
  <div>
    <div className="font-bold text-sm mb-0.5">{title}</div>
    <div className="text-xs opacity-90">{message}</div>
  </div>
);

export const showSuccess = (message, title = "Success") => {
  toast.success(<ToastContent title={title} message={message} />, {
    position: "top-right",
    autoClose: 4000,
  });
};

export const showError = (message, title = "Error") => {
  toast.error(<ToastContent title={title} message={message} />, {
    position: "top-right",
    autoClose: 5000,
  });
};

export const showWarning = (message, title = "Warning") => {
  toast.warning(<ToastContent title={title} message={message} />, {
    position: "top-right",
    autoClose: 4000,
  });
};

export const showInfo = (message, title = "Info") => {
  toast.info(<ToastContent title={title} message={message} />, {
    position: "top-right",
    autoClose: 4000,
  });
};

export default {
  success: showSuccess,
  error: showError,
  warning: showWarning,
  info: showInfo,
};
