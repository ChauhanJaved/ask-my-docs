"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { GoogleButton } from "@/components/ui/google-button";
import { TurnstileWidget } from "@/components/ui/turnstile-widget";
import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { createBrowserSupabaseClient } from "@/utils/supabase/client";
import { siteConfig } from "@/config/site";

function LoginFormContent() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const nextParam = searchParams.get("next");

  const targetNext = nextParam || (token ? `/accept-invite?token=${token}` : null);

  const supabase = createBrowserSupabaseClient();

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const callbackUrl = new URL(`${window.location.origin}/auth/callback`);
      if (targetNext) {
        callbackUrl.searchParams.set("next", targetNext);
      }

      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl.toString(),
        },
      });
      if (authError) {
        setError(authError.message);
      }
    } catch (err) {
      console.error(err);
      setError("An unexpected error occurred during Google sign-in");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!captchaToken) {
      setError("Please complete the security verification before logging in.");
      return;
    }

    setLoading(true);

    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
        options: {
          captchaToken,
        },
      });

      if (authError) {
        setError(authError.message);
        setCaptchaToken(null);
        setTurnstileResetKey((prev) => prev + 1);
        return;
      }

      // Check if 2FA (MFA) verification is required
      const { data: mfaData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (mfaData && mfaData.currentLevel === "aal1" && mfaData.nextLevel === "aal2") {
        window.location.href = "/2fa-verify";
        return;
      }

      // If user came from an invite or has a targetNext redirect destination
      if (targetNext) {
        window.location.href = targetNext;
        return;
      }

      // Check approval and onboarding status
      if (authData.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("onboarding_completed, approval_status")
          .eq("id", authData.user.id)
          .maybeSingle();

        if (!profile || profile.approval_status !== "approved") {
          window.location.href = "/pending-approval";
          return;
        }

        if (profile.onboarding_completed === false) {
          window.location.href = "/onboarding";
          return;
        }
      }

      window.location.href = "/dashboard";
    } catch (err) {
      console.error(err);
      setError("An unexpected error occurred");
      setCaptchaToken(null);
      setTurnstileResetKey((prev) => prev + 1);
    } finally {
      setLoading(false);
    }
  };

  const signupLink = targetNext
    ? `/signup?${token ? `token=${encodeURIComponent(token)}&` : ""}next=${encodeURIComponent(targetNext)}`
    : "/signup";

  return (
    <div className="flex flex-1 items-center justify-center p-6 py-12 md:py-20">
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg shadow-sm p-8 w-full max-w-md transition-colors">
        <div className="text-center mb-8">
          <Link href="/" className="text-2xl font-bold font-display text-brand-600 dark:text-brand-400">
            {siteConfig.name}
          </Link>
          <h1 className="mt-4 text-xl font-semibold text-neutral-900 dark:text-white">Sign in to your account</h1>
          {token && (
            <p className="text-xs text-brand-600 dark:text-brand-400 font-medium mt-1">
              Sign in to accept your team invitation
            </p>
          )}
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-950/50 border-l-4 border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 p-4 mb-4">
            <p>{error}</p>
          </div>
        )}

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1" htmlFor="email">
              Email Address
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500"
              required
              disabled={loading}
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300" htmlFor="password">
                Password
              </label>
              <Link href="/reset-password" className="text-xs text-brand-600 dark:text-brand-400 hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500"
              required
              disabled={loading}
            />
          </div>

          <TurnstileWidget
            resetKey={turnstileResetKey}
            onVerify={(t) => setCaptchaToken(t)}
            onExpire={() => setCaptchaToken(null)}
            onError={() => {
              setCaptchaToken(null);
              setError("Security verification failed. Please retry.");
            }}
          />

          <Button
            type="submit"
            className="w-full bg-brand-600 hover:bg-brand-700 text-white font-medium"
            disabled={loading || !captchaToken}
          >
            {loading ? "Logging in..." : token ? "Log In & Continue Invite" : "Log In"}
          </Button>
        </form>

        <div className="mt-6 flex flex-col space-y-4 text-center">
          <div className="relative flex py-2 items-center">
            <div className="flex-grow border-t border-neutral-200 dark:border-neutral-800"></div>
            <span className="flex-shrink mx-4 text-neutral-400 dark:text-neutral-500 text-xs uppercase">Or</span>
            <div className="flex-grow border-t border-neutral-200 dark:border-neutral-800"></div>
          </div>

          <GoogleButton
            label="Continue with Google"
            onClick={handleGoogleSignIn}
            disabled={loading}
          />

          <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-2">
            New to {siteConfig.name}?{" "}
            <Link href={signupLink} className="text-brand-600 dark:text-brand-400 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export function LoginForm() {
  return (
    <Suspense fallback={<div className="flex flex-1 items-center justify-center p-6 text-xs text-neutral-500">Loading auth form...</div>}>
      <LoginFormContent />
    </Suspense>
  );
}
