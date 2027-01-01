"use client";

import * as React from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";

export interface RoomMessage {
  id: string;
  senderId: string;
  text: string;
  ts: number;
  mine: boolean;
}

export interface PendingKnock {
  userId: string;
  publicKey: string;
  joinedAt: string;
}

export interface AshwordRoomProps {
  words: string[] | null;
  isHost: boolean;
  connected: boolean;
  memberCount: number;
  messages: RoomMessage[];
  pendingKnocks: PendingKnock[];
  onSendMessage: (text: string) => Promise<void>;
  onApproveKnock: (knock: PendingKnock) => Promise<void>;
  onRejectKnock: (knock: PendingKnock) => Promise<void>;
  onBurnRoom: () => Promise<void>;
  onLeaveRoom: () => Promise<void>;
}

export function AshwordRoom({
  words,
  isHost,
  connected,
  memberCount,
  messages,
  pendingKnocks,
  onSendMessage,
  onApproveKnock,
  onRejectKnock,
  onBurnRoom,
  onLeaveRoom,
}: AshwordRoomProps) {
  const [draft, setDraft] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [burning, setBurning] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [busyKnockId, setBusyKnockId] = React.useState<string | null>(null);
  const bottomRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function handleSend(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending || !connected) return;
    setSending(true);
    try {
      await onSendMessage(trimmed);
      setDraft("");
    } finally {
      setSending(false);
    }
  }

  async function handleCopyWords() {
    if (!words) return;
    try {
      await navigator.clipboard.writeText(words.join(" "));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in insecure contexts.
    }
  }

  async function handleBurn() {
    if (!isHost || burning) return;
    setBurning(true);
    try {
      await onBurnRoom();
    } finally {
      setBurning(false);
    }
  }

  async function handleApprove(knock: PendingKnock) {
    setBusyKnockId(knock.userId);
    try {
      await onApproveKnock(knock);
    } finally {
      setBusyKnockId(null);
    }
  }

  async function handleReject(knock: PendingKnock) {
    setBusyKnockId(knock.userId);
    try {
      await onRejectKnock(knock);
    } finally {
      setBusyKnockId(null);
    }
  }

  return (
    <main className="min-h-[100dvh] bg-background text-foreground flex flex-col">
      <header className="border-b border-border px-6 py-4 sm:px-10">
        <div className="mx-auto w-full max-w-3xl flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Image src="/ashword-logo.svg" alt="Ashword" width={24} height={24} />
            <span className="text-xs tracking-[0.18em] uppercase text-foreground">
              Ashword
            </span>
            <span
              data-testid="room-status"
              className="text-xs text-muted-foreground"
            >
              {connected ? `${memberCount} in room` : "Connecting…"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isHost ? (
              <Button
                type="button"
                size="sm"
                disabled={burning}
                data-testid="burn-button"
                onClick={() => void handleBurn()}
                className="cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 active:scale-[0.98]"
              >
                {burning ? "Burning…" : "Burn"}
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void onLeaveRoom()}
                className="cursor-pointer active:scale-[0.98]"
              >
                Leave
              </Button>
            )}
          </div>
        </div>

        {words ? (
          <div className="mx-auto w-full max-w-3xl mt-4 pt-4 border-t border-border/70 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[11px] text-muted-foreground">
                Share these five words to invite someone:
              </p>
              <p
                data-testid="room-words"
                className="text-sm sm:text-base tracking-wide text-foreground select-all"
              >
                {words.join(" ")}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleCopyWords()}
              className="cursor-pointer active:scale-[0.98]"
            >
              {copied ? "Copied" : "Copy words"}
            </Button>
          </div>
        ) : null}
      </header>

      {pendingKnocks.length > 0 ? (
        <section
          aria-label="Incoming knocks"
          className="border-b border-border bg-card px-6 py-3 sm:px-10"
        >
          <div className="mx-auto w-full max-w-3xl space-y-2">
            {pendingKnocks.map((knock) => (
              <div
                key={knock.userId}
                data-testid="pending-knock"
                className="flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <span className="text-foreground">
                  Someone knocked with the five words.
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyKnockId === knock.userId}
                    data-testid="let-in-button"
                    onClick={() => void handleApprove(knock)}
                    className="cursor-pointer active:scale-[0.98]"
                  >
                    Let in
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyKnockId === knock.userId}
                    data-testid="reject-button"
                    onClick={() => void handleReject(knock)}
                    className="cursor-pointer active:scale-[0.98]"
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="flex-1 overflow-y-auto px-6 py-6 sm:px-10">
        <div
          data-testid="message-list"
          className="mx-auto w-full max-w-3xl space-y-4"
        >
          {messages.length === 0 ? (
            <p className="text-sm text-muted-foreground pt-8">
              Messages live in memory only. Reloading clears them; burning ends
              the room for everyone.
            </p>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                data-testid="chat-message"
                className="flex flex-col gap-1 border-l-2 pl-3 py-0.5"
                style={{
                  borderColor: msg.mine ? "var(--primary)" : "var(--border)",
                }}
              >
                <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                  <span>{msg.mine ? "you" : "peer"}</span>
                  <span>
                    {new Date(msg.ts).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="text-sm text-foreground whitespace-pre-wrap break-words">
                  {msg.text}
                </p>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>
      </section>

      <form
        onSubmit={handleSend}
        className="border-t border-border px-6 py-4 sm:px-10"
      >
        <div className="mx-auto w-full max-w-3xl flex items-center gap-3">
          <label htmlFor="ashword-message" className="sr-only">
            Message
          </label>
          <input
            id="ashword-message"
            data-testid="message-input"
            type="text"
            autoComplete="off"
            disabled={!connected || sending}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              connected ? "Write an encrypted message…" : "Connecting…"
            }
            className="flex-1 bg-transparent border border-border rounded px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
          <Button
            type="submit"
            disabled={!connected || sending || draft.trim().length === 0}
            data-testid="send-button"
            className="cursor-pointer active:scale-[0.98]"
          >
            Send
          </Button>
        </div>
      </form>
    </main>
  );
}
