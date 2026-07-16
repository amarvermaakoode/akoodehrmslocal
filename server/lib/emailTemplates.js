/**
 * emailTemplates.js
 * Consolidated Professional Email Design System for PeopleSphere HRMS.
 * 
 * DESIGN RULES:
 * 1. Table-based layout (Outlook/Gmail compatibility)
 * 2. Inline CSS only
 * 3. No Flexbox or Grid
 * 4. CTA fallback links for accessibility
 */
import dotenv from 'dotenv';
dotenv.config();
import { formatDateIST, formatDateOnlyIST, formatDateTimeIST } from "../utils/dateUtils.js";

const BASE_URL = (process.env.FRONTEND_URL || 'https://hrms.akoode.in').replace(/\/$/, '');
// Use PNG for best compatibility across email clients (Outlook/Gmail)
const LOGO_URL = `${BASE_URL}/akoodelogo.svg`;


const BRAND_COLOR = "#474972";
const BG_COLOR = "#f1f5f9";
const CARD_BG = "#ffffff";
const TEXT_COLOR = "#334155";
const LIGHT_TEXT = "#64748b";
const BORDER_COLOR = "#e2e8f0";
const FONT_STACK = "Arial, 'Helvetica Neue', Helvetica, sans-serif";

/**
 * Common Wrapper for all Emails
 */
const baseEmailLayout = ({ title, contentHtml, ctaText, ctaUrl, previewText }) => {
  const currentYear = new Date().getFullYear();

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:${BG_COLOR};font-family:${FONT_STACK};-webkit-font-smoothing:antialiased;">
  <span style="display:none;font-size:0;line-height:0;color:${BG_COLOR};">${previewText || title}</span>
  <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:${BG_COLOR};padding:40px 0;">
    <tr>
      <td align="center">
        <!-- Main Container -->
        <table width="600" border="0" cellpadding="0" cellspacing="0" style="background-color:${CARD_BG};border-radius:12px;overflow:hidden;box-shadow:0 4px 12px rgba(0,0,0,0.05);width:600px;max-width:600px;">
          
          <!-- Header -->
          <tr>
            <td bgcolor="${BRAND_COLOR}" style="background-color:${BRAND_COLOR};padding:25px 40px;border-bottom:3px solid #585C9C;text-align:left;">
              <table width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="left">
                    <img src="${LOGO_URL}" alt="Akoode Logo" width="140" style="display:block;border:0;" />
                  </td>
                  <td align="right" style="color:#ffffff;font-size:14px;font-weight:600;text-transform:uppercase;letter-spacing:1px;">
                    HRMS System
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Content Body -->
          <tr>
            <td style="padding:40px 40px 30px 40px;">
              ${contentHtml}
            </td>
          </tr>

          <!-- CTA Section -->
          ${ctaText && ctaUrl ? `
          <tr>
            <td style="padding:0 40px 40px 40px;text-align:center;">
              <table border="0" cellpadding="0" cellspacing="0" style="margin:0 auto;">
                <tr>
                  <td align="center" style="background-color:${BRAND_COLOR};border-radius:6px;">
                    <a href="${ctaUrl}" target="_blank" style="display:inline-block;padding:14px 32px;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;letter-spacing:0.5px;">
                      ${ctaText}
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:24px 0 0;color:${LIGHT_TEXT};font-size:12px;line-height:1.5;">
                If the button doesn't work, copy and paste this URL:<br>
                <a href="${ctaUrl}" style="color:${BRAND_COLOR};text-decoration:none;word-break:break-all;">${ctaUrl}</a>
              </p>
            </td>
          </tr>
          ` : ''}

          <!-- Footer -->
          <tr>
            <td style="background-color:#f8fafc;padding:32px 40px;border-top:1px solid ${BORDER_COLOR};text-align:center;">
              <p style="margin:0 0 8px;color:${LIGHT_TEXT};font-size:12px;font-weight:600;">PeopleSphere HRMS</p>
              <p style="margin:0 0 16px;color:#7782BA;font-size:11px;line-height:1.6;">
                This is an automated email. Please do not reply.<br>
                (c) ${currentYear} Akoode Technologies. All rights reserved.
              </p>
              <p style="margin:0;color:#7782BA;font-size:11px;">
                <strong>Powered by Akoode Technologies</strong>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
};


