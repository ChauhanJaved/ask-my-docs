import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { notifyPendingSignupIfNeeded } from "@/lib/pending-signup";

export async function POST() {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const provider =
      typeof user.app_metadata?.provider === "string"
        ? user.app_metadata.provider
        : "email";

    const result = await notifyPendingSignupIfNeeded(user.id, provider);

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (err) {
    console.error("[API /api/auth/notify-pending-signup] Error:", err);
    return NextResponse.json(
      { error: "Failed to notify pending signup" },
      { status: 500 }
    );
  }
}
