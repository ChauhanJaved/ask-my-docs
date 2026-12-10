import { createAdminClient } from "@/utils/supabase/admin";
import { getOrgEntitlements, isFeatureEnabled } from "@/lib/plans";

export const DEFAULT_WIDGET_SYSTEM_PROMPT =
  "You are a helpful AI assistant. Answer the user's question based ONLY on the provided context. If the context doesn't contain enough information to answer confidently, politely say you don't know and avoid guessing.";

export const WIDGET_COLOR_PRESETS = [
  { label: "Indigo", value: "#6366f1" },
  { label: "Teal", value: "#14b8a6" },
  { label: "Rose", value: "#f43f5e" },
  { label: "Slate", value: "#0f172a" },
  { label: "Violet", value: "#8b5cf6" },
  { label: "Emerald", value: "#10b981" },
];

export type WidgetPosition = "bottom-right" | "bottom-left";
export type WidgetTheme = "light" | "dark";

export interface WidgetRecord {
  id: string;
  organization_id: string;
  name: string;
  bot_name: string;
  welcome_message: string;
  placeholder_text: string;
  primary_color: string;
  position: WidgetPosition;
  theme: WidgetTheme;
  system_prompt: string;
  use_all_documents: boolean;
  allowed_domains: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PublicWidgetConfig {
  id: string;
  botName: string;
  welcomeMessage: string;
  placeholderText: string;
  primaryColor: string;
  position: WidgetPosition;
  theme: WidgetTheme;
  isActive: boolean;
  showBranding: boolean;
}

const HEX_COLOR_REGEX = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/;

export function sanitizeHexColor(input?: string | null, fallback = "#6366f1"): string {
  if (!input || typeof input !== "string") return fallback;
  const trimmed = input.trim();
  return HEX_COLOR_REGEX.test(trimmed) ? trimmed : fallback;
}

/**
 * Normalizes a list of user-supplied domains into lowercase host patterns
 * (e.g., "https://Docs.Example.com/path" -> "docs.example.com", "*.example.com").
 */
export function normalizeAllowedDomains(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of input) {
    if (typeof raw !== "string") continue;
    let cleaned = raw.trim().toLowerCase();
    if (!cleaned) continue;

    // Strip protocol and path if user pasted a full URL
    cleaned = cleaned.replace(/^https?:\/\//, "");
    cleaned = cleaned.split("/")[0]?.split("?")[0]?.split("#")[0] ?? "";
    if (!cleaned) continue;

    // Allow hostnames, optional port, and optional leading "*."
    if (!/^(\*\.)?[a-z0-9.-]+(:\d{1,5})?$/.test(cleaned)) {
      continue;
    }

    if (!seen.has(cleaned)) {
      seen.add(cleaned);
      result.push(cleaned);
    }
  }

  return result;
}

function parseUrlHost(rawUrl: string | null): { host: string; hostname: string } | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    return {
      host: parsed.host.toLowerCase(),
      hostname: parsed.hostname.toLowerCase(),
    };
  } catch {
    return null;
  }
}

/**
 * Checks whether an incoming request's Origin or Referer is permitted for a widget.
 * - Same-origin (app dashboard preview / direct iframe) is always allowed.
 * - If allowedDomains is empty, all origins are allowed (MVP default).
 */
export function isWidgetOriginAllowed(
  request: Request,
  allowedDomains: string[]
): boolean {
  const appUrlHost = parseUrlHost(process.env.NEXT_PUBLIC_APP_URL || null);
  const reqUrlHost = parseUrlHost(request.url);

  const originHeader = request.headers.get("origin");
  const refererHeader = request.headers.get("referer");
  const caller = parseUrlHost(originHeader) || parseUrlHost(refererHeader);

  // Always allow same-origin calls (dashboard live preview & iframe own requests)
  if (caller) {
    if (reqUrlHost && caller.host === reqUrlHost.host) return true;
    if (appUrlHost && caller.host === appUrlHost.host) return true;
  }

  // Empty allowlist means unrestricted (MVP convenience)
  if (!allowedDomains || allowedDomains.length === 0) {
    return true;
  }

  // Direct non-browser curl/API call without Origin/Referer is blocked when allowlist is set
  if (!caller) {
    return false;
  }

  return allowedDomains.some((pattern) => {
    if (pattern.startsWith("*.")) {
      const base = pattern.slice(2);
      const baseHostname = base.split(":")[0];
      return (
        caller.hostname === baseHostname ||
        caller.hostname.endsWith(`.${baseHostname}`)
      );
    }
    if (pattern.includes(":")) {
      return caller.host === pattern;
    }
    return caller.hostname === pattern;
  });
}

