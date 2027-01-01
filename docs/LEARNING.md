# Ashword — Complete Technical Mastery & Interview Guide

> A deep, code-verified engineering guide to every layer of **Ashword**: cryptography, Postgres & Row Level Security, Realtime networking, Next.js 16 & React 19 internals, browser memory/audio/animation mechanics, real debugging lessons, trade-offs, and viva Q&A.

---

## Table of Contents

1. [System Overview & Architectural Mental Model](#1-system-overview--architectural-mental-model)
2. [Foundational Computer Science & Web Concepts](#2-foundational-computer-science--web-concepts)
3. [Stack, Frameworks & Libraries — How They Work Internally](#3-stack-frameworks--libraries--how-they-work-internally)
4. [Cryptography Engine Deep Dive (`lib/ashword/crypto.ts`)](#4-cryptography-engine-deep-dive-libashwordcryptots)
5. [Database, Concurrency, Triggers & RLS (`supabase/migrations/`)](#5-database-concurrency-triggers--rls-supabasemigrations)
6. [Complete End-to-End Execution Flows (Traced in Code)](#6-complete-end-to-end-execution-flows-traced-in-code)
7. [Frontend Engineering & Browser Internals](#7-frontend-engineering--browser-internals)
8. [Testing Strategy, Verification & Real Debugging War Stories](#8-testing-strategy-verification--real-debugging-war-stories)
9. [Security Limitations, Threat Model & Architectural Trade-Offs](#9-security-limitations-threat-model--architectural-trade-offs)
10. [Core Concepts Checklist to Master](#10-core-concepts-checklist-to-master)
11. [Comprehensive Project-Specific Viva & Interview Q&A](#11-comprehensive-project-specific-viva--interview-qa)

---

## 1. System Overview & Architectural Mental Model

### What Ashword Actually Is (Architecturally)
Ashword is a **zero-account, client-encrypted, ephemeral group chat and file-relay web application** for up to 10 participants per room.

Traditional chat apps (WhatsApp Web, Slack, Discord) have an application backend that authenticates accounts, stores message rows in a database, and queries history on load. **Ashword intentionally has zero custom Next.js API routes and zero message/file tables.** Instead, its architecture splits cleanly into two planes:

1. **Control Plane (Supabase Auth + Postgres + PostgREST + RLS):**
   - Issues anonymous JWT sessions (`auth.signInAnonymously()`).
   - Stores *only* room lifecycle metadata (`public.rooms`) and room-admission handshake records (`public.members`).
   - Enforces every security invariant inside Postgres itself (RLS policies, `BEFORE INSERT`/`BEFORE UPDATE` triggers, row locks, RPC rate limiting, and `pg_cron` expiry).
2. **Data Plane (Browser Web Crypto + Private Supabase Realtime Broadcast):**
   - Every cryptographic secret (5 words, Argon2id seed, `knock_key`, `room_key`, ECDH private key) is created and used **exclusively inside the browser**.
   - Messages, nicknames, filenames, and file chunks are encrypted into `AES-256-GCM` envelopes in RAM and relayed over an authenticated, RLS-gated **private WebSocket Broadcast channel** (`room:<room_id>`).
   - The relay forwards ciphertext packets to currently subscribed sockets and **never persists them**.

```mermaid
flowchart TB
  subgraph BrowserA["Browser A (Host)"]
    AUI["React 19 UI<br/>(app/page.tsx + AshwordRoom)"]
    ACRYP["Web Crypto + hash-wasm<br/>(lib/ashword/crypto.ts)"]
    ARAM["RAM & sessionStorage<br/>(room_key, knock_key, messages, Blob URLs)"]
  end

  subgraph BrowserB["Browser B (Guest)"]
    BUI["React 19 UI<br/>(app/page.tsx + AshwordKnock/Room)"]
    BCRYP["Web Crypto + hash-wasm<br/>(lib/ashword/crypto.ts)"]
    BRAM["RAM & sessionStorage<br/>(ECDH privKey → room_key)"]
  end

  subgraph NextEdge["Next.js 16 (Vercel)"]
    PROXY["proxy.ts<br/>(Supabase SSR cookie refresh)"]
    STATIC["Static App Shell<br/>(app/layout.tsx + app/page.tsx bundle)"]
  end

  subgraph Supabase["Supabase Platform"]
    AUTH["GoTrue Auth<br/>(Anonymous JWT sign-in)"]
    PG["PostgreSQL + PostgREST<br/>(rooms, members, private.rate_limits,<br/>RLS, triggers, knock_room RPC, pg_cron)"]
    RT["Supabase Realtime (Elixir/Phoenix)<br/>(Private Broadcast room:<id><br/>+ Postgres Changes room-db:<id>)"]
  end

  BrowserA & BrowserB -->|HTTPS initial load| NextEdge
  BrowserA & BrowserB -->|HTTPS REST + JWT| AUTH
  BrowserA & BrowserB -->|HTTPS PostgREST + JWT| PG
  BrowserA & BrowserB <-->|WSS TLS + JWT + Private RLS| RT
  PG -->|Logical replication WAL| RT
```

### Why There Are Zero Custom `/api/*` Routes
A common interview question is: *"Why didn't you build Next.js Route Handlers like `/api/rooms` or `/api/knock`?"*

- Because the client talks directly to Supabase **PostgREST** (auto-generated REST API over Postgres) and **Realtime** using a short-lived signed JWT from Supabase Anonymous Auth.
- Moving authorization and business invariants (max 10 members, host-only burn, lock enforcement, rate limits, private channel access) directly into **Postgres RLS, triggers, and `SECURITY DEFINER` RPCs** guarantees **defense-in-depth at the data layer**: even if someone bypasses the UI completely and hits the Supabase REST or WebSocket API with `curl` or `supabase-js`, Postgres rejects illegal operations.
- It also eliminates an unnecessary serverless cold-start hop on every knock, poll, or room update.

### Application Finite State Machine (`app/page.tsx`)
The entire app renders on a single route (`/`) driven by a 5-state machine in [`app/page.tsx`](../app/page.tsx):

```mermaid
stateDiagram-v2
  [*] --> home
  home --> room : handleCreateRoom() succeeds
  home --> knocking : handleKnockRoom() RPC returns "ok"
  home --> reconnecting : Page reload + no sessionStorage<br/>but DB says user is "admitted"
  home --> room : Page reload + valid sessionStorage<br/>& DB says user is "admitted"

  knocking --> home : handleCancelKnock()
  knocking --> room : Member admits + ECDH unwrap succeeds
  knocking --> burned : Member rejects or room burned/expired

  reconnecting --> room : Online peer sends ECDH key_resend
  reconnecting --> burned : Room deleted/expired while waiting
  reconnecting --> home : handleLeaveRoom()

  room --> burned : Host holds Burn 2s / peer receives burn<br/>/ room DELETE event / expiry timer hits 0
  room --> home : Guest clicks Leave (handleLeaveRoom)

  burned --> home : Click "Start over"
```

---

## 2. Foundational Computer Science & Web Concepts

To defend this project in deep technical interviews, you need first-principles mastery of six underlying domains.

### 2.1 Cryptography Fundamentals

1. **Entropy & Keyspace:**
   - Entropy measures unpredictability in bits: for $N$ equally likely outcomes, entropy is $\log_2(N)$ bits.
   - Ashword picks 5 words uniformly with replacement from the EFF large wordlist ($N = 7{,}776$ words).
   - Total combinations: $7{,}776^5 = 28{,}430{,}288{,}029{,}929{,}701{,}376 \approx 2.84 \times 10^{19}$.
   - Entropy: $5 \times \log_2(7{,}776) = 5 \times 12.9248 \approx \mathbf{64.62\text{ bits}}$.
   - Compare this to a random 8-character lowercase password ($26^8 \approx 37.6$ bits): five EFF words are nearly $2^{27}$ ($\sim 134\text{ million}$) times harder to guess while remaining speakable and writable on paper.

2. **CSPRNG vs. PRNG & Modulo Bias:**
   - `Math.random()` is a non-cryptographic PRNG (typically xorshift128+ in V8): observing outputs can allow state recovery. Never use it for keys or words.
   - `crypto.getRandomValues()` reads from the OS kernel's CSPRNG (`/dev/urandom` / `getrandom(2)` on Linux).
   - **Why naive `buf[0] % 7776` is biased:** $2^{32} = 4{,}294{,}967{,}296$ is **not** evenly divisible by $7{,}776$ ($2^{32} \bmod 7{,}776 = 2{,}560$). That means words at indices `0..2559` would appear slightly more often than indices `2560..7775`.
   - **Rejection sampling** in `generateFiveWords()` computes `maxValid = Math.floor(0x100000000 / count) * count` and discards any sample `>= maxValid`, guaranteeing exact mathematical uniformity.

3. **Memory-Hard KDF (Argon2id) vs. Fast Hashes (SHA-256):**
   - SHA-256 is designed to be *fast* (billions of hashes/sec on a GPU/ASIC). Hashing 5 words with SHA-256 would let an attacker offline-brute-force the 64-bit space much more cheaply.
   - **Argon2id** (winner of the Password Hashing Competition, RFC 9106) forces every guess to allocate and randomly traverse a large RAM matrix (**32 MiB** here, **3 passes**). GPUs have massive compute cores but limited per-core memory bandwidth, drastically slowing parallel guessing.
   - The `id` variant combines **Argon2i** (data-independent memory access in the first half-pass, resisting cache-timing side channels) with **Argon2d** (data-dependent access afterward, resisting time-memory trade-off attacks).

4. **HKDF (HMAC-based Key Derivation Function, RFC 5869):**
   - Takes a single high-entropy seed (32-byte Argon2id output or ECDH shared secret) and deterministically derives multiple **cryptographically independent** keys using distinct `info` context strings (`"ashword-v1-room-id"`, `"ashword-v1-knock-auth"`, `"ashword-v1-key-wrap"`).
   - **Why domain separation matters:** Even though `room_id` is sent to the server, knowing `room_id` gives zero computational advantage toward recovering `knock_key` because HKDF-Expand is a one-way PRF over distinct context labels.

5. **Symmetric Authenticated Encryption (AES-256-GCM):**
   - **AES-256** is a symmetric block cipher (256-bit key, 128-bit blocks).
   - **GCM (Galois/Counter Mode)** turns AES into **AEAD** (Authenticated Encryption with Associated Data):
     - Encrypts plaintext via CTR (counter) mode stream XOR.
     - Simultaneously computes a 128-bit **GHASH authentication tag** appended to the ciphertext.
   - On decryption, if even 1 bit of ciphertext or IV is tampered with (or the wrong key is used), `crypto.subtle.decrypt()` throws an error **before** returning plaintext.
   - **Golden Rule of GCM:** Never reuse `(key, IV)`! Reusing a 96-bit IV with the same AES-GCM key leaks the XOR of plaintexts ($C_1 \oplus C_2 = P_1 \oplus P_2$) AND leaks the GHASH key, completely breaking authenticity. Ashword generates a fresh 12-byte (96-bit) random IV via `crypto.getRandomValues(new Uint8Array(12))` for **every** message, chunk, and key wrap.

6. **Asymmetric Key Exchange (ECDH P-256) + Authentication (HMAC-SHA-256):**
   - **Elliptic Curve Diffie-Hellman (ECDH)** on NIST P-256 (`secp256r1`) lets two parties over an untrusted network derive the exact same 256-bit shared secret from `(myPrivateKey, peerPublicKey)` without ever sending the secret.
   - **Why raw ECDH alone isn't enough:** Raw ECDH is vulnerable to a **Man-in-the-Middle (MITM)** attack — a compromised server could swap the knocker's `public_key` in Postgres with its own public key and steal the wrapped `room_key`.
   - **Ashword's defense:** Both sides sign their ECDH public key with `HMAC-SHA-256(knock_key, publicKeyB64)`. Because the server never learns the 5 words or `knock_key`, the server cannot forge a valid HMAC proof for a substituted public key!

### 2.2 Networking: HTTP, TLS, WebSockets & Pub/Sub

- **HTTP/HTTPS (PostgREST):** Request/response over TCP + TLS. Used for CRUD operations (`rooms`, `members`, `knock_room` RPC) and Anonymous Auth.
- **WebSockets (`wss://`):** Starts as an HTTP/1.1 `Upgrade: websocket` handshake, then stays open as a **full-duplex, bidirectional TCP connection** with tiny frame headers (2–14 bytes instead of full HTTP headers per message).
- **TLS vs. E2EE (Crucial Interview Distinction):**
  - **TLS (HTTPS / WSS)** encrypts data *in transit* between your browser and Supabase's servers. Supabase terminates TLS and can read plaintext HTTP/WS payloads.
  - **E2EE (Ashword's `AES-256-GCM`)** encrypts data *inside your browser* before handing bytes to the WebSocket. Supabase's servers terminate TLS and only ever see opaque JSON `{ v: 1, iv: "...", ct: "..." }`.
- **Supabase Realtime's two modes used in Ashword:**
  1. **Broadcast (`room:<roomId>`):** Pure in-memory Pub/Sub inside Supabase's Elixir/Phoenix Realtime cluster. Messages go Socket A → Realtime Server → Socket B..J. Zero disk writes.
  2. **Postgres Changes (`room-db:<roomId>`):** Listens to PostgreSQL's **Write-Ahead Log (WAL)** via logical replication (`alter publication supabase_realtime add table public.rooms, public.members`), pushing `INSERT`/`UPDATE`/`DELETE` events to subscribed clients — filtered through each user's RLS policies.

### 2.3 Operating Systems & Browser Memory / Storage Model

- **Process & Tab Isolation:** Modern browsers isolate origins into separate OS renderer processes (Site Isolation). Memory held in JS heap variables (`roomKeyRef`, `messages`) is freed when the tab closes or navigates away.
- **`sessionStorage` vs. `localStorage` vs. Cookies:**
  - **Cookies:** Sent automatically to the server on HTTP requests (used by `@supabase/ssr` for the anonymous JWT so `proxy.ts` can refresh sessions).
  - **`localStorage`:** Persists across browser restarts and shared across all tabs of an origin. Ashword intentionally does **not** put room keys in `localStorage`.
  - **`sessionStorage`:** Scoped strictly to **one browser tab** and cleared automatically when that tab closes. Ashword stores `roomKeyB64` and `knockKeyB64` here *only* so an accidental F5 reload keeps you in the room without re-knocking, and immediately wipes it on Burn or Leave (`clearStoredSession()`).
- **`Blob` URLs (`URL.createObjectURL`):** Allocates an in-memory binary object referenced by a synthetic `blob:https://...` URL. These are **not** garbage-collected automatically until the document unloads OR you explicitly call `URL.revokeObjectURL(url)`. Ashword tracks every created URL in `blobUrlsRef` and revokes all of them on burn, leave, or teardown (`clearFileMemory()`).
- **WebAssembly (WASM) Linear Memory:** `hash-wasm` runs compiled C/WASM Argon2id inside a sandboxed linear `ArrayBuffer` memory heap for near-native speed without blocking via pure JS bitwise loops.

### 2.4 Database Internals (PostgreSQL)

- **MVCC (Multi-Version Concurrency Control):** Postgres lets readers and writers run concurrently without blocking each other by keeping row versions. However, MVCC alone allows a **write skew / TOCTOU race**: two concurrent transactions checking `COUNT(*) < 10` on `members` could *both* see 9 admitted members and both insert a 10th and 11th!
- **Pessimistic Row Locking (`SELECT ... FOR UPDATE`):** Ashword locks the parent `public.rooms` row (`select * into v_room from public.rooms where id = ... for update`) inside triggers and RPCs. This serializes concurrent joins/admissions for the *same* room while keeping *different* rooms completely parallel.
- **Row Level Security (RLS):** Postgres appends policy predicates (`USING` for read/existing rows, `WITH CHECK` for written rows) directly into the query planner's AST for every SQL statement executed by non-superuser roles (`authenticated`).
- **`SECURITY DEFINER` vs. `SECURITY INVOKER`:**
  - Normal functions run as the caller (`INVOKER`) and obey the caller's RLS.
  - `SECURITY DEFINER` functions run with the privileges of the function owner (migration owner), letting helper functions like `private.is_admitted_member()` query `public.members` cleanly without triggering **infinite RLS recursion** (a policy on `members` querying `members`!).
  - Always pair `SECURITY DEFINER` with `SET search_path = ''` and schema-qualified table names (`public.members`) so a malicious caller cannot shadow built-ins or tables via their session `search_path`.

---

## 3. Stack, Frameworks & Libraries — How They Work Internally

### Next.js 16 (App Router + Turbopack + `proxy.ts`)
- **App Router (`app/`):** Root layout ([`app/layout.tsx`](../app/layout.tsx)) is a **React Server Component (RSC)** that renders `<html>`, loads `JetBrains_Mono` via `next/font/google` (self-hosted at build time — zero runtime Google Fonts request leaks!), configures OpenGraph/Twitter metadata + icons (`app/icon.svg`, `app/icon.png`, `app/apple-icon.png`, `app/opengraph-image.png`), and wraps children with `<Toaster />`.
- **Client Boundary (`"use client"`):** [`app/page.tsx`](../app/page.tsx) is a Client Component because Web Crypto (`crypto.subtle`), WebSockets, `sessionStorage`, `requestAnimationFrame`, and Web Audio only exist in the browser. Even so, Next.js pre-renders its initial HTML shell at build time (`○ (Static)` in `next build`), so first paint is instant.
- **`proxy.ts` (Next.js 16 Middleware rename):** Next.js 16 renamed `middleware.ts` (`middleware()`) to [`proxy.ts`](../proxy.ts) (`proxy()`). On matching page requests (skipping `_next` and static assets via `config.matcher`), it creates a Supabase server client bound to request/response cookies and runs `await supabase.auth.getUser()` to refresh expiring auth tokens transparently.

### React 19 & State/Ref Architecture
- **React 19 strict lint rules (`eslint-config-next` 16.2.2):** Enforces `react-hooks/set-state-in-effect` — calling `setState` synchronously inside `useEffect` triggers cascading re-renders and fails lint. In [`AshwordRoom.tsx`](../components/AshwordRoom.tsx), the countdown timer avoids this by storing a 1-second tick (`nowMs`) and deriving `remainingMs = Math.max(0, targetMs - nowMs)` purely during render.
- **Refs for mutable real-time state:** Callbacks attached to long-lived WebSocket channels (`roomChannel.on("broadcast", ...)`) capture closures from when `enterRoom()` ran. Reading React state inside them would read stale values. Therefore `app/page.tsx` stores live mutable values in `useRef` (`roomIdRef`, `roomKeyRef`, `lockedRef`, `openDoorRef`, `memberCountRef`, `approvingIdsRef`, `wipingRef`, `incomingFilesRef`, `blobUrlsRef`).

### Tailwind CSS v4 + shadcn/ui (Radix Primitives)
- **CSS-first configuration (`app/globals.css`):** Tailwind v4 replaces `tailwind.config.js` with `@import "tailwindcss";` and `@theme inline { ... }` mapping semantic CSS custom properties (`--background: #0e0e0e`, `--foreground: #f2efe9`, `--primary: #ff5a1f`) to utilities (`bg-background`, `text-primary`).
- **`@keyframes` placement:** In Tailwind v4, `@keyframes` (`ashword-heat-pulse`, `ashword-text-ash`, `ashword-ember-rise`, `ashword-ash-settle`) must live at top level outside `@theme`.
- **Radix UI (`asChild`):** UI primitives (`components/ui/button.tsx`, etc.) use Radix Slot polymorphism rather than Base UI, avoiding wrapper DOM bloat and preserving keyboard/ARIA semantics.

### Supabase Platform Stack
- **GoTrue (Anonymous Auth):** `supabase.auth.signInAnonymously()` creates a real row in `auth.users` (with `is_anonymous = true`) and returns a signed HS256/ES256 JWT with role `authenticated` and `sub = <user_uuid>`. Every Postgres RLS rule can therefore use `auth.uid()` identically to normal users — with zero email/password/OAuth needed.
- **PostgREST:** Translates `supabase.from("rooms").select(...)` into parameterized SQL executed inside a transaction where `SET LOCAL ROLE authenticated` and `request.jwt.claims` are set from the verified JWT.
- **Supabase Realtime:** Built on Elixir/Phoenix Channels. Before joining `room:<roomId>` with `{ config: { private: true } }`, the client calls `supabase.realtime.setAuth(accessToken)`. Realtime executes an authorization check against Postgres's `realtime.messages` RLS policies (`SELECT` to subscribe/receive, `INSERT` to broadcast).
- **`pg_cron`:** A PostgreSQL background worker extension running inside the database cluster itself. Scheduled on `* * * * *` (every minute) to call `private.purge_expired_rooms()`.

### `hash-wasm`
- Provides a compiled WebAssembly implementation of Argon2id. Because Web Crypto API (`SubtleCrypto`) standardizes PBKDF2 and HKDF but **does not natively include Argon2id**, `hash-wasm` fills that gap cleanly with ~15–25x better performance than pure-JS Argon2 and zero Node-only native bindings.

---

## 4. Cryptography Engine Deep Dive (`lib/ashword/crypto.ts`)

Every cryptographic primitive lives in [`lib/ashword/crypto.ts`](../lib/ashword/crypto.ts) (534 lines) with the 7,776-word EFF list bundled in [`lib/ashword/wordlist.ts`](../lib/ashword/wordlist.ts) (`WORDLIST` array + `WORD_SET` `Set<string>`).

### 4.1 Step 1: Generating 5 Words (`generateFiveWords`)
```ts
const count = WORDLIST.length; // 7776
const maxValid = Math.floor(0x100000000 / count) * count; // 4,294,964,736
```
- Allocates a `Uint32Array(1)` and fills it via `crypto.getRandomValues(buf)`.
- Discards any value `>= maxValid` (rejection probability $\approx 0.00006\%$) to eliminate modulo bias.
- Picks `WORDLIST[buf[0] % count]` five times.

### 4.2 Step 2: Deriving `roomId` and `knockKey` (`deriveRoomSecrets`)
1. **Normalize:** `words.map(w => w.trim().toLowerCase()).join(" ")` so casing or accidental spaces never cause mismatch.
2. **Argon2id:**
   - `password`: normalized 5-word string
   - `salt`: `"ashword-v1-argon2id-salt"` (UTF-8 bytes)
   - `memorySize`: `32768` (32 MiB)
   - `iterations`: `3`
   - `parallelism`: `1`
   - `hashLength`: `32` bytes (256-bit seed)
3. **HKDF-SHA-256 split:**
   - Imports the 32-byte seed as non-extractable HKDF base key material.
   - `roomId`: `HKDF-Expand(seed, info="ashword-v1-room-id", 256 bits)` → encoded as 64-character lowercase hex string. **Only this hash is sent to Supabase as `rooms.id`.**
   - `knockKey`: `HKDF-Expand(seed, info="ashword-v1-knock-auth", 256 bits)` → imported as an `HMAC-SHA-256` `CryptoKey` (and exported as `knockKeyB64` for `sessionStorage`/key-resend). **Never leaves the browser.**
4. **Memory hygiene:** `seedCopy.fill(0)` overwrites the raw Argon2id seed buffer in JS memory immediately after HKDF import.

### 4.3 Step 3: Authenticated ECDH Room-Key Handoff

How does a guest prove they know the 5 words, and how does an admitted member deliver the random 256-bit `roomKey` without the server intercepting or forging it?

```mermaid
sequenceDiagram
  autonumber
  participant K as Guest (Knocker)
  participant DB as Postgres (public.members)
  participant M as Admitted Member (Host/Peer)

  Note over K: Enters 5 words → derives (roomId, knockKey)<br/>Generates ECDH P-256 keypair (kPriv, kPub)<br/>proof_K = HMAC-SHA-256(knockKey, kPub)
  K->>DB: RPC knock_room(roomId, kPub, proof_K)
  Note over DB: Rate-limit check → lock room row<br/>Verify not locked & admitted < 10<br/>INSERT members (status='knocking')
  DB-->>M: Postgres Changes / 2.5s sync poll
  Note over M: verifyPublicKey(knockKey, kPub, proof_K)<br/>If invalid HMAC → ignored (never shown in UI!)
  Note over M: User clicks "Let in" (or open_door=true)<br/>Generates ephemeral ECDH P-256 (ePriv, ePub)<br/>proof_M = HMAC-SHA-256(knockKey, ePub)<br/>shared = ECDH(ePriv, kPub)<br/>wrapKey = HKDF-SHA-256(shared, "ashword-v1-key-wrap")<br/>ct = AES-256-GCM(wrapKey, random 96-bit iv, rawRoomKey)
  M->>DB: UPDATE members SET status='admitted',<br/>encrypted_room_key={v:1, epk:ePub, proof:proof_M, iv, ct}<br/>WHERE room_id=? AND user_id=? AND status='knocking'
  DB-->>K: Postgres Changes / 1.5s poll
  Note over K: verifyPublicKey(knockKey, epk, proof_M)<br/>shared = ECDH(kPriv, epk)<br/>wrapKey = HKDF-SHA-256(shared, "ashword-v1-key-wrap")<br/>rawRoomKey = AES-256-GCM-Decrypt(wrapKey, iv, ct)<br/>Drops kPriv! Saves roomKey to sessionStorage.
  K->>M: Subscribes to private Realtime channel room:<roomId>
```

**Notice the subtle security properties here:**
- **Mutual authentication:** Both `kPub` (knocker) and `epk` (approver) are signed with `HMAC-SHA-256(knockKey, ...)`. Neither the server nor an outsider who somehow learned `roomId` can spoof either half of the ECDH exchange.
- **Forward secrecy on key-wrap:** The approver generates a brand-new *ephemeral* ECDH pair (`ePriv, ePub`) for every single guest admission and discards `ePriv` immediately after wrapping. The guest discards `kPriv` (`ecdhPrivateKeyRef.current = null`) immediately after unwrapping.
- **Room key independence from words:** The actual `roomKey` is a fresh random 256-bit `AES-GCM` key generated by `crypto.subtle.generateKey({ name: "AES-GCM", length: 256 })` in the host's browser — **NOT** derived from the 5 words! Why is that huge? Because even if someone later guesses or finds the 5 words, they **still cannot decrypt** captured Realtime traffic unless an admitted member actually lets them in and wraps `roomKey` for them.

### 4.4 Step 4: Encrypting Messages & Files

- **Chat messages (`encryptChatPayload` / `decryptChatPayload`):**
  - Payload: `{ id: UUID, senderId, senderName, text, ts }`.
  - Notice `senderName` (nickname) is **inside** the encrypted JSON — the server never sees nicknames either.
  - Encrypted with `roomKey` + fresh 12-byte random IV → `{ v: 1, iv: base64, ct: base64 }`.
- **Encrypted Files (`handleSendFile` + `finalizeReceivedFile`):**
  - Limit: `MAX_FILE_BYTES = 2 * 1024 * 1024` (2 MiB).
  - Chunk size: `FILE_CHUNK_BYTES = 64 * 1024` (64 KiB).
  - **Why 64 KiB chunks?** Let's do the wire-size math:
    - Raw chunk: `65,536` bytes.
    - Base64 encoding inside `FileChunkPayload` (`dataB64`): $\lceil 65{,}536 \times 4/3 \rceil \approx 87{,}384$ bytes.
    - Outer AES-256-GCM ciphertext + 16-byte GCM tag + outer Base64 inside `EncryptedEnvelope`: $\approx 116.6\text{ KB}$.
    - Supabase Realtime Free plan max Broadcast payload is **256 KB** — so `~117 KB` fits with $> 2\times$ safety headroom!
  - **Why 120 ms pacing between chunks?**
    - Supabase Realtime Free plan allows **100 messages/second** across all recipients (`1 sender × 9 recipients = 9 delivered messages per broadcast`).
    - At 1 chunk per `120 ms` ($\approx 8.3$ broadcasts/sec), a full 10-person room generates $8.3 \times 9 \approx 75$ delivered messages/sec — safely under the 100 msg/s ceiling!
    - A maximum 2 MiB file is 32 chunks $\times 0.12\text{ s} \approx 3.8\text{ seconds}$ end-to-end.
  - **Integrity check:** Sender computes `sha256Hex(bytes)` over the full original file and sends it inside encrypted `file_meta`. Receiver collects all chunks in a `Map<number, Uint8Array>` (handling out-of-order delivery gracefully and rejecting duplicate or oversized chunks), concatenates into a single `Uint8Array(meta.size)`, recomputes `sha256Hex(assembled)`, and **only** exposes a `Blob` download link if `offset === meta.size && hash === meta.sha256`.

### 4.5 Step 5: ECDH Key-Resend Fallback (`wrapSessionKeysForPeer`)
- **Problem:** Suppose a guest clears `sessionStorage` (or a mobile OS evicts tab storage) and reloads. Their Supabase anonymous cookie still exists, and `public.members` still says `status = 'admitted'`, so they shouldn't have to re-knock — **but** they lost `roomKey` and `knockKey`!
- **Solution (lines 727–843 of `app/page.tsx`):**
  1. On load, `restore()` checks `members` for `status = 'admitted'` under the current anonymous `userId`.
  2. Finding an active room, it generates a fresh ephemeral ECDH P-256 keypair, transitions UI to `screen = "reconnecting"`, subscribes to private channel `room:<roomId>` (allowed by RLS because Postgres still shows them as `admitted`), and broadcasts `key_request: { requesterId: userId, epk: publicKeyB64 }` every 2 seconds.
  3. Any online admitted peer receives `key_request`, **double-checks Postgres** (`members.status === 'admitted'` for `requesterId`), wraps `{ roomKeyB64, knockKeyB64 }` using ephemeral ECDH + AES-256-GCM (`wrapSessionKeysForPeer`), and broadcasts `key_resend: { targetId, envelope }`.
  4. The reconnecting browser unwraps the keys, saves them back to `sessionStorage`, and seamlessly enters the room!

---

## 5. Database, Concurrency, Triggers & RLS (`supabase/migrations/`)

Ashword's database layer consists of **5 sequential migrations** in [`supabase/migrations/`](../supabase/migrations/). Understanding every line here is gold for backend/database interviews.

### 5.1 Schema & Indexing (`20270101094925_create_rooms_and_members.sql`)

```sql
public.rooms (
  id          text primary key,          -- 64-char hex HKDF hash (NOT the 5 words)
  host_id     uuid not null references auth.users(id) on delete cascade,
  locked      boolean not null default false,
  open_door   boolean not null default false,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default (now() + interval '6 hours')
)

public.members (
  room_id            text not null references public.rooms(id) on delete cascade,
  user_id            uuid not null references auth.users(id) on delete cascade,
  status             text not null check (status in ('knocking', 'admitted')),
  public_key         text not null,      -- Knocker's ephemeral ECDH SPKI base64
  proof              text not null,      -- HMAC-SHA-256(knock_key, public_key)
  encrypted_room_key text,               -- JSON WrappedRoomKeyEnvelope once admitted
  joined_at          timestamptz not null default now(),
  primary key (room_id, user_id)
)

private.rate_limits (
  id         bigint generated always as identity primary key,
  user_id    uuid not null,
  action     text not null check (action in ('create_room', 'knock')),
  created_at timestamptz not null default now()
)
```

**Why each index exists:**
- `rooms_host_id_idx (host_id)` — accelerates RLS host checks and FK cascade deletes on `auth.users`.
- `rooms_expires_at_idx (expires_at)` — lets the 1-minute `pg_cron` job (`DELETE FROM public.rooms WHERE expires_at <= now()`) use an index range scan instead of a full table scan.
- `members_user_id_idx (user_id)` — speeds up the reload-recovery query (`WHERE user_id = ? AND status = 'admitted'`).
- `members_room_status_idx (room_id, status)` — composite index serving both `COUNT(*) WHERE room_id = ? AND status = 'admitted'` (the 10-person cap check) and fetching pending knocks.
- `rate_limits_user_action_created_idx (user_id, action, created_at desc)` — covering index for the 10-minute sliding-window rate-limit check.
- **`ON DELETE CASCADE` on `members.room_id`:** When the host burns a room (`DELETE FROM public.rooms WHERE id = ?`) or `pg_cron` purges it, Postgres atomically wipes every associated `members` row in the same transaction.

### 5.2 Least-Privilege Permissions & `private` Schema
- `revoke all on public.rooms from public, anon;`
- `revoke all on public.members from public, anon;`
- `revoke all on table private.rate_limits from public, anon, authenticated, service_role;`
- Unauthenticated (`anon`) callers get **zero** table privileges. Even signed-in anonymous users (`authenticated`) cannot read or tamper with `private.rate_limits` because only `SECURITY DEFINER` triggers/RPCs touch it.

### 5.3 Solving Infinite Recursion & Optimizing RLS Performance
Look at `private.is_admitted_member(p_room_id text)`:
```sql
create or replace function private.is_admitted_member(p_room_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.members m
    join public.rooms r on r.id = m.room_id
    where m.room_id = p_room_id
      and m.user_id = (select auth.uid())
      and m.status = 'admitted'
      and r.expires_at > now()
  );
$$;
```
**Three pro-level Postgres details in those 15 lines:**
1. **`SECURITY DEFINER` breaks RLS recursion:** The `SELECT` policy on `public.members` asks *"Is the caller an admitted member of `room_id`?"* If that query ran as `SECURITY INVOKER`, querying `public.members` inside a policy *on* `public.members` would loop infinitely (`infinite recursion detected in policy for relation "members"`). `SECURITY DEFINER` executes the check bypassing RLS cleanly.
2. **`(select auth.uid())` scalar subquery wrapper (InitPlan caching):** Calling `auth.uid()` bare in a policy can force Postgres to re-evaluate the function for every single scanned row. Wrapping it in `(select auth.uid())` lets Postgres's planner evaluate it **once per statement** as an `InitPlan`!
3. **`r.expires_at > now()` baked into membership:** The instant a room's `expires_at` passes — even **before** the 1-minute `pg_cron` job runs — `is_admitted_member()` immediately returns `false`, cutting off DB reads AND private Realtime broadcasts immediately!

### 5.4 Row-Level Security Policy Matrix (Current Effective State)

| Table | Operation | Who is Allowed | Enforcement Detail |
|---|---|---|---|
| `public.rooms` | `SELECT` | Host or admitted member | `expires_at > now()` AND (`auth.uid() = host_id` OR `is_admitted_member(id)`) |
| `public.rooms` | `INSERT` | Any `authenticated` (anon) user | `auth.uid() = host_id` AND `expires_at` between `now()` and `now() + 24h 5m` |
| `public.rooms` | `UPDATE` | **Host only** | `auth.uid() = host_id` (controls `locked`, `open_door`) |
| `public.rooms` | `DELETE` | **Host only** | `auth.uid() = host_id` (Burn!) |
| `public.members` | `SELECT` | Self OR admitted room member | `auth.uid() = user_id` OR `is_admitted_member(room_id)` |
| `public.members` | `INSERT` | Self only | `auth.uid() = user_id` AND `status in ('knocking', 'admitted')` (trigger blocks non-host `'admitted'`) |
| `public.members` | `UPDATE` | **Any admitted member** | `is_admitted_member(room_id)` AND `new.status = 'admitted'` (trigger verifies key & cap) |
| `public.members` | `DELETE` | Self OR admitted member rejecting a knock | `auth.uid() = user_id` OR (`status = 'knocking'` AND `is_admitted_member(room_id)`) |
| `realtime.messages` | `SELECT` & `INSERT` | **Admitted room members only** | `extension in ('broadcast','presence')` AND `topic like 'room:%'` AND `is_admitted_member(substring(topic from 6))` |

*(Note the migration history: migration `20270101145721` temporarily restricted `members` admission to host-only, and `20270101150137` restored any-admitted-member admissions while keeping Burn/Lock/Open-Door host-only — a deliberate product decision that makes group rooms usable even if the host steps away.)*

### 5.5 Why Triggers + `SELECT ... FOR UPDATE` + RPC Are ALL Necessary

RLS alone can check *who* is calling, but RLS cannot easily enforce stateful invariants like *"no more than 10 admitted members even under concurrent requests"* or *"cannot modify another user's public_key"*.

1. **Preventing the 10-person race condition:**
   - Inside `private.enforce_member_insert()`, `private.enforce_member_update()`, and `public.knock_room()`, Postgres runs:
     ```sql
     select * into v_room from public.rooms where id = new.room_id for update;
     ```
   - `FOR UPDATE` acquires an exclusive row-level lock on that room until transaction commit. If Member A and Member B simultaneously click "Let in" on the 10th and 11th knockers, Postgres serializes the two transactions: the first commits with count=10, the second sees count=10 and raises `room_full` (`errcode = '42501'`).
2. **Preventing privilege escalation on `members`:**
   - A rogue guest calling PostgREST directly with `INSERT INTO members (status='admitted')` passes RLS `WITH CHECK`, **but** `members_enforce_insert` immediately raises `only_host_can_self_admit` because `new.user_id <> v_room.host_id`.
   - A rogue guest injecting a fake `encrypted_room_key` on knock has it forcibly zeroed (`new.encrypted_room_key := null;`).
   - An admitted member trying to swap a knocker's `public_key` or `proof` during `UPDATE` triggers `cannot_modify_other_member_key`.
   - An admitted member trying to admit without supplying `encrypted_room_key` triggers `missing_encrypted_room_key`.
3. **Why `public.knock_room()` RPC Returns Status Strings Instead of Raising Exceptions (Subtle Postgres Mastery!):**
   - Look closely at `20270101141554_add_room_and_knock_rate_limits.sql`.
   - If a brute-force attacker guesses 20 wrong room IDs, we **must** record each failed attempt in `private.rate_limits`.
   - **Critical Postgres fact:** If a `BEFORE INSERT` trigger raises an exception (`room_not_found`), Postgres **rolls back the entire statement/transaction** — including the `INSERT INTO private.rate_limits` that ran two lines earlier! An attacker guessing nonexistent rooms would NEVER hit the rate limit!
   - **Ashword's solution:** `public.knock_room()` inserts into `private.rate_limits` FIRST, then checks `room_not_found` / `room_locked` / `room_full` and returns `'room_not_found'` cleanly **without raising an exception**, so the transaction commits and the rate-limit log persists!
   - And what if an attacker bypasses the RPC and calls `POST /rest/v1/members` directly? `enforce_member_insert()` checks `coalesce(current_setting('app.in_knock_rpc', true), '') <> '1'` — if the call did NOT come through `knock_room()` (which sets that transaction-local GUC via `set_config('app.in_knock_rpc', '1', true)`), the trigger enforces the 20-knocks/10-min rate limit itself!
   - That is a textbook-grade PostgreSQL defense-in-depth pattern.

### 5.6 Automated Expiry & Cleanup (`pg_cron`)
In `20270101133054_schedule_room_expiry.sql` and updated in `20270101141554`:
- Schedules `'purge-expired-rooms'` on cron `* * * * *` (every minute).
- Deletes `public.rooms WHERE expires_at <= now()` (cascading to `public.members`) AND deletes `private.rate_limits WHERE created_at < now() - interval '1 hour'` so the rate-limit table stays tiny forever.

---

## 6. Complete End-to-End Execution Flows (Traced in Code)

### Flow A: Cold Page Load & Session Restore
1. Browser requests `GET /`.
2. [`proxy.ts`](../proxy.ts) intercepts the request, instantiates `createServerClient`, and calls `supabase.auth.getUser()`, refreshing Supabase cookies on the `NextResponse` if an anonymous session already exists.
3. Next.js serves the pre-rendered HTML shell from [`app/layout.tsx`](../app/layout.tsx) + JS chunks for [`app/page.tsx`](../app/page.tsx).
4. React mounts `Home` and runs the `restore()` `useEffect` (lines 687–852):
   - **Branch 1 (`sessionStorage` has `ashword:session:v1`):** Verifies the anonymous user is still `status = 'admitted'` in `public.members`. If yes, imports `roomKey` and `knockKey` from base64 and calls `enterRoom()`. Note that `messages` starts empty `[]` — membership persists across reload, chat history never does.
   - **Branch 2 (`sessionStorage` empty, cookie still active):** Queries `public.members` for any admitted room for `userId`. If found, enters `screen = "reconnecting"` and initiates the ECDH `key_request` / `key_resend` peer recovery protocol.
   - **Branch 3 (fresh visitor):** Stays on `screen = "home"`, rendering `AshwordHome`.

### Flow B: Host Creates a Room (`handleCreateRoom`)
1. Host picks TTL (`1h`, `6h`, or `24h`) and clicks **New room** in [`AshwordHome.tsx`](../components/AshwordHome.tsx).
2. `ensureAnonymousUser()` checks `supabase.auth.getSession()`; if none, calls `supabase.auth.signInAnonymously()` and passes `access_token` to `supabase.realtime.setAuth()`.
3. Browser runs `generateFiveWords()` → `deriveRoomSecrets(words)` (Argon2id + HKDF) → `generateRoomKey()` (256-bit AES-GCM) → `generateEcdhKeyPair()` → `signPublicKey(knockKey, pubKey)`.
4. `INSERT INTO public.rooms (id: roomId, host_id: userId, expires_at)` — trigger checks 10-rooms/10-min rate limit and RLS validates `expires_at <= now() + 24h 5m`.
5. `INSERT INTO public.members (room_id, user_id, status: 'admitted', public_key, proof)` — if this fails for any reason, `handleCreateRoom` cleans up by deleting the room row.
6. Saves `{ roomId, isHost: true, roomKeyB64, knockKeyB64, words }` into `sessionStorage`.
7. Calls `enterRoom()`:
   - Subscribes to private Realtime broadcast channel `room:<roomId>` (`private: true, broadcast: { self: false, ack: true }`).
   - Subscribes to Postgres Changes channel `room-db:<roomId>` on `members` and `rooms`.
   - Starts a 2.5-second fallback sync interval (`syncRoomMembers`) so missed WebSocket DB events self-heal automatically.

### Flow C: Guest Knocks & Gets Admitted (`handleKnockRoom` → `approveKnockInternal`)
1. Guest fills the 5 blanks in `AshwordHome` (supports typing with autocomplete, space-to-advance, or pasting all 5 words into blank 01) and clicks **Knock**.
2. Browser derives `(roomId, knockKey)` via Argon2id + HKDF, generates an ephemeral ECDH P-256 keypair, signs `publicKeyB64` with `knockKey`, and calls `supabase.rpc("knock_room", ...)`.
3. If wrong words → RPC returns `'room_not_found'` → UI shows `"Nothing here."` and creates zero rooms.
4. If `'ok'` → Guest enters `screen = "knocking"`, subscribes to `members` changes, and polls `checkAdmission()` every 1.5s.
5. Inside the room, `syncRoomMembers()` fetches knocking rows and calls `verifyPublicKey(knockKey, row.public_key, row.proof)` on each. Unverified knocks (e.g., someone who guessed `roomId` without the words) are **silently discarded** and never even displayed!
6. New verified knocks trigger `playKnockSound()` in `AshwordRoom` (tracked via `seenKnockIdsRef` so it only chimes once per new knocker).
7. **Manual admit or `open_door` auto-admit:**
   - Either an admitted member clicks **Let in**, OR if `open_door = true && !locked && admitted < 10`, `syncRoomMembers()` auto-approves up to `10 - admitted.length` knockers.
   - `approvingIdsRef` deduplicates concurrent approval calls in the same tab.
   - `approveKnockInternal()` wraps `roomKey` via `wrapRoomKeyForPeer()` and performs a **compare-and-swap (CAS) update**:
     ```ts
     .update({ status: "admitted", encrypted_room_key: encryptedRoomKey })
     .eq("room_id", roomId)
     .eq("user_id", knock.userId)
     .eq("status", "knocking")
     ```
     Why `.eq("status", "knocking")`? If two admitted members tap **Let in** at the exact same millisecond (or auto-approve fires in two tabs), only the first `UPDATE` matches `status = 'knocking'` — preventing the second from overwriting `encrypted_room_key` while the guest is unwrapping!
8. Guest's `checkAdmission()` sees `status === 'admitted'` + `encrypted_room_key`, verifies the approver's HMAC proof, unwraps `roomKey` via ECDH, discards its ECDH private key, saves keys to `sessionStorage`, and calls `enterRoom()`.

### Flow D: Live Chat & Encrypted File Transfer
- **Text (`handleSendMessage`):** Creates `ChatPayload` with `crypto.randomUUID()`, encrypts with `roomKey`, broadcasts `event: "msg"` with `ack: true`, and appends locally only when `result === "ok"`. Receivers decrypt in the `msg` handler and deduplicate by `decrypted.id`.
- **Files (`handleSendFile`):**
  1. Checks `file.size > MAX_FILE_BYTES` (2 MB) up front — if oversized, sets `fileError` and sends zero bytes.
  2. Reads file into `Uint8Array`, computes full `SHA-256` hash, creates a local `Blob` URL for sender's own download link, encrypts & broadcasts `file_meta`.
  3. Loops `0..totalChunks-1`, slices 64 KB chunks, Base64-encodes, encrypts each chunk into a fresh AES-GCM envelope, broadcasts `file_chunk`, updates progress (`receivedChunks / totalChunks`), and sleeps the remainder of `120 ms` between chunks.
  4. Receivers assemble chunks into `incomingFilesRef.current.get(fileId)`, verify `offset === meta.size && hash === meta.sha256`, create a `Blob` URL tracked in `blobUrlsRef`, and flip status to `"ready"`.

### Flow E: 2-Second Hold-to-Burn (`startBurnHold` → `handleBurnRoom` → `wipeToBurned`)
1. **Press-and-hold UX (`AshwordRoom.tsx`):**
   - Triggered by primary mouse/touch `onPointerDown` (with `setPointerCapture` so slight finger drift doesn't break the hold) OR keyboard `Enter` / `Space` (`!e.repeat`).
   - Runs a `requestAnimationFrame` loop measuring `performance.now() - burnStartRef.current` over `2000 ms`, mutating `burnFillRef.current.style.transform = scaleX(progress)` directly on the DOM node (60/120 fps with **zero** React re-renders per frame!).
   - Releasing early (`onPointerUp`, `onPointerCancel`, `onLostPointerCapture`, `onKeyUp`, `onBlur`) calls `cancelBurnHold()`, resetting `scaleX(0)` and firing nothing.
2. **Burn execution ordering (`handleBurnRoom` in `app/page.tsx`):**
   - **Step 1:** `await supabase.from("rooms").delete().eq("id", roomId)` — Postgres verifies `auth.uid() = host_id` via RLS and deletes the room + cascades all `members`.
   - **Step 2:** `await channel.send({ type: "broadcast", event: "burn", payload: {} })` — instantly notifies all connected peers (even before Postgres Changes or the 2.5s poll fires).
   - **Why DELETE before broadcast?** An early bug broadcast `burn` *first*: fast clients tore down and navigated away before `DELETE` finished, creating race conditions in tests and edge cases if the host's tab closed mid-burn. Deleting in Postgres first guarantees the room is dead at the source of truth before anyone visually transitions.
3. **Client wipe (`wipeToBurned`):**
   - Guarded by `wipingRef` so duplicate triggers (broadcast + Postgres `DELETE` + poll) execute idempotently once.
   - **Immediately** wipes `sessionStorage` and nulls every key ref (`roomKeyRef`, `knockKeyRef`, `ecdhPrivateKeyRef`) **before** the 520 ms burn-to-ash CSS animation plays, so sensitive keys never linger during animation.
   - Respects `window.matchMedia("(prefers-reduced-motion: reduce)").matches` — skips the 520 ms delay if the user prefers reduced motion.
   - Revokes all `Blob` URLs, unsubscribes both Realtime channels, clears all React state, and renders `AshwordBurned` (*"Nothing here."*).

---

## 7. Frontend Engineering & Browser Internals

### 7.1 `AshwordHome.tsx` Autocomplete & Validation Engineering
- **Two data structures for the wordlist (`lib/ashword/wordlist.ts`):**
  - `WORDLIST: readonly string[]` (7,776 sorted strings) — used for `findPrefixMatches()` (scans and breaks after `MAX_SUGGESTIONS = 6`).
  - `WORD_SET: ReadonlySet<string>` — O(1) hash lookup for exact word validity (`WORD_SET.has(normalized)`).
- **Unknown-word flagging without blocking submission:**
  - A blank is flagged `unknown` (`aria-invalid="true"`, `"Unknown word"`) if the text isn't in `WORD_SET` AND either has zero prefix matches OR the user blurred out of the field.
  - Crucially, the **Knock** button remains enabled whenever all 5 blanks are non-empty — so a user who mistyped or a security test probing wrong words can still submit and observe `"Nothing here."`.
- **Smart multi-word paste (`handleWordChange`):**
  - `raw.trim().split(/\s+/).filter(Boolean)` detects when a user pastes all 5 words into blank 01 (e.g. `"alpha bravo charlie delta echo"`) and automatically distributes them across blanks `01..05` and moves focus!
  - Typing a trailing space on blanks `01..04` auto-advances focus to the next blank; pressing `Backspace` on an empty blank steps backward.
- **ARIA Combobox Accessibility:** Each input uses `role="combobox"`, `aria-autocomplete="list"`, `aria-expanded`, `aria-controls`, keyboard navigation (`ArrowDown`, `ArrowUp`, `Enter`, `Escape`), and `onMouseDown={(e) => e.preventDefault()}` on dropdown `<li>` items so clicking a suggestion doesn't fire `onBlur` and close the menu before selection!

### 7.2 Drag-and-Drop Flicker Prevention (`dragDepthRef` in `AshwordRoom.tsx`)
- **Classic browser quirk:** In HTML5 Drag and Drop, dragging a file over child elements inside `<main>` fires `dragenter` on the child followed by `dragleave` on the parent. A naive `onDragEnter={() => setDragging(true)}` / `onDragLeave={() => setDragging(false)}` causes violent overlay flickering.
- **The fix:** Maintain an integer counter `dragDepthRef.current`: increment on every `dragenter`, decrement on every `dragleave`, and only set `draggingFile = false` when `dragDepthRef.current === 0` (and reset to `0` on `drop`).

### 7.3 Zero-Asset Procedural Audio (`lib/ashword/sound.ts`)
- Rather than shipping MP3/WAV files (which require HTTP fetches, caching, and decoder latency), Ashword synthesizes a subtle wooden double-knock using the **Web Audio API**:
  - Reuses a single lazy `AudioContext` (`sharedAudioCtx`).
  - For each of two taps (`t + 0.01s` at `175 Hz`, `t + 0.145s` at `195 Hz`), constructs the audio graph:
    `OscillatorNode (triangle wave, pitch drop to 0.42x over 65ms)` → `BiquadFilterNode (lowpass @ 750 Hz)` → `GainNode (6ms attack to 0.22, exponential decay to 0.0001 over 85ms)` → `ctx.destination`.
  - Resumes suspended contexts (`ctx.state === "suspended"`) due to browser autoplay policies and silently catches errors in headless/locked environments.

### 7.4 GPU-Composited CSS Animations & Hover Polish (`app/globals.css`, `AshwordHome.tsx`)
- Burn animations (`ashword-text-ash`, `ashword-ember-rise`) animate `transform: translate3d(...)` and `opacity` with `will-change: transform, opacity` so the browser compositor runs them smoothly off the main thread.
- Every animation is cleanly disabled under `@media (prefers-reduced-motion: reduce)`.
- Anonymity cards use an explicit `<span className="... h-0.5 bg-primary origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-200" />` bar instead of border-color swaps, avoiding Tailwind v4 shorthand border-cascade overrides and animating purely on the GPU `transform` property.

---

## 8. Testing Strategy, Verification & Real Debugging War Stories

### 8.1 Test Architecture (`tests/`)
Playwright runs against a real production Next.js server (`pnpm start -H 127.0.0.1 -p 3000`, configured in [`playwright.config.ts`](../playwright.config.ts)) and a real hosted Supabase database across 7 test suites:

| Suite | What It Verifies |
|---|---|
| `tests/walking-skeleton.spec.ts` | Wrong words create 0 rooms & show `"Nothing here."`; two isolated browser contexts create, knock, admit, exchange messages, reload, burn; captures **every** Supabase HTTP request/response AND WebSocket frame to prove **0 plaintext, words, or keys** cross the wire and ≥3 encrypted `{iv, ct}` frames are observed. |
| `tests/rls-data-access.spec.ts` | Direct `supabase-js` API attacks (bypassing UI): outsider cannot read/update/delete rooms; non-host cannot burn/lock/self-admit; knocking/rejected user gets `CHANNEL_ERROR` on private Realtime `room:<id>`; 11th person rejected by DB; locked room blocks knocks; expired room blocks reads/channels. |
| `tests/knock-lock-group.spec.ts` | Knocking state, any-member approval, rejection, host Lock & "Let everyone in" toggles, encrypted nicknames, 10-person cap UI. |
| `tests/burn-and-expiry.spec.ts` | Early release (<2s) does nothing; full 2s hold burns everywhere; 1h/6h/24h TTL picker & live countdown; offline-host expiry wipes guests; burned words no longer open the room. |
| `tests/encrypted-files.spec.ts` | File upload & drag-and-drop, encrypted chunk transfer, byte-for-byte SHA-256 match on download, >2 MB rejection sends nothing. |
| `tests/ui-polish.spec.ts` | Wordlist prefix autocomplete, unknown-word flagging before submit, phone viewport (`390×844`) layout, full keyboard-only flow. |
| `tests/key-resend.spec.ts` | Clearing `sessionStorage` + reloading triggers ECDH `key_request` / `key_resend` from online peer and restores encrypted chat seamlessly. |

### 8.2 Real Debugging War Stories (Great Interview Material!)

1. **Binary WebSocket Frames in `supabase-js` v2.120:**
   - *Symptom:* Initial Playwright traffic capture only inspected `typeof frame.payload === "string"` and missed Broadcast frames.
   - *Root cause:* Supabase Realtime v2 sends Broadcast packets over WebSockets as **binary `Buffer` frames** (custom binary serializer) rather than UTF-8 text JSON!
   - *Fix:* Updated `attachTrafficCapture()` to decode both `string` and `Buffer.toString("utf8")` so ciphertext verification actually inspected every Broadcast frame.

2. **Burn Ordering Race Condition:**
   - *Symptom:* Broadcasting `burn` before `DELETE FROM public.rooms` occasionally closed the host's tab/session before the Postgres delete settled.
   - *Fix:* Always `await supabase.from("rooms").delete().eq("id", roomId)` **first**, then fire the best-effort `burn` broadcast. Even if the broadcast fails, Postgres Changes `DELETE` and the 2.5s sync poll guarantee every peer wipes.

3. **First-Ever Realtime Subscribe `CHANNEL_ERROR` (`MissingPartition`):**
   - *Symptom:* On a brand-new Supabase project, the very first private Realtime channel subscribe returned `CHANNEL_ERROR`.
   - *Root cause:* Supabase Realtime lazily creates daily Postgres partitions on `realtime.messages` (`MissingPartition` in `realtime_logs`) during cold start. Subsequent connections succeeded immediately without touching any code.

4. **React 19 `react-hooks/set-state-in-effect`:**
   - *Symptom:* Setting `remainingMs` synchronously inside `useEffect` in `AshwordRoom.tsx` failed ESLint.
   - *Fix:* Kept only the interval tick (`nowMs`) in state and computed `remainingMs` as pure derived data during render.

5. **Tailwind v4 Border Cascade Override on Hover:**
   - *Symptom:* Adding `border-b-2 border-transparent hover:border-b-primary` on anonymity cards rendered a gray underline instead of ember `#FF5A1F`.
   - *Fix:* Replaced with a dedicated GPU-composited bottom indicator (`bg-primary origin-left scale-x-0 group-hover:scale-x-100`), verified via headless Playwright screenshots.

6. **Supabase Anonymous Sign-In Rate Limit (`30/hr/IP`):**
   - *Lesson:* Because every Playwright test creates multiple anonymous users (`host`, `guest`, `outsider`, plus 11-user group tests), running all 7 suites back-to-back easily exceeds Supabase's default 30 anonymous sign-ins/hour/IP protection. During full test runs we temporarily raised the Dashboard auth rate limit, ran the full suite, and restored it to `30/hr` for production safety.

---

## 9. Security Limitations, Threat Model & Architectural Trade-Offs

A senior engineer never claims an app is "100% unhackable." Know the exact boundaries of Ashword's security model and every trade-off made:

| Area | Current Design | Honest Limitation / Trade-Off | How to Harden Further (v2+) |
|---|---|---|---|
| **Trust in the Web Server (Code Integrity)** | Browser downloads JS from Vercel on every visit. | If Vercel or the domain were compromised, an attacker could serve malicious JS that exfiltrates `roomKey` or the 5 words. (True of *every* browser-based E2EE app.) | Ship an installable desktop/mobile wrapper (Tauri/Electron/native) with signed updates, or browser extension verifying Subresource Integrity (SRI) bundles. |
| **Knock Auth vs. PAKE** | Fixed-salt Argon2id + HMAC-SHA-256 over ephemeral ECDH public keys. | Because the Argon2id salt is static (`"ashword-v1-argon2id-salt"`), an attacker who captures `rooms.id` (64-char hex) from a compromised DB could mount an **offline dictionary attack** against the 64.6-bit 5-word space (though 32 MiB Argon2id makes this very expensive: ~64.6 bits × 32 MiB). Also, an attacker with the DB who intercepts `proof` doesn't learn `roomKey`, because `roomKey` is independent and random. | Replace word-derived HMAC with a balanced **PAKE** (e.g. **SPAKE2+**), where the server stores no offline-guessable verifier without a unique per-room salt, and every guess requires an online interaction. |
| **Forward Secrecy & Post-Compromise Security inside the Room** | Single static 256-bit `roomKey` for the room's lifetime (`1h`–`24h`). | If a room member's device is compromised while the room is live, that `roomKey` decrypts any ciphertext captured by a passive network observer during that room's lifetime. Also, kicking a member isn't supported (only rejecting knockers or burning the room). | Implement per-message symmetric ratcheting (hash chain) or **MLS (Messaging Layer Security, RFC 9420)** for group forward secrecy and member-removal re-keying. |
| **Network Metadata Privacy** | Clients connect to Vercel & Supabase over HTTPS/WSS. | Server and ISP still observe client IP addresses, room creation/activity timestamps, member counts, and encrypted packet sizes/timing (traffic analysis). | Documented honestly in the UI (*"For best anonymity"*): pair Ashword with Tor Browser / VPN, private windows, and spare devices. |
| **Realtime Relay vs. WebRTC P2P** | Supabase Realtime private Broadcast channel. | Adds a central relay server (though it only sees ciphertext) and inherits Free-tier caps (256 KB payload, 100 msg/s, 200 concurrent sockets). | WebRTC DataChannels would remove the relay and raise file limits, at the cost of exposing peer IPs (unless routed via paid TURN servers) and complex 10-peer mesh topology. Realtime Broadcast was the right MVP trade-off! |
| **Endpoint / Human Threats** | Browser sandbox only. | Cannot stop screenshots, OS keyloggers, phone cameras, or a malicious person whom a room member voluntarily admits. | Explicitly outside cryptographic scope; mitigated socially via Lock + trust-who-you-admit. |

---

## 10. Core Concepts Checklist to Master

Use this checklist to audit your readiness before any technical interview:

- [ ] **Cryptography:** CSPRNG & rejection sampling, Shannon entropy ($\log_2(7776^5) \approx 64.62$ bits), Argon2id memory-hardness vs. SHA-256, HKDF domain separation, ECDH P-256 math intuition, MITM attack on unauthenticated Diffie-Hellman & HMAC mitigation, AES-256-GCM AEAD & why 96-bit IV reuse is fatal, SHA-256 file integrity.
- [ ] **PostgreSQL & Security:** MVCC vs. `SELECT ... FOR UPDATE` row locking, Row Level Security (`USING` vs. `WITH CHECK`), `SECURITY DEFINER` + `SET search_path = ''`, `(select auth.uid())` InitPlan optimization, why rolled-back exceptions undo trigger rate-limit inserts (and how `knock_room` RPC avoids this), composite B-tree indexes, `ON DELETE CASCADE`, `pg_cron`.
- [ ] **Networking & Realtime:** HTTP vs. WebSockets, TLS vs. E2EE, Pub/Sub Broadcast vs. Postgres Logical Replication (WAL / Postgres Changes), Base64 + AES-GCM payload expansion math, rate-limit pacing (`120 ms` × 9 recipients < 100 msg/s).
- [ ] **Next.js 16 & React 19:** Server vs. Client Components, `proxy.ts` cookie refresh, `next/font/google` self-hosting, `useRef` vs. `useState` for WebSocket closures, `react-hooks/set-state-in-effect`, `requestAnimationFrame` direct DOM mutation, `Blob` URL memory leaks (`URL.revokeObjectURL`).
- [ ] **Browser APIs & UX:** `crypto.subtle`, `sessionStorage` vs. `localStorage` vs. Cookies, WebAssembly (`hash-wasm`), Web Audio API node graph, HTML5 Drag & Drop `dragDepthRef`, ARIA combobox pattern, `prefers-reduced-motion`.

---

## 11. Comprehensive Project-Specific Viva & Interview Q&A

### Cryptography & Security

**Q1. Why didn't you derive the AES `room_key` directly from the 5 words? That would be much simpler!**
> **Answer:** Deriving `room_key` directly from the 5 words would mean **anyone who ever sees or guesses the 5 words can immediately decrypt all room traffic** — making the "Knock" door and "Lock" button purely cosmetic! In Ashword, the 5 words only derive `room_id` and `knock_key` (used to locate the room and authenticate the knock). The actual 256-bit `room_key` is generated independently via CSPRNG in the host's browser and wrapped individually via ephemeral ECDH P-256 *only* when an admitted member lets a knocker in. Even with the 5 words, a locked-out or rejected person never gets `room_key`.

**Q2. How do you stop a compromised Supabase server from performing a Man-in-the-Middle (MITM) attack during the ECDH key exchange?**
> **Answer:** When a guest knocks, they sign their ECDH public key (`public_key`) using `HMAC-SHA-256(knock_key, public_key)` and store the signature in `members.proof`. Admitted members verify that HMAC before displaying the knock or wrapping `room_key`. When the member wraps `room_key` using a fresh ephemeral ECDH keypair (`epk`), they also sign `epk` with `HMAC-SHA-256(knock_key, epk)` inside the envelope, which the guest verifies before unwrapping. Because `knock_key` is derived from the 5 words inside the browsers and never sent to Supabase, a compromised server cannot substitute its own ECDH public key without failing HMAC verification.

**Q3. Why use Argon2id (`hash-wasm`) instead of Web Crypto's built-in PBKDF2 or SHA-256?**
> **Answer:** Web Crypto doesn't expose Argon2id natively, and both SHA-256 and PBKDF2 are **compute-bound, not memory-hard** — meaning attackers with GPUs or ASICs can run massive parallel brute-force searches against the 64.6-bit 5-word keyspace. Argon2id (`32 MiB`, `iterations: 3`, `parallelism: 1`) forces every single guess to allocate and traverse 32 MiB of RAM, neutralizing GPU/ASIC parallelism while still running comfortably in a fraction of a second in browser WebAssembly.

**Q4. Why do you use rejection sampling in `generateFiveWords()` instead of `crypto.getRandomValues(buf)[0] % 7776`?**
> **Answer:** Because $2^{32} = 4{,}294{,}967{,}296$ is not a multiple of $7{,}776$ (remainder is $2{,}560$). Simple modulo maps `2,560` extra 32-bit integers onto the first `2,560` words, creating modulo bias. Rejection sampling computes `maxValid = Math.floor(0x100000000 / 7776) * 7776` and rejects values `>= maxValid`, ensuring every word has exact probability $1/7776$.

**Q5. What happens if an AES-GCM IV is reused with the same key, and how does Ashword prevent it?**
> **Answer:** Reusing a `(key, IV)` pair in AES-GCM is catastrophic: XORing two ciphertexts cancels the keystream and reveals `P1 XOR P2`, and it also enables recovering the GHASH authentication key, allowing attackers to forge arbitrary ciphertexts. Ashword generates a brand-new 12-byte (96-bit) cryptographically random IV (`crypto.getRandomValues(new Uint8Array(12))`) inside `encryptJsonPayload`, `wrapRoomKeyForPeer`, and `wrapSessionKeysForPeer` for every single encryption. With 96-bit random IVs and rooms lasting at most 24 hours (well under $2^{32}$ messages), collision probability is negligible.

**Q6. What is the purpose of HKDF domain separation (`ROOM_ID_INFO`, `KNOCK_KEY_INFO`, `WRAP_KEY_INFO`)?**
> **Answer:** A single Argon2id run produces one 32-byte seed. We need two cryptographically independent outputs: `room_id` (which *is* sent to the server) and `knock_key` (which must *remain secret*). HKDF-SHA-256 with distinct `info` context strings acts as a pseudorandom function family ensuring that revealing `room_id` leaks zero information about `knock_key`. Similarly, `WRAP_KEY_INFO` cleanly derives an AES-256-GCM wrapping key from raw ECDH shared bits (which should never be used directly as a symmetric key without extraction/expansion).

**Q7. Explain the key-resend fallback. Isn't it a security hole if `key_request` doesn't include an HMAC proof?**
> **Answer:** Great catch — let's trace why it's safe! When a member loses `sessionStorage`, they have also lost `knockKey`, so they *cannot* produce an HMAC proof. Instead, `key_request` only works if the requester is **already** `status = 'admitted'` in `public.members`:
> 1. They can only subscribe to and broadcast on private channel `room:<roomId>` if Postgres RLS (`realtime.messages`) confirms `is_admitted_member(roomId)`.
> 2. Before responding, the online peer explicitly queries `public.members` to confirm `requesterId` has `status = 'admitted'`.
> 3. The peer wraps `{ roomKeyB64, knockKeyB64 }` with fresh ephemeral ECDH to the requester's `epk`.
> **Nuance / trade-off to mention in interviews:** Because `key_request` lacks a `knockKey` HMAC, a *compromised database/Realtime server* could theoretically inject a forged `key_request` claiming to be an admitted member's `user_id` with an attacker `epk`. That is a real trade-off between UX (surviving cleared `sessionStorage`) and full active-server resistance — and an awesome honest limitation to bring up unprompted!

**Q8. Could a malicious Supabase server read chat messages if it has full access to Postgres and Realtime?**
> **Answer:** No for passive eavesdropping: Postgres only has `room_id`, `public_key`, `proof`, and `encrypted_room_key` (wrapped under ECDH keys the server doesn't have), and Realtime only sees `{ v: 1, iv, ct }` AES-256-GCM ciphertexts. However, note two active-server caveats: (1) if the web host (Vercel) serves tampered JS, all browser E2EE breaks; (2) the `key_resend` path mentioned in Q7 trusts Postgres's `admitted` membership list during recovery.

---

### PostgreSQL, RLS & Concurrency

**Q9. How do you guarantee a room can NEVER have 11 admitted members, even if two members click "Let in" at the exact same millisecond?**
> **Answer:** Two layers work together:
> 1. **Compare-and-swap on client:** `UPDATE members ... WHERE status = 'knocking'` prevents duplicate admissions of the *same* knocker.
> 2. **Pessimistic row locking in Postgres:** Both `private.enforce_member_insert()` and `private.enforce_member_update()` execute `SELECT * INTO v_room FROM public.rooms WHERE id = new.room_id FOR UPDATE` before counting admitted members. That acquires an exclusive row lock on the parent `rooms` row, serializing concurrent admissions for that room so the 10th commits and the 11th deterministically fails with `room_full` (`42501`).

**Q10. Why is `private.is_admitted_member()` declared `SECURITY DEFINER` with `SET search_path = ''`, and why does it use `(select auth.uid())`?**
> **Answer:**
> - **`SECURITY DEFINER`:** Because RLS policies *on* `public.members` call `is_admitted_member()`, which queries `public.members`. Running as `SECURITY INVOKER` would trigger infinite RLS recursion.
> - **`SET search_path = ''`:** Prevents search-path hijacking attacks where an attacker creates a shadow table/function in another schema that a `SECURITY DEFINER` function resolves accidentally. Every object inside is explicitly schema-qualified (`public.members`, `public.rooms`).
> - **`(select auth.uid())`:** Instructs Postgres's query planner to evaluate `auth.uid()` once per statement (`InitPlan`) instead of per row, drastically improving RLS scan performance.

**Q11. Why did you implement `public.knock_room()` as an RPC returning text status codes instead of just using a `BEFORE INSERT` trigger on `public.members`?**
> **Answer:** Because of **PostgreSQL transaction rollback semantics**. If a `BEFORE INSERT` trigger inserts an attempt into `private.rate_limits` and then raises an exception like `room_not_found`, Postgres rolls back the entire transaction — erasing the rate-limit record! An attacker brute-forcing nonexistent room IDs would have infinite attempts. By doing the `INSERT INTO private.rate_limits` inside `knock_room()` and returning `'room_not_found'` cleanly without throwing, the transaction commits and the attempt is permanently counted. Meanwhile, the trigger *still* enforces rate limits if someone bypasses the RPC and hits `POST /rest/v1/members` directly (using `set_config('app.in_knock_rpc', '1', true)` so RPC calls aren't double-counted).

**Q12. How do you prevent a knocking or rejected user from snooping on encrypted Broadcast traffic in Supabase Realtime?**
> **Answer:** Two settings work together:
> 1. In Supabase Dashboard, **Realtime → Allow public access** is turned **OFF**, and clients subscribe with `{ config: { private: true } }`.
> 2. We added `SELECT` and `INSERT` RLS policies on `realtime.messages` checking `realtime.topic() LIKE 'room:%'` and `private.is_admitted_member(substring(realtime.topic() from 6))`.
> Because a knocking or rejected user does not have `status = 'admitted'` (or the room expired), Realtime rejects their subscription with `CHANNEL_ERROR` — verified directly in `tests/rls-data-access.spec.ts`.

**Q13. What happens when a room expires while the host is completely offline?**
> **Answer:** Three independent mechanisms converge:
> 1. **Instant RLS cutoff:** `private.is_admitted_member()` and the `rooms` `SELECT` policy both require `expires_at > now()`. The exact millisecond the room expires, queries return zero rows and Realtime rejects channel access.
> 2. **Server cleanup (`pg_cron`):** Every minute (`* * * * *`), `private.purge_expired_rooms()` deletes expired rows from `public.rooms`, cascading to `public.members`.
> 3. **Client auto-wipe:** Every open tab runs a 1-second countdown (`AshwordRoom.tsx`) plus a 2.5-second `syncRoomMembers` poll (`app/page.tsx`). As soon as `remainingMs <= 0` or `roomRow` disappears/expires, the client runs `wipeToBurned()`, dropping keys and clearing the screen.

**Q14. Why can any admitted member tap "Let in", while only the host can Lock or Burn?**
> **Answer:** It's a deliberate usability-vs-authority split enforced at the Postgres RLS layer:
> - **Admission (`members` UPDATE/DELETE knocking rows):** Allowed for any `is_admitted_member(room_id)` so a group room keeps flowing even if the original host goes idle or steps away.
> - **Room governance (`rooms` UPDATE/DELETE):** Restricted strictly to `auth.uid() = host_id`, so a guest cannot grief the group by locking everyone out or prematurely burning the room (verified via direct API attack in `tests/rls-data-access.spec.ts`).

---

### Networking, Realtime & File Transfer

**Q15. Walk through the math behind your 2 MB file limit, 64 KB chunk size, and 120 ms pacing.**
> **Answer:** Supabase Realtime Free plan enforces a **256 KB max Broadcast payload** and **100 messages/second** total delivery rate.
> - A `64 KB` raw chunk becomes `~87.4 KB` when Base64-encoded inside `FileChunkPayload`, and `~116.6 KB` after AES-256-GCM encryption + outer Base64 encoding — safely under 256 KB.
> - Broadcast delivery fans out to `N - 1` peers. In a full 10-person room, 1 broadcast = 9 delivered messages. Pacing chunks at `>= 120 ms` (`~8.3` chunks/sec) yields `~75` delivered messages/sec — safely under the 100 msg/s limit.
> - At 2 MB (32 chunks), a max-size file finishes in ~3.8 seconds while keeping browser RAM usage modest.

**Q16. Why do you verify a SHA-256 digest on received files if AES-256-GCM is already authenticated?**
> **Answer:** AES-256-GCM authenticates each **individual chunk**, not the **complete file assembly**. Without a whole-file digest, a missing, reordered, truncated, or swapped chunk across messages (or a bug in reassembly offsets) might not be caught cleanly. Sending `sha256Hex(bytes)` inside the encrypted `file_meta` and verifying `offset === meta.size && hash === meta.sha256` guarantees end-to-end byte-for-byte integrity of the entire reconstructed file.

**Q17. Why do you run a 2.5-second `setInterval` poll (`syncRoomMembers`) when you already subscribe to `postgres_changes`?**
> **Answer:** WebSocket-based Postgres Changes can occasionally drop events during transient network blips, mobile backgrounding, or reconnects. Pairing real-time push (`postgres_changes`) with a lightweight idempotent 2.5-second reconciliation poll gives instant updates in the happy path *and* automatic self-healing if a push frame is ever missed.

---

### Frontend, React 19, Next.js 16 & Browser Mechanics

**Q18. Why does `app/page.tsx` duplicate several values in both `useState` and `useRef` (e.g., `locked` & `lockedRef`, `memberCount` & `memberCountRef`)?**
> **Answer:** `useState` triggers React re-renders so the UI updates. `useRef` provides a mutable box whose `.current` is always fresh inside **asynchronous callbacks and long-lived WebSocket listeners** (`roomChannel.on("broadcast", ...)`, `setInterval`, `approveKnockInternal`) without forcing us to tear down and re-subscribe WebSocket channels every time a single piece of state changes.

**Q19. How does the 2-second Hold-to-Burn animation stay silky smooth at 60–120 fps without lagging React?**
> **Answer:** Calling `setProgress(elapsed / 2000)` 60 times per second would re-render the entire `AshwordRoom` component tree (including all messages) on every frame. Instead, `startBurnHold()` runs a `requestAnimationFrame` loop using monotonic `performance.now()` and writes directly to `burnFillRef.current.style.transform = scaleX(progress)`. React only renders twice: once when `holdingBurn` becomes `true`, and once on release or burn trigger.

**Q20. Why do you track `Blob` URLs in `blobUrlsRef` and call `URL.revokeObjectURL()` on burn/leave?**
> **Answer:** `URL.createObjectURL(blob)` creates a strong reference in the browser's internal Blob URL store pointing to the decrypted file bytes in RAM. Even after you clear React's `messages` array, the browser **cannot garbage-collect** those file bytes until `URL.revokeObjectURL(url)` is called (or the tab closes). Explicitly revoking every URL in `clearFileMemory()` prevents both memory leaks and lingering decrypted file data in memory after a room is burned.

**Q21. Why does `AshwordRoom` use `dragDepthRef` instead of a simple boolean for drag-and-drop?**
> **Answer:** In DOM Drag and Drop, moving the cursor over any child element fires `dragenter` on the child before `dragleave` on the parent. A boolean flag flips to `false` on every child transition, causing the drop overlay to strobe. Incrementing `dragDepthRef` on `dragenter` and decrementing on `dragleave` ensures the overlay only hides when the pointer genuinely leaves `<main>` (`depth === 0`).

**Q22. What does `proxy.ts` do in Next.js 16, and why did you keep it after pruning login routes?**
> **Answer:** In Next.js 16, `proxy.ts` (renamed from `middleware.ts`, exporting `proxy()`) runs before matched requests. Even though Ashword has no `/login` page, it uses **Supabase Anonymous Auth** stored in cookies via `@supabase/ssr`. Running `await supabase.auth.getUser()` inside `proxy.ts` refreshes short-lived access tokens transparently on navigation so returning tabs maintain their anonymous identity seamlessly.

**Q23. Why `sessionStorage` instead of `localStorage` for storing `roomKeyB64` across page reloads?**
> **Answer:** `localStorage` persists on disk across browser restarts and is readable by every tab on the same origin — violating Ashword's ephemeral philosophy ("closing the tab leaves nothing behind"). `sessionStorage` is isolated strictly to that single tab's lifetime, survives an accidental F5 reload, is wiped automatically when the tab closes, and is explicitly cleared by `clearStoredSession()` on Burn or Leave.

**Q24. How did you verify in automated tests that zero plaintext leaks over the network?**
> **Answer:** In `tests/walking-skeleton.spec.ts`, Playwright hooks every `page.on("request")`, `page.on("response")`, and `page.on("websocket")` (`framesent` / `framereceived`) on both Host and Guest browsers — explicitly decoding both text and binary `Buffer` WebSocket frames (critical because `supabase-js` v2.120 uses binary Broadcast frames). After running a full create → knock → admit → chat → reload → chat → burn flow, the test asserts that:
> 1. Zero HTTP or WebSocket payloads contain any of the 5 words or any plaintext message strings.
> 2. At least 3 WebSocket frames actually contain encrypted `{ "v": 1, "iv": ..., "ct": ... }` envelopes (proving the traffic capture wasn't empty or broken!).

**Q25. If you had to scale Ashword to 10,000 concurrent rooms or 50 MB file transfers, what would break first and how would you re-architect it?**
> **Answer:**
> 1. **Supabase Realtime Free limits (200 concurrent connections, 256 KB payload, 100 msg/s):** First bottleneck. Upgrade to Pro/dedicated Realtime cluster or horizontally shard a custom WebSocket relay (e.g., Go/Rust/Elixir nodes behind sticky load balancing with Redis/NATS Pub/Sub).
> 2. **50 MB files over WebSocket Broadcast:** Sending 50 MB through a central relay to 9 peers amplifies bandwidth $9\times$ (450 MB per file!). Better approaches:
>    - **Option A (Encrypted Ephemeral Object Storage):** Encrypt the 50 MB file with AES-256-GCM (streaming chunks) in browser, upload ciphertext to S3/R2/Supabase Storage with a short presigned URL & TTL lifecycle rule, and broadcast only the encrypted pointer + SHA-256 hash over Realtime; delete objects on Burn.
>    - **Option B (WebRTC DataChannels):** Direct peer-to-peer encrypted transfer with TURN fallback for strict NATs (note: requires disclosing IP-leak trade-off unless forcing TURN relay).
> 3. **Anonymous Auth table bloat:** At 10k rooms/day, `auth.users` accumulates anonymous user rows; add a scheduled cleanup job pruning inactive anonymous `auth.users` older than 48 hours (whose `ON DELETE CASCADE` cleanly keeps everything tidy).
