"use client";

import * as React from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";

export interface AshwordBurnedProps {
  onReturnHome: () => void;
}

const BURNED_SPARKS: ReadonlyArray<{
  left: string;
  top: string;
  drift: string;
  delay: string;
}> = [
  { left: "22%", top: "54%", drift: "12px", delay: "0s" },
  { left: "38%", top: "48%", drift: "-10px", delay: "0.08s" },
  { left: "56%", top: "52%", drift: "16px", delay: "0.04s" },
  { left: "72%", top: "56%", drift: "-14px", delay: "0.12s" },
];

export function AshwordBurned({ onReturnHome }: AshwordBurnedProps) {
  return (
    <main className="relative min-h-[100dvh] bg-background text-foreground flex flex-col justify-between px-4 py-8 sm:px-10 sm:py-10 overflow-x-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        {BURNED_SPARKS.map((spark, idx) => (
          <span
            key={idx}
            className="ashword-ember-particle absolute size-1 rounded-[1px] bg-primary/80"
            style={
              {
                left: spark.left,
                top: spark.top,
                "--ash-drift": spark.drift,
                "--ash-delay": spark.delay,
                "--ash-duration": "0.9s",
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      <header className="mx-auto w-full max-w-2xl flex items-center gap-3">
        <Image src="/ashword-logo.svg" alt="Ashword" width={28} height={28} />
        <span className="text-sm tracking-[0.18em] uppercase text-foreground">
          Ashword
        </span>
      </header>

      <section className="ashword-burned-enter mx-auto w-full max-w-2xl py-16 space-y-6">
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
          className="min-h-[40px] cursor-pointer active:scale-[0.98]"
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
