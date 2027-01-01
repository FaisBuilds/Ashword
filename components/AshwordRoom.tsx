"use client";

import * as React from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";

export interface RoomMessage {
  id: string;
  senderId: string;
  senderName?: string;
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
  locked: boolean;
  openDoor: boolean;
  nickname: string;
  messages: RoomMessage[];
  pendingKnocks: PendingKnock[];
  onChangeNickname: (next: string) => void;
  onToggleLocked: (next: boolean) => Promise<void>;
  onToggleOpenDoor: (next: boolean) => Promise<void>;
  onSendMessage: (text: string) => Promise<void>;
  onApproveKnock: (knock: PendingKnock) => Promise<void>;
  onRejectKnock: (knock: PendingKnock) => Promise<void>;
  onBurnRoom: () => Promise<void>;
  onLeaveRoom: () => Promise<void>;
}

const MAX_MEMBERS = 10;

export function AshwordRoom({
  words,
  isHost,
  connected,
  memberCount,
  locked,
  openDoor,
  nickname,
  messages,
  pendingKnocks,
  onChangeNickname,
  onToggleLocked,
  onToggleOpenDoor,
  onSendMessage,
  onApproveKnock,
  onRejectKnock,
  onBurnRoom,
  onLeaveRoom,
}: AshwordRoomProps) {
  const [draft, setDraft] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [burning, setBurning] = React.useState(false);
  const [togglingControl, setTogglingControl] = React.useState<
    "lock" | "open_door" | null
  >(null);
  const [copied, setCopied] = React.useState(false);
  const [busyKnockId, setBusyKnockId] = React.useState<string | null>(null);
  const bottomRef = React.useRef<HTMLDivElement | null>(null);

  const isFull = memberCount >= MAX_MEMBERS;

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

  async function handleToggleLockClick() {
    if (!isHost || togglingControl) return;
    setTogglingControl("lock");
    try {
      await onToggleLocked(!locked);
    } finally {
      setTogglingControl(null);
    }
  }

  async function handleToggleOpenDoorClick() {
    if (!isHost || togglingControl) return;
    setTogglingControl("open_door");
    try {
      await onToggleOpenDoor(!openDoor);
    } finally {
      setTogglingControl(null);
    }
  }

  async function handleApprove(knock: PendingKnock) {
    if (locked || isFull) return;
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
          <div className="flex flex-wrap items-center gap-3">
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
            <span className="text-[11px] text-muted-foreground">
              {isFull ? "(full · max 10)" : `(max ${MAX_MEMBERS})`}
            </span>
            {locked ? (
              <span
                data-testid="room-locked-badge"
                className="border border-primary/60 bg-primary/10 px-2 py-0.5 text-[11px] text-primary"
              >
                Locked
              </span>
            ) : openDoor ? (
              <span
                data-testid="room-open-door-badge"
                className="border border-border bg-secondary px-2 py-0.5 text-[11px] text-foreground"
              >
                Let everyone in
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isHost ? (
              <>
                <button
                  type="button"
                  role="switch"
                  aria-checked={openDoor}
                  disabled={togglingControl !== null}
                  data-testid="open-door-toggle"
                  onClick={() => void handleToggleOpenDoorClick()}
                  className={`h-8 px-3 text-xs border rounded transition-colors cursor-pointer active:scale-[0.98] disabled:opacity-50 ${
                    openDoor
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-secondary text-foreground hover:border-foreground/50"
                  }`}
                >
                  Let everyone in: {openDoor ? "On" : "Off"}
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={locked}
                  disabled={togglingControl !== null}
                  data-testid="lock-toggle"
                  onClick={() => void handleToggleLockClick()}
                  className={`h-8 px-3 text-xs border rounded transition-colors cursor-pointer active:scale-[0.98] disabled:opacity-50 ${
                    locked
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-secondary text-foreground hover:border-foreground/50"
                  }`}
                >
                  Lock: {locked ? "On" : "Off"}
                </button>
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
              </>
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
                  {isFull ? " (Room is full.)" : ""}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={
                      busyKnockId === knock.userId || locked || isFull
                    }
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
                  <span>{msg.mine ? "you" : msg.senderName || "peer"}</span>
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
        <div className="mx-auto w-full max-w-3xl flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex items-center gap-2 sm:w-36 shrink-0">
            <label htmlFor="ashword-nickname" className="sr-only">
              Nickname
            </label>
            <input
              id="ashword-nickname"
              data-testid="nickname-input"
              type="text"
              maxLength={24}
              autoComplete="off"
              value={nickname}
              onChange={(e) => onChangeNickname(e.target.value)}
              placeholder="name"
              className="w-full bg-transparent border border-border rounded px-2.5 py-2 text-xs text-muted-foreground placeholder:text-muted-foreground/50 focus:border-primary focus:text-foreground focus:outline-none"
            />
          </div>
          <div className="flex flex-1 items-center gap-3">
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
        </div>
      </form>
    </main>
  );
}