/**
 * 1. Welcome Email Template
 */
export const getWelcomeEmailHtml = ({ name, email, tempPassword }) => {
  const contentHtml = `
    <h1 style="margin:0 0 10px;color:${BRAND_COLOR};font-size:24px;font-weight:700;">Welcome to PeopleSphere</h1>
    <p style="margin:0 0 16px;color:${TEXT_COLOR};font-size:15px;line-height:1.6;">Hello ${name},</p>
    <p style="margin:0 0 24px;color:${TEXT_COLOR};font-size:15px;line-height:1.6;">Your employee account has been created successfully. You can now access the PeopleSphere HRMS portal using the credentials below.</p>
    
    <!-- Info Card -->
    <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f7f8fc;border:1px solid ${BORDER_COLOR};border-radius:8px;margin-bottom:24px;">
      <tr>
        <td style="padding:24px;">
          <table width="100%" border="0" cellpadding="0" cellspacing="0">
            <tr>
              <td width="30%" style="color:${LIGHT_TEXT};font-size:13px;font-weight:700;padding-bottom:12px;text-transform:uppercase;letter-spacing:0.5px;">EMAIL</td>
              <td style="color:${BRAND_COLOR};font-size:15px;font-weight:700;padding-bottom:12px;">${email}</td>
            </tr>
            <tr>
              <td style="color:${LIGHT_TEXT};font-size:13px;font-weight:700;padding-bottom:4px;text-transform:uppercase;letter-spacing:0.5px;">PASSWORD</td>
              <td style="color:#b45309;font-size:16px;font-weight:700;font-family:monospace;padding-bottom:4px;letter-spacing:1px;">${tempPassword}</td>
            </tr>
            <tr>
              <td colspan="2" style="color:#b45309;font-size:12px;font-style:italic;padding-top:4px;">
                Temporary password (expires after first login)
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#fff4e5;border-left:4px solid #f59e0b;margin-bottom:24px;">
      <tr>
        <td style="padding:16px;color:#92400e;font-size:14px;line-height:1.5;">
          <strong style="color:#b45309;">Security Note:</strong> For your protection, please change your password immediately after your first login. Do not share these credentials with anyone.
        </td>
      </tr>
    </table>
  `;

  return baseEmailLayout({
    title: "Welcome to PeopleSphere",
    previewText: `Welcome ${name}! Your account is ready.`,
    contentHtml,
    ctaText: "Login to PeopleSphere",
    ctaUrl: `${BASE_URL}/login`
  });
};


/**
 * 2. Admin Reset Password Template
 */
export const getAdminResetPasswordHtml = ({ employeeName, email, newPassword }) => {
  const contentHtml = `
    <h1 style="margin:0 0 10px;color:${BRAND_COLOR};font-size:24px;font-weight:700;">Password Reset by Admin</h1>
    <p style="margin:0 0 16px;color:${TEXT_COLOR};font-size:15px;line-height:1.6;">Hello <strong>${employeeName}</strong>,</p>
    <p style="margin:0 0 24px;color:${TEXT_COLOR};font-size:15px;line-height:1.6;">Your account password has been reset by the administrator. Please use the credentials below to access your account.</p>
    
    <!-- Credentials Box -->
    <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f7f8fc;border-left:4px solid #585C9C;border-radius:6px;margin:20px 0;">
      <tr>
        <td style="padding:15px;">
          <p style="margin:5px 0;color:${TEXT_COLOR};font-size:14px;"><strong>Email:</strong> ${email}</p>
          <p style="margin:5px 0;color:${TEXT_COLOR};font-size:14px;"><strong>New Password:</strong> ${newPassword}</p>
        </td>
      </tr>
    </table>

    <!-- Warning -->
    <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#fef2f2;border-left:4px solid #e53e3e;margin:20px 0;">
      <tr>
        <td style="padding:12px;">
          <p style="margin:0;color:#c53030;font-size:13px;line-height:1.4;">
            For security reasons, please change your password immediately after login.
          </p>
        </td>
      </tr>
    </table>
  `;

  return baseEmailLayout({
    title: "Password Reset",
    previewText: "Your password has been reset by an administrator",
    contentHtml,
    ctaText: "Login to Your Account",
    ctaUrl: `${BASE_URL}/login`
  });
};




