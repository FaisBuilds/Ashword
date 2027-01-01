"use client";

import * as React from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import {
  FILE_CHUNK_BYTES,
  MAX_FILE_BYTES,
  clearStoredSession,
  decodeBase64ToBytes,
  decryptChatPayload,
  decryptJsonPayload,
  deriveRoomSecrets,
  encodeBytesToBase64,
  encryptChatPayload,
  encryptJsonPayload,
  generateEcdhKeyPair,
  generateFiveWords,
  generateRoomKey,
  importKnockKey,
  importRoomKey,
  loadStoredSession,
  saveStoredSession,
  sha256Hex,
  signPublicKey,
  unwrapRoomKeyFromPeer,
  unwrapSessionKeysFromPeer,
  verifyPublicKey,
  wrapRoomKeyForPeer,
  wrapSessionKeysForPeer,
  type ChatPayload,
  type EncryptedEnvelope,
  type FileChunkPayload,
  type FileMetaPayload,
  type KeyResendEnvelope,
} from "@/lib/ashword/crypto";
import {
  AshwordHome,
  type RoomDurationHours,
} from "@/components/AshwordHome";
import { AshwordKnock } from "@/components/AshwordKnock";
import {
  AshwordRoom,
  type PendingKnock,
  type RoomMessage,
} from "@/components/AshwordRoom";
import { AshwordBurned } from "@/components/AshwordBurned";

type Screen = "home" | "knocking" | "reconnecting" | "room" | "burned";

interface MemberRow {
  room_id: string;
  user_id: string;
  status: "knocking" | "admitted";
  public_key: string;
  proof: string;
  encrypted_room_key: string | null;
  joined_at: string;
}

interface IncomingFileAssembly {
  meta: FileMetaPayload;
  chunks: Map<number, Uint8Array<ArrayBuffer>>;
}

