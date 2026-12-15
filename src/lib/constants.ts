import { siteConfig } from "@/config/site";

/**
 * Central email configuration constants derived from siteConfig and environment overrides.
 */
export const EMAIL_CONFIG = {
  COMPANY_EMAIL: process.env.SUPPORT_EMAIL?.trim() || siteConfig.support.email,
  DEFAULT_FROM_NAME: process.env.RESEND_FROM_NAME?.trim() || siteConfig.support.name,

  /**
   * Returns the formatted email sender string.
   * Priority:
   * 1. process.env.RESEND_FROM_EMAIL (if specified in environment)
   * 2. "<support.name> <<support.email>>"
   */
  get FROM_EMAIL(): string {
    if (process.env.RESEND_FROM_EMAIL && process.env.RESEND_FROM_EMAIL.trim() !== "") {
      return process.env.RESEND_FROM_EMAIL.trim();
    }
    return `${this.DEFAULT_FROM_NAME} <${this.COMPANY_EMAIL}>`;
  },
};