/**
 * 3. Time Request Email Template (Leave/WFH/Half-Day)
 */
export const getRequestEmailHtml = ({
  employeeName,
  requestId,
  requestType,
  leaveCategory,
  halfDaySession,
  startDate,
  endDate,
  reason,
  submittedAt
}) => {
  const typeLabel = {
    LEAVE: 'Leave Request',
    WFH: 'Work From Home Request',
    HALF_DAY: 'Half Day Request',
  }[requestType] || 'Request';

  const formatDate = (iso) => formatDateOnlyIST(iso);

  const contentHtml = `
    <h1 style="margin:0 0 20px;color:${TEXT_COLOR};font-size:22px;font-weight:700;">New ${typeLabel}</h1>
    <p style="margin:0 0 24px;color:${TEXT_COLOR};font-size:15px;line-height:1.6;">
      A new <strong>${typeLabel}</strong> has been submitted by <strong>${employeeName}</strong>. 
      Please review the details below:
    </p>

    <!-- Info Card -->
    <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;border:1px solid ${BORDER_COLOR};border-radius:12px;margin-bottom:32px;">
      <tr>
        <td style="padding:24px;">
          <table width="100%" border="0" cellpadding="0" cellspacing="0">
            <tr>
              <td width="35%" style="color:${LIGHT_TEXT};font-size:12px;font-weight:700;padding-bottom:12px;text-transform:uppercase;">Type</td>
              <td style="color:${TEXT_COLOR};font-size:14px;font-weight:600;padding-bottom:12px;">${typeLabel} ${leaveCategory ? `(${leaveCategory})` : ''}</td>
            </tr>
            ${halfDaySession ? `
            <tr>
              <td style="color:${LIGHT_TEXT};font-size:12px;font-weight:700;padding-bottom:12px;text-transform:uppercase;">Session</td>
              <td style="color:${TEXT_COLOR};font-size:14px;font-weight:600;padding-bottom:12px;">${halfDaySession.replace('_', ' ')}</td>
            </tr>` : ''}
            <tr>
              <td style="color:${LIGHT_TEXT};font-size:12px;font-weight:700;padding-bottom:12px;text-transform:uppercase;">Duration</td>
              <td style="color:${TEXT_COLOR};font-size:14px;font-weight:600;padding-bottom:12px;">${formatDate(startDate)} to ${formatDate(endDate)}</td>
            </tr>
            <tr>
              <td style="color:${LIGHT_TEXT};font-size:12px;font-weight:700;padding-bottom:12px;text-transform:uppercase;">Reason</td>
              <td style="color:${TEXT_COLOR};font-size:14px;line-height:1.5;padding-bottom:12px;">${reason || '-'}</td>
            </tr>
            <tr>
              <td style="color:${LIGHT_TEXT};font-size:12px;font-weight:700;padding-bottom:0;text-transform:uppercase;">Submitted At</td>
              <td style="color:${TEXT_COLOR};font-size:13px;padding-bottom:0;">${formatDateTimeIST(submittedAt)}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  `;

  return baseEmailLayout({
    title: `New ${typeLabel} - ${employeeName}`,
    previewText: `New ${typeLabel} from ${employeeName} is pending review.`,
    contentHtml,
    ctaText: "View Request Details",
    ctaUrl: BASE_URL
  });
};

/**
 * 4. Action Notification Template (Approved/Rejected)
 */
