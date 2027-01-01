"use client";

import { useState } from "react";
import { EmailAndPassword } from "@/components/auth/EmailAndPassword";
import { RenderProviders } from "@/components/auth/RenderProviders";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { Separator } from "@/components/ui/separator";

export default function LoginPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasOAuthProviders = Boolean(
    process.env.NEXT_PUBLIC_AUTH_PROVIDERS?.trim()
  );

  async function signIn({
    email,
    password,
  }: {
    email: string;
    password: string;
  }) {
    setIsLoading(true);
    setError(null);

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError) {
      setError(signInError.message);
      setIsLoading(false);
      return;
    }

    window.location.assign("/dashboard");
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
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold">Log in</h1>
          <p className="text-muted-foreground text-sm">
            Welcome back. Sign in to continue.
          </p>
        </div>
        {error && <p className="text-destructive text-sm">{error}</p>}
        <EmailAndPassword view="sign-in" isLoading={isLoading} onSubmit={signIn} />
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
          Need an account?{" "}
          <Link href="/sign-up" className="text-foreground underline">
            Sign up
          </Link>
        </p>
      </div>
    </main>
  );
}
