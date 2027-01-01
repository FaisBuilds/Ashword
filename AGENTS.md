# AGENTS.md (FLINT)

docs/PRD.md says **what** to build. This file says **how**. If SCOPE.md exists, it narrows the current task.

## 1. Work loop
1. Read docs/PRD.md (and SCOPE.md). Never build anything under "Won't build".
2. One feature at a time. Ask only if unclear or if section 3 applies; otherwise proceed.
3. Make the smallest change that works. No unasked refactors or cleanup.
4. Verify (section 7), report briefly, then wait.

## 2. Stack
- Next.js App Router, TypeScript, Tailwind v4, shadcn/ui, Supabase, Vercel.
- **pnpm only** (`pnpm`, `pnpm exec`, `pnpm dlx`). Never npm, npx or yarn.
- **Radix only, never Base UI.** Use `asChild`, never `render` or `nativeButton`. No `@base-ui/*` imports.
  - `<Button asChild><Link href="/">Home</Link></Button>`
  - shadcn now defaults to Base UI for new projects. Keep `components.json` on a Radix style; if you ever run init, use `pnpm dlx shadcn@latest init -b radix`.

## 3. Ask first
- `proxy.ts`
- `supabase/migrations/*.sql` (schema and RLS)
- Adding dependencies (Playwright for testing is pre-approved) or swapping a provider

## 4. Security
- Every route and server action touching user data calls `auth.getUser()` and refuses `null`.
- Service secrets are server-only env vars.

## 5. Code and UI
- One section = one `.tsx` file (its subcomponents and types included). If it really needs splitting, ask.
- Wire it into `page.tsx` or `layout.tsx`. No orphan files.
- Customizing a pulled block: always rename file and export to the project (`MindgateHero.tsx`, `MindgateHero`) and update imports.
- Before importing, check the real export: `grep -n "^export" <file>`. New files use named exports.
- Theme tokens only (`bg-primary`, `text-foreground`). Custom effects for the signature section go in `globals.css` classes.
- `@keyframes` at top level of `globals.css`, never inside `@theme`.

## 6. Design
- Structural blocks (grids, dialogs, controls): reuse or pull a block (Tailark, shadcn, Magic UI, 21st.dev). Don't hand-build.
- Custom effort goes into one signature section. Read `skills/taste/SKILLS.md` first.

## 7. Done means
- `pnpm typecheck`, `pnpm lint` and `pnpm build` pass with no errors.
- Each "Done when" and the testing rules in docs/PRD.md are checked. Report pass, fail or not tested, with proof.
- No reachable `href="#"`. Every button and link works.
- Dependencies changed? Run `pnpm exec knip` first. Install or delete for unlisted deps; leave unused-file warnings alone.

## 8. Known bugs
| Symptom | Fix |
|---|---|
| `nativeButton` / `render` / `@base-ui` errors | Convert to `asChild`, or re-add the Radix version |
| `Invalid src prop` | Add host to `images.remotePatterns` in `next.config.ts` |
| "Proxy is missing expected function export name" | `proxy.ts` must export `proxy()` (Next.js 16 renamed middleware) |
| `React.X` namespace error | `import * as React from "react"` |
| Block pull 404 / auth error | Check it's not paid-tier or a wrong namespace; else copy from the "Code" tab |
| Missing module in a file nothing imports | TypeScript still checks it: delete if dead, or add to `tsconfig.json` `exclude` |

Excluded components in `tsconfig.json` are unfinished on purpose. Fix one before using it.

After a bug that took real debugging, add a row here.

Setup, env vars, pruning or deploying? Read the relevant section of `docs/FLINT.md`.

Backport to FLINT only what an unrelated product would plausibly use.
