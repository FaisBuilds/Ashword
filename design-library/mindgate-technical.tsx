// Place at: components/sections/mindgate-technical.tsx
// Import in app/page.tsx as: import { MindgateTechnical } from "@/components/sections/mindgate-technical"
// Render after <MindgateFeatures />. Covers SCOPE.md sections 6 (Technical details)
// AND 7 (Known limitations box) — merged into one section per request.
// id="technical" — not currently in the header nav (scope only lists
// Why / How it works / Install / Features / FAQ there); add a nav link if wanted.

import type { CSSProperties } from 'react'
import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google'

const plexMono = IBM_Plex_Mono({
    subsets: ['latin'],
    weight: ['400', '500', '600'],
    variable: '--font-mg-mono',
})

const plexSans = IBM_Plex_Sans({
    subsets: ['latin'],
    weight: ['400', '500', '600'],
    variable: '--font-mg-sans',
})

const ARCHITECTURE = [
    {
        role: 'Extension \u2014 sensor',
        points: [
            'Runs inside the browser',
            'Matches domains, keywords, paths, subreddits',
            'Scans page text on load and on in-page (SPA) navigation',
            'The only component that knows what\u2019s blocked',
        ],
    },
    {
        role: 'Daemon \u2014 enforcer',
        points: [
            'Runs outside the browser, as a background process',
            'Holds the lock and its timer',
            'Refuses its own shutdown command while a lock is active',
            'Doesn\u2019t trust the browser to still be there',
        ],
    },
]

type Status = 'Verified' | 'Expected' | 'Not supported'

const PLATFORMS: { name: string; status: Status; note: string }[] = [
    {
        name: 'Linux (x86_64)',
        status: 'Verified',
        note: 'Linux Mint (Debian-based) + XFCE, hands-on tested.',
    },
    {
        name: 'Other systemd distros (Arch, etc.)',
        status: 'Expected',
        note: 'Daemon and watchdog only depend on systemctl, not a specific distro \u2014 untested.',
    },
    {
        name: 'Google Chrome',
        status: 'Verified',
        note: 'Tested directly.',
    },
    {
        name: 'Brave, Edge, Vivaldi, Opera',
        status: 'Expected',
        note: 'Share the same extension APIs, but each needs its own native-messaging host registration and its own copy of the extension loaded.',
    },
    {
        name: 'Firefox and other non-Chromium browsers',
        status: 'Not supported',
        note: 'WebExtension and MV3 support differs enough to be separate work, not a port.',
    },
]

const STATUS_STYLES: Record<Status, string> = {
    Verified: 'text-[var(--mg-primary)] border-[var(--mg-primary)]/50',
    Expected: 'text-[var(--mg-muted-foreground)] border-[var(--mg-muted-foreground)]/40',
    'Not supported': 'text-[var(--mg-accent)] border-[var(--mg-accent)]/50',
}

const GUARANTEES = [
    'Once locked, the block list can\u2019t be edited or cleared before the lock ends.',
    'While locked, the daemon refuses its own stop/shutdown command.',
    'Closing the browser, or disabling/removing the extension, does not end a lock.',
    'If the browser or extension goes away mid-lock, the daemon closes running browser processes rather than let protection lapse.',
    'When the timer ends, the block clears automatically \u2014 no action required.',
]

const LIMITATIONS = [
    'Incognito windows aren\u2019t protected unless you manually enable \u201cAllow in Incognito\u201d \u2014 Chrome won\u2019t let an extension grant itself that access.',
    'Other browser profiles aren\u2019t protected unless the extension is separately loaded into each one you want covered.',
    'A different OS user account, or booting different media entirely, isn\u2019t defended against.',
    'Uninstalling and reinstalling everything while unlocked is always possible, by design.',
]

