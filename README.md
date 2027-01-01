# FLINT

My base repo for starting SaaS projects fast: a full landing-page block library
plus a working auth → database → payments backbone.

**Stack:** Next.js 16 · React 19 · Tailwind v4 · shadcn/ui (Radix) · Supabase Auth +
Postgres · Polar (payments) · Resend (email) · Vercel (hosting)

## Start building

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Add your Supabase project URL, publishable key, and service role key to
`.env.local` (from your Supabase project's API settings). `pnpm dev` starts
Next.js against that project. Polar and Resend credentials are only needed when
you use those integrations.

Open the app at `http://localhost:3000`. To use a local Supabase stack instead,
run `pnpm dev:local`; Docker is required and signup emails are captured in
Mailpit at `http://127.0.0.1:54324`. Supabase Studio is at
`http://127.0.0.1:54323`.

To stop local Supabase, run `pnpm db:stop`. To reset its local database and user
data, run `pnpm db:reset`.

## What's in the box

| Path | What it is |
|---|---|
| `components/sections/`, `design-library/` | Landing-page blocks (hero, pricing, FAQ, …) |
| `components/ui/` | shadcn/ui primitives (Radix) |
| `app/login`, `app/sign-up` | Supabase Auth sign-in / sign-up |
| `app/dashboard` | Protected dashboard shell |
| `app/billing` | Plans, checkout, and subscription management |
| `app/api/contact`, `app/api/subscribe` | Resend email routes |
| `supabase/migrations/` | Postgres schema, Row Level Security, and atomic webhook processing |
| `supabase/config.jsonc` | Local Supabase Auth and Postgres configuration |
| `lib/supabase/` | Browser, server, and service-role Supabase clients |
| `scripts/` | Local Supabase bootstrap and Polar catalog sync |
| `proxy.ts` | Supabase session-based route protection |
| `app/api/polar/webhooks/` | Signature-verified, idempotent Polar webhook |

## Scripts

| Command | Does |
|---|---|
| `pnpm dev` | Start Next.js using Supabase credentials from `.env.local` |
| `pnpm dev:local` | Bootstrap local Supabase and start Next.js (Docker required) |
| `pnpm dev:hosted` | Alias for `pnpm dev` |
| `pnpm setup:local` | Start Supabase and refresh local credentials |
| `pnpm db:stop` / `pnpm db:reset` | Stop or reset the local Supabase stack |
| `pnpm polar:sync` | Sync Polar products after configuring Polar credentials |
| `pnpm typecheck` | `tsc --noEmit` (run before building) |
| `pnpm build` | Production build |
| `pnpm lint` | ESLint |

## Deploying

The app uses your Supabase project for local development. Configure OAuth,
Polar, and Resend only when your product needs those integrations. See
[docs/FLINT.md](./docs/FLINT.md).

## Working with AI agents

Read `AGENTS.md` for repo conventions and use [docs/PRD.md](./docs/PRD.md) to
define the product before generating code.
