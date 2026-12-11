import { createAdminClient } from "@/utils/supabase/admin";

export type SendEmailPayload =
  | {
      type: "signup_welcome";
      to: string;
      fullName?: string;
      appUrl?: string;
    }
  | {
      type: "admin_new_signup";
      to?: string;
      fullName?: string;
      userEmail: string;
      signupNote?: string | null;
      provider?: string;
      createdAt?: string;
      appUrl?: string;
    }
  | {
      type: "account_approved";
      to: string;
      fullName?: string;
      appUrl?: string;
    }
  | {
      type: "account_rejected";
      to: string;
      fullName?: string;
      reason?: string | null;
      appUrl?: string;
    }
  | {
      type: "team_invite";
      to: string;
      orgName: string;
      inviterName: string;
      inviteRole: string;
      inviteUrl: string;
      isReminder?: boolean;
    };

export async function sendEmailViaEdgeFunction(
  payload: SendEmailPayload
): Promise<{ success: boolean; error?: string }> {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    return {
      success: false,
      error: "SUPABASE_SERVICE_ROLE_KEY is not configured.",
    };
  }

  try {
    const adminSupabase = createAdminClient();
    const { data, error } = await adminSupabase.functions.invoke("send-email", {
      body: {
        ...payload,
        appUrl:
          ("appUrl" in payload ? payload.appUrl : undefined) ||
          process.env.NEXT_PUBLIC_APP_URL ||
          "http://localhost:3000",
      },
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
      },
    });

    if (error) {
      console.error("[sendEmailViaEdgeFunction] Edge function error:", error);
      return {
        success: false,
        error: error.message || "Failed to invoke send-email Edge Function",
      };
    }

    if (data && typeof data === "object" && "error" in data && data.error) {
      return {
        success: false,
        error: String(data.error),
      };
    }

    return { success: true };
  } catch (err) {
    console.error("[sendEmailViaEdgeFunction] Unexpected error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to send email",
    };
  }
}