export const getActionEmailHtml = ({
  employeeName,
  requestType,
  newStatus,
  actionByName,
  actionByRole,
  comment,
  startDate,
  endDate,
  subMessage
}) => {
  const typeLabel = {
    LEAVE: 'Leave Request',
    WFH: 'Work From Home Request',
    HALF_DAY: 'Half Day Request',
  }[requestType] || 'Request';

  const isApproved = newStatus.toLowerCase() === 'approved';
  const statusColor = isApproved ? "#059669" : "#dc2626";
  const statusBg = isApproved ? "#ecfdf5" : "#fef2f2";
  const statusBorder = isApproved ? "#10b981" : "#ef4444";

  const formatDate = (iso) => formatDateOnlyIST(iso);

  const contentHtml = `
    <h1 style="margin:0 0 24px;color:${TEXT_COLOR};font-size:22px;font-weight:700;">Request Update</h1>
    <p style="margin:0 0 16px;color:${TEXT_COLOR};font-size:15px;line-height:1.6;">Hello <strong>${employeeName}</strong>,</p>
    <p style="margin:0 0 24px;color:${TEXT_COLOR};font-size:15px;line-height:1.6;">
      Your <strong>${typeLabel}</strong> for <strong>${formatDate(startDate)} to ${formatDate(endDate)}</strong> has been processed.
      ${subMessage ? `<br><br><span style="padding:10px; display:block; border-left:4px solid ${BRAND_COLOR}; background:#f8fafc; font-style:italic;">${subMessage}</span>` : ''}
    </p>

    <!-- Status Badge -->
    <table border="0" cellpadding="0" cellspacing="0" style="margin-bottom:32px;">
      <tr>
        <td style="background-color:${statusBg};border:1px solid ${statusBorder};padding:8px 24px;border-radius:999px;color:${statusColor};font-size:14px;font-weight:700;text-transform:uppercase;letter-spacing:1px;">
          ${newStatus}
        </td>
      </tr>
    </table>

    <!-- Detail Box -->
    <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;border:1px solid ${BORDER_COLOR};border-radius:12px;margin-bottom:32px;">
      <tr>
        <td style="padding:24px;">
          <table width="100%" border="0" cellpadding="0" cellspacing="0">
            <tr>
              <td width="35%" style="color:${LIGHT_TEXT};font-size:12px;font-weight:700;padding-bottom:12px;text-transform:uppercase;">Processed By</td>
              <td style="color:${TEXT_COLOR};font-size:14px;font-weight:600;padding-bottom:12px;">${actionByName} (${actionByRole})</td>
            </tr>
            ${comment ? `
            <tr>
              <td style="color:${LIGHT_TEXT};font-size:12px;font-weight:700;padding-bottom:0;text-transform:uppercase;">Comments</td>
              <td style="color:${TEXT_COLOR};font-size:14px;line-height:1.5;padding-bottom:0;font-style:italic;">"${comment}"</td>
            </tr>` : ''}
          </table>
        </td>
      </tr>
    </table>
  `;

  return baseEmailLayout({
    title: `Request ${newStatus} - PeopleSphere`,
    previewText: `Your ${typeLabel} has been ${newStatus.toLowerCase()}.`,
    contentHtml,
    ctaText: "Check Dashboard",
    ctaUrl: BASE_URL
  });
};

/**
 * 5. ID Card Verification OTP Email
 */
export const getIdCardOtpEmailHtml = ({ requesterName, otp, employeeName, expiresInMinutes = 5 }) => {
  const contentHtml = `
    <h1 style="margin:0 0 10px;color:${BRAND_COLOR};font-size:24px;font-weight:700;">ID Card Verification</h1>
    <p style="margin:0 0 16px;color:${TEXT_COLOR};font-size:15px;line-height:1.6;">Hello <strong>${requesterName}</strong>,</p>
    <p style="margin:0 0 24px;color:${TEXT_COLOR};font-size:15px;line-height:1.6;">
      Your verification request for employee <strong>${employeeName}</strong> has been received.
      Use the OTP below to complete the identity verification process.
    </p>

    <!-- OTP Box -->
    <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f0f4ff;border:2px solid ${BRAND_COLOR};border-radius:10px;margin-bottom:24px;">
      <tr>
        <td style="padding:28px;text-align:center;">
          <p style="margin:0 0 8px;color:${LIGHT_TEXT};font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:1px;">Your One-Time Password</p>
          <p style="margin:0;color:${BRAND_COLOR};font-size:42px;font-weight:800;font-family:monospace;letter-spacing:10px;">${otp}</p>
        </td>
      </tr>
    </table>

    <!-- Warning -->
    <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#fff4e5;border-left:4px solid #f59e0b;margin-bottom:24px;">
      <tr>
        <td style="padding:14px 16px;color:#92400e;font-size:13px;line-height:1.6;">
          <strong>Important:</strong> This OTP is valid for <strong>${expiresInMinutes} minutes</strong> only.
          Do not share this code with anyone. If you did not request this, please ignore this email.
        </td>
      </tr>
    </table>
  `;

  return baseEmailLayout({
    title: "ID Card Verification OTP",
    previewText: `Your OTP for ID card verification: ${otp}`,
    contentHtml,
    ctaText: null,
    ctaUrl: null
  });
};


