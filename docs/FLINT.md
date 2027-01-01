# FLINT — repository handbook

FLINT is a Next.js starter repository for shipping a product without assembling
the basic pieces from scratch. It includes a landing-page section library, a
sample authenticated dashboard, Supabase Auth and Postgres integration, Polar
subscription billing, and Resend email routes.

This handbook explains how the pieces fit together, how to start the app, where
to make common changes, and how to trim the starter for a real project. It
describes the repository as it exists today; the code and migrations are the
source of truth if something changes.

## 1. First run

### You need

- Node.js 20 or newer
- pnpm
- Git
- Docker only if you want to run the local Supabase stack

Check your tools:

```bash
node --version
pnpm --version
git --version
```

If pnpm is unavailable and Node includes Corepack:

```bash
corepack enable
corepack prepare pnpm@latest --activate
```

### Install and start

From the repository root:

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

`pnpm install` uses [pnpm-lock.yaml](../pnpm-lock.yaml), which pins the
dependency versions. Keep that lockfile with `package.json` when copying this
starter. `pnpm dev` starts Next.js; it does not start a database or create a
Supabase project.

The app's public home page can render without third-party credentials. Features
that call Supabase, Polar, or Resend need the relevant environment variables
and provider setup.

### Pick a backend for local development

**Use a hosted Supabase project:** create a Supabase project, fill in its
credentials in `.env.local`, link the Supabase CLI to it, and apply migrations.
This is the most direct way to test hosted Auth and database behavior.

**Use local Supabase:** install and start Docker, then run:

```bash
pnpm dev:local
```

This runs [scripts/setup-local-supabase.mjs](../scripts/setup-local-supabase.mjs)
before starting Next.js. The script starts Supabase, applies pending migrations,
reads local credentials from the CLI, and updates the three Supabase variables
in `.env.local`. It preserves other values in that file.

Local service addresses:

