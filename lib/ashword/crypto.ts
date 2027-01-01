import { argon2id } from "hash-wasm";
import { WORDLIST } from "@/lib/ashword/wordlist";

const ARGON2_SALT = new TextEncoder().encode("ashword-v1-argon2id-salt");
const ROOM_ID_INFO = new TextEncoder().encode("ashword-v1-room-id");
const KNOCK_KEY_INFO = new TextEncoder().encode("ashword-v1-knock-auth");
const WRAP_KEY_INFO = new TextEncoder().encode("ashword-v1-key-wrap");

const SESSION_STORAGE_KEY = "ashword:session:v1";

export interface DerivedRoomSecrets {
  roomId: string;
  knockKey: CryptoKey;
  knockKeyB64: string;
}

export interface EncryptedEnvelope {
  v: 1;
  iv: string;
  ct: string;
}

export interface WrappedRoomKeyEnvelope {
  v: 1;
  epk: string;
  proof: string;
  iv: string;
  ct: string;
}

export interface KeyResendEnvelope {
  v: 1;
  epk: string;
  iv: string;
  ct: string;
}

export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const FILE_CHUNK_BYTES = 64 * 1024;

export interface ChatPayload {
  id: string;
  senderId: string;
  senderName?: string;
  text: string;
  ts: number;
}

export interface FileMetaPayload {
  fileId: string;
  senderId: string;
  senderName: string;
  name: string;
  mimeType: string;
  size: number;
  totalChunks: number;
  sha256: string;
  ts: number;
}

export interface FileChunkPayload {
  fileId: string;
  index: number;
  dataB64: string;
}

export interface StoredSession {
  roomId: string;
  isHost: boolean;
  roomKeyB64: string;
  knockKeyB64: string;
  words?: string[];
  nickname?: string;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

export function generateFiveWords(): string[] {
  const count = WORDLIST.length;
  const maxValid = Math.floor(0x100000000 / count) * count;
  const words: string[] = [];
  const buf = new Uint32Array(1);

  while (words.length < 5) {
    crypto.getRandomValues(buf);
    if (buf[0] < maxValid) {
      words.push(WORDLIST[buf[0] % count]);
    }
  }

  return words;
}

export function normalizeWords(words: string[]): string {
  return words
    .map((w) => w.trim().toLowerCase())
    .join(" ");
}

export async function deriveRoomSecrets(
  words: string[]
): Promise<DerivedRoomSecrets> {
  const normalized = normalizeWords(words);
  const seed = await argon2id({
    password: normalized,
    salt: ARGON2_SALT,
    parallelism: 1,
    iterations: 3,
    memorySize: 32768,
    hashLength: 32,
    outputType: "binary",
  });

  const seedCopy = new Uint8Array(seed.length);
  seedCopy.set(seed);

  const hkdfBase = await crypto.subtle.importKey(
    "raw",
    seedCopy,
    "HKDF",
    false,
    ["deriveBits", "deriveKey"]
  );

  const roomIdBits = await crypto.subtle.deriveBits(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new Uint8Array(32),
      info: ROOM_ID_INFO,
    },
    hkdfBase,
    256
  );

  const knockKey = await crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new Uint8Array(32),
      info: KNOCK_KEY_INFO,
    },
    hkdfBase,
    { name: "HMAC", hash: "SHA-256", length: 256 },
    true,
    ["sign", "verify"]
  );

  const rawKnockKey = new Uint8Array(
    await crypto.subtle.exportKey("raw", knockKey)
  );

  seedCopy.fill(0);

  return {
    roomId: toHex(new Uint8Array(roomIdBits)),
    knockKey,
    knockKeyB64: toBase64(rawKnockKey),
  };
}

export async function importKnockKey(knockKeyB64: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    fromBase64(knockKeyB64),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function generateEcdhKeyPair(): Promise<{
  publicKeyB64: string;
  privateKey: CryptoKey;
}> {
  const keyPair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"]
  );

  const spki = new Uint8Array(
    await crypto.subtle.exportKey("spki", keyPair.publicKey)
  );

  return {
    publicKeyB64: toBase64(spki),
    privateKey: keyPair.privateKey,
  };
}

export async function signPublicKey(
  knockKey: CryptoKey,
  publicKeyB64: string
): Promise<string> {
  const sig = await crypto.subtle.sign(
    "HMAC",
    knockKey,
    new TextEncoder().encode(publicKeyB64)
  );
  return toBase64(new Uint8Array(sig));
}

export async function verifyPublicKey(
  knockKey: CryptoKey,
  publicKeyB64: string,
  proofB64: string
): Promise<boolean> {
  try {
    return await crypto.subtle.verify(
      "HMAC",
      knockKey,
      fromBase64(proofB64),
      new TextEncoder().encode(publicKeyB64)
    );
  } catch {
    return false;
  }
}

export async function generateRoomKey(): Promise<{
  roomKey: CryptoKey;
  roomKeyB64: string;
}> {
  const roomKey = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", roomKey));
  return { roomKey, roomKeyB64: toBase64(raw) };
}

export async function importRoomKey(roomKeyB64: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    fromBase64(roomKeyB64),
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
}

