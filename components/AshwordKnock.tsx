"use client";

import * as React from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";

export interface AshwordKnockProps {
  onCancel: () => Promise<void>;
}

export function AshwordKnock({ onCancel }: AshwordKnockProps) {
  const [cancelling, setCancelling] = React.useState(false);

  async function handleCancel() {
    setCancelling(true);
    try {
      await onCancel();
    } finally {
      setCancelling(false);
    }
  }

  return (
    <main className="min-h-[100dvh] bg-background text-foreground flex flex-col justify-between px-6 py-10 sm:px-10">
      <header className="mx-auto w-full max-w-2xl flex items-center gap-3">
        <Image src="/ashword-logo.svg" alt="Ashword" width={28} height={28} />
        <span className="text-sm tracking-[0.18em] uppercase text-foreground">
          Ashword
        </span>
      </header>

      <section className="mx-auto w-full max-w-2xl py-16 space-y-6">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="inline-block size-2 rounded-full bg-primary animate-pulse"
          />
          <h1
            data-testid="knocking-heading"
            className="text-2xl font-medium tracking-tight"
          >
            Knocking…
          </h1>
        </div>

        <p className="text-sm text-muted-foreground max-w-[48ch] leading-relaxed">
          Waiting for someone inside the room to let you in and share the room
          key.
        </p>

        <Button
          type="button"
          variant="outline"
          disabled={cancelling}
          onClick={() => void handleCancel()}
          className="cursor-pointer active:scale-[0.98]"
        >
          {cancelling ? "Leaving…" : "Cancel"}
        </Button>
      </section>

      <footer className="mx-auto w-full max-w-2xl text-xs text-muted-foreground">
        Your words never left this device.
      </footer>
    </main>
  );
}
