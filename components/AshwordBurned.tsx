"use client";

import * as React from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";

export interface AshwordBurnedProps {
  onReturnHome: () => void;
}

export function AshwordBurned({ onReturnHome }: AshwordBurnedProps) {
  return (
    <main className="min-h-[100dvh] bg-background text-foreground flex flex-col justify-between px-6 py-10 sm:px-10">
      <header className="mx-auto w-full max-w-2xl flex items-center gap-3">
        <Image src="/ashword-logo.svg" alt="Ashword" width={28} height={28} />
        <span className="text-sm tracking-[0.18em] uppercase text-foreground">
          Ashword
        </span>
      </header>

      <section className="mx-auto w-full max-w-2xl py-16 space-y-6">
        <h1
          data-testid="burned-heading"
          className="text-2xl sm:text-3xl font-medium tracking-tight text-foreground"
        >
          Nothing here.
        </h1>
        <p className="text-sm text-muted-foreground max-w-[46ch] leading-relaxed">
          The room is gone. Keys and messages have been cleared from this tab.
        </p>

        <Button
          type="button"
          variant="outline"
          onClick={onReturnHome}
          className="cursor-pointer active:scale-[0.98]"
        >
          Start over
        </Button>
      </section>

      <footer className="mx-auto w-full max-w-2xl text-xs text-muted-foreground">
        Say it. Burn it.
      </footer>
    </main>
  );
}
