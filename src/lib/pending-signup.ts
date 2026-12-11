import { createAdminClient } from "@/utils/supabase/admin";
import { sendEmailViaEdgeFunction } from "@/lib/email-edge";

/**
 * Atomically claims the one-time signup notification slot for a pending user
 * and dispatches both the user welcome email and admin alert via Edge Function.
 */
export async function notifyPendingSignupIfNeeded(
  userId: string,
  providerHint?: string
): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const adminSupabase = createAdminClient();
  const claimedAt = new Date().toISOString();

  // Atomic check-and-set prevents duplicate emails across concurrent callbacks/page loads
  const { data: claimedProfile, error: claimError } = await adminSupabase
    .from("profiles")
    .update({ signup_notified_at: claimedAt })
    .eq("id", userId)
    .eq("approval_status", "pending")
    .is("signup_notified_at", null)
    .select("id, email, full_name, signup_note, created_at")
    .maybeSingle();

  if (claimError) {
    console.error("[notifyPendingSignupIfNeeded] Claim error:", claimError);
    return { sent: false, error: claimError.message };
  }

  if (!claimedProfile) {
    return { sent: false, skipped: true };
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const [welcomeRes, adminRes] = await Promise.all([
    sendEmailViaEdgeFunction({
      type: "signup_welcome",
      to: claimedProfile.email,
      fullName: claimedProfile.full_name || undefined,
      appUrl,
    }),
    sendEmailViaEdgeFunction({
      type: "admin_new_signup",
      userEmail: claimedProfile.email,
      fullName: claimedProfile.full_name || undefined,
      signupNote: claimedProfile.signup_note,
      provider: providerHint || "email",
      createdAt: claimedProfile.created_at,
      appUrl,
    }),
  ]);

  if (!welcomeRes.success && !adminRes.success) {
    // Roll back claim so a transient secret/network issue can retry cleanly
    await adminSupabase
      .from("profiles")
      .update({ signup_notified_at: null })
      .eq("id", userId)
      .eq("signup_notified_at", claimedAt);

    return {
      sent: false,
      error: adminRes.error || welcomeRes.error || "Email dispatch failed",
    };
  }

  return { sent: true };
}
