"use client";

import * as React from "react";
import Image from "next/image";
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
      {/* Primary interactive viewport — unchanged clean entry */}
      <div className="min-h-[100dvh] flex flex-col justify-between px-4 py-8 sm:px-10 sm:py-10">
        <header className="mx-auto w-full max-w-2xl flex items-center justify-between gap-4">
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

          <nav
            aria-label="Primary"
            className="flex items-center gap-4 text-xs text-muted-foreground"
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
              className="hover:text-foreground transition-colors"
            >
              GitHub
            </a>
          </nav>
        </header>

        <section className="mx-auto w-full max-w-2xl py-10 sm:py-16">
          <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-foreground">
            Five words. No history.
          </h1>
          <p className="mt-3 text-sm text-muted-foreground max-w-[56ch] leading-relaxed">
            Have five words from a friend? Type them below to knock. Starting a
            room? Click New room and Ashword will generate five random words for
            you to share.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 sm:mt-10 space-y-6">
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
                          : "border-border focus:border-primary"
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
                        className="absolute left-0 right-0 top-full z-30 mt-1 max-h-48 overflow-y-auto rounded border border-border bg-card py-1 shadow-lg"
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

            <div className="pt-1">
              <Button
                ref={knockButtonRef}
                type="submit"
                disabled={!canKnock}
                className="min-h-[40px] cursor-pointer active:scale-[0.98]"
              >
                {busy ? "Working…" : "Knock"}
              </Button>
            </div>
          </form>

          <div className="mt-8 pt-6 border-t border-border space-y-3">
            <p className="text-xs text-muted-foreground">
              Or start a fresh room — Ashword rolls five random words for you to
              share.
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => void onCreateRoom(durationHours)}
                className="min-h-[40px] w-fit cursor-pointer active:scale-[0.98]"
              >
                New room
              </Button>

              <div
                role="group"
                aria-label="Room timer"
                className="flex flex-wrap items-center gap-1.5"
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
                      className={`min-h-[36px] px-3 text-xs border rounded transition-colors cursor-pointer active:scale-[0.98] disabled:opacity-50 ${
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
          </div>
        </section>

        <div className="mx-auto w-full max-w-2xl flex items-center justify-between gap-4 text-xs text-muted-foreground">
          <span>End-to-end encrypted in your browser. Nothing is saved.</span>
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
        <div className="mx-auto w-full max-w-2xl space-y-10">
          <div className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-medium tracking-tight text-foreground">
              Some conversations shouldn&apos;t have a history.
            </h2>
            <p className="text-sm text-muted-foreground max-w-[58ch] leading-relaxed">
              Use Signal or WhatsApp for people you keep. Use Ashword for a
              temporary room of up to 10 people to talk, pass API keys or files,
              and burn everything when the moment ends.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="border-t border-border pt-4 space-y-2">
              <p className="text-sm font-medium text-foreground">No accounts</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                No email, phone number, or install. Open the tab, start a room,
                and leave nothing tied to your identity.
              </p>
            </div>
            <div className="border-t border-border pt-4 space-y-2">
              <p className="text-sm font-medium text-foreground">
                Encrypted in browser
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Messages, nicknames, and files (up to 2 MB) are encrypted with
                AES-GCM before leaving your device. The server never stores
                them.
              </p>
            </div>
            <div className="border-t border-border pt-4 space-y-2">
              <p className="text-sm font-medium text-foreground">
                Burn or auto-expire
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Hold Burn for 2 seconds to wipe every screen and drop every key,
                or let the 1h, 6h, or 24h timer finish the job automatically.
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
        <div className="mx-auto w-full max-w-2xl space-y-10">
          <div className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-medium tracking-tight text-foreground">
              How to use Ashword
            </h2>
            <p className="text-sm text-muted-foreground max-w-[58ch] leading-relaxed">
              You don&apos;t make up the five words yourself — Ashword generates
              them randomly so nobody can guess your room.
            </p>
          </div>

          <ol className="space-y-6">
            <li className="grid grid-cols-[2.25rem_1fr] gap-4 items-start border-l border-border pl-4">
              <span className="text-xs text-primary pt-0.5">01</span>
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">
                  Click New room (leave the five blanks empty)
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Pick a timer (1h, 6h, or 24h) and click New room. Ashword
                  rolls five random words from a 7,776-word list and opens your
                  encrypted room.
                </p>
              </div>
            </li>

            <li className="grid grid-cols-[2.25rem_1fr] gap-4 items-start border-l border-border pl-4">
              <span className="text-xs text-primary pt-0.5">02</span>
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">
                  Share the five generated words with your group
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Copy the five words shown at the top of your room (or write
                  them on a notebook). Your friend types those five words into
                  the blanks on this page and clicks Knock.
                </p>
              </div>
            </li>

            <li className="grid grid-cols-[2.25rem_1fr] gap-4 items-start border-l border-border pl-4">
              <span className="text-xs text-primary pt-0.5">03</span>
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">
                  Let them in, talk, then hold Burn
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Any member can tap Let in (and the host can switch on Let
                  everyone in or Lock). When you&apos;re done, only the host can
                  hold Burn for 2 seconds — every screen wipes and the old words
                  stop working.
                </p>
              </div>
            </li>
          </ol>
        </div>
      </section>

      {/* Section 3: For best anonymity */}
      <section
        id="anonymity"
        className="border-t border-border px-4 py-16 sm:px-10 sm:py-24"
      >
        <div className="mx-auto w-full max-w-2xl space-y-10">
          <div className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-medium tracking-tight text-foreground">
              For best anonymity
            </h2>
            <p className="text-sm text-muted-foreground max-w-[58ch] leading-relaxed">
              Ashword encrypts your words, messages, nicknames, and files in the
              browser so the server never sees plaintext. If you also want to
              minimize network-level metadata (IP address, timing, browser
              fingerprint), pair it with good opsec:
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="border border-border rounded bg-card/50 p-4 space-y-1.5">
              <p className="text-sm font-medium text-foreground">
                Hide your IP address
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Route through Tor, a trusted no-logs VPN, or a proxy/IP rotator
                so neither your ISP nor the relay server sees your real IP.
              </p>
            </div>

            <div className="border border-border rounded bg-card/50 p-4 space-y-1.5">
              <p className="text-sm font-medium text-foreground">
                Use a hardened private browser
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Use Tor Browser, Mullvad Browser, or a fresh private/incognito
                window so cookies, cache, and anonymous sessions vanish when you
                close it.
              </p>
            </div>

            <div className="border border-border rounded bg-card/50 p-4 space-y-1.5">
              <p className="text-sm font-medium text-foreground">
                Pass the five words out-of-band
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Share the words in person, by voice, or on a separate encrypted
                channel. Switch on Lock once everyone is inside, then hold Burn
                when done.
              </p>
            </div>

            <div className="border border-border rounded bg-card/50 p-4 space-y-1.5">
              <p className="text-sm font-medium text-foreground">
                Know the physical limits
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                No web app can stop screenshots, screen recordings, a
                compromised device, or someone you choose to let into the room.
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-border px-4 py-8 sm:px-10">
        <div className="mx-auto w-full max-w-2xl flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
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
