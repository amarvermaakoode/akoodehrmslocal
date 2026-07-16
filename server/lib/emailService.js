import logger from "../utils/logger.js";
import sgMail from '@sendgrid/mail';
import dotenv from 'dotenv';
import { emailConfig } from "../config/emailConfig.js";
dotenv.config();

/**
 * Generic SendGrid email sender.
 */
export const sendEmail = async ({ to, subject, html, text }) => {
  if (!emailConfig.enabled) {
    logger.info("[EmailService] Emails are disabled via config");
    return true;
  }

  // Read config at runtime to avoid ESM race conditions with dotenv
  logger.info(`[EmailService] Working with EMAIL_FROM: ${process.env.EMAIL_FROM}`);
  const apiKey = (process.env.SENDGRID_API_KEY || "").trim();
  const fromEmail = (process.env.EMAIL_FROM || "hr@akoode.in").trim();
  logger.info(`[EmailService] Using sender email: ${fromEmail}`);

  if (!apiKey) {
    logger.error("[EmailService] CRITICAL: SENDGRID_API_KEY is not defined in environment.");
    return false;
  }

  if (!to) {
    logger.error("[EmailService] ABORTED: No recipient (to) provided.");
    return false;
  }

  logger.info(`[EmailService] Sending email to ${to}`);

  // Set API Key dynamically to ensure it's loaded
  sgMail.setApiKey(apiKey);

  const msg = {
    to: to.trim(),
    from: {
      email: fromEmail,
      name: "PeopleSphere HRMS"
    },
    replyTo: fromEmail,
    subject: subject.trim(),
    ...(html && { html }),
    ...(text && { text }),
    trackingSettings: {
      clickTracking: { enable: false, enableText: false },
      openTracking: { enable: false }
    }
  };

  try {
    logger.info(`[EmailService] Attempting to send email to ${to.trim()} with subject: ${subject.trim()}`);
    const [response] = await sgMail.send(msg);

    if (response.statusCode >= 200 && response.statusCode < 300) {
      logger.info(`[EmailService] Email sent successfully to ${to.trim()}`);
      return true;
    } else {
      logger.warn(`[EmailService] Unexpected Status from SendGrid for ${to.trim()}: ${response.statusCode}`);
      logger.error("[EmailService] SendGrid Error response:", response.body);
      return false;
    }
  } catch (error) {
    logger.error(`[EmailService] Email failed to ${to.trim()}: ${error.message}`);
    if (error.response) {
      logger.error("[EmailService] SendGrid Error Detail:", error.response.body);
    }
    return false;
  }
};

import { getWelcomeEmailHtml, getActionEmailHtml, getAdminResetPasswordHtml } from "./emailTemplates.js";

/**
 * Send a welcome email to a newly created employee.
 */
export const sendEmployeeWelcomeEmail = async (email, password, name) => {
  if (!email || !password || !name) {
    logger.error("[EmailService] Missing required data for welcome email:", { email, name });
    return false;
  }

  logger.info("[Email] Sending Welcome Template (New UI)");
  const html = getWelcomeEmailHtml({ name, email, tempPassword: password });
  const text = `Welcome to PeopleSphere, ${name}!\n\nYour account has been created successfully.\n\nLogin Credentials:\nEmail: ${email}\nTemporary Password: ${password}\n\nLogin at: ${(process.env.FRONTEND_URL || 'https://hrms.akoode.in').replace(/\/$/, '')}/login\n\nNote: Please change your password after your first login.`;

  return await sendEmail({
    to: email,
    subject: `Welcome to PeopleSphere - Your Account is Ready`,
    html,
    text
  });
};

/**
 * Send an admin-initiated password reset email to an employee.
 */
export const sendAdminResetPasswordEmail = async (email, password, name) => {
  if (!email || !password || !name) {
    logger.error("[EmailService] Missing required data for admin reset password email:", { email, name });
    return false;
  }

  logger.info(`[EmailService] Sending Admin Reset Password email to ${email}`);

  const html = getAdminResetPasswordHtml({
    employeeName: name,
    email: email,
    newPassword: password
  });
  const text = `Hello ${name},\n\nYour PeopleSphere account password has been reset by an administrator.\n\nNew Credentials:\nEmail: ${email}\nNew Password: ${password}\n\nPlease login at: ${process.env.FRONTEND_URL || 'https://hrms.akoode.in'}/login and change your password immediately.`;

  return await sendEmail({
    to: email,
    subject: `PeopleSphere | Your Password Has Been Reset`,
    html,
    text
  });
};



/**
 * Send a notification email to an employee when their request status changes.
 */
export const sendActionNotificationEmail = async (email, data, customSubject = null) => {
  const html = getActionEmailHtml(data);
  const statusLabel = data.newStatus.charAt(0).toUpperCase() + data.newStatus.slice(1).toLowerCase();
  const text = `Update on your Request: ${data.requestType}\n\nHello ${data.employeeName},\nYour request has been ${statusLabel} by ${data.actionByName}.\n\nDetails:\nStatus: ${statusLabel}\nComments: ${data.comment || 'N/A'}\n\n${data.subMessage || ''}`;

  return await sendEmail({
    to: email,
    subject: customSubject || `PeopleSphere | Request ${statusLabel}`,
    html,
    text
  });
};



