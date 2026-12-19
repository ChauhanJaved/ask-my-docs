"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Home,
  FileText,
  MessageSquare,
  Sliders,
  User,
  Users,
  CreditCard,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  MoreHorizontal,
  ChevronRight,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { canManageBilling, UserRole } from "@/lib/permissions";
import { createBrowserSupabaseClient } from "@/utils/supabase/client";

function useActiveRole(role?: UserRole | string) {
  const [currentRole, setCurrentRole] = useState<UserRole | string | undefined>(role);

  useEffect(() => {
    setCurrentRole(role);
  }, [role]);

  useEffect(() => {
    async function loadClientProfile() {
      try {
        const supabase = createBrowserSupabaseClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", user.id)
            .maybeSingle();
          if (profile?.role) {
            setCurrentRole(profile.role as UserRole);
          }
        }
      } catch (err) {
        console.error("Error loading nav profile role:", err);
      }
    }
    loadClientProfile();
  }, []);

  return (currentRole || role || "member").toString().toLowerCase();
}

function isNavLinkActive(pathname: string, href: string) {
  if (href === "/dashboard") {
    return pathname === "/dashboard";
  }
  return pathname.startsWith(href);
}

interface DashboardNavProps {
  role?: UserRole | string;
  isPlatformAdmin?: boolean;
  onItemClick?: () => void;
  isCollapsed?: boolean;
  onToggleSidebar?: () => void;
}

