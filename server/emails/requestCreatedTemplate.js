import { formatDateIST, formatDateOnlyIST } from "../utils/dateUtils.js";

/**
 * requestCreatedTemplate.js
 * Email template sent when a new leave/WFH/half-day request is submitted.
 *
 * @param {Object} params
 * @param {string} params.employeeName     - Full name of the requester
 * @param {string} params.requestId        - MongoDB _id of the Leave document
 * @param {string} params.requestType      - 'LEAVE' | 'WFH' | 'HALF_DAY'
 * @param {string} [params.leaveCategory]  - 'SICK' | 'CASUAL' | 'ANNUAL'
 * @param {string} [params.halfDaySession] - 'FIRST_HALF' | 'SECOND_HALF'
 * @param {string} params.startDate        - ISO date string
 * @param {string} params.endDate          - ISO date string
 * @param {string} params.reason           - Reason for the request
 * @param {string} params.submittedAt      - ISO timestamp
 * @param {string} params.submittedByRole  - 'employee' | 'manager'
 * @returns {string} HTML string
 */
export const requestCreatedTemplate = ({
  employeeName,
  requestId,
  requestType,
  leaveCategory,
  halfDaySession,
  startDate,
  endDate,
  reason,
  submittedAt,
  submittedByRole,
}) => {
  let typeDisplay = {
    LEAVE: 'Leave Request',
    WFH: 'Work From Home Request',
    HALF_DAY: 'Half Day Request',
  }[requestType] || requestType;

  if (requestType === 'LEAVE' && leaveCategory) {
    typeDisplay = `${typeDisplay} (${leaveCategory})`;
  } else if (requestType === 'HALF_DAY' && halfDaySession) {
    typeDisplay = `${typeDisplay} (${halfDaySession.replace('_', ' ')})`;
  }

  const fmtDate = (iso) => formatDateOnlyIST(iso);

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>New ${typeLabel}</title>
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
                    <h2 style="margin:0;color:#ffffff;font-size:18px;font-weight:600;letter-spacing:0.5px;">New Request</h2>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px 32px;">
              <p style="margin:0 0 16px;color:#1e293b;font-size:16px;line-height:1.5;">Hello,</p>
              <p style="margin:0 0 24px;color:#334155;font-size:15px;line-height:1.6;">
                A new <strong>${typeDisplay}</strong> has been submitted by <strong>${employeeName}</strong>. 
                Below are the details:
              </p>

              <!-- Details Table -->
              <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;margin-bottom:32px;">
                <tr>
                  <td style="padding:20px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td width="40%" style="padding-bottom:12px;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;">Type</td>
                        <td style="padding-bottom:12px;color:#1e293b;font-size:14px;font-weight:600;">${typeDisplay}</td>
                      </tr>
                      <tr>
                        <td style="padding-bottom:12px;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;">Duration</td>
                        <td style="padding-bottom:12px;color:#1e293b;font-size:14px;">${fmtDate(startDate)} to ${fmtDate(endDate)}</td>
                      </tr>
                      <tr>
                        <td style="padding-bottom:12px;color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;">Reason</td>
                        <td style="padding-bottom:12px;color:#1e293b;font-size:14px;">${reason || '-'}</td>
                      </tr>
                      <tr>
                        <td style="color:#64748b;font-size:13px;font-weight:600;text-transform:uppercase;">Submitted At</td>
                        <td style="color:#1e293b;font-size:14px;">${fmtDate(submittedAt)}</td>
                      </tr>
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
