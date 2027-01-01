"use client";

import { Button } from "@/components/ui/button";
import { FcGoogle } from "react-icons/fc";
import { FaGithub } from "react-icons/fa";

export function RenderProviders({
  isLoading,
  onProviderClick,
}: {
  isLoading: boolean;
  onProviderClick: (provider: "google" | "github") => void;
}) {
  const enabledProviders = new Set(
    (process.env.NEXT_PUBLIC_AUTH_PROVIDERS ?? "")
      .split(",")
      .map((provider) => provider.trim().toLowerCase())
  );
  const showGoogle = enabledProviders.has("google");
  const showGitHub = enabledProviders.has("github");

  if (!showGoogle && !showGitHub) return null;

  return (
    <div className="space-y-2">
      {showGoogle && (
        <Button
          type="button"
          variant="outline"
          className="w-full"
          disabled={isLoading}
          onClick={() => onProviderClick("google")}
        >
          <FcGoogle className="mr-2 size-4" />
          Continue with Google
        </Button>
      )}
      {showGitHub && (
        <Button
          type="button"
          variant="outline"
          className="w-full"
          disabled={isLoading}
          onClick={() => onProviderClick("github")}
        >
          <FaGithub className="mr-2 size-4" />
          Continue with GitHub
        </Button>
      )}
    </div>
  );
}
