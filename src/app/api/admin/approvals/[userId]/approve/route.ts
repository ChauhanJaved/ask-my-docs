import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/auth-guards";
import { sendEmailViaEdgeFunction } from "@/lib/email-edge";

export async function POST(
  _request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const auth = await requirePlatformAdmin();
  if ("error" in auth) return auth.error;

  const { user: adminUser, adminSupabase } = auth;
  const { userId } = await context.params;

  try {
    const { data: targetProfile, error: fetchError } = await adminSupabase
      .from("profiles")
      .select("id, email, full_name, approval_status")
      .eq("id", userId)
      .maybeSingle();

    if (fetchError || !targetProfile) {
      return NextResponse.json({ error: "User profile not found" }, { status: 404 });
    }

    const nowIso = new Date().toISOString();

    const { error: updateError } = await adminSupabase
      .from("profiles")
      .update({
        approval_status: "approved",
        approved_at: nowIso,
        approved_by: adminUser.id,
        rejected_at: null,
        rejection_reason: null,
        updated_at: nowIso,
      })
      .eq("id", userId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    const emailResult = await sendEmailViaEdgeFunction({
      type: "account_approved",
      to: targetProfile.email,
      fullName: targetProfile.full_name || undefined,
    });

    return NextResponse.json({
      success: true,
      emailSent: emailResult.success,
      emailError: emailResult.error || null,
    });
  } catch (err) {
    console.error("[POST /api/admin/approvals/[userId]/approve] Error:", err);
    return NextResponse.json(
      { error: "Failed to approve user" },
      { status: 500 }
    );
  }
}