export function buildWidgetCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("origin");
  return {
    "Access-Control-Allow-Origin": origin || "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

// Simple sliding-window in-memory rate limiter for MVP public widget endpoints
const rateLimitStore = new Map<string, number[]>();
const MAX_RATE_LIMIT_KEYS = 5000;

export function checkWidgetRateLimit(
  key: string,
  maxRequests = 20,
  windowMs = 60_000
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const cutoff = now - windowMs;

  if (rateLimitStore.size > MAX_RATE_LIMIT_KEYS) {
    for (const [k, timestamps] of rateLimitStore.entries()) {
      const active = timestamps.filter((t) => t > cutoff);
      if (active.length === 0) {
        rateLimitStore.delete(k);
      } else {
        rateLimitStore.set(k, active);
      }
    }
  }

  const recent = (rateLimitStore.get(key) || []).filter((t) => t > cutoff);
  if (recent.length >= maxRequests) {
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateLimitStore.set(key, recent);
    return { allowed: false, retryAfterSeconds };
  }

  recent.push(now);
  rateLimitStore.set(key, recent);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function getCurrentBillingPeriodStart(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}-01`;
}

export interface WidgetRuntimeContext {
  widget: WidgetRecord;
  documentIds: string[] | null; // null means all ready documents in organization
  showBranding: boolean;
  monthlyMessageLimit: number; // -1 means unlimited
}

export async function getWidgetRuntimeContext(
  widgetId: string
): Promise<WidgetRuntimeContext | null> {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(widgetId)) {
    return null;
  }

  const admin = createAdminClient();
  const { data: widget, error } = await admin
    .from("widgets")
    .select("*")
    .eq("id", widgetId)
    .maybeSingle();

  if (error || !widget) {
    return null;
  }

  const [{ data: subscription }, { data: linkedDocs }] = await Promise.all([
    admin
      .from("subscriptions")
      .select("plan, custom_entitlements")
      .eq("organization_id", widget.organization_id)
      .maybeSingle(),
    widget.use_all_documents
      ? Promise.resolve({ data: null as { document_id: string }[] | null })
      : admin
          .from("widget_documents")
          .select("document_id")
          .eq("widget_id", widget.id),
  ]);

  const entitlements = getOrgEntitlements(
    subscription?.plan,
    subscription?.custom_entitlements as Record<string, unknown> | null | undefined
  );
  const canRemoveBranding = isFeatureEnabled(
    subscription?.plan,
    "remove_branding",
    subscription?.custom_entitlements as Record<string, unknown> | null | undefined
  );

  return {
    widget: widget as WidgetRecord,
    documentIds: widget.use_all_documents
      ? null
      : (linkedDocs || []).map((d) => d.document_id),
    showBranding: !canRemoveBranding,
    monthlyMessageLimit: entitlements.quotas.monthly_messages,
  };
}

export function toPublicWidgetConfig(ctx: WidgetRuntimeContext): PublicWidgetConfig {
  return {
    id: ctx.widget.id,
    botName: ctx.widget.bot_name,
    welcomeMessage: ctx.widget.welcome_message,
    placeholderText: ctx.widget.placeholder_text,
    primaryColor: sanitizeHexColor(ctx.widget.primary_color),
    position: ctx.widget.position,
    theme: ctx.widget.theme,
    isActive: ctx.widget.is_active,
    showBranding: ctx.showBranding,
  };
}
