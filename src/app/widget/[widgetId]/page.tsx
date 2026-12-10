import { notFound } from "next/navigation";
import {
  getWidgetRuntimeContext,
  toPublicWidgetConfig,
} from "@/lib/widget-utils";
import { WidgetChatClient } from "@/components/widget/WidgetChatClient";

export const dynamic = "force-dynamic";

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
      <div className="h-screen w-screen flex items-center justify-center bg-neutral-50 text-neutral-600 p-6 text-center text-sm">
        This chat assistant is currently paused.
      </div>
    );
  }

  const publicConfig = toPublicWidgetConfig(runtime);

  return (
    <main className="h-screen w-screen overflow-hidden">
      <WidgetChatClient config={publicConfig} />
    </main>
  );
}
