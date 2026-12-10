import { NextResponse } from "next/server";
import {
  buildWidgetCorsHeaders,
  getWidgetRuntimeContext,
  isWidgetOriginAllowed,
  toPublicWidgetConfig,
} from "@/lib/widget-utils";

export async function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: buildWidgetCorsHeaders(request),
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ widgetId: string }> }
) {
  const corsHeaders = buildWidgetCorsHeaders(request);

  try {
    const { widgetId } = await context.params;
    const runtime = await getWidgetRuntimeContext(widgetId);

    if (!runtime) {
      return NextResponse.json(
        { error: "Widget not found" },
        { status: 404, headers: corsHeaders }
      );
    }

    if (!isWidgetOriginAllowed(request, runtime.widget.allowed_domains)) {
      return NextResponse.json(
        { error: "This domain is not authorized to load this widget." },
        { status: 403, headers: corsHeaders }
      );
    }

    return NextResponse.json(
      { widget: toPublicWidgetConfig(runtime) },
      {
        headers: {
          ...corsHeaders,
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("GET /api/widget/[widgetId]/config error:", error);
    return NextResponse.json(
      { error: "Failed to load widget config" },
      { status: 500, headers: corsHeaders }
    );
  }
}