/**
 * 6. Leave Request Submission Confirmation Email
 */
export const getLeaveConfirmationEmailHtml = ({
  employeeName,
  requestType,
  leaveCategory,
  halfDaySession,
  startDate,
  endDate,
  reason,
  submittedAt
}) => {
  const typeLabel = {
    LEAVE: 'Leave Request',
    WFH: 'Work From Home Request',
    HALF_DAY: 'Half Day Request',
  }[requestType] || 'Request';

  const formatDate = (iso) => formatDateOnlyIST(iso);

  const contentHtml = `
    <h1 style="margin:0 0 10px;color:${BRAND_COLOR};font-size:24px;font-weight:700;">Request Submitted</h1>
    <p style="margin:0 0 16px;color:${TEXT_COLOR};font-size:15px;line-height:1.6;">Hello <strong>${employeeName}</strong>,</p>
    <p style="margin:0 0 24px;color:${TEXT_COLOR};font-size:15px;line-height:1.6;">Your <strong>${typeLabel}</strong> has been successfully submitted and is pending review.</p>
    
    <!-- Info Card -->
    <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;border:1px solid ${BORDER_COLOR};border-radius:12px;margin-bottom:32px;">
      <tr>
        <td style="padding:24px;">
          <table width="100%" border="0" cellpadding="0" cellspacing="0">
            <tr>
              <td width="35%" style="color:${LIGHT_TEXT};font-size:12px;font-weight:700;padding-bottom:12px;text-transform:uppercase;">Type</td>
              <td style="color:${TEXT_COLOR};font-size:14px;font-weight:600;padding-bottom:12px;">${typeLabel} ${leaveCategory ? `(${leaveCategory})` : ''}</td>
            </tr>
            ${halfDaySession ? `
            <tr>
              <td style="color:${LIGHT_TEXT};font-size:12px;font-weight:700;padding-bottom:12px;text-transform:uppercase;">Session</td>
              <td style="color:${TEXT_COLOR};font-size:14px;font-weight:600;padding-bottom:12px;">${halfDaySession.replace('_', ' ')}</td>
            </tr>` : ''}
            <tr>
              <td style="color:${LIGHT_TEXT};font-size:12px;font-weight:700;padding-bottom:12px;text-transform:uppercase;">Duration</td>
              <td style="color:${TEXT_COLOR};font-size:14px;font-weight:600;padding-bottom:12px;">${formatDate(startDate)} to ${formatDate(endDate)}</td>
            </tr>
            <tr>
              <td style="color:${LIGHT_TEXT};font-size:12px;font-weight:700;padding-bottom:12px;text-transform:uppercase;">Reason</td>
              <td style="color:${TEXT_COLOR};font-size:14px;line-height:1.5;padding-bottom:12px;">${reason || '-'}</td>
            </tr>
            <tr>
              <td style="color:${LIGHT_TEXT};font-size:12px;font-weight:700;padding-bottom:0;text-transform:uppercase;">Submitted At</td>
              <td style="color:${TEXT_COLOR};font-size:13px;padding-bottom:0;">${formatDateTimeIST(submittedAt)}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  `;

  return baseEmailLayout({
    title: "Request Submitted - PeopleSphere",
    previewText: `Your ${typeLabel.toLowerCase()} has been submitted.`,
    contentHtml,
    ctaText: "View Dashboard",
    ctaUrl: BASE_URL
  });
};


// Legacy exports for backward compatibility during transition
export const timeRequestEmailHtml = getRequestEmailHtml;
export const actionNotificationEmailHtml = getActionEmailHtml;

