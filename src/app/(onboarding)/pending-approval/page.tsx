"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bot,
  CheckCircle2,
  Clock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { createBrowserSupabaseClient } from "@/utils/supabase/client";
import { toast } from "sonner";
import { siteConfig } from "@/config/site";

type ApprovalStatus = "pending" | "approved" | "rejected";

interface PendingInvite {
  id: string;
  token: string;
  organizationName: string;
  role: string;
  inviterName: string;
}

export default function PendingApprovalPage() {
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [fullName, setFullName] = useState("there");
  const [email, setEmail] = useState("");
  const [approvalStatus, setApprovalStatus] = useState<ApprovalStatus>("pending");
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [signupNote, setSignupNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [pendingInvite, setPendingInvite] = useState<PendingInvite | null>(null);

  const supabase = createBrowserSupabaseClient();

  const fetchStatus = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      window.location.href = "/login";
      return;
    }

    setEmail(user.email || "");

    const { data: profile } = await supabase
      .from("profiles")
      .select(
        "full_name, approval_status, onboarding_completed, signup_note, rejection_reason"
      )
      .eq("id", user.id)
      .maybeSingle();

    const displayName =
      profile?.full_name ||
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      user.email?.split("@")[0] ||
      "there";
    setFullName(displayName);

    const status = (profile?.approval_status as ApprovalStatus) || "pending";
    setApprovalStatus(status);
    setRejectionReason(profile?.rejection_reason ?? null);
    if (profile?.signup_note) {
      setSignupNote((prev) => prev || profile.signup_note || "");
    }

    if (status === "approved") {
      window.location.href = profile?.onboarding_completed
        ? "/dashboard"
        : "/onboarding";
      return;
    }

    if (status === "pending") {
      // Idempotent safeguard: ensures welcome & admin emails fire once even if user landed here directly
      fetch("/api/auth/notify-pending-signup", { method: "POST" }).catch(() => null);

      const inviteRes = await fetch("/api/invitations/check-pending").catch(() => null);
      if (inviteRes?.ok) {
        const inviteData = await inviteRes.json();
        if (inviteData?.pendingInvitation) {
          setPendingInvite(inviteData.pendingInvitation);
        }
      }
    }
  }, [supabase]);

  const handleCheckStatus = async () => {
    setChecking(true);
    try {
      await fetchStatus();
    } catch (err) {
      console.error("Failed to load approval status:", err);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (!active) return;
      fetchStatus()
        .catch((err) => console.error("Failed to load approval status:", err))
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [fetchStatus]);

  // Listen for real-time approval updates while the user has the page open
  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let active = true;

    async function subscribeToApproval() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || !active) return;

      channel = supabase
        .channel(`approval-status-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "profiles",
            filter: `id=eq.${user.id}`,
          },
          (payload) => {
            const nextStatus = payload.new?.approval_status as ApprovalStatus | undefined;
            if (nextStatus === "approved") {
              toast.success("Your account has been approved! Redirecting...");
              const onboarded = Boolean(payload.new?.onboarding_completed);
              window.location.href = onboarded ? "/dashboard" : "/onboarding";
            } else if (nextStatus === "rejected") {
              setApprovalStatus("rejected");
              setRejectionReason((payload.new?.rejection_reason as string | null) ?? null);
            }
          }
        )
        .subscribe();
    }

    subscribeToApproval();

    return () => {
      active = false;
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [supabase]);

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNote(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from("profiles")
        .update({
          signup_note: signupNote.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);

      if (error) throw error;
      toast.success("Your note has been updated for our review team.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save note.");
    } finally {
      setSavingNote(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await supabase.auth.signOut();
    } finally {
      window.location.href = "/login";
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 transition-colors">
      {/* Top Bar */}
      <header className="h-16 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-4 sm:px-8 flex items-center justify-between">
        <Link href="/" className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-brand-600 to-ai-500 flex items-center justify-center shadow-sm">
            <Bot className="w-4 h-4 text-white" />
          </div>
          <span className="text-lg font-bold font-display text-neutral-950 dark:text-white">
            {siteConfig.name}
          </span>
        </Link>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Button
            variant="outline"
            size="sm"
            onClick={handleSignOut}
            disabled={signingOut}
            className="gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-sm p-6 sm:p-10 space-y-8">
          {loading ? (
            <div className="py-12 text-center text-sm text-neutral-500 dark:text-neutral-400">
              Checking your account status...
            </div>
          ) : approvalStatus === "rejected" ? (
            <div className="space-y-6 text-center">
              <div className="mx-auto w-14 h-14 rounded-full bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 flex items-center justify-center text-red-600 dark:text-red-400">
                <XCircle className="w-7 h-7" />
              </div>

              <div className="space-y-2">
                <h1 className="text-2xl font-bold font-display text-neutral-950 dark:text-white">
                  Access Request Not Approved
                </h1>
                <p className="text-sm text-neutral-600 dark:text-neutral-300 max-w-md mx-auto leading-relaxed">
                  Hi {fullName}, we reviewed the request for <strong>{email}</strong> and couldn&apos;t approve workspace access at this time.
                </p>
              </div>

              {rejectionReason && (
                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 p-4 text-left text-sm text-neutral-700 dark:text-neutral-300">
                  <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1">
                    Note from {siteConfig.support.name}
                  </p>
                  <p>{rejectionReason}</p>
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <a href={`mailto:${siteConfig.support.email}`}>
                  <Button variant="outline" className="gap-2">
                    <Mail className="w-4 h-4" />
                    Contact {siteConfig.support.email}
                  </Button>
                </a>
                <Button variant="ghost" onClick={handleSignOut} disabled={signingOut}>
                  Sign out &amp; switch account
                </Button>
              </div>
            </div>
          ) : (
            <>
              {/* Pending Invite Banner (if user has an active team invitation) */}
              {pendingInvite && (
                <div className="rounded-xl border border-brand-200 dark:border-brand-900/60 bg-brand-50/70 dark:bg-brand-950/30 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Users className="w-5 h-5 text-brand-600 dark:text-brand-400 shrink-0 mt-0.5" />
                    <div className="text-xs sm:text-sm">
                      <p className="font-semibold text-neutral-900 dark:text-white">
                        You have a team invitation to {pendingInvite.organizationName}
                      </p>
                      <p className="text-neutral-600 dark:text-neutral-300">
                        Invited by {pendingInvite.inviterName} as {pendingInvite.role}. Accepting joins their workspace immediately.
                      </p>
                    </div>
                  </div>
                  <Link href={`/accept-invite?token=${encodeURIComponent(pendingInvite.token)}`}>
                    <Button size="sm" className="bg-brand-600 hover:bg-brand-700 text-white shrink-0">
                      Review Invite
                    </Button>
                  </Link>
                </div>
              )}

              {/* Welcome Header */}
              <div className="text-center space-y-3">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-brand-50 dark:bg-brand-950/60 border border-brand-200 dark:border-brand-900 flex items-center justify-center text-brand-600 dark:text-brand-400">
                  <Clock className="w-7 h-7" />
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-900">
                  <Sparkles className="w-3.5 h-3.5" />
                  Welcome! Waiting for Admin Approval
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold font-display text-neutral-950 dark:text-white">
                  Thanks for signing up, {fullName}
                </h1>
                <p className="text-sm text-neutral-600 dark:text-neutral-300 max-w-lg mx-auto leading-relaxed">
                  We&apos;ve notified <strong>{siteConfig.support.name}</strong> about your request for{" "}
                  <span className="font-medium text-neutral-900 dark:text-white">{email}</span>. As soon as your account is approved, you&apos;ll receive an email and gain full access to your Free Trial dashboard.
                </p>
              </div>

              {/* 4-Step Progress Stepper */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-3">
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>1. Signed Up</span>
                  </div>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
                    Account created
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-3">
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>2. Verified</span>
                  </div>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
                    Request queued
                  </p>
                </div>

                <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3">
                  <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 text-xs font-semibold">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>3. Admin Review</span>
                  </div>
                  <p className="text-[11px] text-neutral-600 dark:text-neutral-300 mt-1">
                    In progress
                  </p>
                </div>

                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950/50 p-3 opacity-75">
                  <div className="flex items-center gap-2 text-neutral-500 dark:text-neutral-400 text-xs font-semibold">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>4. Dashboard</span>
                  </div>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
                    Free Trial unlocked
                  </p>
                </div>
              </div>

              {/* Optional Context Note Form */}
              <form
                onSubmit={handleSaveNote}
                className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/60 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="pending-note"
                    className="text-xs font-semibold text-neutral-800 dark:text-neutral-200"
                  >
                    Share your use case (optional — helps us approve faster)
                  </label>
                </div>
                <textarea
                  id="pending-note"
                  rows={2}
                  maxLength={500}
                  value={signupNote}
                  onChange={(e) => setSignupNote(e.target.value)}
                  placeholder="Tell us about your website, company, or documentation chatbot goals..."
                  className="w-full bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg px-3 py-2 text-sm text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-brand-500 resize-none"
                />
                <div className="flex justify-end">
                  <Button type="submit" variant="outline" size="sm" disabled={savingNote}>
                    {savingNote ? "Saving..." : "Save Note"}
                  </Button>
                </div>
              </form>

              {/* Actions */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Questions? Reach us at{" "}
                  <a
                    href={`mailto:${siteConfig.support.email}`}
                    className="text-brand-600 dark:text-brand-400 hover:underline font-medium"
                  >
                    {siteConfig.support.email}
                  </a>
                </p>

                <Button
                  type="button"
                  onClick={handleCheckStatus}
                  disabled={checking}
                  className="bg-brand-600 hover:bg-brand-700 text-white gap-2 w-full sm:w-auto"
                >
                  <RefreshCw className={`w-4 h-4 ${checking ? "animate-spin" : ""}`} />
                  <span>{checking ? "Checking..." : "Check Approval Status"}</span>
                </Button>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