export function DashboardNav({
  role,
  isPlatformAdmin = false,
  onItemClick,
  isCollapsed = false,
  onToggleSidebar,
}: DashboardNavProps) {
  const pathname = usePathname();
  const activeRole = useActiveRole(role);

  // Nav items strictly following user requested order:
  const navItems = [
    {
      title: "Overview",
      href: "/dashboard",
      icon: LayoutDashboard,
    },
    {
      title: "Documents",
      href: "/dashboard/documents",
      icon: FileText,
    },
    {
      title: "Widget Config",
      href: "/dashboard/settings/widget",
      icon: Sliders,
    },
    {
      title: "Chat Logs",
      href: "/dashboard/chats",
      icon: MessageSquare,
    },
    {
      title: "Profile Settings",
      href: "/dashboard/settings/profile",
      icon: User,
    },
    {
      title: "Team Settings",
      href: "/dashboard/settings/team",
      icon: Users,
    },
    ...(canManageBilling(activeRole)
      ? [
          {
            title: "Billing & Plans",
            href: "/dashboard/settings/billing",
            icon: CreditCard,
          },
        ]
      : []),
    ...(isPlatformAdmin
      ? [
          {
            title: "User Approvals",
            href: "/admin/approvals",
            icon: ShieldCheck,
          },
        ]
      : []),
  ];

  return (
    <div className="flex-1 flex flex-col overflow-y-auto">
      <div className="p-3 space-y-3">
        {/* Desktop Sidebar Collapse/Expand Toggle Button */}
        {onToggleSidebar && (
          <div className={cn("flex items-center", isCollapsed ? "justify-center" : "justify-end")}>
            <button
              type="button"
              onClick={onToggleSidebar}
              title={isCollapsed ? "Expand Navigation" : "Collapse Navigation"}
              aria-label={isCollapsed ? "Expand Navigation" : "Collapse Navigation"}
              className="p-2 rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white bg-neutral-50 dark:bg-neutral-800/60 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/20 shrink-0"
            >
              {isCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>
        )}

        {/* Navigation Item List */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isNavLinkActive(pathname, item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onItemClick}
                title={isCollapsed ? item.title : undefined}
                className={cn(
                  "flex items-center gap-3 py-2.5 text-xs font-medium rounded-xl transition-all duration-150 group",
                  isCollapsed ? "justify-center px-2" : "px-3",
                  active
                    ? "bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 font-semibold shadow-xs border border-brand-200/50 dark:border-brand-800/50"
                    : "text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800/70 hover:text-neutral-900 dark:hover:text-white"
                )}
              >
                <Icon
                  className={cn(
                    "w-4 h-4 transition-colors shrink-0",
                    active
                      ? "text-brand-600 dark:text-brand-400"
                      : "text-neutral-400 dark:text-neutral-500 group-hover:text-neutral-700 dark:group-hover:text-neutral-300"
                  )}
                />
                {!isCollapsed && <span>{item.title}</span>}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

interface MobileBottomNavProps {
  role?: UserRole | string;
  isPlatformAdmin?: boolean;
}

export function MobileBottomNav({
  role,
  isPlatformAdmin = false,
}: MobileBottomNavProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const activeRole = useActiveRole(role);

  const primaryTabs = [
    {
      title: "Home",
      href: "/dashboard",
      icon: Home,
    },
    {
      title: "Documents",
      href: "/dashboard/documents",
      icon: FileText,
    },
    {
      title: "Widget",
      href: "/dashboard/settings/widget",
      icon: Sliders,
    },
    {
      title: "Chat Logs",
      href: "/dashboard/chats",
      icon: MessageSquare,
    },
  ];

  const moreItems = [
    {
      title: "Team Settings",
      href: "/dashboard/settings/team",
      icon: Users,
    },
    ...(canManageBilling(activeRole)
      ? [
          {
            title: "Billing & Plans",
            href: "/dashboard/settings/billing",
            icon: CreditCard,
          },
        ]
      : []),
    ...(isPlatformAdmin
      ? [
          {
            title: "User Approvals",
            href: "/admin/approvals",
            icon: ShieldCheck,
          },
        ]
      : []),
  ];

  const isMoreActive = moreItems.some((item) =>
    isNavLinkActive(pathname, item.href)
  );

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 inset-x-0 md:hidden z-40 border-t border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-neutral-900/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-16 px-1">
        {primaryTabs.map((item) => {
          const Icon = item.icon;
          const active = isNavLinkActive(pathname, item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center justify-center gap-1 min-w-0 px-1 py-1.5 rounded-xl transition-colors",
                active
                  ? "text-brand-600 dark:text-brand-400"
                  : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200"
              )}
            >
              <span
                className={cn(
                  "flex items-center justify-center w-10 h-6 rounded-full transition-colors",
                  active && "bg-brand-50 dark:bg-brand-950/70"
                )}
              >
                <Icon className={cn("w-5 h-5", active && "stroke-[2.25]")} />
              </span>
              <span
                className={cn(
                  "text-[10px] leading-none whitespace-nowrap truncate max-w-full",
                  active ? "font-semibold" : "font-medium"
                )}
              >
                {item.title}
              </span>
            </Link>
          );
        })}

        {/* More Menu Bottom Sheet */}
        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetTrigger
            aria-label="More navigation options"
            className={cn(
              "flex flex-col items-center justify-center gap-1 min-w-0 px-1 py-1.5 rounded-xl transition-colors focus:outline-none",
              isMoreActive || moreOpen
                ? "text-brand-600 dark:text-brand-400"
                : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200"
            )}
          >
            <span
              className={cn(
                "flex items-center justify-center w-10 h-6 rounded-full transition-colors",
                (isMoreActive || moreOpen) && "bg-brand-50 dark:bg-brand-950/70"
              )}
            >
              <MoreHorizontal
                className={cn("w-5 h-5", (isMoreActive || moreOpen) && "stroke-[2.25]")}
              />
            </span>
            <span
              className={cn(
                "text-[10px] leading-none whitespace-nowrap truncate max-w-full",
                isMoreActive || moreOpen ? "font-semibold" : "font-medium"
              )}
            >
              More
            </span>
          </SheetTrigger>

          <SheetContent
            side="bottom"
            className="p-0 rounded-t-2xl border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 pb-[calc(1rem+env(safe-area-inset-bottom))]"
          >
            {/* Drag Handle Pill */}
            <div className="flex justify-center pt-2.5 pb-1">
              <div className="w-10 h-1 rounded-full bg-neutral-300 dark:bg-neutral-700" />
            </div>

            <SheetHeader className="px-5 pt-2 pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <SheetTitle className="text-base font-bold text-neutral-950 dark:text-white">
                More
              </SheetTitle>
            </SheetHeader>

            <div className="p-3 space-y-1">
              {moreItems.map((item) => {
                const Icon = item.icon;
                const active = isNavLinkActive(pathname, item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl text-sm font-medium transition-colors",
                      active
                        ? "bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 font-semibold border border-brand-200/50 dark:border-brand-800/50"
                        : "text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800/70"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={cn(
                          "w-5 h-5 shrink-0",
                          active
                            ? "text-brand-600 dark:text-brand-400"
                            : "text-neutral-400 dark:text-neutral-500"
                        )}
                      />
                      <span className="truncate">{item.title}</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400 dark:text-neutral-500 shrink-0" />
                  </Link>
                );
              })}
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  );
}


