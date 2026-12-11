import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/auth-guards";
import { sendEmailViaEdgeFunction } from "@/lib/email-edge";

export async function POST(
  request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const auth = await requirePlatformAdmin();
  if ("error" in auth) return auth.error;

  const { user: adminUser, adminSupabase } = auth;
  const { userId } = await context.params;

  if (userId === adminUser.id) {
    return NextResponse.json(
      { error: "You cannot reject your own administrator account." },
      { status: 400 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const reason =
      typeof body.reason === "string" && body.reason.trim()
        ? body.reason.trim().slice(0, 500)
        : null;
    const shouldSendEmail = body.sendEmail !== false;

    const { data: targetProfile, error: fetchError } = await adminSupabase
      .from("profiles")
      .select("id, email, full_name, is_platform_admin")
      .eq("id", userId)
      .maybeSingle();

    if (fetchError || !targetProfile) {
      return NextResponse.json({ error: "User profile not found" }, { status: 404 });
    }

    if (targetProfile.is_platform_admin) {
      return NextResponse.json(
        { error: "Cannot reject another platform administrator." },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();

    const { error: updateError } = await adminSupabase
      .from("profiles")
      .update({
        approval_status: "rejected",
        rejected_at: nowIso,
        rejection_reason: reason,
        updated_at: nowIso,
      })
      .eq("id", userId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    let emailSent = false;
    let emailError: string | null = null;

    if (shouldSendEmail) {
      const emailResult = await sendEmailViaEdgeFunction({
        type: "account_rejected",
        to: targetProfile.email,
        fullName: targetProfile.full_name || undefined,
        reason,
      });
      emailSent = emailResult.success;
      emailError = emailResult.error || null;
    }

    return NextResponse.json({
      success: true,
      emailSent,
      emailError,
    });
  } catch (err) {
    console.error("[POST /api/admin/approvals/[userId]/reject] Error:", err);
    return NextResponse.json(
      { error: "Failed to reject user" },
      { status: 500 }
    );
  }
}
