import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const DEFAULT_APP_NAME = "FTChat";
const DEFAULT_SUPPORT_EMAIL = "support@example.com";

interface EmailBrandingConfig {
  appName: string;
  supportName: string;
  supportEmail: string;
}

type EmailType =
  | "signup_welcome"
  | "admin_new_signup"
  | "account_approved"
  | "account_rejected"
  | "team_invite";

interface EmailRequestBody {
  type: EmailType;
  to?: string;
  fullName?: string;
  userEmail?: string;
  signupNote?: string | null;
  provider?: string;
  createdAt?: string;
  reason?: string | null;
  appUrl?: string;
  orgName?: string;
  inviterName?: string;
  inviteRole?: string;
  inviteUrl?: string;
  isReminder?: boolean;
}

function escapeHtml(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function constantTimeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function wrapEmailLayout(title: string, badge: string, bodyHtml: string, footerText: string) {
  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8">
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f4f5; margin: 0; padding: 40px 20px; }
      .container { max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 12px; padding: 32px; border: 1px solid #e4e4e7; box-shadow: 0 4px 6px rgba(0,0,0,0.05); }
      .header { font-size: 20px; font-weight: 700; color: #18181b; margin-bottom: 12px; }
      .badge { display: inline-block; background-color: #e0e7ff; color: #4338ca; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 20px; }
      .body-text { font-size: 15px; color: #52525b; line-height: 1.6; margin: 0 0 18px; }
      .info-box { background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin: 16px 0 22px; font-size: 14px; color: #334155; }
      .cta-btn { display: inline-block; background-color: #4f46e5; color: #ffffff !important; font-weight: 600; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-size: 14px; text-align: center; }
      .footer { margin-top: 28px; font-size: 12px; color: #a1a1aa; border-top: 1px solid #f4f4f5; padding-top: 16px; line-height: 1.5; }
    </style>
  </head>
  <body>
    <div class="container">
      <div class="header">${escapeHtml(title)}</div>
      <div class="badge">${escapeHtml(badge)}</div>
      ${bodyHtml}
      <div class="footer">${escapeHtml(footerText)}</div>
    </div>
  </body>
</html>`;
}

function buildEmail(
  body: EmailRequestBody,
  appUrl: string,
  adminEmail: string,
  branding: EmailBrandingConfig
) {
  const { appName, supportName, supportEmail } = branding;
  const safeName = escapeHtml(body.fullName || "there");
  const cleanBaseUrl = appUrl.replace(/\/+$/, "");
  const defaultWorkspaceName = `${appName} Workspace`;

  switch (body.type) {
    case "signup_welcome": {
      if (!body.to) throw new Error("Missing recipient 'to' for signup_welcome");
      const statusUrl = `${cleanBaseUrl}/pending-approval`;
      return {
        to: [body.to],
        subject: `Welcome to ${appName} — Your account is under review`,
        html: wrapEmailLayout(
          `Welcome to ${appName}`,
          "Pending Approval",
          `
          <p class="body-text">Hi ${safeName},</p>
          <p class="body-text">
            Thanks for creating an ${escapeHtml(appName)} account! To keep our platform secure and ensure the best onboarding experience, our team reviews new workspace requests before unlocking dashboard access.
          </p>
          <div class="info-box">
            <strong>What happens next?</strong><br>
            • Your account is currently in the review queue.<br>
            • Once approved, you'll receive an email notification immediately.<br>
            • You'll then unlock full access to your Free Trial workspace (100 AI messages/month, 2 documents, 1 widget).
          </div>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${escapeHtml(statusUrl)}" class="cta-btn">Check Account Status</a>
          </div>
          `,
          `Sent by ${supportName} (${supportEmail}). If you have questions, simply reply to this email.`
        ),
      };
    }

    case "admin_new_signup": {
      const targetAdmin = body.to || adminEmail;
      const reviewUrl = `${cleanBaseUrl}/admin/approvals`;
      const safeUserEmail = escapeHtml(body.userEmail || "Unknown");
      const safeProvider = escapeHtml(body.provider || "email");
      const safeCreated = escapeHtml(body.createdAt || new Date().toISOString());
      const safeNote = body.signupNote ? escapeHtml(body.signupNote) : "<em>No note provided</em>";

      return {
        to: [targetAdmin],
        subject: `New ${appName} signup awaiting approval: ${body.userEmail || body.fullName || "New User"}`,
        html: wrapEmailLayout(
          "New User Approval Request",
          "Action Required",
          `
          <p class="body-text">A new user has signed up for ${escapeHtml(appName)} and is waiting for your permission to access the dashboard.</p>
          <div class="info-box">
            <strong>Name:</strong> ${safeName}<br>
            <strong>Email:</strong> ${safeUserEmail}<br>
            <strong>Sign-up Method:</strong> ${safeProvider}<br>
            <strong>Requested At:</strong> ${safeCreated}<br>
            <strong>Use Case / Note:</strong> ${safeNote}
          </div>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${escapeHtml(reviewUrl)}" class="cta-btn">Review in Admin Panel</a>
          </div>
          `,
          "For security, approvals are confirmed inside the Admin Panel rather than via single-click email links."
        ),
      };
    }

    case "account_approved": {
      if (!body.to) throw new Error("Missing recipient 'to' for account_approved");
      const startUrl = `${cleanBaseUrl}/onboarding`;
      return {
        to: [body.to],
        subject: `Your ${appName} account is approved — welcome aboard!`,
        html: wrapEmailLayout(
          `You're Approved for ${appName}!`,
          "Access Granted",
          `
          <p class="body-text">Hi ${safeName},</p>
          <p class="body-text">
            Great news! Your ${escapeHtml(appName)} account has been approved by ${escapeHtml(supportName)}. Your Free Trial dashboard is now unlocked and ready to use.
          </p>
          <div class="info-box">
            <strong>Included in your Free Trial plan:</strong><br>
            • 100 AI Messages / month<br>
            • 2 Uploaded Documents<br>
            • 1 Embeddable Widget &amp; 1 Team Seat
          </div>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${escapeHtml(startUrl)}" class="cta-btn">Launch Your Dashboard</a>
          </div>
          `,
          `Sent by ${supportName} (${supportEmail}).`
        ),
      };
    }

    case "account_rejected": {
      if (!body.to) throw new Error("Missing recipient 'to' for account_rejected");
      const reasonBlock = body.reason
        ? `<div class="info-box"><strong>Note from our team:</strong><br>${escapeHtml(body.reason)}</div>`
        : "";
      return {
        to: [body.to],
        subject: `Update on your ${appName} access request`,
        html: wrapEmailLayout(
          `${appName} Access Request Update`,
          "Request Declined",
          `
          <p class="body-text">Hi ${safeName},</p>
          <p class="body-text">
            Thank you for your interest in ${escapeHtml(appName)}. At this time, we were unable to approve your access request.
          </p>
          ${reasonBlock}
          <p class="body-text">
            If you believe this was a mistake or would like to share more details about your use case, please reply to this email or reach out to ${escapeHtml(supportEmail)}.
          </p>
          `,
          `Sent by ${supportName} (${supportEmail}).`
        ),
      };
    }

    case "team_invite": {
      if (!body.to || !body.inviteUrl) {
        throw new Error("Missing 'to' or 'inviteUrl' for team_invite");
      }
      const rawOrgName = body.orgName || defaultWorkspaceName;
      const orgName = escapeHtml(rawOrgName);
      const inviterName = escapeHtml(body.inviterName || "A team administrator");
      const inviteRole = escapeHtml((body.inviteRole || "member").toUpperCase());
      const inviteUrl = escapeHtml(body.inviteUrl);
      const isReminder = Boolean(body.isReminder);

      return {
        to: [body.to],
        subject: isReminder
          ? `Reminder: You've been invited to join ${rawOrgName} on ${appName}`
          : `You've been invited to join ${rawOrgName} on ${appName}`,
        html: wrapEmailLayout(
          isReminder ? `Invitation Reminder: Join ${rawOrgName}` : `Join ${rawOrgName} on ${appName}`,
          `Role: ${inviteRole}`,
          `
          <p class="body-text">
            ${isReminder ? "This is a reminder that " : ""}<strong>${inviterName}</strong> has invited you to join the <strong>${orgName}</strong> team workspace as an <strong>${inviteRole}</strong> on ${escapeHtml(appName)}.
          </p>
          <p class="body-text">
            Click the button below to accept your invitation and access your team dashboard:
          </p>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${inviteUrl}" class="cta-btn">Accept Invitation &amp; Join Team</a>
          </div>
          <p class="body-text" style="font-size: 13px; color: #71717a;">
            Or copy and paste this URL into your browser:<br>
            <a href="${inviteUrl}" style="color: #4f46e5; word-break: break-all;">${inviteUrl}</a>
          </p>
          `,
          "This invitation expires in 7 days. If you were not expecting this invite, you can safely ignore this email."
        ),
      };
    }

    default:
      throw new Error(`Unsupported email type: ${String((body as { type?: unknown }).type)}`);
  }
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const resendApiKey = Deno.env.get("RESEND_API_KEY") || "";

    if (!supabaseUrl || !supabaseServiceKey) {
      return jsonResponse({ error: "Supabase environment variables missing" }, 500);
    }

    const authHeader = req.headers.get("Authorization") || "";
    const bearerToken = authHeader.replace(/^Bearer\s+/i, "").trim();

    if (!bearerToken) {
      return jsonResponse({ error: "Missing Authorization header" }, 401);
    }

    // Authorize either trusted server-to-server service_role caller OR authenticated platform admin
    let authorized = constantTimeEqual(bearerToken, supabaseServiceKey);
    if (!authorized) {
      const adminSupabase = createClient(supabaseUrl, supabaseServiceKey);
      const {
        data: { user },
        error: userError,
      } = await adminSupabase.auth.getUser(bearerToken);

      if (!userError && user) {
        const { data: profile } = await adminSupabase
          .from("profiles")
          .select("is_platform_admin")
          .eq("id", user.id)
          .maybeSingle();

        if (profile?.is_platform_admin === true) {
          authorized = true;
        }
      }
    }

    if (!authorized) {
      return jsonResponse({ error: "Forbidden" }, 403);
    }

    if (!resendApiKey || resendApiKey.includes("your_resend_api_key")) {
      return jsonResponse(
        { error: "RESEND_API_KEY is not configured in Supabase Edge Function secrets." },
        500
      );
    }

    const body = (await req.json()) as EmailRequestBody;
    const appName = Deno.env.get("APP_NAME")?.trim() || DEFAULT_APP_NAME;
    const supportEmail = Deno.env.get("SUPPORT_EMAIL")?.trim() || DEFAULT_SUPPORT_EMAIL;
    const supportName = Deno.env.get("SUPPORT_NAME")?.trim() || `${appName} Support`;
    const defaultFromEmail = `${supportName} <${supportEmail}>`;
    const fromEmail = Deno.env.get("RESEND_FROM_EMAIL")?.trim() || defaultFromEmail;
    const adminEmail = Deno.env.get("ADMIN_NOTIFICATION_EMAIL")?.trim() || supportEmail;
    const replyToEmail = Deno.env.get("RESEND_REPLY_TO_EMAIL")?.trim() || supportEmail;
    const appUrl = body.appUrl || Deno.env.get("APP_URL")?.trim() || "http://localhost:3000";

    const built = buildEmail(body, appUrl, adminEmail, {
      appName,
      supportName,
      supportEmail,
    });

    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: built.to,
        reply_to: replyToEmail,
        subject: built.subject,
        html: built.html,
      }),
    });

    const resendData = await resendRes.json().catch(() => ({}));

    if (!resendRes.ok) {
      console.error("[send-email] Resend API error:", resendData);
      return jsonResponse(
        {
          error: resendData?.message || "Resend API rejected the email request",
          details: resendData,
        },
        resendRes.status >= 400 ? resendRes.status : 502
      );
    }

    return jsonResponse({ success: true, id: resendData?.id || null });
  } catch (err) {
    console.error("[send-email] Unhandled error:", err);
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Internal server error" },
      500
    );
  }
});