| Address | What it is |
|---|---|
| [http://localhost:3000](http://localhost:3000) | FLINT app |
| [http://127.0.0.1:54323](http://127.0.0.1:54323) | Supabase Studio |
| [http://127.0.0.1:54324](http://127.0.0.1:54324) | Mailpit, for inspecting local Auth emails |

Stop the local stack with `pnpm db:stop`. `pnpm db:reset` resets the local
database and its data; do not use it if you need to keep that local data.

## 2. Configure environment variables

Copy [.env.example](../.env.example) to `.env.local`. `.env.local` is local
configuration and must not be committed. Add production values in your hosting
provider's secret/environment-variable settings.

### Supabase: Auth and database

Create a Supabase project and find its API settings. Set:

```text
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
```

- The URL and publishable key are used by browser/server Supabase clients.
- The service-role key bypasses Row Level Security. It is for trusted
  server-only code, such as the verified Polar webhook. Never rename it to a
  `NEXT_PUBLIC_*` variable, import it into a client component, or expose it in
  browser responses.
- `NEXT_PUBLIC_AUTH_PROVIDERS` controls which configured OAuth buttons are
  shown. Leave it empty for email/password only. For example:
  `google,github`.

Apply migrations to a hosted project:

```bash
pnpm exec supabase login
pnpm exec supabase link --project-ref <project-ref>
pnpm exec supabase db push
```

Replace `<project-ref>` with the short project reference from Supabase. Review
each migration before applying it to a database that contains important data.

### Polar: subscriptions

Billing is optional until the product needs paid plans. Create a Polar
organization, recurring product(s), and an organization access token. Set:

```text
POLAR_ACCESS_TOKEN=<access-token>
POLAR_SERVER=sandbox
POLAR_WEBHOOK_SECRET=<webhook-secret>
```

Use sandbox credentials and `POLAR_SERVER=sandbox` during development. Do not
mix sandbox and production credentials. After applying Supabase migrations,
sync products with:

```bash
pnpm polar:sync
```

Configure a Polar webhook to call
`https://<your-domain>/api/polar/webhooks`. Enable product, customer, and
subscription events. The endpoint must use the matching webhook secret.

### Resend: contact and newsletter email

The contact route needs a Resend API key and destination address. The
newsletter route also needs an audience ID:

```text
RESEND_API_KEY=<resend-api-key>
NOTIFY_EMAIL=you@example.com
CONTACT_FROM_EMAIL=you@your-verified-domain.com
RESEND_AUDIENCE_ID=<resend-audience-id>
```

Verify the sender domain in Resend before production. The example
`onboarding@resend.dev` sender is not a general production sender.

### App metadata and URL

```text
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_APP_NAME=FLINT
NEXT_PUBLIC_APP_DESCRIPTION=A practical starting point for your next SaaS.
```

The app name and description are read in
[app/layout.tsx](../app/layout.tsx). Set the public site URL to your deployed
HTTPS address in production.

## 3. Repository map

| Path | Responsibility |
|---|---|
| [app/](../app) | Next.js App Router pages, API routes, and global styles |
| [app/page.tsx](../app/page.tsx) | Landing page and its current section order |
| [app/layout.tsx](../app/layout.tsx) | Root HTML/body, fonts, metadata, smooth-scroll wrapper, toaster |
| [app/login/](../app/login) and [app/sign-up/](../app/sign-up) | Supabase email/password and optional OAuth UI |
| [app/auth/callback/](../app/auth/callback) | OAuth/email confirmation code exchange |
| [app/dashboard/](../app/dashboard) | Example authenticated dashboard UI |
| [app/billing/](../app/billing) | Subscription page |
| [app/api/](../app/api) | Server-side API endpoints |
| [components/auth/](../components/auth) | Shared login, signup, and provider UI |
| [components/billing/](../components/billing) | Billing plans/status and customer portal UI |
| [components/sections/](../components/sections) | Reusable landing-page blocks |
| [components/ui/](../components/ui) | shadcn-style UI primitives based on Radix |
| [design-library/](../design-library) | Design experiments and product-specific reference sections |
| [lib/supabase/](../lib/supabase) | Browser, server, and service-role Supabase clients |
| [supabase/migrations/](../supabase/migrations) | Database schema, policies, triggers, and webhook processing |
| [scripts/](../scripts) | Local Supabase setup and Polar product sync |
| [proxy.ts](../proxy.ts) | Supabase session refresh and protected-route redirects |
| [public/](../public) | Static images, fonts, and other public assets |
| [docs/](.) | Product brief, learning outline, and this handbook |
| [AGENTS.md](../AGENTS.md) | Detailed repository conventions for AI-assisted work |
| [skills/taste/SKILLS.md](../skills/taste/SKILLS.md) | Design taste and visual-quality guidance |

The app uses the `@/*` TypeScript alias for imports from the repository root.
For example, `@/lib/supabase/server` resolves to `lib/supabase/server.ts`.

## 4. How a request moves through FLINT

```text
Browser
  ├─ Page route ──> React Server Component / Client Component
  └─ API request ─> app/api/.../route.ts
                       ├─ Supabase server client ─> user-scoped database access
                       ├─ Polar SDK ──────────────> checkout/customer portal
                       └─ Resend SDK ─────────────> contact/newsletter email

Polar ── signed webhook ──> app/api/polar/webhooks/route.ts
                               └─ service-role client ─> atomic SQL function
```

- **Server Components** are the default for App Router pages. They can read
  server-side state and render HTML without shipping their implementation to
  the browser.
- **Client Components** start with `"use client"`. They are used where the UI
  needs React state, effects, click handlers, or browser APIs.
- **Route Handlers** (`app/api/**/route.ts`) run on the server and return
  HTTP responses. Keep provider secrets here, not in client components.
- **Supabase RLS** controls which rows an authenticated database user can read
  or change. Hiding UI is not a substitute for RLS or server-side
  authorization.

## 5. Main flows to understand

### Sign up, sign in, and protected routes

1. The login and signup pages render the forms from
   [components/auth/EmailAndPassword.tsx](../components/auth/EmailAndPassword.tsx).
2. They create a browser client using
   [lib/supabase/client.ts](../lib/supabase/client.ts) and call Supabase Auth.
3. Email confirmation and OAuth return through
   [app/auth/callback/route.ts](../app/auth/callback/route.ts). That route
   exchanges the returned code for a session and redirects to a safe local
   path.
4. [proxy.ts](../proxy.ts) refreshes the session using request cookies. It
   redirects visitors without a user to `/login` for `/dashboard` and
   `/billing`.
5. The dashboard and billing page also call `auth.getUser()` on the server.
   Keep this server-side check even if a route is in the proxy matcher.

The server client in
[lib/supabase/server.ts](../lib/supabase/server.ts) reads and writes Next.js
cookies. Server Components may not be allowed to write cookies; the client
handles this case while route/proxy refresh logic persists cookies where
appropriate.

To turn on Google or GitHub, configure the provider in Supabase, add the
provider's credentials there, set `NEXT_PUBLIC_AUTH_PROVIDERS`, and allow your
local and deployed callback URLs. A working button alone does not configure an
OAuth provider.

### Dashboard

[app/dashboard/page.tsx](../app/dashboard/page.tsx) verifies the current
Supabase user before rendering. It derives display name, email, and avatar from
the Auth user's metadata and assembles dashboard pieces from the same
`app/dashboard/` folder. Its chart/table data is sample UI data, not a
production analytics or user-owned data model.

### Billing and access

1. [components/sections/pricing-1.tsx](../components/sections/pricing-1.tsx)
   displays example plans; the actual billing screen is `/billing`.
2. [components/billing/BillingPanel.tsx](../components/billing/BillingPanel.tsx)
   requests `/api/billing/status`, then renders the active subscription or
   available products.
3. A plan selection sends its product ID to
   [app/api/billing/checkout/route.ts](../app/api/billing/checkout/route.ts).
   The route validates the input, gets the authenticated user, verifies the
   product is active in Supabase, and asks Polar for a checkout URL.
4. The user pays at Polar and returns to `/billing?success=1`. The browser
   displays a pending message and retries status while the webhook is being
   processed.
5. [app/api/polar/webhooks/route.ts](../app/api/polar/webhooks/route.ts) reads
   the raw request body, verifies the signature, then passes the event to the
   database function using the service-role client.
6. `/api/billing/status` reports access only for `active` or `trialing`
   subscriptions. Enforce access on the server for any paid feature; never
   rely only on a hidden button or client-side state.

The customer portal route is
[app/api/billing/portal/route.ts](../app/api/billing/portal/route.ts). The
Polar database schema allows at most one active/trialing subscription per
user. Offer subscription changes rather than designing around multiple
simultaneous live subscriptions unless you intentionally change the schema
and all dependent logic.

### Why the webhook SQL function matters

The initial migration creates profile and Polar tables, indexes, RLS policies,
and a trigger that creates/updates a `public.users` profile when an Auth user
is created. A later migration adds
`process_polar_webhook_event(...)`.

That function records the provider's event ID and processes the payload in one
database transaction. The event ID is unique: when Polar retries a delivery,
the function does not apply the same event twice. Keep signature validation,
the event ID check, the SQL function, and its migration aligned if changing
webhook behavior.

### Contact form and newsletter

- [app/api/contact/route.ts](../app/api/contact/route.ts) validates name,
  email, and message, applies a small in-memory per-IP limiter, and sends the
  message with Resend.
- [app/api/subscribe/route.ts](../app/api/subscribe/route.ts) checks the
  submitted email and adds it to a configured Resend Audience.

The contact limiter is per server process, so it is only a light anti-spam
measure on serverless hosting. Use a shared rate-limit store if the project
needs reliable distributed limits. API credentials are required for actual
delivery.

## 6. Database and migrations

The migrations currently create:

- `public.users`: a profile row linked to `auth.users`.
- `public.polar_customers`: mapping from a FLINT user to a Polar customer.
- `public.polar_products`: products/prices synced from Polar.
- `public.polar_subscriptions`: subscription state and period dates.
- `public.polar_webhook_events`: event IDs and webhook payloads for
  idempotency/inspection.
- Updated-at triggers, a new-user profile trigger, indexes, and RLS policies.

Migrations are ordered SQL files under [supabase/migrations/](../supabase/migrations).
Treat applied migrations as history: add a new migration to change an existing
database instead of editing an already-applied migration. Review SQL and RLS
carefully; schema and policy mistakes can expose or destroy user data.

The browser and regular server clients use the publishable key and are subject
to RLS. The admin client in
[lib/supabase/admin.ts](../lib/supabase/admin.ts) uses the service-role key and
bypasses RLS. Use it only in trusted server contexts and narrow its use to the
task that requires elevated access.

## 7. Build and modify the UI

### Page composition

The current landing page is composed in
[app/page.tsx](../app/page.tsx). It imports a header, hero, feature block,
pricing, FAQs, marquee, call-to-action, and footer. Reorder or replace sections
there. The page currently contains starter copy and should be rewritten for
your product before launch.

`app/layout.tsx` is global: it sets fonts, metadata, smooth scrolling, and the
Sonner toaster. Avoid placing page-specific content in the root layout.

### Section library

Before creating a new section, inspect
[components/sections/](../components/sections) and
[design-library/](../design-library). These contain reusable layouts and
reference work. Structural content (pricing tables, FAQs, testimonials, logo
clouds, and generic feature lists) should usually be adapted from an existing
block. Spend custom design effort on the hero or one defining product
experience.

When adapting a template for a product, rename the file and export to a
product-specific name and connect it from `app/page.tsx`. Keep a section and
its small local subcomponents/types in one `.tsx` file. Do not backport
project-specific UI into the reusable section library; only add shapes that
could plausibly serve unrelated products.

`design-library/` is excluded from TypeScript checking in
[tsconfig.json](../tsconfig.json). It is reference material, not proof that a
component is ready for production. Before importing a reference component,
check all its imports and dependencies, move/adapt it into the active app,
then run typecheck and lint.

### UI primitives and styling

- Use the Radix-based primitives in [components/ui/](../components/ui), not
  Base UI variants.
- Use `asChild` for polymorphic shadcn buttons/links; do not use Base UI's
  `render` or `nativeButton` props.
- Use the theme tokens declared in [app/globals.css](../app/globals.css):
  `bg-background`, `text-foreground`, `bg-primary`, `border-border`, and
  related tokens. This lets one theme change recolor the app.
- Tailwind CSS v4 is configured via the project CSS and PostCSS config. Put
  top-level `@keyframes` outside `@theme`.
- [app/effects.css](../app/effects.css) holds additional effect styling.
- Images served from external domains need an allowed `remotePatterns` entry
  in [next.config.ts](../next.config.ts). Prefer local assets in `public/`
  when practical.

Before importing any component, confirm its real exports. Some pulled blocks
use default exports and others named exports. Do not assume the filename tells
you the export form.

## 8. Pruning FLINT for a project

Start with a working baseline, then remove a coherent feature at a time. Do
not delete a top-level folder just because it sounds optional: first find its
imports, route dependencies, environment variables, database tables, and
documentation references.

### 8.1 Decide what stays

For each project, answer:

| Capability | Keep it when... | Likely code to review |
|---|---|---|
| Auth | People need accounts, sessions, or protected data | `app/login/`, `app/sign-up/`, `app/auth/`, `app/dashboard/`, `proxy.ts`, `components/auth/`, `lib/supabase/` |
| Database | The product stores data that must persist | `supabase/`, database calls in route/page code, `lib/supabase/` |
| Payments | Users buy subscriptions or paid access | `app/billing/`, `app/api/billing/`, `app/api/polar/`, `components/billing/`, Polar tables/migrations, `scripts/sync-polar-products.mjs` |
| Email | The product sends contact messages or newsletters | `app/api/contact/`, `app/api/subscribe/`, Resend variables and dependency |
| Marketing site | The product needs a public product/landing page | `app/page.tsx`, relevant `components/sections/` |
| Design system | Always useful for a Next.js UI in this starter | `components/ui/`, tokens/styles, Tailwind configuration |
| Deployment | Always needed to ship the product | Next.js config, environment variables, hosting setup |

The rows are starting points, not safe deletion commands. For example, Auth
uses the Supabase client and proxy, while the initial database migration also
contains billing-specific tables. Review the real dependency graph before
removing a capability.

### 8.2 Remove safely

For each capability you decide not to use:

1. Remove its UI and page routes.
2. Remove the API routes and any shared components that are now unreferenced.
3. Remove imports/calls from active pages, navigation, and server code.
4. Remove related environment variables and provider setup instructions.
5. Review database migrations. For a brand-new project with no deployed
   database, edit the initial schema before first applying it if that is
   appropriate. For an existing database, use a deliberate migration; do not
   erase migration history or drop production data as cleanup.
6. Remove a package only after the remaining source no longer imports it.
   Update `package.json` and the lockfile together with pnpm.
7. Search the repository for the feature's route names, env names, table
   names, and imports to catch dangling references.
8. Run the validation commands in section 10 and test the relevant user flow.

For an open-source CLI or standalone tool, the App Router may not be the right
entry point. Keep only the Next.js pieces the tool actually needs; if the
product is not a web app, use a clearly documented replacement architecture
rather than leaving a half-removed Next.js/Supabase app behind.

### 8.3 Record a justified stack change

Keep the default stack unless a concrete requirement makes it fail. If
replacing a foundational tool, write one paragraph in `STACK.md` with:

1. The requirement.
2. Why the current default cannot satisfy it.
3. The replacement.
4. The cost and risks of switching.

Wait until the decision still makes sense the next morning before doing a
large foundational migration.

### 8.4 Definition of done after pruning

- One real route deploys and works in the target environment.
- No deleted feature leaves broken imports, links, or API calls.
- No unnecessary credentials are required to run the kept product.
- Secrets are server-only and absent from Git.
- Typecheck, lint, build, and the product's key happy path pass.

## 9. Commands and what they do

| Command | Purpose |
|---|---|
| `pnpm install` | Install the exact dependencies from the lockfile |
| `pnpm dev` | Run Next.js locally |
| `pnpm dev:hosted` | Alias for the regular Next.js dev server |
| `pnpm dev:local` | Set up local Supabase, then run Next.js |
| `pnpm setup:local` | Start local Supabase, apply migrations, write local credentials |
| `pnpm db:stop` | Stop the local Supabase containers |
| `pnpm db:reset` | Reset local database/data and reapply migrations |
| `pnpm polar:sync` | Copy Polar products into Supabase |
| `pnpm typecheck` | Run `tsc --noEmit` |
| `pnpm lint` | Run ESLint |
| `pnpm build` | Create the production Next.js build |
| `pnpm start` | Serve a previously built app |
| `npx knip` | Report unused files, exports, and dependencies in this template repo |

`knip` will report many unused template files and dependencies by design.
Treat it as an investigation aid, not permission to bulk-delete the component
library. Fix missing-dependency errors caused by files you activate; leave
unrelated template warnings alone.

## 10. Verification and deployment

Before a production build, run:

```bash
npx knip
pnpm typecheck
pnpm lint
pnpm build
```

Lint may produce warnings in existing template/reference files; check that
there are no lint errors and that any warnings introduced by your changes are
resolved. A successful build alone does not verify OAuth, email delivery,
billing, RLS, or webhook configuration.

### Deploying to Vercel

1. Push the repository to GitHub and import it into Vercel.
2. Add the environment variables for the capabilities the project uses.
3. Set `NEXT_PUBLIC_SITE_URL` to the final HTTPS URL.
4. Apply Supabase migrations to the correct hosted project.
5. Add the deployed `/auth/callback` URL to Supabase's allowed redirect URLs
   when Auth is enabled.
6. Set the Polar webhook to the deployed `/api/polar/webhooks` URL when
   billing is enabled.
7. Deploy, then test the actual deployed route and provider callbacks.

Do not copy `.env.local` into the repository or paste service keys into
client-side code. Set secrets in Vercel's environment-variable settings and
redeploy when changing production values.

## 11. Common failures

### The app starts but login fails

Check that the Supabase URL and publishable key are correct, the hosted
migrations have been applied, and the browser is using the expected project.
For OAuth, check provider enablement and the exact callback allowlist.

### A protected page redirects back to login

Check that Supabase cookies are being set, the session is valid, and
`NEXT_PUBLIC_SUPABASE_URL` points to the same project that issued the session.
The proxy handles `/dashboard` and `/billing`, and those pages also verify the
user server-side.

### A checkout returns an error or no plans appear

Check Polar credentials/environment (`sandbox` versus `production`), that
Supabase migrations were applied, that products exist in the same Polar
environment, and that `pnpm polar:sync` completed successfully.

### Payment completed but access did not update

Check the Polar delivery log, webhook URL and secret, enabled event types, and
server logs for `/api/polar/webhooks`. The billing page may briefly show
pending status while the event is delivered. Ensure product/customer/
subscription events can be processed by the database function.

### Resend returns an error

Check the API key, destination email, audience ID (for newsletter), and sender
domain verification. Contact and newsletter are separate API routes and need
their own required settings.

### A pulled component will not compile

Check whether it is excluded in `tsconfig.json`, verify the package exists in
`package.json`, inspect the component's actual export, and confirm it uses the
Radix shadcn API expected here. Do not paper over missing types with broad
casts.

## 12. A short learning path

Work through these steps in order; each teaches one architectural layer:

1. **Render a page:** inspect `app/page.tsx`, follow its imports into
   `components/sections/`, then change the copy and order.
2. **Understand global UI:** inspect `app/layout.tsx`, `app/globals.css`, and
   `components/ui/button.tsx`. See how metadata, tokens, and primitives are
   shared.
3. **Understand a server route:** read `app/api/contact/route.ts`. Identify
   input validation, rate limiting, environment checks, provider call, and
   error responses.
4. **Understand Auth:** trace the login page to the browser client, callback,
   proxy, server client, and dashboard user check.
5. **Understand a payment:** trace the BillingPanel to checkout, Polar's
   webhook, the SQL procedure, and the status response. Explain why each
   piece runs on the server.
6. **Understand persistence:** read the initial migration and identify the
   table constraints, indexes, triggers, RLS policies, and service-role
   permissions.
7. **Understand release readiness:** run typecheck, lint, and build; then test
   one real route in the deployed environment.

Use [docs/PRD.md](PRD.md) to define what a new product should do before
building. Use [docs/LEARNING.md](LEARNING.md) as a prompt for deeper study
notes. The repository's implementation rules live in [AGENTS.md](../AGENTS.md);
the design guidance lives in [skills/taste/SKILLS.md](../skills/taste/SKILLS.md).

## 13. Before calling the project ready

- [ ] The landing page's placeholder product copy and sections were reviewed.
- [ ] Every public button/link goes somewhere intentional.
- [ ] The product's actual routes, data model, and access rules are defined.
- [ ] Secrets are only in local/hosting environment settings, not Git or
      browser bundles.
- [ ] RLS and server authorization match the data being protected.
- [ ] Auth callback URLs match the deployed domain, if Auth is used.
- [ ] Payment products, webhook events, and production credentials match, if
      billing is used.
- [ ] Email sender and delivery settings are verified, if email is used.
- [ ] `pnpm typecheck`, `pnpm lint`, and `pnpm build` complete successfully.
- [ ] At least one real route and its important user flow work after pruning
      and deployment.
