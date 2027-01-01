# [Project Name]

## Overview
- What it is:
- For: (one specific person, e.g. "freelance designers who invoice 5-20 clients a month")
- Pain, and what they do today:
- Why they'd use/pay over that:

## User stories (optional)
Skip if the user flow and features already cover it. 3-5 max.
- As a [user], I want to [action], so that [outcome].

## User flow
Entry → step 1 → step 2 → step 3 → result.
Example: Lands on page → signs up → creates first invoice → sends it → sees it marked "sent".

## Features

**Must have (3-5, in build order)**
1. Walking skeleton: the thinnest working version of the whole flow, end to end
   - Done when: [checkable by clicking]
2. [Feature]: one line on what it does
   - Done when: [happy path, e.g. saved invoice appears in the list]
   - Done when: [error case, e.g. empty amount shows an error and nothing is saved]
3. ...

**Should have (v1.1)**
-

**Could have (later)**
-

**Won't build (yet)**
Tempting things that are out of scope. The AI must not add these.
-

## Data
Main tables and who can access each. Row Level Security on for every table.
- [table]: [main fields]. Read: [who]. Write: [who].

## Tech stack
Next.js, TypeScript, pnpm, Supabase Auth/Postgres, Polar, Vercel, shadcn/Tailwind.
Don't change it unless a tool is blocking the MVP. If one is, swap only that tool.

## UI / Feel
- Colors:
- Fonts:
- Reference site:
- Sections:
- The one thing that makes it feel good:
- Rules: one section = one component file, named after the project (e.g. `MindgateHero.tsx`, with the export name to match).

## Testing (done by AI)
- `pnpm build` (including type check) must pass.
- For each "Done when", test it in a real browser (e.g. Playwright), including the error case.
- Report each check as pass, fail or not tested, with proof (test output or screenshot). Reading the code is not testing.
- Never delete, skip or weaken a test to make it pass.
- After saving anything, reload and confirm it's still there.
- Keep one Playwright test for the main user flow and rerun it after changes.
- Keep automated tests for payments and data access, and rerun them after changes:
  - User A can't read or change User B's data (try the API directly, not only the UI).
  - Unpaid users can't use paid features.
  - A repeated Polar webhook doesn't cause problems.
- Use test accounts and Polar sandbox only, never real users or real money.
- Before launch, I do one run of the whole flow myself on the live URL, on my phone too.

## Open questions
Things I haven't decided. The AI should ask me, not guess.
-

## Success check
How do I know the MVP worked? (e.g. "5 real people use it twice")
