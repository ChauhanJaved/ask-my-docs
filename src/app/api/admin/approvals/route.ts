import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/auth-guards";

export async function GET(request: Request) {
  const auth = await requirePlatformAdmin();
  if ("error" in auth) return auth.error;

  const { adminSupabase } = auth;
  const { searchParams } = new URL(request.url);
  const statusFilter = searchParams.get("status") || "pending";
  const queryText = (searchParams.get("q") || "").trim().toLowerCase();

  try {
    const { data: profiles, error } = await adminSupabase
      .from("profiles")
      .select(
        `
        id,
        email,
        full_name,
        role,
        organization_id,
        onboarding_completed,
        approval_status,
        is_platform_admin,
        signup_note,
        approved_at,
        rejected_at,
        rejection_reason,
        created_at,
        organizations (
          id,
          name
        )
      `
      )
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const allRows = (profiles || []).map((row) => {
      const org = Array.isArray(row.organizations)
        ? row.organizations[0]
        : row.organizations;
      return {
        id: row.id,
        email: row.email,
        full_name: row.full_name,
        role: row.role,
        organization_id: row.organization_id,
        organization_name: org?.name || null,
        onboarding_completed: row.onboarding_completed,
        approval_status: row.approval_status as "pending" | "approved" | "rejected",
        is_platform_admin: row.is_platform_admin,
        signup_note: row.signup_note,
        approved_at: row.approved_at,
        rejected_at: row.rejected_at,
        rejection_reason: row.rejection_reason,
        created_at: row.created_at,
      };
    });

    const counts = {
      pending: allRows.filter((r) => r.approval_status === "pending").length,
      approved: allRows.filter((r) => r.approval_status === "approved").length,
      rejected: allRows.filter((r) => r.approval_status === "rejected").length,
      all: allRows.length,
    };

    const filtered = allRows.filter((row) => {
      const matchesStatus =
        statusFilter === "all" || row.approval_status === statusFilter;
      if (!matchesStatus) return false;

      if (!queryText) return true;
      return (
        (row.email || "").toLowerCase().includes(queryText) ||
        (row.full_name || "").toLowerCase().includes(queryText) ||
        (row.organization_name || "").toLowerCase().includes(queryText) ||
        (row.signup_note || "").toLowerCase().includes(queryText)
      );
    });

    return NextResponse.json({ users: filtered, counts });
  } catch (err) {
    console.error("[GET /api/admin/approvals] Error:", err);
    return NextResponse.json(
      { error: "Failed to load approval requests" },
      { status: 500 }
    );
  }
}
