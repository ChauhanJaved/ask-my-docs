"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Bot } from "lucide-react";
import { DashboardNav } from "@/components/dashboard-nav";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { siteConfig } from "@/config/site";

import { UserRole } from "@/lib/permissions";

interface DashboardShellProps {
  fullName: string;
  role?: UserRole | string;
  roleDisplay: string;
  avatarUrl: string | null;
  initials: string;
  userEmail?: string;
  isPlatformAdmin?: boolean;
  children: React.ReactNode;
}

export function DashboardShell({
  fullName,
  role,
  roleDisplay,
  avatarUrl,
  initials,
  userEmail,
  isPlatformAdmin = false,
  children,
}: DashboardShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Read sidebar state preference from localStorage on mount
  useEffect(() => {
    setMounted(true);
    const savedState = localStorage.getItem("ftchat_sidebar_collapsed");
    if (savedState !== null) {
      setIsCollapsed(savedState === "true");
    }
  }, []);

  const toggleSidebar = () => {
    const nextState = !isCollapsed;
    setIsCollapsed(nextState);
    localStorage.setItem("ftchat_sidebar_collapsed", String(nextState));
  };

  return (
    <div className="flex flex-col h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 font-sans transition-colors duration-300 overflow-hidden">
      {/* Top Fixed Header Bar */}
      <header className="h-16 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-between px-4 sm:px-6 lg:px-8 shrink-0 transition-colors z-30">
        {/* Left Side: Brand Logo */}
        <Link href="/dashboard" className="flex items-center space-x-2 sm:space-x-3 group shrink-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-gradient-to-tr from-brand-600 to-ai-500 flex items-center justify-center shadow-md shadow-brand-500/20 group-hover:scale-105 transition-transform duration-200">
            <Bot className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="text-base sm:text-lg font-bold font-display text-neutral-950 dark:text-white tracking-tight leading-none">
              {siteConfig.name}
            </span>
            {siteConfig.company.name && (
              <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-medium tracking-wide mt-0.5">
                by {siteConfig.company.name}
              </span>
            )}
          </div>
        </Link>

        {/* Right Side Header Controls: Mobile User Avatar Trigger */}
        <div className="flex items-center gap-1 sm:gap-3">
          {/* Mobile Sheet Trigger (User Avatar Icon on Mobile View) */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger className="md:hidden p-1 rounded-full hover:ring-2 hover:ring-brand-500/20 focus:outline-none focus:ring-2 focus:ring-brand-500/20 transition-all">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={fullName}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 rounded-full object-cover border border-neutral-200 dark:border-neutral-700 shadow-xs"
                />
              ) : (
                <div className="h-8 w-8 rounded-full bg-brand-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                  {initials}
                </div>
              )}
              <span className="sr-only">Open navigation menu</span>
            </SheetTrigger>

            <SheetContent side="right" className="p-0 w-80 flex flex-col border-l border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
              <SheetHeader className="p-5 border-b border-neutral-200 dark:border-neutral-800 flex flex-row items-center justify-between space-y-0">
                <SheetTitle className="text-left">
                  <div className="flex items-center space-x-2">
                    <div className="w-7 h-7 rounded-md bg-gradient-to-tr from-brand-600 to-ai-500 flex items-center justify-center">
                      <Bot className="w-4 h-4 text-white" />
                    </div>
                    <span className="font-bold text-neutral-950 dark:text-white font-display">
                      {siteConfig.name}
                    </span>
                  </div>
                </SheetTitle>
              </SheetHeader>

              {/* Mobile Drawer Navigation */}
              <DashboardNav
                fullName={fullName}
                role={role}
                roleDisplay={roleDisplay}
                avatarUrl={avatarUrl}
                initials={initials}
                userEmail={userEmail}
                isPlatformAdmin={isPlatformAdmin}
                onItemClick={() => setMobileOpen(false)}
              />
            </SheetContent>
          </Sheet>
        </div>
      </header>

      {/* Main Workspace Body (Desktop Left Sidebar Navigation + Main Content) */}
      <div className="flex-1 flex min-w-0 h-[calc(100vh-4rem)] overflow-hidden">
        {/* Desktop Persistent / Collapsible Left Sidebar Navigation */}
        <aside
          className={cn(
            "hidden md:flex border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex-col shrink-0 transition-all duration-300 ease-in-out z-20",
            mounted && isCollapsed ? "w-16" : "w-64 lg:w-72"
          )}
        >
          {/* Left Sidebar Navigation Links + User Profile with Toggle Button inside Avatar row */}
          <DashboardNav
            fullName={fullName}
            role={role}
            roleDisplay={roleDisplay}
            avatarUrl={avatarUrl}
            initials={initials}
            userEmail={userEmail}
            isPlatformAdmin={isPlatformAdmin}
            isCollapsed={isCollapsed}
            onToggleSidebar={toggleSidebar}
          />
        </aside>

        {/* Dashboard Main Content Body */}
        <main className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="w-full max-w-6xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}




