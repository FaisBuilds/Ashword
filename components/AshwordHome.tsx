"use client";

import * as React from "react";
import Image from "next/image";
import {
  ArrowRight,
  Clock,
  Flame,
  KeyRound,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { WORDLIST, WORD_SET } from "@/lib/ashword/wordlist";

export type RoomDurationHours = 1 | 6 | 24;

export interface AshwordHomeProps {
  onCreateRoom: (durationHours: RoomDurationHours) => Promise<void>;
  onKnockRoom: (words: string[]) => Promise<void>;
  busy: boolean;
  errorMessage: string | null;
}

const DURATION_OPTIONS: readonly RoomDurationHours[] = [1, 6, 24];
const MAX_SUGGESTIONS = 6;
const GITHUB_REPO_URL = "https://github.com/FaisBuilds/Ashword";

const ANONYMITY_TIPS: ReadonlyArray<{
  tag: string;
  title: string;
  body: string;
}> = [
  {
    tag: "01",
    title: "Hide your IP address",
    body: "Use a trusted VPN, Tor, or a proxy so your internet provider and servers cannot see your real location.",
  },
  {
    tag: "02",
    title: "Use a private window",
    body: "Open Ashword in Incognito, Private Browsing, or Tor Browser so cookies and tabs clear out when you close it.",
  },
  {
    tag: "03",
    title: "Share the words privately",
    body: "Say the five words out loud, write them down, or send them in a separate private chat. Never post them publicly.",
  },
  {
    tag: "04",
    title: "Lock once everyone joins",
    body: "Turn on Lock as soon as your group is inside. Even if someone finds your five words later, they cannot knock.",
  },
  {
    tag: "05",
    title: "Skip real names",
    body: "Use a made-up nickname and avoid dropping personal links or files that give away who you are.",
  },
  {
    tag: "06",
    title: "Trust who you let in",
    body: "No website can stop screenshots, phone cameras, or a hacked device. Only let in people you trust.",
  },
];

function findPrefixMatches(raw: string): string[] {
  const prefix = raw.trim().toLowerCase();
  if (!prefix) return [];
  const matches: string[] = [];
  for (let i = 0; i < WORDLIST.length; i += 1) {
    const candidate = WORDLIST[i];
    if (candidate.startsWith(prefix)) {
      matches.push(candidate);
      if (matches.length >= MAX_SUGGESTIONS) break;
    }
  }
  return matches;
}

export function AshwordHome({
  onCreateRoom,
  onKnockRoom,
  busy,
  errorMessage,
}: AshwordHomeProps) {
  const [words, setWords] = React.useState<string[]>(["", "", "", "", ""]);
  const [touched, setTouched] = React.useState<boolean[]>([
    false,
    false,
    false,
    false,
    false,
  ]);
  const [activeIndex, setActiveIndex] = React.useState<number | null>(null);
  const [highlightedIdx, setHighlightedIdx] = React.useState<number>(0);
  const [durationHours, setDurationHours] =
    React.useState<RoomDurationHours>(6);

  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);
  const knockButtonRef = React.useRef<HTMLButtonElement | null>(null);

  const canKnock = words.every((w) => w.trim().length > 0) && !busy;

  const activeSuggestions = React.useMemo(() => {
    if (activeIndex === null) return [];
    const current = words[activeIndex].trim().toLowerCase();
    if (!current) return [];
    const matches = findPrefixMatches(current);
    if (matches.length === 1 && matches[0] === current) return [];
    return matches;
  }, [activeIndex, words]);

  const unknownFlags = React.useMemo(() => {
    return words.map((raw, idx) => {
      const normalized = raw.trim().toLowerCase();
      if (!normalized) return false;
      if (WORD_SET.has(normalized)) return false;
      const hasPrefixMatch = findPrefixMatches(normalized).length > 0;
      return !hasPrefixMatch || (touched[idx] && activeIndex !== idx);
    });
  }, [activeIndex, touched, words]);

  const hasUnknownWords = unknownFlags.some(Boolean);

  function selectSuggestion(index: number, chosenWord: string) {
    setWords((prev) => {
      const next = [...prev];
      next[index] = chosenWord;
      return next;
    });
    setTouched((prev) => {
      const next = [...prev];
      next[index] = true;
      return next;
    });
    setHighlightedIdx(0);
    if (index < 4) {
      setActiveIndex(index + 1);
      inputRefs.current[index + 1]?.focus();
    } else {
      setActiveIndex(null);
      knockButtonRef.current?.focus();
    }
  }

  function handleWordChange(index: number, raw: string) {
    const parts = raw.trim().split(/\s+/).filter(Boolean);
    if (parts.length > 1) {
      setWords((prev) => {
        const next = [...prev];
        for (let i = 0; i < parts.length && index + i < 5; i += 1) {
          next[index + i] = parts[i].toLowerCase();
        }
        return next;
      });
      setTouched((prev) => {
        const next = [...prev];
        for (let i = 0; i < parts.length && index + i < 5; i += 1) {
          next[index + i] = true;
        }
        return next;
      });
      const focusTarget = Math.min(4, index + parts.length);
      inputRefs.current[focusTarget]?.focus();
      return;
    }

    if (raw.endsWith(" ") && raw.trim().length > 0 && index < 4) {
      const trimmed = raw.trim().toLowerCase();
      setWords((prev) => {
        const next = [...prev];
        next[index] = trimmed;
        return next;
      });
      setTouched((prev) => {
        const next = [...prev];
        next[index] = true;
        return next;
      });
      setHighlightedIdx(0);
      inputRefs.current[index + 1]?.focus();
      return;
    }

    setWords((prev) => {
      const next = [...prev];
      next[index] = raw.toLowerCase();
      return next;
    });
    setHighlightedIdx(0);
  }

  function handleKeyDown(
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) {
    const suggestionsOpen =
      activeIndex === index && activeSuggestions.length > 0;

    if (e.key === "ArrowDown" && suggestionsOpen) {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % activeSuggestions.length);
      return;
    }

    if (e.key === "ArrowUp" && suggestionsOpen) {
      e.preventDefault();
      setHighlightedIdx(
        (prev) =>
          (prev - 1 + activeSuggestions.length) % activeSuggestions.length
      );
      return;
    }

    if (e.key === "Escape" && suggestionsOpen) {
      e.preventDefault();
      setActiveIndex(null);
      return;
    }

    if (e.key === "Enter" && suggestionsOpen) {
      const current = words[index].trim().toLowerCase();
      const targetSuggestion =
        activeSuggestions[highlightedIdx] ?? activeSuggestions[0];
      if (targetSuggestion && !WORD_SET.has(current)) {
        e.preventDefault();
        selectSuggestion(index, targetSuggestion);
        return;
      }
      if (targetSuggestion && highlightedIdx > 0) {
        e.preventDefault();
        selectSuggestion(index, targetSuggestion);
        return;
      }
    }

    if (e.key === "Backspace" && words[index] === "" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canKnock) return;
    setActiveIndex(null);
    await onKnockRoom(words.map((w) => w.trim().toLowerCase()));
  }

  return (
    <main className="bg-background text-foreground overflow-x-hidden">
      {/* Primary interactive viewport */}
      <div className="min-h-[100dvh] flex flex-col justify-between px-4 py-7 sm:px-10 sm:py-9">
        <header className="mx-auto w-full max-w-3xl flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Image
              src="/ashword-logo.svg"
              alt="Ashword"
              width={28}
              height={28}
              priority
            />
            <span className="text-sm font-medium tracking-[0.18em] uppercase text-foreground">
              Ashword
            </span>
          </div>

          <nav
            aria-label="Primary"
            className="flex items-center gap-4 sm:gap-6 text-xs text-muted-foreground"
          >
            <a
              href="#how-it-works"
              className="hover:text-foreground transition-colors"
            >
              How it works
            </a>
            <a
              href="#anonymity"
              className="hover:text-foreground transition-colors"
            >
              Anonymity
            </a>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground/90 hover:text-primary transition-colors"
            >
              GitHub
            </a>
          </nav>
        </header>

        <section className="mx-auto w-full max-w-3xl py-8 sm:py-12 space-y-8">
          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-medium tracking-tight text-foreground leading-[1.12]">
              Five words. No history.
            </h1>
            <p className="text-sm text-muted-foreground max-w-[54ch] leading-relaxed">
              Private rooms for up to 10 people. No account, no saved chat.
              Say what you need, then burn it.
            </p>
          </div>

          {/* Primary action: Create a new room — unmistakably separate and prominent */}
          <div className="rounded border border-primary/45 bg-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">
                  Start a new room
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  We generate 5 random words for you — share them with your
                  group to invite them in.
                </p>
              </div>

              <Button
                type="button"
                disabled={busy}
                onClick={() => void onCreateRoom(durationHours)}
                className="min-h-[44px] px-5 shrink-0 bg-primary text-primary-foreground hover:bg-primary/90 font-medium cursor-pointer active:scale-[0.98]"
              >
                <Flame className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{busy ? "Creating…" : "New room"}</span>
              </Button>
            </div>

            <div className="pt-3 border-t border-border/70 flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                Auto-burn timer
              </span>
              <div
                role="group"
                aria-label="Room timer"
                className="flex items-center gap-1.5"
              >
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
                      className={`min-h-[34px] px-3 text-xs border rounded transition-colors cursor-pointer active:scale-[0.98] disabled:opacity-50 ${
                        selected
                          ? "border-primary bg-primary/15 text-primary font-medium"
                          : "border-border bg-background text-muted-foreground hover:text-foreground hover:border-foreground/40"
                      }`}
                    >
                      {hours}h
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Clear separator between Creating and Joining */}
          <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            <span>or join an existing room</span>
            <span className="h-px flex-1 bg-border" />
          </div>

          {/* Secondary panel: Join with 5 words */}
          <form
            onSubmit={handleSubmit}
            className="rounded border border-border bg-card/45 p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                Type the 5 words someone gave you, then knock on their door.
              </p>
              <KeyRound
                className="size-4 text-muted-foreground/70 shrink-0 hidden sm:block"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-x-3 gap-y-5">
              {words.map((word, index) => {
                const isUnknown = unknownFlags[index];
                const showSuggestions =
                  activeIndex === index && activeSuggestions.length > 0;
                const listboxId = `ashword-word-list-${index + 1}`;
                return (
                  <div
                    key={index}
                    className={`relative flex flex-col gap-1.5 ${
                      index === 4 ? "col-span-2 sm:col-span-1" : ""
                    }`}
                  >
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
                      role="combobox"
                      aria-autocomplete="list"
                      aria-expanded={showSuggestions}
                      aria-controls={showSuggestions ? listboxId : undefined}
                      aria-invalid={isUnknown || undefined}
                      data-unknown={isUnknown ? "true" : undefined}
                      autoComplete="off"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      disabled={busy}
                      value={word}
                      onFocus={() => {
                        setActiveIndex(index);
                        setHighlightedIdx(0);
                      }}
                      onBlur={() => {
                        setTouched((prev) => {
                          const next = [...prev];
                          next[index] = true;
                          return next;
                        });
                        setActiveIndex((prev) =>
                          prev === index ? null : prev
                        );
                      }}
                      onChange={(e) => handleWordChange(index, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(index, e)}
                      placeholder="_____"
                      className={`w-full min-h-[40px] bg-transparent border-0 border-b pb-2 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none transition-colors ${
                        isUnknown
                          ? "border-primary text-primary focus:border-primary"
                          : "border-border focus:border-foreground"
                      }`}
                    />

                    {isUnknown ? (
                      <span
                        data-testid={`unknown-word-${index}`}
                        className="text-[11px] text-primary"
                      >
                        Unknown word
                      </span>
                    ) : null}

                    {showSuggestions ? (
                      <ul
                        id={listboxId}
                        role="listbox"
                        data-testid={`word-suggestions-${index}`}
                        className="absolute left-0 right-0 top-full z-30 mt-1 max-h-48 overflow-y-auto rounded border border-border bg-card py-1 shadow-xl"
                      >
                        {activeSuggestions.map((candidate, sIdx) => {
                          const active = sIdx === highlightedIdx;
                          return (
                            <li
                              key={candidate}
                              role="option"
                              aria-selected={active}
                              data-testid={`word-option-${candidate}`}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                selectSuggestion(index, candidate);
                              }}
                              className={`px-2.5 py-2 text-xs cursor-pointer transition-colors ${
                                active
                                  ? "bg-primary text-primary-foreground"
                                  : "text-foreground hover:bg-secondary"
                              }`}
                            >
                              {candidate}
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {hasUnknownWords && !errorMessage ? (
              <p
                role="status"
                data-testid="unknown-word-notice"
                className="text-xs text-primary"
              >
                One or more words are not in the Ashword list.
              </p>
            ) : null}

            {errorMessage ? (
              <p
                role="alert"
                data-testid="home-error"
                className="text-sm text-primary"
              >
                {errorMessage}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <Button
                ref={knockButtonRef}
                type="submit"
                variant="outline"
                disabled={!canKnock}
                className="min-h-[40px] px-5 border-foreground/40 text-foreground hover:bg-foreground hover:text-background cursor-pointer active:scale-[0.98]"
              >
                <span>{busy ? "Working…" : "Knock"}</span>
                <ArrowRight
                  className="size-3.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Button>
              <span className="text-[11px] text-muted-foreground">
                Tip: paste all 5 words at once into blank 01
              </span>
            </div>
          </form>
        </section>

        <div className="mx-auto w-full max-w-3xl flex items-center justify-between gap-4 text-xs text-muted-foreground pt-2">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck
              className="size-3.5 text-primary shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Encrypted in your browser. Nothing is saved.
          </span>
          <a
            href="#what-it-is"
            className="shrink-0 text-foreground/80 hover:text-primary transition-colors"
          >
            Learn more ↓
          </a>
        </div>
      </div>

      {/* Section 1: What Ashword is */}
      <section
        id="what-it-is"
        className="border-t border-border px-4 py-16 sm:px-10 sm:py-24"
      >
        <div className="mx-auto w-full max-w-3xl space-y-10">
          <div className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-medium tracking-tight text-foreground">
              Some chats should not stay around forever.
            </h2>
            <p className="text-sm text-muted-foreground max-w-[58ch] leading-relaxed">
              Use WhatsApp or Signal for people you message every day. Use
              Ashword when you just need a clean, private room for a project, a
              file drop, or a quick talk — and want it gone after.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="border-t border-border pt-4 space-y-2">
              <p className="text-sm font-medium text-foreground">No signup</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                No email, no phone number, no app to install. Open the link and
                start talking.
              </p>
            </div>
            <div className="border-t border-border pt-4 space-y-2">
              <p className="text-sm font-medium text-foreground">
                Locked to your room
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Messages, names, and files (up to 2 MB) are encrypted on your
                device before they travel. Nothing is stored in a database.
              </p>
            </div>
            <div className="border-t border-border pt-4 space-y-2">
              <p className="text-sm font-medium text-foreground">
                Say it. Burn it.
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Hold Burn for 2 seconds to wipe every screen right away, or let
                the timer erase the room automatically.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: How to use it */}
      <section
        id="how-it-works"
        className="border-t border-border px-4 py-16 sm:px-10 sm:py-24"
      >
        <div className="mx-auto w-full max-w-3xl space-y-10">
          <div className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-medium tracking-tight text-foreground">
              How it works
            </h2>
            <p className="text-sm text-muted-foreground max-w-[58ch] leading-relaxed">
              Three steps. You never have to invent a password yourself.
            </p>
          </div>

          <ol className="space-y-5">
            <li className="grid grid-cols-[2.25rem_1fr] gap-4 items-start border-l border-primary/50 pl-4">
              <span className="text-xs text-primary pt-0.5 font-medium">
                01
              </span>
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">
                  Hit New room
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Pick how long the room should live (1h, 6h, or 24h) and click
                  New room. Ashword picks 5 random words for you.
                </p>
              </div>
            </li>

            <li className="grid grid-cols-[2.25rem_1fr] gap-4 items-start border-l border-border pl-4">
              <span className="text-xs text-primary pt-0.5 font-medium">
                02
              </span>
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">
                  Give those 5 words to your friend
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Copy the 5 words at the top of your room. Your friend types
                  them into the 5 blanks on this page and hits Knock.
                </p>
              </div>
            </li>

            <li className="grid grid-cols-[2.25rem_1fr] gap-4 items-start border-l border-border pl-4">
              <span className="text-xs text-primary pt-0.5 font-medium">
                03
              </span>
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">
                  Let them in, talk, then burn it
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Anyone inside can tap Let in. The host can turn on Lock when
                  everyone arrives, and hold Burn for 2 seconds to erase the
                  room for good.
                </p>
              </div>
            </li>
          </ol>
        </div>
      </section>

      {/* Section 3: For best anonymity (6 simple, clear cards) */}
      <section
        id="anonymity"
        className="border-t border-border px-4 py-16 sm:px-10 sm:py-24"
      >
        <div className="mx-auto w-full max-w-3xl space-y-10">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 text-xs text-primary">
              <Lock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Extra privacy</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-medium tracking-tight text-foreground">
              For best anonymity
            </h2>
            <p className="text-sm text-muted-foreground max-w-[58ch] leading-relaxed">
              Ashword hides what you say and send. If you also want to hide who
              connected and from where, follow these simple habits:
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ANONYMITY_TIPS.map((tip) => (
              <div
                key={tip.tag}
                className="rounded border border-border bg-card/55 p-4 space-y-2 hover:border-foreground/30 transition-colors"
              >
                <span className="text-[11px] text-primary">{tip.tag}</span>
                <p className="text-sm font-medium text-foreground">
                  {tip.title}
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {tip.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-border px-4 py-8 sm:px-10">
        <div className="mx-auto w-full max-w-3xl flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
          <span>Ashword — Say it. Burn it.</span>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-foreground hover:text-primary transition-colors underline underline-offset-4"
          >
            github.com/FaisBuilds/Ashword
          </a>
        </div>
      </footer>
    </main>
  );
}
