import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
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

    const { email, role } = await req.json();

    if (!email || typeof email !== "string" || !email.trim()) {
      return NextResponse.json({ error: "Email address is required" }, { status: 400 });
    }

    const inviteRole = role === "admin" ? "admin" : "member";
    const cleanEmail = email.trim().toLowerCase();

    // 1. Get inviter's profile & organization details
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("organization_id, role, full_name, email")
      .eq("id", user.id)
      .single();

    if (profileError || !profile || !profile.organization_id) {
      return NextResponse.json({ error: "Workspace profile not found" }, { status: 400 });
    }

    // Check permissions (Only Owner or Admin can manage team invites)
    if (profile.role !== "owner" && profile.role !== "admin") {
      return NextResponse.json({ error: "Only workspace Owners and Admins can invite team members" }, { status: 403 });
    }

    // Fetch org name
    const { data: org } = await supabase
      .from("organizations")
      .select("name")
      .eq("id", profile.organization_id)
      .single();

    const orgName = org?.name || siteConfig.defaultWorkspaceName;
    const inviterName = profile.full_name || profile.email || "A team administrator";

    const adminSupabase = createAdminClient();

    // 2. Check if user is already an active member of ANY organization (Approach B)
    const { data: existingMember } = await adminSupabase
      .from("profiles")
      .select("id, organization_id")
      .ilike("email", cleanEmail)
      .maybeSingle();

    if (existingMember) {
      if (existingMember.organization_id === profile.organization_id) {
        return NextResponse.json({ error: "User with this email is already a member of this workspace" }, { status: 400 });
      } else {
        return NextResponse.json({ error: "User with this email is already a member of another organization" }, { status: 400 });
      }
    }

    // Check if user has an active pending invitation to another organization
    const { data: existingInvite } = await adminSupabase
      .from("invitations")
      .select("id, organization_id")
      .ilike("email", cleanEmail)
      .eq("status", "pending")
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();

    if (existingInvite && existingInvite.organization_id !== profile.organization_id) {
      return NextResponse.json({ error: "User with this email already has a pending invitation to another organization" }, { status: 400 });
    }

    // 3. Upsert invitation in Supabase DB
    const { data: invitation, error: insertError } = await supabase
      .from("invitations")
      .upsert(
        {
          organization_id: profile.organization_id,
          email: cleanEmail,
          role: inviteRole,
          invited_by: user.id,
          status: "pending",
          created_at: new Date().toISOString(),
          expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        },
        { onConflict: "organization_id,email" }
      )
      .select()
      .single();

    if (insertError) {
      console.error("Invitation DB Insert Error:", insertError);
      return NextResponse.json({ error: insertError.message || "Failed to save invitation" }, { status: 500 });
    }

    const appUrl = siteConfig.url;
    const inviteUrl = `${appUrl}/accept-invite?token=${invitation.token}`;

    // 4. Send invitation email via Supabase Edge Function
    let emailSent = false;
    let emailMessage = "";

    const emailResult = await sendEmailViaEdgeFunction({
      type: "team_invite",
      to: cleanEmail,
      orgName,
      inviterName,
      inviteRole,
      inviteUrl,
      isReminder: false,
    });

    if (emailResult.success) {
      emailSent = true;
      emailMessage = `Invitation email sent successfully to ${cleanEmail}`;
    } else {
      console.error("Edge function send-email error:", emailResult.error);
      emailMessage = `Invitation saved, but email delivery failed: ${emailResult.error}`;
    }

    return NextResponse.json({
      success: true,
      invitation,
      inviteUrl,
      emailSent,
      message: emailMessage,
    });
  } catch (err) {
    console.error("API /api/team/invite error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
