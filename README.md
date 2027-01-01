# FLINT

Base Next.js + Supabase starter repository.

**Stack:** Next.js 16 · React 19 · Tailwind v4 · shadcn/ui (Radix) · Supabase Auth +
Postgres + Realtime · Vercel (hosting)

## Start building

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Add your Supabase project URL, publishable key, and service role key to
`.env.local` (from your Supabase project's API settings). `pnpm dev` starts
Next.js against that project.

Open the app at `http://localhost:3000`. To use a local Supabase stack instead,
run `pnpm dev:local` (Docker is required). Supabase Studio is at
`http://127.0.0.1:54323`.

To stop local Supabase, run `pnpm db:stop`. To reset its local database and user
data, run `pnpm db:reset`.

## What's in the box

| Path | What it is |
|---|---|
| `components/ui/` | shadcn/ui primitives (Radix) |
| `supabase/migrations/` | Postgres schema and Row Level Security |
| `supabase/config.jsonc` | Local Supabase Auth and Postgres configuration |
| `lib/supabase/` | Browser and server Supabase clients |
| `scripts/` | Local Supabase bootstrap |
| `proxy.ts` | Supabase session cookie refresh |

## Scripts

| Command | Does |
|---|---|
| `pnpm dev` | Start Next.js using Supabase credentials from `.env.local` |
| `pnpm dev:local` | Bootstrap local Supabase and start Next.js (Docker required) |
| `pnpm dev:hosted` | Alias for `pnpm dev` |
| `pnpm setup:local` | Start Supabase and refresh local credentials |
| `pnpm db:stop` / `pnpm db:reset` | Stop or reset the local Supabase stack |
| `pnpm typecheck` | `tsc --noEmit` (run before building) |
| `pnpm build` | Production build |
| `pnpm lint` | ESLint |

## Deploying

The app uses your Supabase project for local development. See
[docs/FLINT.md](./docs/FLINT.md).

## Working with AI agents

Read `AGENTS.md` for repo conventions and use [docs/PRD.md](./docs/PRD.md) to
define the product before generating code.