async function deriveSharedAesKey(
  privateKey: CryptoKey,
  peerPublicKeyB64: string
): Promise<CryptoKey> {
  const peerPublicKey = await crypto.subtle.importKey(
    "spki",
    fromBase64(peerPublicKeyB64),
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );

  const sharedBits = await crypto.subtle.deriveBits(
    { name: "ECDH", public: peerPublicKey },
    privateKey,
    256
  );

  const hkdfBase = await crypto.subtle.importKey(
    "raw",
    sharedBits,
    "HKDF",
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new Uint8Array(32),
      info: WRAP_KEY_INFO,
    },
    hkdfBase,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function wrapRoomKeyForPeer(
  roomKey: CryptoKey,
  peerPublicKeyB64: string,
  knockKey: CryptoKey
): Promise<string> {
  const ephemeral = await generateEcdhKeyPair();
  const proof = await signPublicKey(knockKey, ephemeral.publicKeyB64);
  const wrappingKey = await deriveSharedAesKey(
    ephemeral.privateKey,
    peerPublicKeyB64
  );

  const rawRoomKey = await crypto.subtle.exportKey("raw", roomKey);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    wrappingKey,
    rawRoomKey
  );

  const envelope: WrappedRoomKeyEnvelope = {
    v: 1,
    epk: ephemeral.publicKeyB64,
    proof,
    iv: toBase64(iv),
    ct: toBase64(new Uint8Array(ct)),
  };

  return JSON.stringify(envelope);
}

export async function unwrapRoomKeyFromPeer(
  envelopeJson: string,
  ownPrivateKey: CryptoKey,
  knockKey: CryptoKey
): Promise<{ roomKey: CryptoKey; roomKeyB64: string }> {
  const parsed = JSON.parse(envelopeJson) as Partial<WrappedRoomKeyEnvelope>;
  if (
    parsed.v !== 1 ||
    typeof parsed.epk !== "string" ||
    typeof parsed.proof !== "string" ||
    typeof parsed.iv !== "string" ||
    typeof parsed.ct !== "string"
  ) {
    throw new Error("Invalid key envelope");
  }

  const valid = await verifyPublicKey(knockKey, parsed.epk, parsed.proof);
  if (!valid) {
    throw new Error("Approver authentication failed");
  }

  const wrappingKey = await deriveSharedAesKey(ownPrivateKey, parsed.epk);
  const rawRoomKey = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(parsed.iv) },
    wrappingKey,
    fromBase64(parsed.ct)
  );

  const rawBytes = new Uint8Array(rawRoomKey);
  const roomKeyB64 = toBase64(rawBytes);
  const roomKey = await importRoomKey(roomKeyB64);
  return { roomKey, roomKeyB64 };
}

export async function wrapSessionKeysForPeer(
  roomKeyB64: string,
  knockKeyB64: string,
  peerPublicKeyB64: string
): Promise<KeyResendEnvelope> {
  const ephemeral = await generateEcdhKeyPair();
  const wrappingKey = await deriveSharedAesKey(
    ephemeral.privateKey,
    peerPublicKeyB64
  );

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const payload = new TextEncoder().encode(
    JSON.stringify({ roomKeyB64, knockKeyB64 })
  );
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    wrappingKey,
    payload
  );

  return {
    v: 1,
    epk: ephemeral.publicKeyB64,
    iv: toBase64(iv),
    ct: toBase64(new Uint8Array(ct)),
  };
}

export async function unwrapSessionKeysFromPeer(
  envelope: KeyResendEnvelope,
  ownPrivateKey: CryptoKey
): Promise<{
  roomKey: CryptoKey;
  roomKeyB64: string;
  knockKey: CryptoKey;
  knockKeyB64: string;
}> {
  const wrappingKey = await deriveSharedAesKey(ownPrivateKey, envelope.epk);
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(envelope.iv) },
    wrappingKey,
    fromBase64(envelope.ct)
  );
  const parsed = JSON.parse(new TextDecoder().decode(plaintext)) as {
    roomKeyB64?: string;
    knockKeyB64?: string;
  };
  if (
    typeof parsed.roomKeyB64 !== "string" ||
    typeof parsed.knockKeyB64 !== "string"
  ) {
    throw new Error("Invalid key resend payload");
  }
  const [roomKey, knockKey] = await Promise.all([
    importRoomKey(parsed.roomKeyB64),
    importKnockKey(parsed.knockKeyB64),
  ]);
  return {
    roomKey,
    roomKeyB64: parsed.roomKeyB64,
    knockKey,
    knockKeyB64: parsed.knockKeyB64,
  };
}

export async function encryptJsonPayload<T>(
  roomKey: CryptoKey,
  payload: T
): Promise<EncryptedEnvelope> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    roomKey,
    encoded
  );

  return {
    v: 1,
    iv: toBase64(iv),
    ct: toBase64(new Uint8Array(ct)),
  };
}

export async function decryptJsonPayload<T>(
  roomKey: CryptoKey,
  envelope: EncryptedEnvelope
): Promise<T> {
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(envelope.iv) },
    roomKey,
    fromBase64(envelope.ct)
  );

  return JSON.parse(new TextDecoder().decode(plaintext)) as T;
}

export async function encryptChatPayload(
  roomKey: CryptoKey,
  payload: ChatPayload
): Promise<EncryptedEnvelope> {
  return encryptJsonPayload(roomKey, payload);
}

export async function decryptChatPayload(
  roomKey: CryptoKey,
  envelope: EncryptedEnvelope
): Promise<ChatPayload> {
  return decryptJsonPayload<ChatPayload>(roomKey, envelope);
}

export async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return toHex(new Uint8Array(digest));
}

export function encodeBytesToBase64(bytes: Uint8Array): string {
  return toBase64(bytes);
}

export function decodeBase64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  return fromBase64(b64);
}

export function saveStoredSession(session: StoredSession): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota or private-mode failures.
  }
}

export function loadStoredSession(): StoredSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (
      typeof parsed.roomId !== "string" ||
      typeof parsed.isHost !== "boolean" ||
      typeof parsed.roomKeyB64 !== "string" ||
      typeof parsed.knockKeyB64 !== "string"
    ) {
      return null;
    }
    return parsed as StoredSession;
  } catch {
    return null;
  }
}

export function clearStoredSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
}
