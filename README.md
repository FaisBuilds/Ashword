<div align="center">

<a href="https://ashword.vercel.app">
  <img src="./public/ashword-logo.svg" alt="Ashword logo" width="84" height="84" />
</a>

<h1>ASHWORD</h1>

<p><strong>Say it. Burn it.</strong><br />Temporary, end-to-end encrypted browser rooms for up to 10 people.<br />No accounts. No message history. Five words to knock — one hold to burn.</p>

<p>
  <a href="https://ashword.vercel.app">
    <img src="https://img.shields.io/badge/LIVE_APP-ashword.vercel.app-FF5A1F?style=for-the-badge&labelColor=0E0E0E" alt="Live App" />
  </a>
  <a href="#cryptography--security">
    <img src="https://img.shields.io/badge/E2EE-AES--256--GCM-1C1C1C?style=for-the-badge&labelColor=0E0E0E" alt="AES-256-GCM E2EE" />
  </a>
  <a href="#tech-stack">
    <img src="https://img.shields.io/badge/Next.js-16-1C1C1C?style=for-the-badge&logo=next.js&logoColor=F2EFE9&labelColor=0E0E0E" alt="Next.js 16" />
  </a>
  <a href="#tech-stack">
    <img src="https://img.shields.io/badge/Supabase-Realtime_+_RLS-1C1C1C?style=for-the-badge&logo=supabase&logoColor=3FCF8E&labelColor=0E0E0E" alt="Supabase Realtime + RLS" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-1C1C1C?style=for-the-badge&labelColor=0E0E0E" alt="MIT License" />
  </a>
</p>

<p>
  <a href="https://ashword.vercel.app"><strong>Launch Ashword ↗</strong></a>
  &nbsp;·&nbsp;
  <a href="#how-it-works">How It Works</a>
  &nbsp;·&nbsp;
  <a href="#cryptography--security">Security Model</a>
  &nbsp;·&nbsp;
  <a href="#run-locally">Self-Host</a>
</p>

</div>

---

## Why Ashword

Most encrypted messengers still leave accounts, contact graphs, and persistent threads behind. **Ashword** is built for conversations that should exist only while everyone is in the room — and disappear the moment you finish.

- **Zero accounts, zero onboarding** — open the page, generate 5 random words from the 7,776-word EFF wordlist, and start talking.
- **Knock-to-enter admission** — even with the 5 words, newcomers wait at the door until an admitted member lets them in (or the host enables auto-admit).
- **Nothing stored on the server** — messages and files exist only in active browser memory and pass over encrypted Realtime broadcasts.
- **Burn to ash** — the host can hold **Burn** for 2 seconds to delete the room and wipe every connected tab immediately, or let the room auto-expire (`1h`, `6h`, or `24h`).

---

## Features

| Capability | Details |
|---|---|
| **5-Word Room Entry** | Cryptographically uniform selection (`crypto.getRandomValues` with rejection sampling) from the 7,776-word EFF diceware list (~64.6 bits of entropy), with prefix autocomplete and unknown-word feedback. |
| **Knock, Lock & Roles** | Up to **10 people** per room. Any admitted member can **Let in** or **Reject** knockers; only the **Host** can **Lock** the room, toggle **Let everyone in**, or **Burn**. |
| **Live Encrypted Chat** | End-to-end encrypted messages and optional nicknames over private Supabase Realtime channels (`AES-256-GCM`). Late joiners see nothing sent before they arrived. |
| **Encrypted File Sharing** | Drag-and-drop or pick files up to **2 MB**. Files are split into **64 KB** chunks, encrypted individually with `AES-256-GCM`, paced over Realtime, and verified with `SHA-256` on reassembly. |
| **Hold-to-Burn & Auto-Expiry** | 2-second press-and-hold (pointer or keyboard) deletes the room in Postgres first, broadcasts a burn signal, and dissolves every tab to ash. Server-side `pg_cron` purges expired rooms every minute. |
| **Abuse Protection** | Database-enforced rate limits via Postgres triggers & RPCs (**10 rooms / 10 min**, **20 knocks / 10 min**) plus RLS-protected private channels. |

---

## How It Works

1. **Create a room** — click **New room** (choose `1h`, `6h`, or `24h`). Your browser generates 5 words and a random 256-bit `room_key`.
2. **Share the 5 words out of band** — speak them in person, call, or send through another channel.
3. **Knock & admit** — friends type the 5 words and knock. Any admitted member taps **Let in**, which wraps the `room_key` specifically for that person's ephemeral ECDH public key.
4. **Lock or burn** — toggle **Lock** once everyone is inside so nobody else can knock. Hold **Burn** for 2 seconds when finished to wipe the room everywhere.

---

## Cryptography & Security

```mermaid
flowchart LR
  W["5 EFF Words<br/>(browser only)"] -->|Argon2id 32 MiB · t=3 · p=1| S["32-byte Seed"]
  S -->|HKDF-SHA-256| ID["room_id (64-char hex)<br/>sent to server"]
  S -->|HKDF-SHA-256| KK["knock_key (HMAC-SHA-256)<br/>never sent to server"]
  H["Host Browser"] -->|CSPRNG 256-bit| RK["room_key (AES-256-GCM)<br/>memory + sessionStorage"]
  K["Knocker Browser"] -->|ECDH P-256 + HMAC proof| AD["Admitted Member"]
  AD -->|ECDH + HKDF Wrap| RK2["Wrapped room_key"]
  RK2 --> K
  RK & RK2 -->|AES-256-GCM 96-bit IV| RT["Private Realtime Broadcast<br/>(ciphertext only)"]
```

