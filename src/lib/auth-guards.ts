import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";

export type ApprovalStatus = "pending" | "approved" | "rejected";

export async function requireApprovedUser(
  supabase: ReturnType<typeof createClient>,
  userId: string
) {
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, organization_id, role, approval_status")
    .eq("id", userId)
    .maybeSingle();

  if (error || !profile) {
    return {
      error: NextResponse.json({ error: "Profile not found" }, { status: 400 }),
    } as const;
  }

  if (profile.approval_status !== "approved") {
    return {
      error: NextResponse.json(
        {
          error: "Your account is awaiting administrator approval.",
          code: "APPROVAL_REQUIRED",
          approvalStatus: profile.approval_status,
        },
        { status: 403 }
      ),
    } as const;
  }

  return { profile } as const;
}

export async function requirePlatformAdmin() {
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    } as const;
  }

  const adminSupabase = createAdminClient();
  const { data: profile, error: profileError } = await adminSupabase
    .from("profiles")
    .select("id, email, full_name, is_platform_admin")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile || profile.is_platform_admin !== true) {
    return {
      error: NextResponse.json(
        { error: "Forbidden: Platform administrator access required" },
        { status: 403 }
      ),
    } as const;
  }

  return { user, profile, adminSupabase } as const;
}
