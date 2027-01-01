# AGENTS.md (FLINT)

docs/PRD.md says **what** to build. This file says **how**. If SCOPE.md exists, it narrows the current task.

## 1. Work loop
1. Read docs/PRD.md (and SCOPE.md). Never build anything under "Won't build".
2. One feature at a time. Ask only if unclear or if section 3 applies; otherwise proceed.
3. Before writing new UI, check `components/sections/` and `design-library/`.
4. Make the smallest change that works. No unasked refactors or cleanup.
5. Verify (section 8), report briefly, then wait.

## 2. Stack
- Next.js App Router, TypeScript, Tailwind v4, shadcn/ui, Supabase, Polar, Vercel.
- **pnpm only** (`pnpm`, `pnpm exec`, `pnpm dlx`). Never npm, npx or yarn.
- **Radix only, never Base UI.** Use `asChild`, never `render` or `nativeButton`. No `@base-ui/*` imports.
  - `<Button asChild><Link href="/login">Log in</Link></Button>`
  - shadcn now defaults to Base UI for new projects. Keep `components.json` on a Radix style; if you ever run init, use `pnpm dlx shadcn@latest init -b radix`.

## 3. Ask first
- `proxy.ts`
- `supabase/migrations/*.sql` (schema and RLS)
- `app/api/polar/webhooks/route.ts`
- Adding dependencies (Playwright for testing is pre-approved) or swapping a provider

## 4. Security and billing
- Every route and server action touching user data calls `auth.getUser()` and refuses `null`.
- Gate paid features on the server. Access only when subscription status is `active` or `trialing`.
- Flow: `/billing` → Polar checkout (tagged with Supabase user ID) → `/billing?success=1`. The webhook verifies the signature and stores the subscription with an idempotent event ID. `/api/billing/status` then returns `hasAccess: true`.
- 0 or 1 live subscription per user. Change plans with `changeCurrentSubscription`.
- One-time purchases aren't built. They need `order.paid` handling and an orders table.
- Service secrets are server-only env vars.

## 5. Routes
- Auth pages: `/login`, `/sign-up` (catch-all `[[...login]]`, `[[...sign-up]]`). Use Supabase Auth for reset and account settings.
- Protected routes are listed only in `isProtectedRoute` in `proxy.ts` (`/dashboard`, `/billing`). Logged-out users go to `/login` and return afterwards. The server checks in section 4 still apply.

## 6. Code and UI
- One section = one `.tsx` file (its subcomponents and types included). If it really needs splitting, ask.
- Wire it into `page.tsx` or `layout.tsx`. No orphan files.
- Customizing a pulled block: always rename file and export to the project (`MindgateHero.tsx`, `MindgateHero`) and update imports.
- Before importing, check the real export: `grep -n "^export" <file>`. New files use named exports.
- Theme tokens only (`bg-primary`, `text-foreground`). Custom effects for the signature section go in `globals.css` classes.
- `@keyframes` at top level of `globals.css`, never inside `@theme`.

## 7. Design
- Pricing, FAQ, footer, testimonials, grids: reuse or pull a block (Tailark, shadcn, Magic UI, 21st.dev). Don't hand-build.
- Custom effort goes into one signature section, usually the hero. Read `skills/taste/SKILLS.md` first.

## 8. Done means
- `pnpm typecheck`, `pnpm lint` and `pnpm build` pass with no errors.
- Each "Done when" and the testing rules in docs/PRD.md are checked. Report pass, fail or not tested, with proof.
- No reachable `href="#"`. Every button and link works.
- Dependencies changed? Run `pnpm exec knip` first. Install or delete for unlisted deps; leave unused-file warnings alone.

## 9. Known bugs
| Symptom | Fix |
|---|---|
| `nativeButton` / `render` / `@base-ui` errors | Convert to `asChild`, or re-add the Radix version |
| `Invalid src prop` | Add host to `images.remotePatterns` in `next.config.ts` |
| "Proxy is missing expected function export name" | `proxy.ts` must export `proxy()` (Next.js 16 renamed middleware) |
| `React.X` namespace error | `import * as React from "react"` |
| Checkout ends in 404 | `successUrl` must be an existing page (`/billing?success=1`, see `BillingPanel.tsx`) |
| Logged-out users reach protected pages | Refresh session and redirect in `proxy.ts`; call `auth.getUser()` on the server |
| Polar webhook rejected | `validateEvent(rawBody, headers, POLAR_WEBHOOK_SECRET)` with the raw body |
| Block pull 404 / auth error | Check it's not paid-tier or a wrong namespace; else copy from the "Code" tab |
| Missing module in a file nothing imports | TypeScript still checks it: delete if dead, or add to `tsconfig.json` `exclude` |

Excluded components in `tsconfig.json` are unfinished on purpose. Fix one before using it.

After a bug that took real debugging, add a row here.

Setup, env vars, billing flow, pruning or deploying? Read the relevant section of `docs/FLINT.md`.

Backport to FLINT only what an unrelated product would plausibly use.
