"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  MessageSquare,
  Sliders,
  User,
  Users,
  CreditCard,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { canManageBilling, UserRole } from "@/lib/permissions";
import { createBrowserSupabaseClient } from "@/utils/supabase/client";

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
  const [currentRole, setCurrentRole] = useState<UserRole | string | undefined>(role);

  useEffect(() => {
    setCurrentRole(role);
  }, [role]);

  useEffect(() => {
    async function loadClientProfile() {
      try {
        const supabase = createBrowserSupabaseClient();
        const { data: { user } } = await supabase.auth.getUser();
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

  const activeRole = (currentRole || role || "member").toString().toLowerCase();

  const isLinkActive = (href: string) => {
    if (href === "/dashboard") {
      return pathname === "/dashboard";
    }
    return pathname.startsWith(href);
  };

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
            const active = isLinkActive(item.href);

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


