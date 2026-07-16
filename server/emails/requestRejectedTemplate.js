import { formatDateIST, formatDateOnlyIST } from "../utils/dateUtils.js";

/**
 * requestRejectedTemplate.js
 * Email template sent when a leave/WFH/half-day request is rejected.
 *
 * @param {Object} params
 * @param {string} params.employeeName    - Name of the request owner
 * @param {string} params.requestId       - MongoDB _id of the Leave document
 * @param {string} params.requestType     - 'LEAVE' | 'WFH' | 'HALF_DAY'
 * @param {string} params.startDate       - ISO date
 * @param {string} params.endDate         - ISO date
 * @param {string} params.rejectedByName  - Name of the person who rejected
 * @param {string} params.rejectedByRole  - 'MANAGER' | 'HR'
 * @param {string} params.rejectedAt      - ISO timestamp
 * @param {string} [params.reason]        - Rejection reason / override reason
 * @returns {string} HTML string
 */
export const requestRejectedTemplate = ({
  employeeName,
  requestId,
  requestType,
  startDate,
  endDate,
  rejectedByName,
  rejectedByRole,
  rejectedAt,
  reason,
}) => {
  const typeLabel = {
    LEAVE: 'Leave Request',
    WFH: 'Work From Home Request',
    HALF_DAY: 'Half Day Request',
  }[requestType] || requestType;

  const fmtDate = (iso) => formatDateOnlyIST(iso);

  const fmtDateTime = (iso) => formatDateIST(iso);

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Request Rejected</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f7fa;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f4f7fa;padding:20px 0;">
    <tr>
      <td align="center">
        <table width="600" border="0" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 4px 12px rgba(0,0,0,0.1);">
          
          <!-- Header -->
          <tr>
            <td style="background-color:#4f46e5;padding:24px 32px;">
              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="left" valign="middle">
                    <img src="https://hrms.akoode.in/logo.svg" alt="Akoode HRMS" width="140" style="display:block;border:0;">
                  </td>
                  <td align="right" valign="middle">
                    <h2 style="margin:0;color:#ffffff;font-size:18px;font-weight:600;letter-spacing:0.5px;">Update</h2>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Status Badge Layer -->
          <tr>
            <td style="padding:32px 32px 0;">
              <div style="display:inline-block;background-color:#fef2f2;color:#dc2626;border:1px solid #ef4444;padding:8px 20px;border-radius:999px;font-size:14px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;">
                Rejected
              </div>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:24px 32px 40px;">
              <p style="margin:0 0 16px;color:#1e293b;font-size:16px;line-height:1.5;">Hello <strong>${employeeName}</strong>,</p>
              <p style="margin:0 0 24px;color:#334155;font-size:15px;line-height:1.6;">
                Your <strong>${typeLabel}</strong> has been <strong>rejected</strong> by <strong>${rejectedByName}</strong> (${rejectedByRole}).
              </p>

              <!-- Details Table -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;margin-bottom:32px;">
                <tr>
                  <td style="padding:20px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td width="40%" style="padding-bottom:12px;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;">Type</td>
                        <td style="padding-bottom:12px;color:#1e293b;font-size:14px;font-weight:600;">${typeLabel}</td>
                      </tr>
                      <tr>
                        <td style="padding-bottom:12px;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;">Duration</td>
                        <td style="padding-bottom:12px;color:#1e293b;font-size:14px;">${fmtDate(startDate)} to ${fmtDate(endDate)}</td>
                      </tr>
                      <tr>
                        <td style="padding-bottom:12px;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;">Rejected By</td>
                        <td style="padding-bottom:12px;color:#1e293b;font-size:14px;">${rejectedByName} (${rejectedByRole})</td>
                      </tr>
                      <tr>
                        <td style="padding-bottom:12px;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;">Rejected At</td>
                        <td style="padding-bottom:12px;color:#1e293b;font-size:14px;">${fmtDateTime(rejectedAt)}</td>
                      </tr>
                      ${reason ? `
                      <tr>
                        <td style="padding-top:12px;border-top:1px solid #e2e8f0;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;">Reason</td>
                        <td style="padding-top:12px;border-top:1px solid #e2e8f0;color:#1e293b;font-size:14px;font-style:italic;">${reason}</td>
                      </tr>` : ''}
                    </table>
                  </td>
                </tr>
              </table>

              <!-- CTA Button -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center">
                    <a href="https://hrms.akoode.in" style="display:inline-block;padding:14px 32px;background-color:#4f46e5;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;border-radius:6px;box-shadow:0 2px 4px rgba(79,70,229,0.3);">
                      View Request
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:32px 0 0;color:#94a3b8;font-size:12px;text-align:center;line-height:1.6;">
                This is an automated notification from the Akoode HRMS system.<br>Please do not reply to this email.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#f8fafc;padding:24px 32px;border-top:1px solid #e2e8f0;">
              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" style="color:#94a3b8;font-size:12px;">
                    &copy; ${new Date().getFullYear()} Akoode HRMS. All rights reserved.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};
