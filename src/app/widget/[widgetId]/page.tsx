import type { Viewport } from "next";
import { notFound } from "next/navigation";
import {
  getWidgetRuntimeContext,
  toPublicWidgetConfig,
} from "@/lib/widget-utils";
import { WidgetChatClient } from "@/components/widget/WidgetChatClient";

export const dynamic = "force-dynamic";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default async function WidgetEmbedPage({
  params,
}: {
  params: Promise<{ widgetId: string }>;
}) {
  const { widgetId } = await params;
  const runtime = await getWidgetRuntimeContext(widgetId);

  if (!runtime) {
    notFound();
  }

  if (!runtime.widget.is_active) {
    return (
      <main className="min-h-screen supports-[min-height:100dvh]:min-h-dvh w-full flex items-center justify-center bg-neutral-50 dark:bg-neutral-950 text-neutral-600 dark:text-neutral-300 p-6 text-center text-sm">
        This chat assistant is currently paused.
      </main>
    );
  }

  const publicConfig = toPublicWidgetConfig(runtime);
  const isDark = publicConfig.theme === "dark";

  return (
    <main
      className={`h-screen supports-[height:100dvh]:h-dvh w-full overflow-hidden md:p-6 md:flex md:items-center md:justify-center ${
        isDark ? "md:bg-neutral-950" : "md:bg-neutral-100"
      }`}
    >
      <div
        className={`h-full w-full overflow-hidden md:max-w-2xl md:h-[min(820px,calc(100dvh-3rem))] md:rounded-2xl md:shadow-2xl md:border ${
          isDark ? "md:border-neutral-800" : "md:border-neutral-200/80"
        }`}
      >
        <WidgetChatClient config={publicConfig} />
      </div>
    </main>
  );
}
