"use client";

import * as React from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { MAX_FILE_BYTES } from "@/lib/ashword/crypto";
import { playKnockSound } from "@/lib/ashword/sound";

export interface RoomFileAttachment {
  fileId: string;
  name: string;
  mimeType: string;
  size: number;
  receivedChunks: number;
  totalChunks: number;
  status: "transferring" | "ready" | "error";
  blobUrl?: string;
}

export interface RoomMessage {
  id: string;
  senderId: string;
  senderName?: string;
  text: string;
  ts: number;
  mine: boolean;
  file?: RoomFileAttachment;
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
  expiresAt: string | null;
  nickname: string;
  messages: RoomMessage[];
  pendingKnocks: PendingKnock[];
  fileError: string | null;
  sendingFile: boolean;
  turningToAsh: boolean;
  onChangeNickname: (next: string) => void;
  onToggleLocked: (next: boolean) => Promise<void>;
  onToggleOpenDoor: (next: boolean) => Promise<void>;
  onSendMessage: (text: string) => Promise<void>;
  onSendFile: (file: File) => Promise<void>;
  onApproveKnock: (knock: PendingKnock) => Promise<void>;
  onRejectKnock: (knock: PendingKnock) => Promise<void>;
  onBurnRoom: () => Promise<void>;
  onRoomExpired: () => Promise<void>;
  onLeaveRoom: () => Promise<void>;
}

const MAX_MEMBERS = 10;
const BURN_HOLD_MS = 2000;

const ASH_PARTICLES: ReadonlyArray<{
  left: string;
  top: string;
  drift: string;
  delay: string;
  duration: string;
  size: string;
}> = [
  { left: "12%", top: "78%", drift: "18px", delay: "0s", duration: "0.62s", size: "5px" },
  { left: "24%", top: "64%", drift: "-14px", delay: "0.06s", duration: "0.58s", size: "4px" },
  { left: "36%", top: "72%", drift: "22px", delay: "0.02s", duration: "0.68s", size: "6px" },
  { left: "48%", top: "58%", drift: "-20px", delay: "0.09s", duration: "0.55s", size: "4px" },
  { left: "58%", top: "76%", drift: "16px", delay: "0.04s", duration: "0.64s", size: "5px" },
  { left: "70%", top: "62%", drift: "-18px", delay: "0.08s", duration: "0.6s", size: "5px" },
  { left: "82%", top: "70%", drift: "12px", delay: "0.03s", duration: "0.66s", size: "4px" },
  { left: "28%", top: "44%", drift: "15px", delay: "0.1s", duration: "0.56s", size: "3px" },
  { left: "64%", top: "46%", drift: "-12px", delay: "0.07s", duration: "0.6s", size: "3px" },
];

