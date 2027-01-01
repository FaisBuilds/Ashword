"use client";

import { useState } from "react";
import Link from "next/link";
import { EmailAndPassword } from "@/components/auth/EmailAndPassword";
import { RenderProviders } from "@/components/auth/RenderProviders";
import { EmailConfirmationPendingCard } from "@/components/auth/EmailConfirmationPendingCard";
import { createClient } from "@/lib/supabase/client";
import { Separator } from "@/components/ui/separator";

export default function SignUpPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const hasOAuthProviders = Boolean(
    process.env.NEXT_PUBLIC_AUTH_PROVIDERS?.trim()
  );

  async function signUp({
    email,
    password,
  }: {
    email: string;
    password: string;
  }) {
    setIsLoading(true);
    setError(null);

    const supabase = createClient();
    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
      },
    });

    if (signUpError) {
      setError(signUpError.message);
      setIsLoading(false);
      return;
    }

    if (data.session) {
      window.location.assign("/dashboard");
      return;
    }

    setPendingEmail(email);
    setIsLoading(false);
  }

  async function signInWithProvider(provider: "google" | "github") {
    setIsLoading(true);
    setError(null);

    const supabase = createClient();
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
      },
    });

    if (oauthError) {
      setError(oauthError.message);
      setIsLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm space-y-6">
        {pendingEmail ? (
          <EmailConfirmationPendingCard email={pendingEmail} />
        ) : (
          <>
            <div className="space-y-2 text-center">
              <h1 className="text-2xl font-semibold">Create account</h1>
              <p className="text-muted-foreground text-sm">
                Sign up to start using your dashboard.
              </p>
            </div>
            {error && <p className="text-destructive text-sm">{error}</p>}
            <EmailAndPassword
              view="sign-up"
              isLoading={isLoading}
              onSubmit={signUp}
            />
            {hasOAuthProviders && (
              <>
                <div className="flex items-center gap-3">
                  <Separator className="flex-1" />
                  <span className="text-muted-foreground text-xs">or</span>
                  <Separator className="flex-1" />
                </div>
                <RenderProviders
                  isLoading={isLoading}
                  onProviderClick={signInWithProvider}
                />
              </>
            )}
            <p className="text-muted-foreground text-center text-sm">
              Already have an account?{" "}
              <Link href="/login" className="text-foreground underline">
                Log in
              </Link>
            </p>
          </>
        )}
      </div>
    </main>
  );
}
