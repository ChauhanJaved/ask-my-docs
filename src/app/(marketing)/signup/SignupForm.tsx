"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { GoogleButton } from "@/components/ui/google-button";
import { TurnstileWidget } from "@/components/ui/turnstile-widget";
import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { createBrowserSupabaseClient } from "@/utils/supabase/client";
import { CheckCircle2 } from "lucide-react";
import { siteConfig } from "@/config/site";

function SignupFormContent() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [signupNote, setSignupNote] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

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
      setError("Please complete the security verification before signing up.");
      return;
    }

    setLoading(true);

    try {
      const callbackUrl = new URL(`${window.location.origin}/auth/callback`);
      if (targetNext) {
        callbackUrl.searchParams.set("next", targetNext);
      }

      const { data, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          captchaToken,
          emailRedirectTo: callbackUrl.toString(),
          data: {
            full_name: fullName.trim(),
            ...(signupNote.trim() ? { signup_note: signupNote.trim() } : {}),
          },
        },
      });

      if (authError) {
        setError(authError.message);
        setCaptchaToken(null);
        setTurnstileResetKey((prev) => prev + 1);
        return;
      }

      if (data.session) {
        if (targetNext) {
          window.location.href = targetNext;
        } else {
          await fetch("/api/auth/notify-pending-signup", { method: "POST" }).catch(() => null);
          window.location.href = "/pending-approval";
        }
      } else if (data.user) {
        setConfirmationSent(true);
      }
    } catch (err) {
      console.error(err);
      setError("An unexpected error occurred");
      setCaptchaToken(null);
      setTurnstileResetKey((prev) => prev + 1);
    } finally {
      setLoading(false);
    }
  };

  const loginLink = targetNext
    ? `/login?${token ? `token=${encodeURIComponent(token)}&` : ""}next=${encodeURIComponent(targetNext)}`
    : "/login";

  return (
    <div className="flex flex-1 items-center justify-center p-6 py-12 md:py-20">
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg shadow-sm p-8 w-full max-w-md transition-colors">
        <div className="text-center mb-8">
          <Link href="/" className="text-2xl font-bold font-display text-brand-600 dark:text-brand-400">
            {siteConfig.name}
          </Link>
          <h1 className="mt-4 text-xl font-semibold text-neutral-900 dark:text-white">Create your account</h1>
          {token ? (
            <p className="text-xs text-brand-600 dark:text-brand-400 font-medium mt-1">
              Sign up to accept your team invitation
            </p>
          ) : (
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              Start building your AI assistant today.
            </p>
          )}
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-950/50 border-l-4 border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 p-4 mb-4">
            <p>{error}</p>
          </div>
        )}

        {confirmationSent ? (
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-5 text-center space-y-3">
            <div className="mx-auto w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-neutral-900 dark:text-white">
              Verify your email to continue
            </h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
              We sent a confirmation link to <strong>{email}</strong>.{" "}
              {token
                ? "After confirming, you can accept your team invitation."
                : `Once verified, your account will be reviewed by ${siteConfig.support.name} before unlocking your Free Trial dashboard.`}
            </p>
            <div className="pt-2">
              <Link href={loginLink}>
                <Button variant="outline" className="w-full text-xs">
                  Go to Log In
                </Button>
              </Link>
            </div>
          </div>
        ) : (
        <>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1" htmlFor="name">
              Full Name
            </label>
            <input
              id="name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="John Doe"
              className="w-full bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500"
              required
              disabled={loading}
            />
          </div>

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
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1" htmlFor="password">
              Password
            </label>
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

          {!token && (
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1" htmlFor="signup-note">
                How do you plan to use {siteConfig.name}? <span className="text-xs font-normal text-neutral-400">(Optional)</span>
              </label>
              <textarea
                id="signup-note"
                rows={2}
                maxLength={500}
                value={signupNote}
                onChange={(e) => setSignupNote(e.target.value)}
                placeholder="e.g. Support chatbot for our SaaS documentation"
                className="w-full bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-500 resize-none"
                disabled={loading}
              />
            </div>
          )}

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
            {loading ? "Creating account..." : token ? "Create Account & Join Team" : "Request Access"}
          </Button>
        </form>

        <div className="mt-6 flex flex-col space-y-4 text-center">
          <div className="relative flex py-2 items-center">
            <div className="flex-grow border-t border-neutral-200 dark:border-neutral-800"></div>
            <span className="flex-shrink mx-4 text-neutral-400 dark:text-neutral-500 text-xs uppercase">Or</span>
            <div className="flex-grow border-t border-neutral-200 dark:border-neutral-800"></div>
          </div>

          <GoogleButton
            label="Sign up with Google"
            onClick={handleGoogleSignIn}
            disabled={loading}
          />

          <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-2">
            Already have an account?{" "}
            <Link href={loginLink} className="text-brand-600 dark:text-brand-400 hover:underline">
              Log In
            </Link>
          </p>
        </div>
        </>
        )}
      </div>
    </div>
  );
}

export function SignupForm() {
  return (
    <Suspense fallback={<div className="flex flex-1 items-center justify-center p-6 text-xs text-neutral-500">Loading signup form...</div>}>
      <SignupFormContent />
    </Suspense>
  );
}
