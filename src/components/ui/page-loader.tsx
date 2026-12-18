import { Skeleton } from "@/components/ui/skeleton";
import { Loader2, MessageSquare, FileText, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export function InlineSpinner({
  className,
  size = 18,
  label,
}: {
  className?: string;
  size?: number;
  label?: string;
}) {
  return (
    <div className={cn("inline-flex items-center gap-2 text-neutral-500 dark:text-neutral-400 text-sm font-medium", className)}>
      <Loader2 className="animate-spin text-brand-600 dark:text-brand-400" style={{ width: size, height: size }} />
      {label && <span>{label}</span>}
    </div>
  );
}

export function FullPageSpinner({ label }: { label?: string }) {
  return (
    <div className="min-h-[70vh] w-full flex flex-col items-center justify-center gap-4 py-16 animate-in fade-in-50 duration-300">
      <div className="relative flex items-center justify-center">
        {/* Outer glowing ambient ring */}
        <div className="absolute h-16 w-16 rounded-full bg-brand-500/20 dark:bg-brand-500/10 blur-lg animate-pulse" />
        {/* Spinning track ring */}
        <div className="h-12 w-12 rounded-full border-2 border-brand-200 dark:border-neutral-800 border-t-brand-600 dark:border-t-brand-500 animate-spin shadow-sm" />
        {/* Central subtle icon indicator */}
        <Sparkles className="absolute h-5 w-5 text-brand-600 dark:text-brand-400 animate-pulse" />
      </div>
      {label && (
        <p className="text-xs font-medium tracking-wide uppercase text-neutral-400 dark:text-neutral-500 animate-pulse">
          {label}
        </p>
      )}
    </div>
  );
}

const STAT_GRID_COLS: Record<number, string> = {
  1: "lg:grid-cols-1",
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-4",
};

export function DashboardPageSkeleton({
  title = true,
  statCards = 3,
  tableRows = 4,
}: {
  title?: boolean;
  statCards?: number;
  tableRows?: number;
}) {
  const clampedStats = Math.min(Math.max(statCards, 1), 4);

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6 animate-in fade-in-50 duration-300">
      {/* Header skeleton */}
      {title && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-neutral-200/80 dark:border-neutral-800/80 pb-5">
          <div className="space-y-2">
            <Skeleton className="h-8 w-48 sm:w-64" />
            <Skeleton className="h-4 w-72 sm:w-96 max-w-full" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-24 rounded-lg" />
            <Skeleton className="h-9 w-32 rounded-lg" />
          </div>
        </div>
      )}

      {/* Stat Cards Skeleton */}
      {statCards > 0 && (
        <div className={cn("grid gap-4 grid-cols-1 sm:grid-cols-2", STAT_GRID_COLS[clampedStats])}>
          {Array.from({ length: statCards }).map((_, i) => (
            <div key={i} className="rounded-xl border border-neutral-200/80 dark:border-neutral-800/80 bg-white/50 dark:bg-neutral-900/50 p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-8 w-8 rounded-lg" />
              </div>
              <Skeleton className="h-7 w-20" />
              <Skeleton className="h-3 w-36" />
            </div>
          ))}
        </div>
      )}

      {/* Main Content / Table Skeleton */}
      <div className="rounded-xl border border-neutral-200/80 dark:border-neutral-800/80 bg-white dark:bg-neutral-900 p-6 space-y-4 shadow-xs">
        <div className="flex items-center justify-between pb-2 border-b border-neutral-200/60 dark:border-neutral-800/60">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-8 w-24 rounded-lg" />
        </div>
        
        <div className="space-y-3 pt-2">
          {Array.from({ length: tableRows }).map((_, i) => (
            <div key={i} className="flex items-center justify-between py-2 border-b border-neutral-200/40 dark:border-neutral-800/40 last:border-0">
              <div className="flex items-center gap-3">
                <Skeleton className="h-9 w-9 rounded-full" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-32 sm:w-48" />
                  <Skeleton className="h-3 w-24 sm:w-36" />
                </div>
              </div>
              <Skeleton className="h-6 w-16 sm:w-24 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DashboardOverviewSkeleton() {
  return (
    <div className="w-full max-w-6xl mx-auto space-y-8 animate-in fade-in-50 duration-300">
      {/* Page Title */}
      <div className="space-y-2">
        <Skeleton className="h-8 w-52 sm:w-60" />
        <Skeleton className="h-4 w-72 sm:w-96 max-w-full" />
      </div>

      {/* Metrics Grid (4 cards) */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-white dark:bg-neutral-900 p-6 rounded-lg border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-2.5"
          >
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>

      {/* Usage meters (2 cols) and Quick Setup (1 col) */}
      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white dark:bg-neutral-900 p-8 rounded-lg border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-6">
          <Skeleton className="h-5 w-44" />

          <div className="space-y-4">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="space-y-1.5">
                <div className="flex justify-between">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-3.5 w-16" />
                </div>
                <Skeleton className="h-2 w-full rounded-full" />
              </div>
            ))}
          </div>

          <div className="p-4 rounded-md border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/40 flex items-center justify-between gap-4">
            <div className="space-y-1.5 flex-1">
              <Skeleton className="h-3.5 w-36" />
              <Skeleton className="h-3 w-64 max-w-full" />
            </div>
            <Skeleton className="h-8 w-24 rounded-md shrink-0" />
          </div>
        </div>

        <div className="bg-white dark:bg-neutral-900 p-8 rounded-lg border border-neutral-200 dark:border-neutral-800 shadow-sm flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-5/6" />
          </div>
          <div className="space-y-3">
            <Skeleton className="h-9 w-full rounded-md" />
            <Skeleton className="h-9 w-full rounded-md" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ChatHistorySkeleton() {
  return (
    <div className="w-full max-w-6xl mx-auto space-y-6 animate-in fade-in-50 duration-300">
      <div className="flex justify-between items-center">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-28" />
      </div>

      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="border border-neutral-200 dark:border-neutral-800 rounded-lg overflow-hidden bg-white dark:bg-neutral-900 shadow-sm">
            <div className="bg-neutral-50 dark:bg-neutral-950 px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap justify-between items-center gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-neutral-400 dark:text-neutral-600" />
                <Skeleton className="h-4 w-36" />
              </div>
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-3.5 w-28" />
              </div>
            </div>
            <div className="p-4 space-y-2.5">
              <div className="flex justify-end">
                <Skeleton className="h-11 w-2/3 sm:w-2/5 rounded-lg" />
              </div>
              <div className="flex justify-start">
                <Skeleton className="h-14 w-3/4 sm:w-1/2 rounded-lg" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DocumentGridSkeleton() {
  return (
    <div className="w-full max-w-6xl mx-auto space-y-6 sm:space-y-8 min-w-0 animate-in fade-in-50 duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-2 min-w-0">
          <Skeleton className="h-7 sm:h-8 w-52 sm:w-60" />
          <Skeleton className="h-4 w-72 sm:w-[420px] max-w-full" />
        </div>
        <Skeleton className="h-9 w-full sm:w-32 rounded-md shrink-0" />
      </div>

      {/* Plan Quota & Upload Constraints Card */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-24 rounded-full" />
            <Skeleton className="h-4 w-44" />
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-3.5 w-20" />
          </div>
        </div>
        <Skeleton className="h-2 w-full rounded-full" />
      </div>

      {/* Drag & Drop Upload Dropzone */}
      <div className="rounded-xl border-2 border-dashed border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 sm:p-6">
        <div className="flex flex-col items-center gap-2.5">
          <Skeleton className="h-10 w-10 rounded-full" />
          <Skeleton className="h-4 w-64 max-w-full" />
          <Skeleton className="h-3.5 w-80 max-w-full" />
        </div>
      </div>

      {/* Ingested Sources Table / Mobile Cards */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden shadow-sm">
        <div className="px-4 py-4 sm:px-6 sm:py-5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3.5 w-20" />
        </div>

        {/* Mobile Card Rows */}
        <div className="md:hidden divide-y divide-neutral-200 dark:divide-neutral-800">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="p-2 rounded-lg bg-neutral-100 dark:bg-neutral-800">
                    <FileText className="h-4 w-4 text-neutral-400 dark:text-neutral-500" />
                  </div>
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                </div>
                <Skeleton className="h-5 w-14 rounded-full" />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800/70">
                <Skeleton className="h-7 w-24 rounded-md" />
                <Skeleton className="h-7 w-16 rounded-md" />
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block">
          <div className="bg-neutral-50 dark:bg-neutral-950 px-4 lg:px-6 py-3 border-b border-neutral-200 dark:border-neutral-800 grid grid-cols-12 gap-4">
            <Skeleton className="h-3 w-24 col-span-4" />
            <Skeleton className="h-3 w-10 col-span-1" />
            <Skeleton className="h-3 w-20 col-span-3" />
            <Skeleton className="h-3 w-14 col-span-2" />
            <Skeleton className="h-3 w-14 col-span-2 ml-auto" />
          </div>
          <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="px-4 lg:px-6 py-3.5 grid grid-cols-12 gap-4 items-center">
                <div className="col-span-4 flex items-center gap-2.5 min-w-0">
                  <FileText className="h-4 w-4 text-neutral-400 dark:text-neutral-500 shrink-0" />
                  <div className="space-y-1 min-w-0 flex-1">
                    <Skeleton className="h-3.5 w-44 max-w-full" />
                    <Skeleton className="h-3 w-14" />
                  </div>
                </div>
                <div className="col-span-1">
                  <Skeleton className="h-5 w-10 rounded" />
                </div>
                <div className="col-span-3">
                  <Skeleton className="h-3.5 w-32" />
                </div>
                <div className="col-span-2">
                  <Skeleton className="h-5 w-14 rounded-full" />
                </div>
                <div className="col-span-2 flex justify-end gap-2">
                  <Skeleton className="h-7 w-24 rounded-md" />
                  <Skeleton className="h-7 w-16 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function WidgetSettingsSkeleton() {
  return (
    <div className="w-full max-w-6xl mx-auto space-y-5 sm:space-y-6 pb-8 sm:pb-12 animate-in fade-in-50 duration-300">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 sm:h-8 w-56 sm:w-64" />
          <Skeleton className="h-4 w-72 sm:w-[440px]" />
        </div>
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <Skeleton className="h-8 w-36 rounded-full" />
          <Skeleton className="h-[38px] w-full sm:w-28 rounded-lg" />
        </div>
      </div>

      {/* Widget Switcher Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <Skeleton className="h-[38px] w-44 rounded-xl" />
        <Skeleton className="h-[38px] w-40 rounded-xl" />
      </div>

      {/* Mobile & Tablet View Switcher */}
      <div className="xl:hidden grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
        <Skeleton className="h-10 w-full rounded-lg" />
        <Skeleton className="h-10 w-full rounded-lg" />
      </div>

      {/* Main 12-column Editor + Preview Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 xl:gap-8 items-start">
        {/* Left Column: Config Cards */}
        <div className="xl:col-span-7 space-y-5 sm:space-y-6">
          {/* Card 1: Widget Identity & Status */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-5 w-16" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-10 sm:h-9 w-full rounded-lg" />
              </div>
              <div className="space-y-1.5">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-10 sm:h-9 w-full rounded-lg" />
              </div>
            </div>
          </div>

          {/* Card 2: Knowledge Base Access */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-4 w-28" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          </div>

          {/* Card 3: Appearance & Behavior */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 sm:p-6 shadow-sm space-y-4">
            <div className="border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <Skeleton className="h-5 w-40" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Skeleton className="h-10 sm:h-9 w-full rounded-lg" />
              <Skeleton className="h-10 sm:h-9 w-full rounded-lg" />
            </div>
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
        </div>

        {/* Right Column: Live Preview & Embed Script */}
        <div className="hidden xl:block xl:col-span-5">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <Skeleton className="h-72 w-full rounded-xl" />
            <div className="space-y-2 pt-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-20 w-full rounded-lg" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProfileSettingsSkeleton() {
  return (
    <div className="w-full max-w-6xl mx-auto space-y-8 pb-12 animate-in fade-in-50 duration-300">
      {/* Header */}
      <div className="space-y-2">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-80 sm:w-[460px] max-w-full" />
      </div>

      {/* Card 1: Personal Details */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6 shadow-sm space-y-6">
        <div className="flex items-center gap-3 border-b border-neutral-100 dark:border-neutral-800 pb-4">
          <Skeleton className="w-9 h-9 rounded-xl shrink-0" />
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3.5 w-64 max-w-full" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        </div>
        <div className="flex justify-end">
          <Skeleton className="h-9 w-28 rounded-xl" />
        </div>
      </div>

      {/* Card 2: Password & Security */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6 shadow-sm space-y-6">
        <div className="flex items-center gap-3 border-b border-neutral-100 dark:border-neutral-800 pb-4">
          <Skeleton className="w-9 h-9 rounded-xl shrink-0" />
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-3.5 w-64 max-w-full" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        </div>
        <div className="flex justify-end">
          <Skeleton className="h-9 w-32 rounded-xl" />
        </div>
      </div>

      {/* Card 3: 2FA */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-3 border-b border-neutral-100 dark:border-neutral-800 pb-4">
          <Skeleton className="w-9 h-9 rounded-xl shrink-0" />
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-52" />
            <Skeleton className="h-3.5 w-72 max-w-full" />
          </div>
        </div>
        <Skeleton className="h-20 w-full rounded-xl" />
      </div>
    </div>
  );
}

export function TeamSettingsSkeleton() {
  return (
    <div className="w-full max-w-6xl mx-auto space-y-6 sm:space-y-8 pb-12 animate-in fade-in-50 duration-300">
      {/* Page Header */}
      <div className="pb-4 border-b border-neutral-200/80 dark:border-neutral-800 space-y-2">
        <div className="flex items-center gap-2">
          <Skeleton className="w-8 h-8 rounded-lg shrink-0" />
          <Skeleton className="h-7 sm:h-8 w-44" />
        </div>
        <Skeleton className="h-4 w-80 sm:w-[460px] max-w-full" />
      </div>

      {/* Card 1: Organization Profile */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-xl p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-3 border-b border-neutral-100 dark:border-neutral-800/80 pb-4">
          <Skeleton className="w-9 h-9 rounded-xl shrink-0" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-neutral-50/80 dark:bg-neutral-950/60 border border-neutral-200/60 dark:border-neutral-800/80">
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-5 w-44" />
          </div>
          <Skeleton className="h-9 w-full sm:w-28 rounded-lg" />
        </div>
      </div>

      {/* Card 2: Invite Team Member */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-xl p-4 sm:p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-2 border-b border-neutral-100 dark:border-neutral-800/80 pb-3">
          <Skeleton className="w-7 h-7 rounded-lg shrink-0" />
          <Skeleton className="h-4 w-36" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4">
          <div className="md:col-span-7 lg:col-span-8 space-y-1.5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-9 w-full rounded-lg" />
          </div>
          <div className="md:col-span-5 lg:col-span-4 space-y-1.5">
            <Skeleton className="h-3.5 w-12" />
            <Skeleton className="h-9 w-full rounded-lg" />
          </div>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <Skeleton className="h-3.5 w-72 max-w-full" />
          <Skeleton className="h-9 w-full sm:w-32 rounded-lg" />
        </div>
        <div className="pt-4 border-t border-neutral-100 dark:border-neutral-800/80 space-y-3">
          <Skeleton className="h-4 w-48" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        </div>
      </div>

      {/* Card 3: Active Workspace Members */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-xl overflow-hidden shadow-xs">
        <div className="p-4 sm:p-5 border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/50 flex items-center gap-2">
          <Skeleton className="h-4 w-48" />
        </div>
        <div className="divide-y divide-neutral-200/80 dark:divide-neutral-800">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="px-4 py-3.5 md:px-6 md:py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <Skeleton className="w-8 h-8 rounded-full shrink-0" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-32 sm:w-40" />
                  <Skeleton className="h-3 w-40 sm:w-52" />
                </div>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <Skeleton className="h-6 w-20 rounded-md" />
                <Skeleton className="h-6 w-14 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function BillingSettingsSkeleton() {
  return (
    <div className="w-full max-w-6xl mx-auto space-y-8 pb-16 min-w-0 animate-in fade-in-50 duration-300">
      {/* Header */}
      <div className="space-y-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-80 sm:w-[460px] max-w-full" />
      </div>

      {/* Active Subscription & Quota Usage 2-col Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Left: Active Plan Card */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col justify-between space-y-6">
          <div>
            <div className="flex justify-between items-start gap-3">
              <div className="space-y-2">
                <Skeleton className="h-3 w-36" />
                <Skeleton className="h-7 w-28" />
                <Skeleton className="h-4 w-24" />
              </div>
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>
            <Skeleton className="h-3.5 w-full mt-3" />
            <div className="mt-6 pt-4 border-t border-neutral-100 dark:border-neutral-800 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex justify-between items-center">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-3.5 w-24" />
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-6 border-t border-neutral-100 dark:border-neutral-800">
            <Skeleton className="h-10 w-full sm:w-32 rounded-xl" />
            <Skeleton className="h-10 w-full sm:w-36 rounded-xl" />
          </div>
        </div>

        {/* Right: Current Quota Usage Card */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col justify-between space-y-5">
          <div className="space-y-5">
            <div className="border-b border-neutral-100 dark:border-neutral-800 pb-3">
              <Skeleton className="h-4 w-40" />
            </div>
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <div className="flex justify-between">
                    <Skeleton className="h-3.5 w-36" />
                    <Skeleton className="h-3.5 w-16" />
                  </div>
                  <Skeleton className="h-2 w-full rounded-full" />
                </div>
              ))}
            </div>
          </div>
          <div className="pt-4 border-t border-neutral-100 dark:border-neutral-800">
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
        </div>
      </div>

      {/* Available Subscription Plans Section */}
      <div className="pt-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
          <div className="space-y-1.5">
            <Skeleton className="h-6 w-56" />
            <Skeleton className="h-3.5 w-72 max-w-full" />
          </div>
          <Skeleton className="h-10 w-56 rounded-xl" />
        </div>

        {/* 4 Plan Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col justify-between space-y-5"
            >
              <div className="space-y-4">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-7 w-full" />
                <Skeleton className="h-8 w-28" />
                <div className="border-t border-neutral-100 dark:border-neutral-800 pt-3 space-y-2.5">
                  {Array.from({ length: 4 }).map((_, j) => (
                    <Skeleton key={j} className="h-3.5 w-full" />
                  ))}
                </div>
              </div>
              <div className="pt-4 border-t border-neutral-100 dark:border-neutral-800/60">
                <Skeleton className="h-10 w-full rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function MarketingPageSkeleton() {
  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12 animate-in fade-in-50 duration-300">
      {/* Hero Skeleton */}
      <div className="text-center space-y-4 max-w-3xl mx-auto pt-8">
        <div className="flex justify-center">
          <Skeleton className="h-7 w-48 rounded-full" />
        </div>
        <Skeleton className="h-12 w-3/4 mx-auto rounded-lg" />
        <Skeleton className="h-5 w-2/3 mx-auto" />
        <div className="flex justify-center gap-3 pt-4">
          <Skeleton className="h-11 w-36 rounded-xl" />
          <Skeleton className="h-11 w-32 rounded-xl" />
        </div>
      </div>

      {/* Feature Cards Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-2xl border border-neutral-200/80 dark:border-neutral-800/80 bg-white/60 dark:bg-neutral-900/60 p-6 space-y-4">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function OnboardingPageSkeleton() {
  return (
    <div className="w-full max-w-2xl mx-auto px-4 py-12 space-y-8 animate-in fade-in-50 duration-300">
      {/* Step Indicator Skeleton */}
      <div className="flex items-center justify-between max-w-md mx-auto">
        <Skeleton className="h-8 w-8 rounded-full" />
        <Skeleton className="h-1 flex-1 mx-2" />
        <Skeleton className="h-8 w-8 rounded-full" />
        <Skeleton className="h-1 flex-1 mx-2" />
        <Skeleton className="h-8 w-8 rounded-full" />
      </div>

      {/* Main Form Card Skeleton */}
      <div className="border border-neutral-200/80 dark:border-neutral-800/80 rounded-2xl bg-white dark:bg-neutral-900 p-8 space-y-6 shadow-sm">
        <div className="space-y-2 text-center">
          <Skeleton className="h-7 w-48 mx-auto" />
          <Skeleton className="h-4 w-72 mx-auto" />
        </div>
        <div className="space-y-4 pt-4">
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        </div>
        <Skeleton className="h-11 w-full rounded-xl pt-2" />
      </div>
    </div>
  );
}
