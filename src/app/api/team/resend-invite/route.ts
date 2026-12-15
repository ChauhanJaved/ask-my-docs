import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { sendEmailViaEdgeFunction } from "@/lib/email-edge";
import { requireApprovedUser } from "@/lib/auth-guards";
import { siteConfig } from "@/config/site";

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const approvalCheck = await requireApprovedUser(supabase, user.id);
    if ("error" in approvalCheck) {
      return approvalCheck.error;
    }

    const { invitationId } = await req.json();

    if (!invitationId) {
      return NextResponse.json({ error: "Invitation ID is required" }, { status: 400 });
    }

    // 1. Get user profile and verify admin/owner rights
    const { data: profile } = await supabase
      .from("profiles")
      .select("organization_id, role, full_name, email")
      .eq("id", user.id)
      .single();

    if (!profile || (profile.role !== "owner" && profile.role !== "admin")) {
      return NextResponse.json({ error: "Unauthorized to manage team invites" }, { status: 403 });
    }

    // 2. Fetch target invitation
    const { data: invitation, error: fetchError } = await supabase
      .from("invitations")
      .select("id, email, role, token, organization_id")
      .eq("id", invitationId)
      .eq("organization_id", profile.organization_id)
      .single();

    if (fetchError || !invitation) {
      return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
    }

    // Refresh expiration date
    const { data: updatedInvite, error: updateError } = await supabase
      .from("invitations")
      .update({
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        status: "pending",
      })
      .eq("id", invitationId)
      .select()
      .single();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    // Fetch org name
    const { data: org } = await supabase
      .from("organizations")
      .select("name")
      .eq("id", profile.organization_id)
      .single();

    const orgName = org?.name || siteConfig.defaultWorkspaceName;
    const inviterName = profile.full_name || profile.email || "A team administrator";
    const appUrl = siteConfig.url;
    const inviteUrl = `${appUrl}/accept-invite?token=${invitation.token}`;

    let emailSent = false;
    let message = "";

    const emailResult = await sendEmailViaEdgeFunction({
      type: "team_invite",
      to: invitation.email,
      orgName,
      inviterName,
      inviteRole: invitation.role,
      inviteUrl,
      isReminder: true,
    });

    if (emailResult.success) {
      emailSent = true;
      message = `Invitation email re-sent successfully to ${invitation.email}`;
    } else {
      console.error("Edge function send-email error:", emailResult.error);
      message = `Invitation refreshed, but email sending failed: ${emailResult.error}`;
    }

    return NextResponse.json({
      success: true,
      invitation: updatedInvite,
      inviteUrl,
      emailSent,
      message,
    });
  } catch (err) {
    console.error("Resend invite error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