export function MindgateTechnical() {
    return (
        <section
            id="technical"
            className={`${plexMono.variable} ${plexSans.variable} bg-[var(--mg-background)] font-[family-name:var(--font-mg-sans)]`}
            style={
                {
                    '--mg-background': 'oklch(0.13 0.01 30)',
                    '--mg-foreground': 'oklch(0.96 0.01 60)',
                    '--mg-primary': 'oklch(0.68 0.19 40)',
                    '--mg-accent': 'oklch(0.55 0.22 25)',
                    '--mg-muted': 'oklch(0.22 0.02 30)',
                    '--mg-muted-foreground': 'oklch(0.65 0.02 40)',
                } as CSSProperties
            }
        >
            <div className="mx-auto max-w-5xl px-6 py-24 md:py-32">
                <div className="max-w-xl">
                    <h2 className="font-[family-name:var(--font-mg-mono)] text-3xl font-medium leading-tight tracking-tight text-[var(--mg-foreground)] sm:text-4xl">
                        Technical details
                    </h2>
                    <p className="mt-4 text-base leading-relaxed text-[var(--mg-muted-foreground)] sm:text-lg">
                        What each piece actually does, and where it&rsquo;s actually
                        been tested.
                    </p>
                </div>

                {/* Architecture split */}
                <div className="mt-14 grid gap-4 sm:grid-cols-2">
                    {ARCHITECTURE.map((part) => (
                        <div
                            key={part.role}
                            className="rounded-lg border border-[var(--mg-muted)] p-6"
                        >
                            <h3 className="font-[family-name:var(--font-mg-mono)] text-base font-medium text-[var(--mg-foreground)]">
                                {part.role}
                            </h3>
                            <ul className="mt-3 space-y-1.5">
                                {part.points.map((point) => (
                                    <li
                                        key={point}
                                        className="font-[family-name:var(--font-mg-mono)] text-[13px] leading-relaxed text-[var(--mg-muted-foreground)]"
                                    >
                                        <span className="text-[var(--mg-primary)]">-&gt; </span>
                                        {point}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>

                {/* Platform support */}
                <div className="mt-14">
                    <h3 className="font-[family-name:var(--font-mg-mono)] text-lg font-medium text-[var(--mg-foreground)]">
                        Platform support
                    </h3>
                    <div className="mt-4 divide-y divide-[var(--mg-muted)] rounded-lg border border-[var(--mg-muted)]">
                        {PLATFORMS.map((platform) => (
                            <div
                                key={platform.name}
                                className="flex flex-col gap-2 p-5 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
                            >
                                <div className="sm:max-w-xs">
                                    <div className="font-[family-name:var(--font-mg-mono)] text-sm text-[var(--mg-foreground)]">
                                        {platform.name}
                                    </div>
                                    <p className="mt-1 text-sm leading-relaxed text-[var(--mg-muted-foreground)]">
                                        {platform.note}
                                    </p>
                                </div>
                                <span
                                    className={`inline-flex h-fit shrink-0 items-center rounded border px-2.5 py-1 font-[family-name:var(--font-mg-mono)] text-xs ${STATUS_STYLES[platform.status]}`}
                                >
                                    {platform.status}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Shutdown-resistance guarantees */}
                <div className="mt-14 overflow-hidden rounded-lg border border-[var(--mg-muted)]">
                    <div className="flex items-center gap-2 border-b border-[var(--mg-muted)] px-4 py-2.5">
                        <span className="size-2.5 rounded-full bg-[var(--mg-accent)]" />
                        <span className="size-2.5 rounded-full bg-[var(--mg-primary)]" />
                        <span className="size-2.5 rounded-full bg-[var(--mg-muted)]" />
                        <span className="ml-2 font-[family-name:var(--font-mg-mono)] text-xs text-[var(--mg-muted-foreground)]">
                            lock guarantees
                        </span>
                    </div>
                    <div className="space-y-2 px-5 py-5">
                        {GUARANTEES.map((line) => (
                            <div
                                key={line}
                                className="font-[family-name:var(--font-mg-mono)] text-[13px] leading-relaxed text-[var(--mg-foreground)] sm:text-sm"
                            >
                                <span className="text-[var(--mg-primary)]">{'\u2713 '}</span>
                                {line}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Known limitations */}
                <div className="mt-14 rounded-lg border-l-2 border-[var(--mg-accent)] bg-[var(--mg-muted)]/40 p-6">
                    <h3 className="font-[family-name:var(--font-mg-mono)] text-lg font-medium text-[var(--mg-foreground)]">
                        Known limitations
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--mg-muted-foreground)]">
                        By design, not bugs — conscious scope boundaries, not gaps
                        waiting to be silently fixed.
                    </p>
                    <ul className="mt-4 space-y-2">
                        {LIMITATIONS.map((item) => (
                            <li
                                key={item}
                                className="font-[family-name:var(--font-mg-mono)] text-[13px] leading-relaxed text-[var(--mg-muted-foreground)] sm:text-sm"
                            >
                                <span className="text-[var(--mg-accent)]">! </span>
                                {item}
                            </li>
                        ))}
                    </ul>
                    <p className="mt-4 text-sm italic leading-relaxed text-[var(--mg-muted-foreground)]">
                        MVP1 protects against accidental or impulsive bypass — not
                        a determined effort to route around the whole OS.
                    </p>
                </div>
            </div>
        </section>
    )
}