### Primitives

| Layer | Implementation |
|---|---|
| **Key derivation** | `Argon2id` (`hash-wasm`: 32 MiB memory, 3 iterations, parallelism 1) → `HKDF-SHA-256` domain-separated into `room_id` and `knock_key` |
| **Knock authentication** | Knocker generates an ephemeral `ECDH P-256` keypair and signs its SPKI public key with `HMAC-SHA-256(knock_key)` |
| **Key exchange** | Admitting member verifies the HMAC proof, derives a shared secret via `ECDH P-256` + `HKDF-SHA-256`, and wraps the 256-bit `room_key` with `AES-256-GCM` |
| **Message & file encryption** | `AES-256-GCM` with fresh 96-bit random IV per envelope; files include full-payload `SHA-256` integrity verification |
| **Key-resend fallback** | If a member reloads after clearing `sessionStorage`, their browser requests a fresh ECDH-wrapped `room_key` from any online peer |
| **Channel isolation** | Private Supabase Realtime channels gated by `realtime.messages` RLS so only admitted room members can subscribe or broadcast |

### Threat Model — Honest Boundaries

| Never Leaves Your Browser | Visible to Server / Network |
|---|---|
| The 5 room words | Derived `room_id` hash & room expiry timestamp |
| `knock_key` and `room_key` | Anonymous Supabase session UUIDs & member status (`knocking` / `admitted`) |
| Message text, nicknames, filenames, and file bytes | Standard connection metadata (IP address, timestamps, encrypted packet sizes) |

> [!TIP]
> For stronger metadata privacy, combine Ashword with a trusted VPN or Tor Browser, a private window, and a spare device on a non-home network.

---

## Tech Stack

| Layer | Choice |
|---|---|
| **Framework** | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| **Styling & UI** | Tailwind CSS v4, shadcn/ui (Radix primitives), Lucide icons, JetBrains Mono |
| **Crypto** | Web Crypto API (`SubtleCrypto`) + `hash-wasm` (Argon2id) |
| **Backend** | Supabase (Anonymous Auth, Postgres + RLS, Private Realtime Broadcast, `pg_cron`) |
| **Testing** | Playwright (E2E browser flows, WebSocket ciphertext inspection, Postgres RLS isolation) |
| **Hosting** | Vercel — live at [ashword.vercel.app](https://ashword.vercel.app) |

---

## Project Structure

```text
├── app/
│   ├── page.tsx                  # Room lifecycle state machine (home → knock → room → burned)
│   ├── layout.tsx                # Metadata, viewport, JetBrains Mono, icons
│   └── globals.css               # Obsidian/cream/ember theme tokens & burn-to-ash animations
├── components/
│   ├── AshwordHome.tsx           # Landing page, New room, 5-word Knock form, anonymity guide
│   ├── AshwordKnock.tsx          # Waiting-at-the-door screen & rejection feedback
│   ├── AshwordRoom.tsx           # Live E2EE room, member roster, file drops, hold-to-burn
│   └── AshwordBurned.tsx         # Ash-dissolve state after burn or expiry
├── lib/
│   ├── ashword/
│   │   ├── crypto.ts             # Argon2id, HKDF, ECDH P-256, AES-256-GCM, chunked files
│   │   ├── wordlist.ts           # Bundled 7,776-word EFF large wordlist
│   │   └── sound.ts              # Web Audio API double-knock chime
│   └── supabase/                 # Browser & server Supabase clients
├── supabase/migrations/          # Schema, RLS policies, private Realtime RLS, pg_cron, rate limits
├── tests/                        # Playwright E2E + RLS + ciphertext verification suites
└── proxy.ts                      # Supabase session cookie refresh
```

---

## Run Locally

### Prerequisites

- **Node.js 20+** and **pnpm** (`pnpm` only)
- A **Supabase** project (hosted or local via Docker)

### 1. Install & configure environment

```bash
git clone https://github.com/FaisBuilds/Ashword.git
cd Ashword
pnpm install
cp .env.example .env.local
```

Fill in `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
# Optional — only needed when running RLS verification tests locally (never expose to browser)
SUPABASE_SERVICE_ROLE_KEY=

NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_APP_NAME=Ashword
NEXT_PUBLIC_APP_DESCRIPTION=Say it. Burn it. Temporary end-to-end encrypted rooms.
```

### 2. Configure Supabase

Apply all migrations in `supabase/migrations/`, then verify two Supabase Dashboard settings:

1. **Authentication → Providers → Anonymous Sign-Ins**: **ON**
2. **Realtime → Settings → Allow public access**: **OFF** *(enforces `realtime.messages` RLS on private channels)*

### 3. Start the dev server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Start Next.js dev server (Turbopack) using `.env.local` |
| `pnpm dev:local` | Start local Supabase (Docker) and Next.js |
| `pnpm typecheck` | Run TypeScript check (`tsc --noEmit`) |
| `pnpm lint` | Run ESLint |
| `pnpm build` | Build production bundle |
| `pnpm exec playwright test` | Run E2E, ciphertext, file-transfer, burn, and RLS test suites |

---

## License

Released under the [MIT License](./LICENSE).

<div align="center">
  <sub>Built by <a href="https://github.com/FaisBuilds">FaisBuilds</a> · <a href="https://ashword.vercel.app">ashword.vercel.app</a></sub>
</div>