export default function Home() {
  const supabaseRef = React.useRef<ReturnType<typeof createClient> | null>(null);
  const getSupabase = React.useCallback(() => {
    if (!supabaseRef.current) {
      supabaseRef.current = createClient();
    }
    return supabaseRef.current;
  }, []);
  const [screen, setScreen] = React.useState<Screen>("home");
  const [busy, setBusy] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const [words, setWords] = React.useState<string[] | null>(null);
  const [isHost, setIsHost] = React.useState(false);
  const [connected, setConnected] = React.useState(false);
  const [memberCount, setMemberCount] = React.useState(1);
  const [locked, setLocked] = React.useState(false);
  const [openDoor, setOpenDoor] = React.useState(false);
  const [expiresAt, setExpiresAt] = React.useState<string | null>(null);
  const [nickname, setNickname] = React.useState("");
  const [messages, setMessages] = React.useState<RoomMessage[]>([]);
  const [pendingKnocks, setPendingKnocks] = React.useState<PendingKnock[]>([]);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [sendingFile, setSendingFile] = React.useState(false);
  const [turningToAsh, setTurningToAsh] = React.useState(false);

  const userIdRef = React.useRef<string | null>(null);
  const wipingRef = React.useRef(false);
  const roomIdRef = React.useRef<string | null>(null);
  const roomKeyRef = React.useRef<CryptoKey | null>(null);
  const roomKeyB64Ref = React.useRef<string | null>(null);
  const knockKeyRef = React.useRef<CryptoKey | null>(null);
  const knockKeyB64Ref = React.useRef<string | null>(null);
  const ecdhPrivateKeyRef = React.useRef<CryptoKey | null>(null);
  const lockedRef = React.useRef(false);
  const openDoorRef = React.useRef(false);
  const memberCountRef = React.useRef(1);
  const approvingIdsRef = React.useRef<Set<string>>(new Set());
  const incomingFilesRef = React.useRef<Map<string, IncomingFileAssembly>>(
    new Map()
  );
  const blobUrlsRef = React.useRef<Set<string>>(new Set());

  const roomChannelRef = React.useRef<RealtimeChannel | null>(null);
  const dbChannelRef = React.useRef<RealtimeChannel | null>(null);
  const pollTimerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);

  const clearFileMemory = React.useCallback(() => {
    for (const url of blobUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    blobUrlsRef.current.clear();
    incomingFilesRef.current.clear();
  }, []);

  const teardownConnections = React.useCallback(async () => {
    clearFileMemory();
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    const supabase = supabaseRef.current;
    if (!supabase) {
      setConnected(false);
      return;
    }
    if (roomChannelRef.current) {
      const ch = roomChannelRef.current;
      roomChannelRef.current = null;
      await supabase.removeChannel(ch);
    }
    if (dbChannelRef.current) {
      const ch = dbChannelRef.current;
      dbChannelRef.current = null;
      await supabase.removeChannel(ch);
    }
    setConnected(false);
  }, [clearFileMemory]);

  const wipeToBurned = React.useCallback(async () => {
    if (wipingRef.current) return;
    wipingRef.current = true;
    setTurningToAsh(true);

    // Immediately drop keys & sessionStorage so nothing sensitive lingers during the ash fade.
    clearStoredSession();
    roomIdRef.current = null;
    roomKeyRef.current = null;
    roomKeyB64Ref.current = null;
    knockKeyRef.current = null;
    knockKeyB64Ref.current = null;
    ecdhPrivateKeyRef.current = null;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const tearDownPromise = teardownConnections();
    if (!prefersReducedMotion) {
      await new Promise((r) => setTimeout(r, 520));
    }
    await tearDownPromise;

    lockedRef.current = false;
    openDoorRef.current = false;
    memberCountRef.current = 0;
    approvingIdsRef.current.clear();
    setWords(null);
    setIsHost(false);
    setMemberCount(0);
    setLocked(false);
    setOpenDoor(false);
    setExpiresAt(null);
    setNickname("");
    setMessages([]);
    setPendingKnocks([]);
    setFileError(null);
    setSendingFile(false);
    setTurningToAsh(false);
    setScreen("burned");
    wipingRef.current = false;
  }, [teardownConnections]);

  const ensureAnonymousUser = React.useCallback(async (): Promise<{
    userId: string;
    accessToken: string;
  }> => {
    const supabase = getSupabase();
    const {
      data: { session: existingSession },
    } = await supabase.auth.getSession();

    if (existingSession?.user && existingSession.access_token) {
      userIdRef.current = existingSession.user.id;
      await supabase.realtime.setAuth(existingSession.access_token);
      return {
        userId: existingSession.user.id,
        accessToken: existingSession.access_token,
      };
    }

    const { data, error } = await supabase.auth.signInAnonymously();
    if (error || !data.user || !data.session?.access_token) {
      throw new Error(error?.message ?? "Anonymous sign-in failed");
    }

    userIdRef.current = data.user.id;
    await supabase.realtime.setAuth(data.session.access_token);
    return {
      userId: data.user.id,
      accessToken: data.session.access_token,
    };
  }, [getSupabase]);

  const approveKnockInternal = React.useCallback(
    async (roomId: string, knock: PendingKnock): Promise<boolean> => {
      const roomKey = roomKeyRef.current;
      const knockKey = knockKeyRef.current;
      if (!roomKey || !knockKey) return false;
      if (lockedRef.current || memberCountRef.current >= 10) return false;
      if (approvingIdsRef.current.has(knock.userId)) return false;

      approvingIdsRef.current.add(knock.userId);
      try {
        const encryptedRoomKey = await wrapRoomKeyForPeer(
          roomKey,
          knock.publicKey,
          knockKey
        );

        const supabase = getSupabase();
        const { error } = await supabase
          .from("members")
          .update({
            status: "admitted",
            encrypted_room_key: encryptedRoomKey,
          })
          .eq("room_id", roomId)
          .eq("user_id", knock.userId)
          .eq("status", "knocking");

        return !error;
      } finally {
        approvingIdsRef.current.delete(knock.userId);
      }
    },
    [getSupabase]
  );

  const syncRoomMembers = React.useCallback(async (roomId: string) => {
    const supabase = getSupabase();
    const knockKey = knockKeyRef.current;
    if (!knockKey) return;

    const { data: roomRow } = await supabase
      .from("rooms")
      .select("id,locked,open_door,expires_at")
      .eq("id", roomId)
      .maybeSingle();

    if (!roomRow) {
      await wipeToBurned();
      return;
    }

    if (
      typeof roomRow.expires_at === "string" &&
      Date.parse(roomRow.expires_at) <= Date.now()
    ) {
      await wipeToBurned();
      return;
    }

    const nextLocked = Boolean(roomRow.locked);
    const nextOpenDoor = Boolean(roomRow.open_door);
    lockedRef.current = nextLocked;
    openDoorRef.current = nextOpenDoor;
    setLocked(nextLocked);
    setOpenDoor(nextOpenDoor);
    if (typeof roomRow.expires_at === "string") {
      setExpiresAt(roomRow.expires_at);
    }

    const { data: rows } = await supabase
      .from("members")
      .select("room_id,user_id,status,public_key,proof,encrypted_room_key,joined_at")
      .eq("room_id", roomId);

    if (!rows) return;
    const typedRows = rows as MemberRow[];

    const admitted = typedRows.filter((r) => r.status === "admitted");
    memberCountRef.current = admitted.length;
    setMemberCount(admitted.length);

    const knocking = typedRows.filter((r) => r.status === "knocking");
    const verified: PendingKnock[] = [];
    for (const row of knocking) {
      const ok = await verifyPublicKey(knockKey, row.public_key, row.proof);
      if (ok) {
        verified.push({
          userId: row.user_id,
          publicKey: row.public_key,
          joinedAt: row.joined_at,
        });
      }
    }

    if (nextOpenDoor && !nextLocked && admitted.length < 10 && verified.length > 0) {
      const slotsLeft = 10 - admitted.length;
      const toAutoApprove = verified.slice(0, slotsLeft);
      let approvedAny = false;
      for (const knock of toAutoApprove) {
        const ok = await approveKnockInternal(roomId, knock);
        if (ok) approvedAny = true;
      }
      if (approvedAny) {
        const { data: refreshed } = await supabase
          .from("members")
          .select("room_id,user_id,status,public_key,proof,encrypted_room_key,joined_at")
          .eq("room_id", roomId);
        if (refreshed) {
          const refreshedRows = refreshed as MemberRow[];
          const refreshedAdmitted = refreshedRows.filter((r) => r.status === "admitted");
          memberCountRef.current = refreshedAdmitted.length;
          setMemberCount(refreshedAdmitted.length);
          const remainingKnocks: PendingKnock[] = [];
          for (const row of refreshedRows.filter((r) => r.status === "knocking")) {
            if (await verifyPublicKey(knockKey, row.public_key, row.proof)) {
              remainingKnocks.push({
                userId: row.user_id,
                publicKey: row.public_key,
                joinedAt: row.joined_at,
              });
            }
          }
          setPendingKnocks(remainingKnocks);
          return;
        }
      }
    }

    setPendingKnocks(verified);
  }, [approveKnockInternal, getSupabase, wipeToBurned]);

  const enterRoom = React.useCallback(
    async (params: {
      roomId: string;
      roomKey: CryptoKey;
      roomKeyB64: string;
      knockKey: CryptoKey;
      knockKeyB64: string;
      isHost: boolean;
      words: string[] | null;
      expiresAt?: string | null;
      nickname?: string;
    }) => {
      await teardownConnections();
      const supabase = getSupabase();
      const { userId, accessToken } = await ensureAnonymousUser();
      await supabase.realtime.setAuth(accessToken);

      roomIdRef.current = params.roomId;
      roomKeyRef.current = params.roomKey;
      roomKeyB64Ref.current = params.roomKeyB64;
      knockKeyRef.current = params.knockKey;
      knockKeyB64Ref.current = params.knockKeyB64;
      approvingIdsRef.current.clear();
      setIsHost(params.isHost);
      setWords(params.words);
      if (params.expiresAt) {
        setExpiresAt(params.expiresAt);
      }
      setNickname(
        params.nickname ??
          (params.isHost ? "host" : `peer-${userId.slice(0, 4)}`)
      );
      setMessages([]);
      setPendingKnocks([]);
      setFileError(null);
      setSendingFile(false);
      setScreen("room");

      const finalizeReceivedFile = async (assembly: IncomingFileAssembly) => {
        const { meta, chunks } = assembly;
        const assembled = new Uint8Array(new ArrayBuffer(meta.size));
        let offset = 0;
        for (let i = 0; i < meta.totalChunks; i += 1) {
          const slice = chunks.get(i);
          if (!slice || offset + slice.length > meta.size) {
            incomingFilesRef.current.delete(meta.fileId);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === meta.fileId && m.file
                  ? { ...m, file: { ...m.file, status: "error" } }
                  : m
              )
            );
            return;
          }
          assembled.set(slice, offset);
          offset += slice.length;
        }

        const hash = await sha256Hex(assembled);
        incomingFilesRef.current.delete(meta.fileId);
        if (offset !== meta.size || hash !== meta.sha256) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === meta.fileId && m.file
                ? { ...m, file: { ...m.file, status: "error" } }
                : m
            )
          );
          return;
        }

        const blob = new Blob([assembled], {
          type: meta.mimeType || "application/octet-stream",
        });
        const blobUrl = URL.createObjectURL(blob);
        blobUrlsRef.current.add(blobUrl);

        setMessages((prev) =>
          prev.map((m) =>
            m.id === meta.fileId && m.file
              ? {
                  ...m,
                  file: {
                    ...m.file,
                    receivedChunks: meta.totalChunks,
                    status: "ready",
                    blobUrl,
                  },
                }
              : m
          )
        );
      };

      const roomChannel = supabase.channel(`room:${params.roomId}`, {
        config: {
          private: true,
          broadcast: { self: false, ack: true },
        },
      });

      roomChannel
        .on("broadcast", { event: "msg" }, async ({ payload }) => {
          const currentKey = roomKeyRef.current;
          if (!currentKey || !payload) return;
          try {
            const decrypted = await decryptChatPayload(
              currentKey,
              payload as EncryptedEnvelope
            );
            setMessages((prev) => {
              if (prev.some((m) => m.id === decrypted.id)) return prev;
              return [
                ...prev,
                {
                  ...decrypted,
                  mine: decrypted.senderId === userIdRef.current,
                },
              ];
            });
          } catch {
            // Ignore malformed or undecryptable frames.
          }
        })
        .on("broadcast", { event: "file_meta" }, async ({ payload }) => {
          const currentKey = roomKeyRef.current;
          if (!currentKey || !payload) return;
          try {
            const meta = await decryptJsonPayload<FileMetaPayload>(
              currentKey,
              payload as EncryptedEnvelope
            );
            if (
              !meta.fileId ||
              typeof meta.size !== "number" ||
              meta.size < 0 ||
              meta.size > MAX_FILE_BYTES ||
              meta.totalChunks < 0 ||
              meta.totalChunks > Math.ceil(MAX_FILE_BYTES / FILE_CHUNK_BYTES)
            ) {
              return;
            }

            const assembly: IncomingFileAssembly = {
              meta,
              chunks: new Map(),
            };
            incomingFilesRef.current.set(meta.fileId, assembly);

            setMessages((prev) => {
              if (prev.some((m) => m.id === meta.fileId)) return prev;
              return [
                ...prev,
                {
                  id: meta.fileId,
                  senderId: meta.senderId,
                  senderName: meta.senderName,
                  text: "",
                  ts: meta.ts,
                  mine: meta.senderId === userIdRef.current,
                  file: {
                    fileId: meta.fileId,
                    name: meta.name,
                    mimeType: meta.mimeType,
                    size: meta.size,
                    receivedChunks: 0,
                    totalChunks: meta.totalChunks,
                    status: "transferring",
                  },
                },
              ];
            });

            if (meta.totalChunks === 0) {
              await finalizeReceivedFile(assembly);
            }
          } catch {
            // Ignore undecryptable file metadata.
          }
        })
        .on("broadcast", { event: "file_chunk" }, async ({ payload }) => {
          const currentKey = roomKeyRef.current;
          if (!currentKey || !payload) return;
          try {
            const chunk = await decryptJsonPayload<FileChunkPayload>(
              currentKey,
              payload as EncryptedEnvelope
            );
            const assembly = incomingFilesRef.current.get(chunk.fileId);
            if (!assembly) return;
            if (
              chunk.index < 0 ||
              chunk.index >= assembly.meta.totalChunks ||
              assembly.chunks.has(chunk.index)
            ) {
              return;
            }

            const bytes = decodeBase64ToBytes(chunk.dataB64);
            if (bytes.length > FILE_CHUNK_BYTES) return;
            assembly.chunks.set(chunk.index, bytes);

            const receivedCount = assembly.chunks.size;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === chunk.fileId && m.file
                  ? {
                      ...m,
                      file: {
                        ...m.file,
                        receivedChunks: receivedCount,
                      },
                    }
                  : m
              )
            );

            if (receivedCount === assembly.meta.totalChunks) {
              await finalizeReceivedFile(assembly);
            }
          } catch {
            // Ignore undecryptable chunks.
          }
        })
        .on("broadcast", { event: "key_request" }, async ({ payload }) => {
          const currentRoomId = roomIdRef.current;
          const currentRoomKeyB64 = roomKeyB64Ref.current;
          const currentKnockKeyB64 = knockKeyB64Ref.current;
          if (!currentRoomId || !currentRoomKeyB64 || !currentKnockKeyB64 || !payload) {
            return;
          }
          const req = payload as { requesterId?: string; epk?: string };
          if (
            typeof req.requesterId !== "string" ||
            typeof req.epk !== "string" ||
            req.requesterId === userIdRef.current
          ) {
            return;
          }
          try {
            const { data: member } = await supabase
              .from("members")
              .select("status")
              .eq("room_id", currentRoomId)
              .eq("user_id", req.requesterId)
              .maybeSingle();

            if (!member || member.status !== "admitted") return;

            const envelope = await wrapSessionKeysForPeer(
              currentRoomKeyB64,
              currentKnockKeyB64,
              req.epk
            );
            await roomChannel.send({
              type: "broadcast",
              event: "key_resend",
              payload: { targetId: req.requesterId, envelope },
            });
          } catch {
            // Ignore malformed key resend requests.
          }
        })
        .on("broadcast", { event: "burn" }, () => {
          void wipeToBurned();
        })
        .subscribe((status) => {
          if (status === "SUBSCRIBED") {
            setConnected(true);
          } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
            setConnected(false);
          }
        });

      roomChannelRef.current = roomChannel;

      const dbChannel = supabase
        .channel(`room-db:${params.roomId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "members",
            filter: `room_id=eq.${params.roomId}`,
          },
          () => {
            void syncRoomMembers(params.roomId);
          }
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "rooms",
            filter: `id=eq.${params.roomId}`,
          },
          (payload) => {
            if (payload.eventType === "DELETE") {
              void wipeToBurned();
            } else {
              void syncRoomMembers(params.roomId);
            }
          }
        )
        .subscribe();

      dbChannelRef.current = dbChannel;

      await syncRoomMembers(params.roomId);
      pollTimerRef.current = setInterval(() => {
        if (roomIdRef.current) {
          void syncRoomMembers(roomIdRef.current);
        }
      }, 2500);
    },
    [ensureAnonymousUser, getSupabase, syncRoomMembers, teardownConnections, wipeToBurned]
  );

  // Restore active room membership on tab reload using sessionStorage,
  // or request a key resend from an online admitted peer if sessionStorage was cleared.
  React.useEffect(() => {
    let active = true;
    async function restore() {
      const stored = loadStoredSession();
      const supabase = getSupabase();

      if (stored) {
        try {
          const { userId } = await ensureAnonymousUser();
          const { data: member } = await supabase
            .from("members")
            .select("status")
            .eq("room_id", stored.roomId)
            .eq("user_id", userId)
            .maybeSingle();

          if (!active) return;

          if (!member || member.status !== "admitted") {
            clearStoredSession();
            return;
          }

          const [roomKey, knockKey] = await Promise.all([
            importRoomKey(stored.roomKeyB64),
            importKnockKey(stored.knockKeyB64),
          ]);

          if (!active) return;

          await enterRoom({
            roomId: stored.roomId,
            roomKey,
            roomKeyB64: stored.roomKeyB64,
            knockKey,
            knockKeyB64: stored.knockKeyB64,
            isHost: stored.isHost,
            words: stored.words ?? null,
            nickname: stored.nickname,
          });
          return;
        } catch {
          clearStoredSession();
        }
      }

      // No sessionStorage key: check if the current anonymous session is still admitted in an active room.
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session?.user || !session.access_token || !active) return;

        const userId = session.user.id;
        userIdRef.current = userId;
        await supabase.realtime.setAuth(session.access_token);

        const { data: activeMembers } = await supabase
          .from("members")
          .select("room_id,status")
          .eq("user_id", userId)
          .eq("status", "admitted")
          .order("joined_at", { ascending: false })
          .limit(1);

        if (!active || !activeMembers || activeMembers.length === 0) return;

        const targetRoomId = activeMembers[0].room_id as string;
        const { data: roomRow } = await supabase
          .from("rooms")
          .select("id,host_id,expires_at")
          .eq("id", targetRoomId)
          .maybeSingle();

        if (!active || !roomRow) return;

        const ecdh = await generateEcdhKeyPair();
        if (!active) return;

        roomIdRef.current = targetRoomId;
        ecdhPrivateKeyRef.current = ecdh.privateKey;
        setScreen("reconnecting");

        const isRoomHost = roomRow.host_id === userId;
        let resolved = false;

        const resendChannel = supabase.channel(`room:${targetRoomId}`, {
          config: {
            private: true,
            broadcast: { self: false, ack: true },
          },
        });

        const sendKeyRequest = () => {
          if (resolved || !active) return;
          void resendChannel.send({
            type: "broadcast",
            event: "key_request",
            payload: { requesterId: userId, epk: ecdh.publicKeyB64 },
          });
        };

        resendChannel
          .on("broadcast", { event: "key_resend" }, async ({ payload }) => {
            if (resolved || !active || !payload || !ecdhPrivateKeyRef.current) {
              return;
            }
            const msg = payload as {
              targetId?: string;
              envelope?: KeyResendEnvelope;
            };
            if (msg.targetId !== userId || !msg.envelope) return;
            try {
              const keys = await unwrapSessionKeysFromPeer(
                msg.envelope,
                ecdhPrivateKeyRef.current
              );
              resolved = true;
              ecdhPrivateKeyRef.current = null;
              saveStoredSession({
                roomId: targetRoomId,
                isHost: isRoomHost,
                roomKeyB64: keys.roomKeyB64,
                knockKeyB64: keys.knockKeyB64,
              });
              await enterRoom({
                roomId: targetRoomId,
                roomKey: keys.roomKey,
                roomKeyB64: keys.roomKeyB64,
                knockKey: keys.knockKey,
                knockKeyB64: keys.knockKeyB64,
                isHost: isRoomHost,
                words: null,
                expiresAt:
                  typeof roomRow.expires_at === "string"
                    ? roomRow.expires_at
                    : null,
              });
            } catch {
              // Ignore malformed key_resend payloads.
            }
          })
          .on("broadcast", { event: "burn" }, () => {
            void wipeToBurned();
          })
          .subscribe((status) => {
            if (status === "SUBSCRIBED") {
              sendKeyRequest();
            }
          });

        roomChannelRef.current = resendChannel;
        pollTimerRef.current = setInterval(async () => {
          if (resolved || !active) return;
          const { data: stillAlive } = await supabase
            .from("rooms")
            .select("id")
            .eq("id", targetRoomId)
            .maybeSingle();
          if (!stillAlive) {
            await wipeToBurned();
            return;
          }
          sendKeyRequest();
        }, 2000);
      } catch {
        // Ignore silent restore errors; user stays on Home.
      }
    }

    void restore();
    return () => {
      active = false;
      void teardownConnections();
    };
  }, [enterRoom, ensureAnonymousUser, getSupabase, teardownConnections, wipeToBurned]);

  async function handleCreateRoom(durationHours: RoomDurationHours) {
    setBusy(true);
    setErrorMessage(null);
    try {
      const { userId } = await ensureAnonymousUser();
      const generatedWords = generateFiveWords();
      const { roomId, knockKey, knockKeyB64 } =
        await deriveRoomSecrets(generatedWords);
      const { roomKey, roomKeyB64 } = await generateRoomKey();
      const ecdh = await generateEcdhKeyPair();
      const proof = await signPublicKey(knockKey, ecdh.publicKeyB64);

      const supabase = getSupabase();
      const createdExpiresAt = new Date(
        Date.now() + durationHours * 60 * 60 * 1000
      ).toISOString();

      const { error: roomError } = await supabase.from("rooms").insert({
        id: roomId,
        host_id: userId,
        expires_at: createdExpiresAt,
      });
      if (roomError) {
        if (roomError.message.includes("rate_limit_exceeded")) {
          throw new Error("Too many rooms created. Try again in a few minutes.");
        }
        throw new Error(roomError.message);
      }

      const { error: memberError } = await supabase.from("members").insert({
        room_id: roomId,
        user_id: userId,
        status: "admitted",
        public_key: ecdh.publicKeyB64,
        proof,
      });
      if (memberError) {
        await supabase.from("rooms").delete().eq("id", roomId);
        throw new Error(memberError.message);
      }

      ecdhPrivateKeyRef.current = ecdh.privateKey;
      saveStoredSession({
        roomId,
        isHost: true,
        roomKeyB64,
        knockKeyB64,
        words: generatedWords,
      });

      await enterRoom({
        roomId,
        roomKey,
        roomKeyB64,
        knockKey,
        knockKeyB64,
        isHost: true,
        words: generatedWords,
        expiresAt: createdExpiresAt,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not create room."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleKnockRoom(enteredWords: string[]) {
    setBusy(true);
    setErrorMessage(null);
    try {
      const { userId } = await ensureAnonymousUser();
      const { roomId, knockKey, knockKeyB64 } =
        await deriveRoomSecrets(enteredWords);
      const ecdh = await generateEcdhKeyPair();
      const proof = await signPublicKey(knockKey, ecdh.publicKeyB64);

      const supabase = getSupabase();
      const { data: knockStatus, error: knockError } = await supabase.rpc(
        "knock_room",
        {
          p_room_id: roomId,
          p_public_key: ecdh.publicKeyB64,
          p_proof: proof,
        }
      );

      if (knockError || knockStatus !== "ok") {
        const reason = String(knockStatus ?? knockError?.message ?? "");
        if (reason.includes("rate_limited") || reason.includes("rate_limit_exceeded")) {
          setErrorMessage("Too many attempts. Try again in a few minutes.");
          return;
        }
        if (reason.includes("room_locked")) {
          setErrorMessage("Room is locked.");
          return;
        }
        if (reason.includes("room_full")) {
          setErrorMessage("Room is full.");
          return;
        }
        setErrorMessage("Nothing here.");
        return;
      }

      roomIdRef.current = roomId;
      knockKeyRef.current = knockKey;
      ecdhPrivateKeyRef.current = ecdh.privateKey;
      setScreen("knocking");

      const checkAdmission = async () => {
        if (roomIdRef.current !== roomId) return;
        const { data: row } = await supabase
          .from("members")
          .select("status,encrypted_room_key")
          .eq("room_id", roomId)
          .eq("user_id", userId)
          .maybeSingle();

        if (!row) {
          await wipeToBurned();
          return;
        }

        if (
          row.status === "admitted" &&
          typeof row.encrypted_room_key === "string" &&
          ecdhPrivateKeyRef.current &&
          knockKeyRef.current
        ) {
          const { roomKey, roomKeyB64 } = await unwrapRoomKeyFromPeer(
            row.encrypted_room_key,
            ecdhPrivateKeyRef.current,
            knockKeyRef.current
          );
          ecdhPrivateKeyRef.current = null;
          saveStoredSession({
            roomId,
            isHost: false,
            roomKeyB64,
            knockKeyB64,
          });
          await enterRoom({
            roomId,
            roomKey,
            roomKeyB64,
            knockKey,
            knockKeyB64,
            isHost: false,
            words: null,
          });
        }
      };

      const knockChannel = supabase
        .channel(`knock:${roomId}:${userId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "members",
            filter: `room_id=eq.${roomId}`,
          },
          () => {
            void checkAdmission();
          }
        )
        .subscribe();

      dbChannelRef.current = knockChannel;
      pollTimerRef.current = setInterval(() => {
        void checkAdmission();
      }, 1500);

      await checkAdmission();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not knock on room."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelKnock() {
    const supabase = getSupabase();
    const roomId = roomIdRef.current;
    const userId = userIdRef.current;
    await teardownConnections();
    if (roomId && userId) {
      await supabase
        .from("members")
        .delete()
        .eq("room_id", roomId)
        .eq("user_id", userId);
    }
    roomIdRef.current = null;
    knockKeyRef.current = null;
    ecdhPrivateKeyRef.current = null;
    setScreen("home");
  }

  async function handleApproveKnock(knock: PendingKnock) {
    const roomId = roomIdRef.current;
    if (!roomId) return;

    const ok = await approveKnockInternal(roomId, knock);
    if (ok) {
      await syncRoomMembers(roomId);
    }
  }

  async function handleToggleLocked(next: boolean) {
    const roomId = roomIdRef.current;
    if (!roomId || !isHost) return;

    const supabase = getSupabase();
    const updateFields = next
      ? { locked: true, open_door: false }
      : { locked: false };

    const { error } = await supabase
      .from("rooms")
      .update(updateFields)
      .eq("id", roomId);

    if (!error) {
      if (next) {
        await supabase
          .from("members")
          .delete()
          .eq("room_id", roomId)
          .eq("status", "knocking");
      }
      await syncRoomMembers(roomId);
    }
  }

  async function handleToggleOpenDoor(next: boolean) {
    const roomId = roomIdRef.current;
    if (!roomId || !isHost) return;

    const supabase = getSupabase();
    const updateFields = next
      ? { open_door: true, locked: false }
      : { open_door: false };

    const { error } = await supabase
      .from("rooms")
      .update(updateFields)
      .eq("id", roomId);

    if (!error) {
      await syncRoomMembers(roomId);
    }
  }

  function handleChangeNickname(next: string) {
    setNickname(next);
    const stored = loadStoredSession();
    if (stored) {
      saveStoredSession({ ...stored, nickname: next });
    }
  }

  async function handleRejectKnock(knock: PendingKnock) {
    const roomId = roomIdRef.current;
    if (!roomId) return;

    const supabase = getSupabase();
    await supabase
      .from("members")
      .delete()
      .eq("room_id", roomId)
      .eq("user_id", knock.userId);

    await syncRoomMembers(roomId);
  }

  async function handleSendMessage(text: string) {
    const roomKey = roomKeyRef.current;
    const channel = roomChannelRef.current;
    const userId = userIdRef.current;
    if (!roomKey || !channel || !userId) return;

    const payload: ChatPayload = {
      id: crypto.randomUUID(),
      senderId: userId,
      senderName: nickname.trim() || (isHost ? "host" : `peer-${userId.slice(0, 4)}`),
      text,
      ts: Date.now(),
    };

    const envelope = await encryptChatPayload(roomKey, payload);
    const result = await channel.send({
      type: "broadcast",
      event: "msg",
      payload: envelope,
    });

    if (result === "ok") {
      setMessages((prev) => [...prev, { ...payload, mine: true }]);
    }
  }

  async function handleSendFile(file: File) {
    setFileError(null);

    if (file.size > MAX_FILE_BYTES) {
      setFileError("File exceeds the 2 MB limit. Nothing was sent.");
      return;
    }

    const roomKey = roomKeyRef.current;
    const channel = roomChannelRef.current;
    const userId = userIdRef.current;
    if (!roomKey || !channel || !userId) return;

    setSendingFile(true);
    try {
      const arrayBuf = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuf);
      const totalChunks = Math.ceil(bytes.length / FILE_CHUNK_BYTES);
      const fileId = crypto.randomUUID();
      const ts = Date.now();
      const senderName =
        nickname.trim() || (isHost ? "host" : `peer-${userId.slice(0, 4)}`);
      const sha256 = await sha256Hex(bytes);

      const meta: FileMetaPayload = {
        fileId,
        senderId: userId,
        senderName,
        name: file.name,
        mimeType: file.type || "application/octet-stream",
        size: bytes.length,
        totalChunks,
        sha256,
        ts,
      };

      const localBlobUrl = URL.createObjectURL(
        new Blob([bytes], { type: meta.mimeType })
      );
      blobUrlsRef.current.add(localBlobUrl);

      setMessages((prev) => [
        ...prev,
        {
          id: fileId,
          senderId: userId,
          senderName,
          text: "",
          ts,
          mine: true,
          file: {
            fileId,
            name: meta.name,
            mimeType: meta.mimeType,
            size: meta.size,
            receivedChunks: 0,
            totalChunks,
            status: "transferring",
            blobUrl: localBlobUrl,
          },
        },
      ]);

      const metaEnvelope = await encryptJsonPayload(roomKey, meta);
      const metaRes = await channel.send({
        type: "broadcast",
        event: "file_meta",
        payload: metaEnvelope,
      });
      if (metaRes !== "ok") {
        throw new Error("Could not send file metadata.");
      }

      for (let i = 0; i < totalChunks; i += 1) {
        const chunkStartedAt = Date.now();
        const slice = bytes.subarray(
          i * FILE_CHUNK_BYTES,
          Math.min(bytes.length, (i + 1) * FILE_CHUNK_BYTES)
        );
        const chunkPayload: FileChunkPayload = {
          fileId,
          index: i,
          dataB64: encodeBytesToBase64(slice),
        };
        const chunkEnvelope = await encryptJsonPayload(roomKey, chunkPayload);
        const chunkRes = await channel.send({
          type: "broadcast",
          event: "file_chunk",
          payload: chunkEnvelope,
        });
        if (chunkRes !== "ok") {
          throw new Error("File transfer interrupted.");
        }

        const sentCount = i + 1;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === fileId && m.file
              ? { ...m, file: { ...m.file, receivedChunks: sentCount } }
              : m
          )
        );

        // Pace multi-chunk transfers gently so 10-person rooms stay safely under 100 msg/s.
        if (sentCount < totalChunks) {
          const elapsed = Date.now() - chunkStartedAt;
          if (elapsed < 120) {
            await new Promise((r) => setTimeout(r, 120 - elapsed));
          }
        }
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === fileId && m.file
            ? {
                ...m,
                file: {
                  ...m.file,
                  receivedChunks: totalChunks,
                  status: "ready",
                },
              }
            : m
        )
      );
    } catch (err) {
      setFileError(
        err instanceof Error ? err.message : "Could not send file."
      );
    } finally {
      setSendingFile(false);
    }
  }

  async function handleBurnRoom() {
    const roomId = roomIdRef.current;
    const channel = roomChannelRef.current;
    if (!roomId || !isHost) return;

    const supabase = getSupabase();
    await supabase.from("rooms").delete().eq("id", roomId);

    if (channel) {
      try {
        await channel.send({
          type: "broadcast",
          event: "burn",
          payload: {},
        });
      } catch {
        // Room row is already deleted; postgres_changes/poll will wipe peers.
      }
    }

    await wipeToBurned();
  }

  async function handleLeaveRoom() {
    const roomId = roomIdRef.current;
    const userId = userIdRef.current;
    await teardownConnections();
    if (roomId && userId) {
      await getSupabase()
        .from("members")
        .delete()
        .eq("room_id", roomId)
        .eq("user_id", userId);
    }
    clearStoredSession();
    roomIdRef.current = null;
    roomKeyRef.current = null;
    roomKeyB64Ref.current = null;
    knockKeyRef.current = null;
    knockKeyB64Ref.current = null;
    lockedRef.current = false;
    openDoorRef.current = false;
    memberCountRef.current = 0;
    approvingIdsRef.current.clear();
    setWords(null);
    setLocked(false);
    setOpenDoor(false);
    setExpiresAt(null);
    setNickname("");
    setMessages([]);
    setPendingKnocks([]);
    setFileError(null);
    setSendingFile(false);
    setScreen("home");
  }

  if (screen === "knocking") {
    return <AshwordKnock onCancel={handleCancelKnock} />;
  }

  if (screen === "reconnecting") {
    return (
      <AshwordKnock
        title="Reconnecting…"
        description="Waiting for another member to resend the room key."
        onCancel={handleLeaveRoom}
      />
    );
  }

  if (screen === "room") {
    return (
      <AshwordRoom
        words={words}
        isHost={isHost}
        connected={connected}
        memberCount={memberCount}
        locked={locked}
        openDoor={openDoor}
        expiresAt={expiresAt}
        nickname={nickname}
        messages={messages}
        pendingKnocks={pendingKnocks}
        fileError={fileError}
        sendingFile={sendingFile}
        turningToAsh={turningToAsh}
        onChangeNickname={handleChangeNickname}
        onToggleLocked={handleToggleLocked}
        onToggleOpenDoor={handleToggleOpenDoor}
        onSendMessage={handleSendMessage}
        onSendFile={handleSendFile}
        onApproveKnock={handleApproveKnock}
        onRejectKnock={handleRejectKnock}
        onBurnRoom={handleBurnRoom}
        onRoomExpired={wipeToBurned}
        onLeaveRoom={handleLeaveRoom}
      />
    );
  }

  if (screen === "burned") {
    return <AshwordBurned onReturnHome={() => setScreen("home")} />;
  }

  return (
    <AshwordHome
      onCreateRoom={handleCreateRoom}
      onKnockRoom={handleKnockRoom}
      busy={busy}
      errorMessage={errorMessage}
    />
  );
}
