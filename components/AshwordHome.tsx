"use client";

import * as React from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";

export type RoomDurationHours = 1 | 6 | 24;

export interface AshwordHomeProps {
  onCreateRoom: (durationHours: RoomDurationHours) => Promise<void>;
  onKnockRoom: (words: string[]) => Promise<void>;
  busy: boolean;
  errorMessage: string | null;
}

const DURATION_OPTIONS: readonly RoomDurationHours[] = [1, 6, 24];

export function AshwordHome({
  onCreateRoom,
  onKnockRoom,
  busy,
  errorMessage,
}: AshwordHomeProps) {
  const [words, setWords] = React.useState<string[]>(["", "", "", "", ""]);
  const [durationHours, setDurationHours] =
    React.useState<RoomDurationHours>(6);
  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);

  const canKnock = words.every((w) => w.trim().length > 0) && !busy;

  function handleWordChange(index: number, raw: string) {
    // Support pasting all 5 words separated by whitespace into any blank.
    const parts = raw.trim().split(/\s+/).filter(Boolean);
    if (parts.length > 1) {
      setWords((prev) => {
        const next = [...prev];
        for (let i = 0; i < parts.length && index + i < 5; i += 1) {
          next[index + i] = parts[i].toLowerCase();
        }
        return next;
      });
      const focusTarget = Math.min(4, index + parts.length);
      inputRefs.current[focusTarget]?.focus();
      return;
    }

    if (raw.endsWith(" ") && raw.trim().length > 0 && index < 4) {
      setWords((prev) => {
        const next = [...prev];
        next[index] = raw.trim().toLowerCase();
        return next;
      });
      inputRefs.current[index + 1]?.focus();
      return;
    }

    setWords((prev) => {
      const next = [...prev];
      next[index] = raw.toLowerCase();
      return next;
    });
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && words[index] === "" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canKnock) return;
    await onKnockRoom(words.map((w) => w.trim().toLowerCase()));
  }

  return (
    <main className="min-h-[100dvh] bg-background text-foreground flex flex-col justify-between px-6 py-10 sm:px-10">
      <header className="mx-auto w-full max-w-2xl flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Image
            src="/ashword-logo.svg"
            alt="Ashword"
            width={28}
            height={28}
            priority
          />
          <span className="text-sm tracking-[0.18em] uppercase text-foreground">
            Ashword
          </span>
        </div>
        <span className="text-xs text-muted-foreground">
          Say it. Burn it.
        </span>
      </header>

      <section className="mx-auto w-full max-w-2xl py-16">
        <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-foreground">
          Five words. No history.
        </h1>
        <p className="mt-3 text-sm text-muted-foreground max-w-[52ch] leading-relaxed">
          Enter five words to knock on a room, or start a fresh encrypted room
          that disappears when you burn it.
        </p>

        <form onSubmit={handleSubmit} className="mt-10 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {words.map((word, index) => (
              <div key={index} className="flex flex-col gap-1.5">
                <label
                  htmlFor={`ashword-word-${index + 1}`}
                  className="text-[11px] text-muted-foreground"
                >
                  0{index + 1}
                </label>
                <input
                  id={`ashword-word-${index + 1}`}
                  ref={(el) => {
                    inputRefs.current[index] = el;
                  }}
                  type="text"
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  disabled={busy}
                  value={word}
                  onChange={(e) => handleWordChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  placeholder="_____"
                  className="w-full bg-transparent border-0 border-b border-border pb-2 text-sm text-foreground placeholder:text-muted-foreground/40 focus:border-primary focus:outline-none transition-colors"
                />
              </div>
            ))}
          </div>

          {errorMessage ? (
            <p
              role="alert"
              data-testid="home-error"
              className="text-sm text-primary"
            >
              {errorMessage}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                disabled={!canKnock}
                className="cursor-pointer active:scale-[0.98]"
              >
                {busy ? "Working…" : "Knock"}
              </Button>

              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => void onCreateRoom(durationHours)}
                className="cursor-pointer active:scale-[0.98]"
              >
                New room
              </Button>
            </div>

            <div
              role="group"
              aria-label="Room timer"
              className="flex items-center gap-1.5"
            >
              <span className="text-xs text-muted-foreground mr-1">
                Expires in
              </span>
              {DURATION_OPTIONS.map((hours) => {
                const selected = durationHours === hours;
                return (
                  <button
                    key={hours}
                    type="button"
                    disabled={busy}
                    aria-pressed={selected}
                    data-testid={`ttl-${hours}`}
                    onClick={() => setDurationHours(hours)}
                    className={`h-8 px-2.5 text-xs border rounded transition-colors cursor-pointer active:scale-[0.98] disabled:opacity-50 ${
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-secondary text-foreground hover:border-foreground/50"
                    }`}
                  >
                    {hours}h
                  </button>
                );
              })}
            </div>
          </div>
        </form>
      </section>

      <footer className="mx-auto w-full max-w-2xl text-xs text-muted-foreground">
        End-to-end encrypted in your browser. Nothing is saved.
      </footer>
    </main>
  );
}
