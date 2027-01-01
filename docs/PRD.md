# Ashword

## Overview
- What it is: Temporary, end-to-end encrypted rooms for up to 10 people. No signup. Join by typing five words and knocking. Burn it when you're done.
- For: a student or developer building a project with a few people, who needs a private, throwaway place to talk and pass files.
- Pain, and what they do today: they use WhatsApp, Discord or Signal, which need an account and keep history unless someone manages it. Keys, files and odd conversations stay around.
- Why they'd use it over that: no identity, nothing to install, no saved history. "Say it. Burn it."

Philosophy: **some conversations shouldn't have a history.** Use Signal or WhatsApp for people you keep. Use Ashword for a moment that ends.

## User stories
- As a host, I want to get five words, so that I can write them on a friend's notebook.
- As a guest, I want to type the words and knock, so that I can join without an account.
- As a host, I want to decide who gets in, so that a leaked word list isn't enough.
- As a host, I want to burn the room, so that the conversation doesn't linger.

## User flow
Lands on page → New room → gets five words → shares them → guest types words and knocks → member lets them in → chat and send files → hold Burn → "Nothing here."

## Features

**Must have (in build order)**
1. Walking skeleton: create a room, join with the words from a second browser, exchange encrypted text live, burn.
   - Done when: two browsers can do the whole flow.
   - Done when: wrong words show "Nothing here" and create nothing.
   - Done when: network traffic and the database contain no plaintext, words or keys.
2. Knock, lock and group: members approve newcomers; up to 10 people.
   - Done when: a guest sees "Knocking…" and gets in after any member taps "Let in".
   - Done when: the host can switch on "Let everyone in" or Lock.
   - Done when: a rejected, locked-out or 11th person can't get in, including through the API.
3. Burn and expiry: holding Burn for 2 seconds ends the room for everyone; only the host can burn. The host also picks a timer at creation: 1, 6 (default) or 24 hours, shown as a countdown.
   - Done when: a room burns when its timer ends, even if the host is offline.
   - Done when: a guest can't burn the room, including through the API.
   - Done when: all screens wipe, keys are dropped and the room rows are gone.
   - Done when: releasing early does nothing.
   - Done when: the old words no longer open that room.
4. Encrypted files: drag and drop, sent live in encrypted chunks, 2 MB limit.
   - Done when: the received file matches the original.
   - Done when: an oversized file shows an error and nothing is sent.
5. UI polish: five blanks, word autocomplete, knock sound, burn animation.
   - Done when: the flow works on a phone and with keyboard only.
   - Done when: an unknown word is marked before submitting.

**Should have (v1.1)**
- Work room: a mailbox where guests drop text or files into named slots, locked so only the host's browser can open them. Works while the host is offline. Expires in 24 hours or 7 days. Delivery receipt without secret values. Downloadable recovery key.

**Could have (later)**
- Paid plan (Polar), larger files, installable or native app.

**Won't build (yet)**
Accounts or profiles, saved message history, public room list, voice or video, reactions, bots, AI features, payments.

## Encryption design (needs review before launch)
- Five words chosen with a secure random generator from a 7,776-word list.
- Argon2id turns the words into a seed; separate values are derived for the room ID and for authenticating knocks. Only the room ID goes to the server.
- Each browser makes a fresh ECDH key pair and authenticates its public key with the word-derived value.
- The host's browser creates a random room key. The member who approves a guest sends it to them through the ECDH channel.
- Text, nicknames, file names and file contents use AES-GCM with a fresh IV each time.
- Use the Web Crypto API and an established Argon2 library. No custom algorithms.

**What it doesn't protect against:** screenshots, a compromised device, someone a member lets in, or a website serving malicious code. The server can see IP addresses, timing and message sizes.

## Data
Row Level Security on for every table. "Users" are Supabase anonymous sign-ins. Messages and files are relayed over private Supabase Realtime channels and never stored.

- rooms: id (derived room ID), host_id, locked, open_door, created_at, expires_at. Read: admitted members. Write: created by host; lock and open door by host only; burn by host.
- members: room_id, user_id, status (knocking/admitted), public_key, proof, encrypted_room_key, joined_at. Read: admitted members see their room; a guest sees only their own row. Write: a guest creates their own knock; admitted members approve or reject.

Joining, the 10-person cap and Lock are enforced in the database. Rate-limit room creation and knocks. A scheduled job deletes expired rooms.

## Tech stack
Next.js, TypeScript, pnpm, Supabase Auth/Postgres/Realtime, Polar, Vercel, shadcn/Tailwind.
Don't change it unless a tool is blocking the MVP. If one is, swap only that tool.
Supabase Auth is used for anonymous sign-in only. Polar isn't integrated in the MVP.

## UI / Feel
- Colors: near-black #0E0E0E, off-white #F2EFE9, ember #FF5A1F.
- Fonts: JetBrains Mono, with a system monospace fallback.
- Reference site: none; its own style, like a note passed in class.
- Sections: Home (five blanks), Knocking, Room, Burned.
- The one thing that makes it feel good: hold to burn, and the text turns to ash.
- Logo: five short lines, the last breaking into sparks.
- Rules: one section = one component file, named after the project (`AshwordHome.tsx`, `AshwordKnock.tsx`, `AshwordRoom.tsx`, `AshwordBurned.tsx`), with export names to match.

## Testing (done by AI)
- `pnpm build` (including type check) must pass.
- For each "Done when", test it in a real browser (e.g. Playwright), including the error case.
- Report each check as pass, fail or not tested, with proof (test output or screenshot). Reading the code is not testing.
- Never delete, skip or weaken a test to make it pass.
- After saving anything, reload and confirm it's still there. For room membership, reload and confirm it persists until burn. Messages are meant to disappear on reload.
- Keep one Playwright test for the main user flow and rerun it after changes.
- Keep automated tests for data access, and rerun them after changes:
  - User A can't read or change User B's data (try the API directly, not only the UI).
  - A knocking or rejected user can't receive or send on the room channel.
- Once payments exist, also test:
  - Unpaid users can't use paid features.
  - A repeated Polar webhook doesn't cause problems.
- Use test accounts and Polar sandbox only, never real users or real money.
- Before launch, I do one run of the whole flow myself on the live URL, on my phone too.

## Open questions
The AI should ask me, not guess.
- Is "Ashword" clear to use? Only a quick search so far. Hosting on a vercel.app address for now.
- Do 2 MB files and 10 people fit the current Supabase Realtime limits? Check before building feature 4.
- Should a PAKE replace the knock authentication above? Ask a reviewer before launch.

## Decided defaults
- If the host leaves, the room stays until the host burns it or the timer ends.
- A member who reloads gets back in without knocking. The tab keeps the room key in sessionStorage; if it's gone, another member's browser resends it. Burn clears it.
- Start in a new repo. The old Bunker code is reference only.

## Success check
5 groups who aren't me each use it twice within two weeks, and at least one person creates a room without being asked.
