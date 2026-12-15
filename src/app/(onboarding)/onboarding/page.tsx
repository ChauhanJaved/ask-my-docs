"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { 
  Sparkles, 
  Building2, 
  Bot, 
  FileText, 
  Globe, 
  ArrowRight, 
  CheckCircle2, 
  Layers, 
  Code2, 
  ShieldCheck,
  MessageSquare,
  Users,
  UserCheck,
  XCircle,
  Loader2
} from "lucide-react";

import { createBrowserSupabaseClient } from "@/utils/supabase/client";
import { ThemeToggle } from "@/components/theme-toggle";
import { siteConfig } from "@/config/site";

interface PendingInvite {
  id: string;
  token: string;
  organizationId: string;
  organizationName: string;
  role: string;
  inviterName: string;
  expiresAt: string;
}

export default function OnboardingPage() {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pending Invite Choice Screen State (Pattern A)
  const [pendingInvite, setPendingInvite] = useState<PendingInvite | null>(null);
  const [checkingInvite, setCheckingInvite] = useState(true);
  const [inviteActionLoading, setInviteActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Form State
  const [orgName, setOrgName] = useState("");
  const [botName, setBotName] = useState(siteConfig.defaultAssistantName);
  const [primaryColor, setPrimaryColor] = useState("#6366f1");
  const [greetingMessage, setGreetingMessage] = useState("Hi! How can I help you today?");
  
  // Quick Start Ingestion State
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [ingestType, setIngestType] = useState<"url" | "file">("url");

  const supabase = createBrowserSupabaseClient();

  useEffect(() => {
    async function checkPending() {
      try {
        const res = await fetch("/api/invitations/check-pending");
        if (res.ok) {
          const data = await res.json();
          if (data.pendingInvitation) {
            setPendingInvite(data.pendingInvitation);
          }
        }
      } catch (e) {
        console.error("Failed to check pending invitation:", e);
      } finally {
        setCheckingInvite(false);
      }
    }
    checkPending();
  }, []);

  const handleAcceptInvite = async () => {
    if (!pendingInvite) return;
    setInviteActionLoading(true);
    setActionError(null);
    try {
      const res = await fetch("/api/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: pendingInvite.token,
          invitationId: pendingInvite.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to accept invitation");
      }
      localStorage.setItem("ftchat_onboarded", "true");
      window.location.href = "/dashboard";
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred while accepting the invitation.";
      setActionError(msg);
      setInviteActionLoading(false);
    }
  };

  const handleDeclineInvite = async () => {
    if (!pendingInvite) return;
    setInviteActionLoading(true);
    setActionError(null);
    try {
      const res = await fetch("/api/invitations/decline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: pendingInvite.token,
          invitationId: pendingInvite.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to decline invitation");
      }
      setPendingInvite(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred while declining the invitation.";
      setActionError(msg);
    } finally {
      setInviteActionLoading(false);
    }
  };

  const handleNextStep = () => {
    if (step < 4) {
      setStep((prev) => (prev + 1) as 1 | 2 | 3 | 4);
    }
  };

  const handlePrevStep = () => {
    if (step > 1) {
      setStep((prev) => (prev - 1) as 1 | 2 | 3 | 4);
    }
  };

  const handleFinishOnboarding = async () => {
    setLoading(true);
    setError(null);
    try {
      // 1. Get current authenticated user
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        throw new Error("User session not found. Please log in again.");
      }

      // 2. Fetch profile to check existing organization_id
      const { data: profile, error: profileFetchError } = await supabase
        .from("profiles")
        .select("organization_id")
        .eq("id", user.id)
        .maybeSingle();

      if (profileFetchError) {
        throw new Error(`Failed to load profile: ${profileFetchError.message}`);
      }

      let targetOrgId = profile?.organization_id;

      // 3. Update existing Organization OR Create new one
      if (targetOrgId) {
        const { data: org } = await supabase
          .from("organizations")
          .select("settings")
          .eq("id", targetOrgId)
          .maybeSingle();

        const currentSettings = (org?.settings as Record<string, unknown>) || {
          bot_name: siteConfig.defaultAssistantName,
          tone: "friendly",
          primary_color: "#6366f1",
          greeting_message: "Hi! How can I help you today?",
        };

        const updates: Record<string, unknown> = {
          updated_at: new Date().toISOString(),
          settings: {
            ...currentSettings,
            ...(botName ? { bot_name: botName } : {}),
            ...(primaryColor ? { primary_color: primaryColor } : {}),
            ...(greetingMessage ? { greeting_message: greetingMessage } : {}),
          },
        };

        if (orgName?.trim()) {
          updates.name = orgName.trim();
        }

        const { error: updateOrgError } = await supabase
          .from("organizations")
          .update(updates)
          .eq("id", targetOrgId);

        if (updateOrgError) {
          throw new Error(`Failed to update organization: ${updateOrgError.message}`);
        }
      } else {
        const finalOrgName = orgName?.trim() || `${user.email?.split("@")[0] || "My"}'s Organization`;
        const baseSlug = finalOrgName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "org";
        const newOrgId = crypto.randomUUID();
        const uniqueSlug = `${baseSlug}-${newOrgId.slice(0, 6)}`;

        const { error: insertOrgError } = await supabase
          .from("organizations")
          .insert({
            id: newOrgId,
            name: finalOrgName,
            slug: uniqueSlug,
            settings: {
              bot_name: botName || siteConfig.defaultAssistantName,
              tone: "friendly",
              primary_color: primaryColor || "#6366f1",
              greeting_message: greetingMessage || "Hi! How can I help you today?",
            },
          });

        if (insertOrgError) {
          throw new Error(`Failed to create organization: ${insertOrgError.message}`);
        }

        targetOrgId = newOrgId;
      }

      // 4. Update or Upsert profile record setting onboarding_completed = true
      const { error: profileUpdateError } = await supabase
        .from("profiles")
        .upsert(
          {
            id: user.id,
            organization_id: targetOrgId,
            email: user.email ?? "",
            full_name:
              user.user_metadata?.full_name ||
              user.user_metadata?.name ||
              user.email?.split("@")[0] ||
              "User",
            role: "owner",
            onboarding_completed: true,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        );

      if (profileUpdateError) {
        throw new Error(`Failed to update profile status: ${profileUpdateError.message}`);
      }

      // Local storage fallback for instant middleware check
      localStorage.setItem("ftchat_onboarded", "true");
      
      // Navigate to main dashboard
      window.location.href = "/dashboard";
    } catch (err: unknown) {
      console.error("Onboarding submission error:", err);
      const errorMessage = err instanceof Error ? err.message : "An error occurred while saving your onboarding details.";
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };


  const presetColors = [
    { name: "Indigo", hex: "#6366f1" },
    { name: "Violet", hex: "#8b5cf6" },
    { name: "Emerald", hex: "#10b981" },
    { name: "Sky Blue", hex: "#0284c7" },
    { name: "Rose", hex: "#f43f5e" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-between selection:bg-brand-500 selection:text-white relative overflow-hidden font-sans transition-colors duration-300">
      {/* Background Glow Accents */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[350px] bg-gradient-to-b from-brand-600/15 via-violet-600/10 to-transparent dark:from-brand-600/20 dark:via-violet-600/10 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[500px] h-[300px] bg-brand-500/10 blur-3xl pointer-events-none" />

      {/* Header */}
      <header className="max-w-5xl mx-auto w-full flex items-center justify-between px-6 py-6 z-10">
        <Link href="/" className="flex items-center gap-2 font-display text-xl font-bold tracking-tight text-foreground">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-brand-600 to-violet-500 flex items-center justify-center text-white shadow-lg shadow-brand-500/30">
            <Sparkles className="w-4 h-4" />
          </div>
          <span>{siteConfig.name}</span>
        </Link>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-card/80 border border-border rounded-full px-3 py-1 text-xs text-muted-foreground backdrop-blur-md shadow-xs">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
            <span>Interactive Setup</span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-2xl mx-auto w-full px-6 py-8 z-10 flex-1 flex flex-col justify-center">
        {checkingInvite ? (
          <div className="bg-card/90 border border-border rounded-2xl p-8 shadow-xl text-center backdrop-blur-xl animate-pulse flex flex-col items-center justify-center py-16">
            <Loader2 className="w-8 h-8 text-brand-600 dark:text-brand-400 animate-spin mb-3" />
            <p className="text-sm text-muted-foreground font-medium">Checking team invitations...</p>
          </div>
        ) : pendingInvite ? (
          /* PATTERN A: INVITATION CHOICE SCREEN */
          <div className="bg-card/90 border border-border rounded-2xl p-6 sm:p-8 shadow-xl backdrop-blur-xl animate-in fade-in slide-in-from-bottom-3 duration-300">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 rounded-xl bg-brand-500/10 border border-brand-500/20 text-brand-600 dark:text-brand-400">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-brand-500/10 text-brand-600 dark:text-brand-400 mb-1">
                  Team Invitation Received
                </span>
                <h2 className="text-xl font-bold text-foreground tracking-tight">
                  You&apos;ve Been Invited to Join a Workspace
                </h2>
              </div>
            </div>

            {actionError && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 p-3 rounded-xl mb-6 text-xs flex items-center gap-2">
                <XCircle className="w-4 h-4 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            <div className="bg-muted/40 border border-border rounded-xl p-5 mb-6 space-y-3">
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">Organization Name:</span>
                <span className="font-semibold text-foreground">{pendingInvite.organizationName}</span>
              </div>
              <div className="flex justify-between items-center text-sm border-t border-border pt-2.5">
                <span className="text-muted-foreground">Invited By:</span>
                <span className="font-medium text-foreground">{pendingInvite.inviterName}</span>
              </div>
              <div className="flex justify-between items-center text-sm border-t border-border pt-2.5">
                <span className="text-muted-foreground">Assigned Role:</span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold uppercase tracking-wider bg-brand-600/10 text-brand-600 dark:text-brand-400">
                  {pendingInvite.role}
                </span>
              </div>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed mb-6">
              Would you like to accept this invitation and collaborate with <strong>{pendingInvite.organizationName}</strong>, or decline and build your own separate organization workspace?
            </p>

            <div className="flex flex-col sm:flex-row items-center gap-3">
              <Button
                onClick={handleAcceptInvite}
                disabled={inviteActionLoading}
                className="w-full sm:flex-1 bg-brand-600 hover:bg-brand-500 text-white font-medium gap-2 rounded-xl py-2.5 shadow-md shadow-brand-500/20"
              >
                {inviteActionLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Accepting...</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="w-4 h-4" />
                    <span>Accept & Join {pendingInvite.organizationName}</span>
                  </>
                )}
              </Button>

              <Button
                onClick={handleDeclineInvite}
                disabled={inviteActionLoading}
                variant="outline"
                className="w-full sm:flex-1 border-border text-foreground hover:bg-muted font-medium gap-2 rounded-xl py-2.5"
              >
                {inviteActionLoading ? (
                  <span>Processing...</span>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-muted-foreground" />
                    <span>Decline & Create My Own Workspace</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* Progress Bar */}
            <div className="mb-8">
              <div className="flex justify-between items-center text-xs font-medium mb-3 text-muted-foreground">
                <span className="flex items-center gap-1.5 text-brand-600 dark:text-brand-400">
                  <Sparkles className="w-3.5 h-3.5" /> Step {step} of 4
                </span>
                <span>
                  {step === 1 && "Workspace Setup"}
                  {step === 2 && "Platform Overview"}
                  {step === 3 && "First Knowledge Item"}
                  {step === 4 && "Ready to Launch"}
                </span>
              </div>
              <div className="h-2 w-full bg-muted rounded-full p-0.5 border border-border overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-brand-500 to-violet-500 rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${(step / 4) * 100}%` }}
                />
              </div>
            </div>

        {/* STEP 1: Workspace & Bot Customization */}
        {step === 1 && (
          <div className="bg-card/90 border border-border rounded-2xl p-6 sm:p-8 shadow-xl backdrop-blur-xl animate-in fade-in slide-in-from-bottom-3 duration-300">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2.5 rounded-xl bg-brand-500/10 border border-brand-500/20 text-brand-600 dark:text-brand-400">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-foreground tracking-tight">Configure Your AI Assistant</h2>
                <p className="text-xs text-muted-foreground">Set your organization name and bot style</p>
              </div>
            </div>

            <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); handleNextStep(); }}>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-foreground/90 mb-2">
                  Organization / Company Name
                </label>
                <input
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="e.g. Acme Inc"
                  className="w-full bg-background border border-input rounded-xl px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition-all"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-foreground/90 mb-2">
                  Bot Name
                </label>
                <div className="relative">
                  <Bot className="w-4 h-4 text-muted-foreground absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={botName}
                    onChange={(e) => setBotName(e.target.value)}
                    placeholder={`e.g. ${siteConfig.defaultAssistantName}`}
                    className="w-full bg-background border border-input rounded-xl pl-10 pr-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition-all"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-foreground/90 mb-2">
                  Welcome Greeting Message
                </label>
                <div className="relative">
                  <MessageSquare className="w-4 h-4 text-muted-foreground absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={greetingMessage}
                    onChange={(e) => setGreetingMessage(e.target.value)}
                    placeholder="e.g. Hi! How can I help you today?"
                    className="w-full bg-background border border-input rounded-xl pl-10 pr-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition-all"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-foreground/90 mb-2 flex items-center justify-between">
                  <span>Widget Brand Color</span>
                  <span className="text-[10px] text-muted-foreground capitalize">{primaryColor}</span>
                </label>
                <div className="flex items-center gap-3">
                  {presetColors.map((color) => (
                    <button
                      key={color.hex}
                      type="button"
                      onClick={() => setPrimaryColor(color.hex)}
                      className={`h-9 w-9 rounded-xl flex items-center justify-center transition-all ${
                        primaryColor === color.hex
                          ? "ring-2 ring-primary scale-110 shadow-lg shadow-brand-500/20"
                          : "hover:scale-105 opacity-80"
                      }`}
                      style={{ backgroundColor: color.hex }}
                    >
                      {primaryColor === color.hex && <CheckCircle2 className="w-4 h-4 text-white drop-shadow" />}
                    </button>
                  ))}
                  <div className="relative flex items-center">
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="h-9 w-9 rounded-xl border-0 p-0 cursor-pointer bg-transparent"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <Button type="submit" className="bg-brand-600 hover:bg-brand-500 text-white gap-2 px-6 rounded-xl">
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </form>
          </div>
        )}

        {/* STEP 2: Interactive Product Overview */}
        {step === 2 && (
          <div className="bg-card/90 border border-border rounded-2xl p-6 sm:p-8 shadow-xl backdrop-blur-xl animate-in fade-in slide-in-from-bottom-3 duration-300">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2.5 rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-600 dark:text-violet-400">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-foreground tracking-tight">How {siteConfig.name} Works</h2>
                <p className="text-xs text-muted-foreground">Transform your documentation into a smart AI agent in 3 steps</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 mb-8">
              <div className="p-4 rounded-xl bg-muted/40 border border-border flex items-start gap-4">
                <div className="h-10 w-10 rounded-lg bg-brand-500/10 border border-brand-500/30 flex items-center justify-center text-brand-600 dark:text-brand-400 shrink-0 font-bold">
                  1
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-foreground mb-1 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                    <span>Upload Documents or Paste Web URLs</span>
                  </h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Upload PDFs, TXT, DOCX files or crawl your documentation website. {siteConfig.name} extracts content automatically.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-muted/40 border border-border flex items-start gap-4">
                <div className="h-10 w-10 rounded-lg bg-violet-500/10 border border-violet-500/30 flex items-center justify-center text-violet-600 dark:text-violet-400 shrink-0 font-bold">
                  2
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-foreground mb-1 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                    <span>Automated AI Vector Training (RAG)</span>
                  </h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Text is parsed into semantic chunks and stored in pgvector embeddings, guaranteeing accurate answers strictly from your content.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-muted/40 border border-border flex items-start gap-4">
                <div className="h-10 w-10 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0 font-bold">
                  3
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-foreground mb-1 flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Embed Script Widget on Any Website</span>
                  </h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Copy a single <code className="text-emerald-600 dark:text-emerald-400 bg-muted border border-border px-1.5 py-0.5 rounded text-[11px] font-mono">&lt;script&gt;</code> snippet onto your site or web app to launch an instant AI customer support chat window.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2">
              <Button type="button" variant="outline" onClick={handlePrevStep} className="border-border text-foreground hover:bg-accent hover:text-accent-foreground">
                Back
              </Button>
              <Button type="button" onClick={handleNextStep} className="bg-brand-600 hover:bg-brand-500 text-white gap-2 px-6 rounded-xl">
                <span>Understood, Next</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        {/* STEP 3: Quick Start / First Knowledge Seed */}
        {step === 3 && (
          <div className="bg-card/90 border border-border rounded-2xl p-6 sm:p-8 shadow-xl backdrop-blur-xl animate-in fade-in slide-in-from-bottom-3 duration-300">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-foreground tracking-tight">Add Your First Knowledge Base Item</h2>
                <p className="text-xs text-muted-foreground">Provide a website URL or skip to add documents later in the dashboard</p>
              </div>
            </div>

            <div className="flex items-center gap-2 mb-6 p-1 bg-muted rounded-xl border border-border">
              <button
                type="button"
                onClick={() => setIngestType("url")}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2 ${
                  ingestType === "url" ? "bg-brand-600 text-white shadow" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Website URL</span>
              </button>
              <button
                type="button"
                onClick={() => setIngestType("file")}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2 ${
                  ingestType === "file" ? "bg-brand-600 text-white shadow" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Upload PDF / File</span>
              </button>
            </div>

            {ingestType === "url" ? (
              <div className="space-y-4 mb-8">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-foreground/90 mb-2">
                    Documentation or FAQ URL
                  </label>
                  <input
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://example.com/docs"
                    className="w-full bg-background border border-input rounded-xl px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Tip: You can add multiple websites and PDF documents from your dashboard anytime.
                </p>
              </div>
            ) : (
              <div className="mb-8 border-2 border-dashed border-border hover:border-brand-500/50 rounded-2xl p-6 text-center bg-muted/30 transition-all cursor-pointer">
                <FileText className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-xs font-medium text-foreground mb-1">Click to select or drop a file (PDF, TXT, DOCX)</p>
                <p className="text-[10px] text-muted-foreground">Up to 10MB file size</p>
              </div>
            )}

            <div className="flex justify-between items-center pt-2">
              <Button type="button" variant="outline" onClick={handlePrevStep} className="border-border text-foreground hover:bg-accent hover:text-accent-foreground">
                Back
              </Button>
              <div className="flex items-center gap-2">
                <Button type="button" variant="ghost" onClick={handleNextStep} className="text-muted-foreground hover:text-foreground">
                  Skip for Now
                </Button>
                <Button type="button" onClick={handleNextStep} className="bg-brand-600 hover:bg-brand-500 text-white gap-2 px-6 rounded-xl">
                  <span>Save & Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: Ready to Launch */}
        {step === 4 && (
          <div className="bg-card/90 border border-border rounded-2xl p-6 sm:p-8 shadow-xl backdrop-blur-xl text-center animate-in fade-in slide-in-from-bottom-3 duration-300">
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-tr from-brand-500 to-violet-500 flex items-center justify-center text-white mx-auto mb-6 shadow-xl shadow-brand-500/30">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <h2 className="text-2xl font-bold text-foreground tracking-tight mb-2">You&apos;re All Set!</h2>
            <p className="text-sm text-muted-foreground max-w-md mx-auto mb-6">
              Your organization workspace <span className="text-foreground font-medium">&quot;{orgName || siteConfig.defaultWorkspaceName}&quot;</span> has been created.
            </p>

            {error && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-500 dark:text-red-400 p-3 rounded-xl mb-6 text-xs text-left max-w-md mx-auto">
                <p className="font-semibold mb-0.5">Could not complete setup:</p>
                <p>{error}</p>
              </div>
            )}

            <div className="bg-muted/50 border border-border rounded-xl p-4 text-left max-w-md mx-auto mb-8 space-y-2">
              <div className="flex justify-between text-xs py-1 border-b border-border">
                <span className="text-muted-foreground">Assistant Name:</span>
                <span className="text-foreground font-medium">{botName}</span>
              </div>
              <div className="flex justify-between text-xs py-1 border-b border-border">
                <span className="text-muted-foreground">Brand Color:</span>
                <span className="flex items-center gap-1.5 text-foreground font-medium">
                  <span className="h-2.5 w-2.5 rounded-full inline-block" style={{ backgroundColor: primaryColor }} />
                  {primaryColor}
                </span>
              </div>
              <div className="flex justify-between text-xs py-1">
                <span className="text-muted-foreground">Status:</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Ready to train & embed
                </span>
              </div>
            </div>

            <Button
              onClick={handleFinishOnboarding}
              disabled={loading}
              className="w-full max-w-md bg-gradient-to-r from-brand-600 to-violet-600 hover:from-brand-500 hover:to-violet-500 text-white font-semibold py-3 rounded-xl shadow-lg shadow-brand-500/25 transition-all text-sm gap-2"
            >
              {loading ? (
                <span>Launching Dashboard...</span>
              ) : (
                <>
                  <span>Enter {siteConfig.name} Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </div>
        )}
        </>
        )}
      </main>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto w-full text-center text-xs text-muted-foreground py-6 z-10">
        <p>© {new Date().getFullYear()} {siteConfig.name}. Multi-tenant AI Support System.</p>
      </footer>
    </div>
  );
}
