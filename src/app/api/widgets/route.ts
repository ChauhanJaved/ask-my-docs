import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { canManageBotSettings } from "@/lib/permissions";
import { getOrgEntitlements, isFeatureEnabled, isQuotaExceeded } from "@/lib/plans";
import { siteConfig } from "@/config/site";
import {
  DEFAULT_WIDGET_SYSTEM_PROMPT,
  normalizeAllowedDomains,
  sanitizeHexColor,
  WidgetPosition,
  WidgetTheme,
} from "@/lib/widget-utils";

async function getAuthOrgContext() {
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

  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("plan, custom_entitlements")
    .eq("organization_id", profile.organization_id)
    .maybeSingle();

  const entitlements = getOrgEntitlements(
    subscription?.plan,
    subscription?.custom_entitlements as Record<string, unknown> | null | undefined
  );

  return {
    supabase,
    organizationId: profile.organization_id,
    role: profile.role,
    subscription,
    entitlements,
  } as const;
}

export async function GET() {
  try {
    const ctx = await getAuthOrgContext();
    if ("error" in ctx) return ctx.error;

    const { supabase, organizationId, role, subscription, entitlements } = ctx;

    const [widgetsRes, widgetDocsRes, docsRes] = await Promise.all([
      supabase
        .from("widgets")
        .select("*")
        .eq("organization_id", organizationId)
        .order("created_at", { ascending: true }),
      supabase
        .from("widget_documents")
        .select("widget_id, document_id")
        .eq("organization_id", organizationId),
      supabase
        .from("documents")
        .select("id, name, source_type, mime_type, status, created_at")
        .eq("organization_id", organizationId)
        .order("created_at", { ascending: false }),
    ]);

    if (widgetsRes.error) {
      return NextResponse.json({ error: widgetsRes.error.message }, { status: 500 });
    }
    if (widgetDocsRes.error) {
      return NextResponse.json({ error: widgetDocsRes.error.message }, { status: 500 });
    }
    if (docsRes.error) {
      return NextResponse.json({ error: docsRes.error.message }, { status: 500 });
    }

    const docMap = new Map<string, string[]>();
    for (const row of widgetDocsRes.data || []) {
      const list = docMap.get(row.widget_id) || [];
      list.push(row.document_id);
      docMap.set(row.widget_id, list);
    }

    const widgets = (widgetsRes.data || []).map((w) => ({
      ...w,
      document_ids: docMap.get(w.id) || [],
    }));

    const maxWidgets = entitlements.quotas.max_widgets;
    const used = widgets.length;
    const isUnlimited = maxWidgets === -1;

    return NextResponse.json({
      widgets,
      documents: docsRes.data || [],
      role,
      quota: {
        planId: entitlements.plan.id,
        planName: entitlements.plan.name,
        used,
        limit: maxWidgets,
        remaining: isUnlimited ? null : Math.max(0, maxWidgets - used),
        isExceeded: !isUnlimited && used >= maxWidgets,
      },
      features: {
        removeBranding: isFeatureEnabled(
          subscription?.plan,
          "remove_branding",
          subscription?.custom_entitlements as Record<string, unknown> | null | undefined
        ),
      },
    });
  } catch (error) {
    console.error("GET /api/widgets error:", error);
    return NextResponse.json({ error: "Failed to load widgets" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await getAuthOrgContext();
    if ("error" in ctx) return ctx.error;

    const { supabase, organizationId, role, subscription, entitlements } = ctx;

    if (!canManageBotSettings(role)) {
      return NextResponse.json(
        { error: "Only workspace Owners and Admins can create widgets." },
        { status: 403 }
      );
    }

    const { count: existingCount, error: countError } = await supabase
      .from("widgets")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId);

    if (countError) {
      return NextResponse.json({ error: countError.message }, { status: 500 });
    }

    const currentCount = existingCount ?? 0;
    if (
      isQuotaExceeded(
        subscription?.plan,
        "max_widgets",
        currentCount,
        subscription?.custom_entitlements as Record<string, unknown> | null | undefined
      )
    ) {
      const limit = entitlements.quotas.max_widgets;
      return NextResponse.json(
        {
          error: `Widget limit reached (${currentCount}/${limit}) for your ${entitlements.plan.name} plan. Upgrade your plan to create more widgets.`,
          code: "QUOTA_EXCEEDED",
        },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));

    const name =
      typeof body.name === "string" && body.name.trim()
        ? body.name.trim().slice(0, 80)
        : `Website Widget ${currentCount + 1}`;
    const botName =
      typeof body.bot_name === "string" && body.bot_name.trim()
        ? body.bot_name.trim().slice(0, 80)
        : siteConfig.defaultAssistantName;
    const welcomeMessage =
      typeof body.welcome_message === "string" && body.welcome_message.trim()
        ? body.welcome_message.trim().slice(0, 500)
        : "Hi there! How can I help you today?";
    const placeholderText =
      typeof body.placeholder_text === "string" && body.placeholder_text.trim()
        ? body.placeholder_text.trim().slice(0, 120)
        : "Ask a question...";
    const primaryColor = sanitizeHexColor(body.primary_color, "#6366f1");
    const position: WidgetPosition =
      body.position === "bottom-left" ? "bottom-left" : "bottom-right";
    const theme: WidgetTheme = body.theme === "dark" ? "dark" : "light";
    const systemPrompt =
      typeof body.system_prompt === "string" && body.system_prompt.trim()
        ? body.system_prompt.trim().slice(0, 2000)
        : DEFAULT_WIDGET_SYSTEM_PROMPT;
    const useAllDocuments =
      typeof body.use_all_documents === "boolean" ? body.use_all_documents : true;
    const allowedDomains = normalizeAllowedDomains(body.allowed_domains);
    const isActive = typeof body.is_active === "boolean" ? body.is_active : true;
    const requestedDocIds: string[] = Array.isArray(body.document_ids)
      ? Array.from(
          new Set(
            body.document_ids.filter((id: unknown): id is string => typeof id === "string")
          )
        )
      : [];

    // Verify requested documents belong to this organization
    let validDocIds: string[] = [];
    if (!useAllDocuments && requestedDocIds.length > 0) {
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

    const { data: createdWidget, error: insertError } = await supabase
      .from("widgets")
      .insert({
        organization_id: organizationId,
        name,
        bot_name: botName,
        welcome_message: welcomeMessage,
        placeholder_text: placeholderText,
        primary_color: primaryColor,
        position,
        theme,
        system_prompt: systemPrompt,
        use_all_documents: useAllDocuments,
        allowed_domains: allowedDomains,
        is_active: isActive,
      })
      .select("*")
      .single();

    if (insertError || !createdWidget) {
      return NextResponse.json(
        { error: insertError?.message || "Failed to create widget" },
        { status: 500 }
      );
    }

    if (!useAllDocuments && validDocIds.length > 0) {
      const joinRows = validDocIds.map((docId) => ({
        widget_id: createdWidget.id,
        document_id: docId,
        organization_id: organizationId,
      }));
      const { error: joinError } = await supabase
        .from("widget_documents")
        .insert(joinRows);

      if (joinError) {
        await supabase.from("widgets").delete().eq("id", createdWidget.id);
        return NextResponse.json({ error: joinError.message }, { status: 500 });
      }
    }

    return NextResponse.json(
      {
        widget: {
          ...createdWidget,
          document_ids: validDocIds,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/widgets error:", error);
    return NextResponse.json({ error: "Failed to create widget" }, { status: 500 });
  }
}
