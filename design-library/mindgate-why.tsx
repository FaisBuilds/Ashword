// Place at: components/sections/mindgate-why.tsx
// Import in app/page.tsx as: import { MindgateWhy } from "@/components/sections/mindgate-why"
// Render it directly under <MindgateHero />. Merged: the gap/positioning content
// AND the demo video now live in this one section — id="why" is what the header's
// "Why MindGate" nav link scrolls to. Delete mindgate-demo.tsx if it exists as a
// separate file; this replaces it.
//
// Expects the clip at /public/mindgate-demo.mp4 (convert any .gif to .mp4 first —
// ffmpeg -i demo.gif -movflags faststart -pix_fmt yuv420p demo.mp4).
// Optional poster frame at /public/mindgate-demo-poster.jpg, shown before the video loads.

import Link from 'next/link'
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

const GAP = [
    {
        label: 'Outdated open source',
        lines: [
            '-> free, but effectively abandoned',
            '-> no updates, easy to work around',
            '-> some don\u2019t even survive a browser restart',
        ],
    },
    {
        label: 'Paid apps',
        lines: [
            '-> actively maintained',
            '-> paywalled, subscription to stay protected',
            '-> still just a toggle you can flip off in three clicks',
        ],
    },
    {
        label: 'Maintained, but bypassable',
        lines: [
            '-> gets updates, has a decent UI',
            '-> the block lives inside the browser process',
            '-> quit the app, and the block quits with it',
        ],
    },
]

export function MindgateWhy() {
    return (
        <section
            id="why"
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
                {/* ---- Why MindGate ---- */}
                <h2 className="max-w-xl font-[family-name:var(--font-mg-mono)] text-3xl font-medium leading-tight tracking-tight text-[var(--mg-foreground)] sm:text-4xl">
                    Every blocker I tried had the same crack in it.
                </h2>

                <p className="mt-6 max-w-2xl text-base leading-relaxed text-[var(--mg-muted-foreground)] sm:text-lg">
                    I&rsquo;d install one, feel safe for a week, then find the exit: quit
                    the app, pull the extension, reboot, wait out a grace period. Every
                    blocker I tried assumed my willpower could be trusted right when
                    things got hard &mdash; which is exactly the moment it can&rsquo;t
                    be. So I stopped looking for a better toggle and built something
                    that doesn&rsquo;t give me one.
                </p>

                <div className="mt-16 grid gap-4 sm:grid-cols-3">
                    {GAP.map((column) => (
                        <div
                            key={column.label}
                            className="rounded-lg border border-[var(--mg-muted)] p-5"
                        >
                            <div className="font-[family-name:var(--font-mg-mono)] text-sm font-medium text-[var(--mg-foreground)]">
                                {column.label}
                            </div>
                            <div className="mt-3 space-y-1.5 font-[family-name:var(--font-mg-mono)] text-[13px] leading-relaxed text-[var(--mg-muted-foreground)]">
                                {column.lines.map((line) => (
                                    <div key={line}>{line}</div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>

                <div className="mt-6 rounded-lg border-l-2 border-[var(--mg-primary)] bg-[var(--mg-muted)]/40 px-6 py-5">
                    <p className="font-[family-name:var(--font-mg-mono)] text-lg text-[var(--mg-foreground)] sm:text-xl">
                        The daemon survives you trying to get out of it.
                    </p>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--mg-muted-foreground)]">
                        It runs outside the browser. Closing Chrome doesn&rsquo;t touch
                        it. Removing the extension doesn&rsquo;t touch it. If the
                        browser or extension disappears while a lock is supposed to be
                        active, the daemon closes the browser itself rather than let
                        the protection quietly lapse.
                    </p>
                </div>

                <p className="mt-10 font-[family-name:var(--font-mg-mono)] text-sm text-[var(--mg-muted-foreground)]">
                    Actively developed in the open &mdash; commits, issues, and roadmap
                    on{' '}
                    <Link
                        href="https://github.com/FaisBuilds/MindGate"
                        className="text-[var(--mg-foreground)] underline decoration-[var(--mg-muted)] underline-offset-4 transition-colors hover:text-[var(--mg-primary)]"
                    >
                        GitHub
                    </Link>
                    .
                </p>

                {/* ---- Demo (merged in, was a separate section) ---- */}
                <div className="mt-24 md:mt-32">
                    <h3 className="max-w-lg font-[family-name:var(--font-mg-mono)] text-2xl font-medium leading-tight tracking-tight text-[var(--mg-foreground)] sm:text-3xl">
                        Watch it survive a browser kill.
                    </h3>
                    <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--mg-muted-foreground)] sm:text-lg">
                        No cuts. The daemon reopens the blocked tab the moment the
                        browser comes back &mdash; the lock never lapses.
                    </p>

                    <div className="mt-10 overflow-hidden rounded-lg border border-[var(--mg-muted)] shadow-[0_20px_60px_-20px_rgba(0,0,0,0.7)]">
                        <div className="flex items-center gap-2 border-b border-[var(--mg-muted)] bg-[var(--mg-background)] px-4 py-2.5">
                            <span className="size-2.5 rounded-full bg-[var(--mg-accent)]" />
                            <span className="size-2.5 rounded-full bg-[var(--mg-primary)]" />
                            <span className="size-2.5 rounded-full bg-[var(--mg-muted)]" />
                            <span className="ml-2 font-[family-name:var(--font-mg-mono)] text-xs text-[var(--mg-muted-foreground)]">
                                mindgate-demo.mp4
                            </span>
                        </div>

                        <video
                            className="aspect-video w-full bg-[var(--mg-muted)] object-cover"
                            autoPlay
                            muted
                            loop
                            playsInline
                            poster="/mindgate-demo-poster.jpg"
                        >
                            <source src="/mindgate-demo.mp4" type="video/mp4" />
                        </video>
                    </div>
                </div>
            </div>
        </section>
    )
}