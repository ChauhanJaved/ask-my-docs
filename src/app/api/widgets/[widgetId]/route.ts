import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { canManageBotSettings } from "@/lib/permissions";
import {
  normalizeAllowedDomains,
  sanitizeHexColor,
} from "@/lib/widget-utils";

async function getAuthenticatedBotManager() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    } as const;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("organization_id, role, approval_status")
    .eq("id", user.id)
    .single();

  if (profileError || !profile?.organization_id) {
    return {
      error: NextResponse.json({ error: "Profile not found" }, { status: 400 }),
    } as const;
  }

  if (profile.approval_status !== "approved") {
    return {
      error: NextResponse.json(
        { error: "Account pending administrator approval", code: "APPROVAL_REQUIRED" },
        { status: 403 }
      ),
    } as const;
  }

  if (!canManageBotSettings(profile.role)) {
    return {
      error: NextResponse.json(
        { error: "Only workspace Owners and Admins can modify widgets." },
        { status: 403 }
      ),
    } as const;
  }

  return {
    supabase,
    organizationId: profile.organization_id,
  } as const;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ widgetId: string }> }
) {
  try {
    const { widgetId } = await context.params;
    const auth = await getAuthenticatedBotManager();
    if ("error" in auth) return auth.error;

    const { supabase, organizationId } = auth;

    const { data: existing, error: fetchError } = await supabase
      .from("widgets")
      .select("*")
      .eq("id", widgetId)
      .eq("organization_id", organizationId)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }
    if (!existing) {
      return NextResponse.json({ error: "Widget not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const updates: Record<string, unknown> = {};

    if (typeof body.name === "string" && body.name.trim()) {
      updates.name = body.name.trim().slice(0, 80);
    }
    if (typeof body.bot_name === "string" && body.bot_name.trim()) {
      updates.bot_name = body.bot_name.trim().slice(0, 80);
    }
    if (typeof body.welcome_message === "string" && body.welcome_message.trim()) {
      updates.welcome_message = body.welcome_message.trim().slice(0, 500);
    }
    if (typeof body.placeholder_text === "string" && body.placeholder_text.trim()) {
      updates.placeholder_text = body.placeholder_text.trim().slice(0, 120);
    }
    if (typeof body.primary_color === "string") {
      updates.primary_color = sanitizeHexColor(body.primary_color, existing.primary_color);
    }
    if (body.position === "bottom-left" || body.position === "bottom-right") {
      updates.position = body.position;
    }
    if (body.theme === "light" || body.theme === "dark") {
      updates.theme = body.theme;
    }
    if (typeof body.system_prompt === "string" && body.system_prompt.trim()) {
      updates.system_prompt = body.system_prompt.trim().slice(0, 2000);
    }
    if (typeof body.use_all_documents === "boolean") {
      updates.use_all_documents = body.use_all_documents;
    }
    if (Array.isArray(body.allowed_domains)) {
      updates.allowed_domains = normalizeAllowedDomains(body.allowed_domains);
    }
    if (typeof body.is_active === "boolean") {
      updates.is_active = body.is_active;
    }

    let updatedWidget = existing;
    if (Object.keys(updates).length > 0) {
      const { data, error: updateError } = await supabase
        .from("widgets")
        .update(updates)
        .eq("id", widgetId)
        .eq("organization_id", organizationId)
        .select("*")
        .single();

      if (updateError || !data) {
        return NextResponse.json(
          { error: updateError?.message || "Failed to update widget" },
          { status: 500 }
        );
      }
      updatedWidget = data;
    }

    // Sync widget_documents when document_ids is provided
    let finalDocIds: string[] = [];
    if (Array.isArray(body.document_ids)) {
      const requestedDocIds: string[] = Array.from(
        new Set(
          body.document_ids.filter((id: unknown): id is string => typeof id === "string")
        )
      );

      let validDocIds: string[] = [];
      if (requestedDocIds.length > 0) {
        const { data: orgDocs, error: docsError } = await supabase
          .from("documents")
          .select("id")
          .eq("organization_id", organizationId)
          .in("id", requestedDocIds);

        if (docsError) {
          return NextResponse.json({ error: docsError.message }, { status: 500 });
        }
        validDocIds = (orgDocs || []).map((d) => d.id);
      }

      const { error: deleteJoinError } = await supabase
        .from("widget_documents")
        .delete()
        .eq("widget_id", widgetId)
        .eq("organization_id", organizationId);

      if (deleteJoinError) {
        return NextResponse.json({ error: deleteJoinError.message }, { status: 500 });
      }

      if (validDocIds.length > 0) {
        const { error: insertJoinError } = await supabase
          .from("widget_documents")
          .insert(
            validDocIds.map((docId) => ({
              widget_id: widgetId,
              document_id: docId,
              organization_id: organizationId,
            }))
          );

        if (insertJoinError) {
          return NextResponse.json({ error: insertJoinError.message }, { status: 500 });
        }
      }

      finalDocIds = validDocIds;
    } else {
      const { data: existingLinks } = await supabase
        .from("widget_documents")
        .select("document_id")
        .eq("widget_id", widgetId);
      finalDocIds = (existingLinks || []).map((l) => l.document_id);
    }

    return NextResponse.json({
      widget: {
        ...updatedWidget,
        document_ids: finalDocIds,
      },
    });
  } catch (error) {
    console.error("PATCH /api/widgets/[widgetId] error:", error);
    return NextResponse.json({ error: "Failed to update widget" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ widgetId: string }> }
) {
  try {
    const { widgetId } = await context.params;
    const auth = await getAuthenticatedBotManager();
    if ("error" in auth) return auth.error;

    const { supabase, organizationId } = auth;

    const { error } = await supabase
      .from("widgets")
      .delete()
      .eq("id", widgetId)
      .eq("organization_id", organizationId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ message: "Widget deleted successfully" });
  } catch (error) {
    console.error("DELETE /api/widgets/[widgetId] error:", error);
    return NextResponse.json({ error: "Failed to delete widget" }, { status: 500 });
  }
}