function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AshwordRoom({
  words,
  isHost,
  connected,
  memberCount,
  locked,
  openDoor,
  expiresAt,
  nickname,
  messages,
  pendingKnocks,
  fileError,
  sendingFile,
  turningToAsh,
  onChangeNickname,
  onToggleLocked,
  onToggleOpenDoor,
  onSendMessage,
  onSendFile,
  onApproveKnock,
  onRejectKnock,
  onBurnRoom,
  onRoomExpired,
  onLeaveRoom,
}: AshwordRoomProps) {
  const [draft, setDraft] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [holdingBurn, setHoldingBurn] = React.useState(false);
  const [burning, setBurning] = React.useState(false);
  const [soundEnabled, setSoundEnabled] = React.useState(true);
  const [togglingControl, setTogglingControl] = React.useState<
    "lock" | "open_door" | null
  >(null);
  const [copied, setCopied] = React.useState(false);
  const [busyKnockId, setBusyKnockId] = React.useState<string | null>(null);
  const [nowMs, setNowMs] = React.useState<number>(() => Date.now());
  const [draggingFile, setDraggingFile] = React.useState(false);

  const bottomRef = React.useRef<HTMLDivElement | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const dragDepthRef = React.useRef(0);
  const burnFillRef = React.useRef<HTMLSpanElement | null>(null);
  const burnRafRef = React.useRef<number | null>(null);
  const burnStartRef = React.useRef<number | null>(null);
  const burnTriggeredRef = React.useRef(false);
  const expiredTriggeredRef = React.useRef(false);
  const seenKnockIdsRef = React.useRef<Set<string>>(new Set());

  const isFull = memberCount >= MAX_MEMBERS;
  const isBurningNow = burning || turningToAsh;

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  // Play subtle double-knock sound whenever a brand-new verified knock arrives.
  React.useEffect(() => {
    const currentIds = new Set(pendingKnocks.map((k) => k.userId));
    let hasNewKnock = false;
    for (const id of currentIds) {
      if (!seenKnockIdsRef.current.has(id)) {
        hasNewKnock = true;
      }
    }
    seenKnockIdsRef.current = currentIds;
    if (hasNewKnock && soundEnabled) {
      playKnockSound();
    }
  }, [pendingKnocks, soundEnabled]);

  const targetMs = React.useMemo(() => {
    if (!expiresAt) return null;
    const parsed = Date.parse(expiresAt);
    return Number.isNaN(parsed) ? null : parsed;
  }, [expiresAt]);

  const remainingMs = targetMs !== null ? Math.max(0, targetMs - nowMs) : null;

  React.useEffect(() => {
    if (targetMs === null) return;
    expiredTriggeredRef.current = false;
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [targetMs]);

  React.useEffect(() => {
    if (
      remainingMs !== null &&
      remainingMs <= 0 &&
      !expiredTriggeredRef.current
    ) {
      expiredTriggeredRef.current = true;
      void onRoomExpired();
    }
  }, [remainingMs, onRoomExpired]);

  const cancelBurnHold = React.useCallback(() => {
    if (burnRafRef.current !== null) {
      cancelAnimationFrame(burnRafRef.current);
      burnRafRef.current = null;
    }
    burnStartRef.current = null;
    if (burnFillRef.current) {
      burnFillRef.current.style.transform = "scaleX(0)";
    }
    setHoldingBurn(false);
  }, []);

  React.useEffect(() => {
    return () => {
      if (burnRafRef.current !== null) {
        cancelAnimationFrame(burnRafRef.current);
      }
    };
  }, []);

  const triggerBurn = React.useCallback(async () => {
    if (!isHost || burnTriggeredRef.current) return;
    burnTriggeredRef.current = true;
    setBurning(true);
    try {
      await onBurnRoom();
    } finally {
      burnTriggeredRef.current = false;
      setBurning(false);
      cancelBurnHold();
    }
  }, [cancelBurnHold, isHost, onBurnRoom]);

  const startBurnHold = React.useCallback(() => {
    if (!isHost || burning || burnTriggeredRef.current) return;
    if (burnStartRef.current !== null) return;

    burnStartRef.current = performance.now();
    setHoldingBurn(true);

    const step = (now: number) => {
      if (burnStartRef.current === null) return;
      const elapsed = now - burnStartRef.current;
      const progress = Math.min(1, elapsed / BURN_HOLD_MS);
      if (burnFillRef.current) {
        burnFillRef.current.style.transform = `scaleX(${progress})`;
      }
      if (progress >= 1) {
        burnRafRef.current = null;
        burnStartRef.current = null;
        void triggerBurn();
        return;
      }
      burnRafRef.current = requestAnimationFrame(step);
    };

    burnRafRef.current = requestAnimationFrame(step);
  }, [burning, isHost, triggerBurn]);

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

  async function handleFileSelection(file: File | undefined) {
    if (!file || !connected || sendingFile) return;
    await onSendFile(file);
  }

  function handleDragEnter(e: React.DragEvent<HTMLElement>) {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setDraggingFile(true);
  }

  function handleDragOver(e: React.DragEvent<HTMLElement>) {
    e.preventDefault();
    e.stopPropagation();
  }

  function handleDragLeave(e: React.DragEvent<HTMLElement>) {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setDraggingFile(false);
    }
  }

  function handleDrop(e: React.DragEvent<HTMLElement>) {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setDraggingFile(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      void handleFileSelection(dropped);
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
    <main
      data-testid="room-dropzone"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`relative min-h-[100dvh] bg-background text-foreground flex flex-col overflow-x-hidden ${
        holdingBurn ? "ashword-heating" : ""
      }`}
    >
      {draggingFile ? (
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-4 z-40 flex items-center justify-center rounded border-2 border-dashed border-primary bg-background/90 backdrop-blur-xs"
        >
          <p className="text-sm text-foreground text-center px-4">
            Drop file to encrypt and send (max {formatFileSize(MAX_FILE_BYTES)})
          </p>
        </div>
      ) : null}

      {isBurningNow ? (
        <div
          aria-hidden="true"
          data-testid="burn-ash-overlay"
          className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
        >
          {ASH_PARTICLES.map((particle, idx) => (
            <span
              key={idx}
              className="ashword-ember-particle absolute rounded-[1px] bg-primary"
              style={
                {
                  left: particle.left,
                  top: particle.top,
                  width: particle.size,
                  height: particle.size,
                  "--ash-drift": particle.drift,
                  "--ash-delay": particle.delay,
                  "--ash-duration": particle.duration,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      ) : null}

      <header className="border-b border-border px-4 py-4 sm:px-10">
        <div className="mx-auto w-full max-w-3xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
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
            {remainingMs !== null ? (
              <span
                data-testid="room-countdown"
                className="text-xs tabular-nums text-muted-foreground border border-border px-2 py-0.5 rounded"
                title="Time until this room burns automatically"
              >
                {formatCountdown(remainingMs)}
              </span>
            ) : null}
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
            <button
              type="button"
              aria-pressed={soundEnabled}
              data-testid="sound-toggle"
              onClick={() => setSoundEnabled((prev) => !prev)}
              className="min-h-[34px] px-2.5 text-xs border border-border rounded bg-secondary text-muted-foreground hover:text-foreground hover:border-foreground/50 transition-colors cursor-pointer active:scale-[0.98]"
            >
              Sound: {soundEnabled ? "On" : "Off"}
            </button>

            {isHost ? (
              <>
                <button
                  type="button"
                  role="switch"
                  aria-checked={openDoor}
                  disabled={togglingControl !== null}
                  data-testid="open-door-toggle"
                  onClick={() => void handleToggleOpenDoorClick()}
                  className={`min-h-[34px] px-2.5 text-xs border rounded transition-colors cursor-pointer active:scale-[0.98] disabled:opacity-50 ${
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
                  className={`min-h-[34px] px-2.5 text-xs border rounded transition-colors cursor-pointer active:scale-[0.98] disabled:opacity-50 ${
                    locked
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-secondary text-foreground hover:border-foreground/50"
                  }`}
                >
                  Lock: {locked ? "On" : "Off"}
                </button>
                <button
                  type="button"
                  disabled={burning}
                  data-testid="burn-button"
                  aria-label="Hold for 2 seconds to burn room"
                  onPointerDown={(e) => {
                    if (e.button !== 0 && e.pointerType === "mouse") return;
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // Pointer capture optional in synthetic environments.
                    }
                    startBurnHold();
                  }}
                  onPointerUp={() => cancelBurnHold()}
                  onPointerCancel={() => cancelBurnHold()}
                  onLostPointerCapture={() => cancelBurnHold()}
                  onPointerLeave={() => {
                    if (!burning) cancelBurnHold();
                  }}
                  onKeyDown={(e) => {
                    if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
                      e.preventDefault();
                      startBurnHold();
                    }
                  }}
                  onKeyUp={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      cancelBurnHold();
                    }
                  }}
                  onBlur={() => cancelBurnHold()}
                  className="relative overflow-hidden min-h-[34px] px-3 text-xs font-medium border border-primary rounded bg-secondary text-foreground cursor-pointer select-none touch-none disabled:opacity-50"
                >
                  <span
                    ref={burnFillRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-primary origin-left"
                    style={{ transform: "scaleX(0)" }}
                  />
                  <span className="relative z-10">
                    {isBurningNow
                      ? "Burning…"
                      : holdingBurn
                        ? "Keep holding…"
                        : "Hold to burn"}
                  </span>
                </button>
              </>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void onLeaveRoom()}
                className="min-h-[34px] cursor-pointer active:scale-[0.98]"
              >
                Leave
              </Button>
            )}
          </div>
        </div>

        {words ? (
          <div
            className={`mx-auto w-full max-w-3xl mt-4 pt-4 border-t border-border/70 flex flex-wrap items-center justify-between gap-3 ${
              isBurningNow ? "ashword-to-ash" : ""
            }`}
          >
            <div className="space-y-1 min-w-0">
              <p className="text-[11px] text-muted-foreground">
                Share these five words to invite someone:
              </p>
              <p
                data-testid="room-words"
                className="text-sm sm:text-base tracking-wide text-foreground select-all break-words"
              >
                {words.join(" ")}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleCopyWords()}
              className="min-h-[34px] cursor-pointer active:scale-[0.98]"
            >
              {copied ? "Copied" : "Copy words"}
            </Button>
          </div>
        ) : null}
      </header>

      {pendingKnocks.length > 0 ? (
        <section
          aria-label="Incoming knocks"
          className="border-b border-border bg-card px-4 py-3 sm:px-10"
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
                    className="min-h-[34px] cursor-pointer active:scale-[0.98]"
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
                    className="min-h-[34px] cursor-pointer active:scale-[0.98]"
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="flex-1 overflow-y-auto px-4 py-6 sm:px-10">
        <div
          data-testid="message-list"
          className={`mx-auto w-full max-w-3xl space-y-4 ${
            isBurningNow ? "ashword-to-ash" : ""
          }`}
        >
          {messages.length === 0 ? (
            <p className="text-sm text-muted-foreground pt-8">
              Messages and files live in memory only. Drop a file (max 2 MB) or
              write below. Reloading clears them; burning ends the room for
              everyone.
            </p>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                data-testid={msg.file ? "file-message" : "chat-message"}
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
                {msg.file ? (
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-3 rounded border border-border bg-card px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <p
                        data-testid="file-name"
                        className="truncate text-foreground font-medium"
                      >
                        {msg.file.name}
                      </p>
                      <p className="text-muted-foreground">
                        {formatFileSize(msg.file.size)}
                        {msg.file.status === "transferring"
                          ? ` · ${msg.mine ? "Sending" : "Receiving"} ${msg.file.receivedChunks}/${Math.max(1, msg.file.totalChunks)}`
                          : msg.file.status === "error"
                            ? " · Integrity check failed"
                            : " · Encrypted"}
                      </p>
                    </div>
                    {msg.file.status === "ready" && msg.file.blobUrl ? (
                      <a
                        href={msg.file.blobUrl}
                        download={msg.file.name}
                        data-testid="file-download"
                        className="inline-flex min-h-[32px] items-center rounded border border-border bg-secondary px-2.5 text-xs text-foreground hover:border-primary transition-colors"
                      >
                        Download
                      </a>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-sm text-foreground whitespace-pre-wrap break-words">
                    {msg.text}
                  </p>
                )}
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>
      </section>

      <form
        onSubmit={handleSend}
        className="border-t border-border px-4 py-4 sm:px-10"
      >
        <div className="mx-auto w-full max-w-3xl space-y-2">
          {fileError ? (
            <p
              role="alert"
              data-testid="file-error"
              className="text-xs text-primary"
            >
              {fileError}
            </p>
          ) : null}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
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
                className="w-full min-h-[38px] bg-transparent border border-border rounded px-2.5 py-2 text-xs text-muted-foreground placeholder:text-muted-foreground/50 focus:border-primary focus:text-foreground focus:outline-none"
              />
            </div>
            <div className="flex flex-1 items-center gap-2 min-w-0">
              <input
                ref={fileInputRef}
                data-testid="file-input"
                type="file"
                className="sr-only"
                onChange={(e) => {
                  const chosen = e.target.files?.[0];
                  e.target.value = "";
                  void handleFileSelection(chosen);
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!connected || sendingFile}
                data-testid="file-button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[38px] shrink-0 cursor-pointer active:scale-[0.98]"
              >
                {sendingFile ? "Sending…" : "File"}
              </Button>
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
                className="flex-1 min-w-0 min-h-[38px] bg-transparent border border-border rounded px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
              <Button
                type="submit"
                disabled={!connected || sending || draft.trim().length === 0}
                data-testid="send-button"
                className="min-h-[38px] shrink-0 cursor-pointer active:scale-[0.98]"
              >
                Send
              </Button>
            </div>
          </div>
        </div>
      </form>
    </main>
  );
}
