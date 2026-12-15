"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TurnstileWidget } from "@/components/ui/turnstile-widget";
import { createBrowserSupabaseClient } from "@/utils/supabase/client";
import { siteConfig } from "@/config/site";

export function ResetPasswordForm() {
  const [email, setEmail] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const supabase = createBrowserSupabaseClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!captchaToken) {
      setError("Please complete the security verification.");
      return;
    }

    setLoading(true);
    try {
      const redirectTo = `${window.location.origin}/auth/callback?next=/dashboard/settings/profile`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo,
        captchaToken,
      });

      if (resetError) {
        setError(resetError.message);
        setCaptchaToken(null);
        setTurnstileResetKey((prev) => prev + 1);
        return;
      }

      setSent(true);
    } catch (err) {
      console.error(err);
      setError("An unexpected error occurred");
      setCaptchaToken(null);
      setTurnstileResetKey((prev) => prev + 1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-1 items-center justify-center p-6 py-12 md:py-20">
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg shadow-sm p-8 w-full max-w-md transition-colors">
        <div className="text-center mb-8">
          <Link href="/" className="text-2xl font-bold font-display text-brand-600 dark:text-brand-400">
            {siteConfig.name}
          </Link>
          <h1 className="mt-4 text-xl font-semibold text-neutral-900 dark:text-white">Reset your password</h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            We will send a password reset link to your email.
          </p>
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-950/50 border-l-4 border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 p-4 mb-4 text-sm">
            <p>{error}</p>
          </div>
        )}

        {sent ? (
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 text-center text-sm text-emerald-800 dark:text-emerald-200">
            If an account exists for <strong>{email}</strong>, a password reset link has been sent.
          </div>
        ) : (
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
              className="w-full bg-brand-600 hover:bg-brand-700 text-white"
              disabled={loading || !captchaToken}
            >
              {loading ? "Sending..." : "Send Reset Link"}
            </Button>
          </form>
        )}

        <div className="mt-6 text-center">
          <p className="text-xs text-neutral-600 dark:text-neutral-400">
            Remember your password?{" "}
            <Link href="/login" className="text-brand-600 dark:text-brand-400 hover:underline">
              Log In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
