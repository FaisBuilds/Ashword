// Place at: components/sections/mindgate-footer.tsx
// Imported by app/page.tsx as: import { MindgateFooter } from "@/components/sections/mindgate-footer"
//
// IMPORTANT: "Known limitations" below points to href="#technical" — change
// this to whatever id your actual Technical Details / Limitations section
// uses (e.g. id="technical", id="limitations", whatever you set it to when
// you built that section). Docs links are now plain <a> tags, not
// next/link, matching the header's smooth-scroll fix — next/link often
// skips scroll-behavior: smooth for same-page anchors.

import * as React from 'react'
import Link from 'next/link'
import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google'

const plexMono = IBM_Plex_Mono({
    subsets: ['latin'],
    weight: ['400', '500', '600'],
    variable: '--font-mg-mono',
})

const plexSans = IBM_Plex_Sans({
    subsets: ['latin'],
    weight: ['400', '500'],
    variable: '--font-mg-sans',
})

const projectLinks = [
    { href: 'https://github.com/FaisBuilds/MindGate', label: 'Source' },
    { href: 'https://github.com/FaisBuilds/MindGate/releases', label: 'Releases' },
    { href: 'https://github.com/FaisBuilds/MindGate/issues', label: 'Report an issue' },
]

const docsLinks = [
    { href: '#install', label: 'Install' },
    { href: '#how-it-works', label: 'How it works' },
    // TODO: confirm this matches the actual id on your Technical
    // Details / Limitations section
    { href: '#technical', label: 'Known limitations' },
]

export function MindgateFooter() {
    return (
        <footer
            className={`${plexMono.variable} ${plexSans.variable} relative overflow-hidden border-t border-[var(--mg-muted)] bg-[var(--mg-background)] font-[family-name:var(--font-mg-sans)]`}
            style={
                {
                    '--mg-background': 'oklch(0.13 0.01 30)',
                    '--mg-foreground': 'oklch(0.96 0.01 60)',
                    '--mg-primary': 'oklch(0.68 0.19 40)',
                    '--mg-accent': 'oklch(0.55 0.22 25)',
                    '--mg-muted': 'oklch(0.22 0.02 30)',
                    '--mg-muted-foreground': 'oklch(0.65 0.02 40)',
                } as React.CSSProperties
            }
        >
            {/* faint scanline texture, matches hero's CRT identity without repeating the terminal component */}
            <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-[0.05]"
                style={{
                    backgroundImage:
                        'repeating-linear-gradient(0deg, var(--mg-foreground) 0px, var(--mg-foreground) 1px, transparent 1px, transparent 3px)',
                }}
            />

            <div className="relative mx-auto max-w-7xl px-6 pb-10 pt-20">
                {/* terminal-style status line standing in for a normal footer heading */}
                <div className="rounded-lg border border-[var(--mg-muted)] bg-[color-mix(in_oklch,var(--mg-background)_100%,white_2%)]">
                    <div className="flex items-center gap-2 border-b border-[var(--mg-muted)] px-4 py-2.5">
                        <span className="size-2.5 rounded-full bg-[var(--mg-accent)]" />
                        <span className="size-2.5 rounded-full bg-[var(--mg-primary)]" />
                        <span className="size-2.5 rounded-full bg-[var(--mg-muted)]" />
                        <span className="ml-2 font-[family-name:var(--font-mg-mono)] text-xs text-[var(--mg-muted-foreground)]">
                            bash — mindgate --about
                        </span>
                    </div>

                    <div className="grid gap-10 px-6 py-8 font-[family-name:var(--font-mg-mono)] text-sm sm:grid-cols-3 sm:px-8">
                        <div className="sm:col-span-1">
                            <div className="text-[var(--mg-foreground)]">
                                <span className="text-[var(--mg-primary)]">$ </span>
                                mindgate --status
                            </div>
                            <dl className="mt-4 space-y-1.5 text-[var(--mg-muted-foreground)]">
                                <div className="flex gap-2">
                                    <dt className="text-[var(--mg-primary)]">license</dt>
                                    <dd>MIT, open source</dd>
                                </div>
                                <div className="flex gap-2">
                                    <dt className="text-[var(--mg-primary)]">stage</dt>
                                    <dd>MVP1, active development</dd>
                                </div>
                                <div className="flex gap-2">
                                    <dt className="text-[var(--mg-primary)]">platform</dt>
                                    <dd>Linux x86_64</dd>
                                </div>
                                <div className="flex gap-2">
                                    <dt className="text-[var(--mg-primary)]">verified</dt>
                                    <dd>Linux Mint + XFCE</dd>
                                </div>
                                <div className="flex gap-2">
                                    <dt className="text-[var(--mg-primary)]">accounts</dt>
                                    <dd>none — no login, no tracking</dd>
                                </div>
                            </dl>
                        </div>

                        <div>
                            <span className="text-[var(--mg-muted-foreground)]"># project</span>
                            <ul className="mt-3 space-y-2.5">
                                {projectLinks.map((link) => (
                                    <li key={link.label}>
                                        <Link
                                            href={link.href}
                                            className="inline-flex items-center gap-2 text-[var(--mg-foreground)] transition-colors hover:text-[var(--mg-primary)]"
                                        >
                                            <span className="text-[var(--mg-muted-foreground)]">&gt;</span>
                                            {link.label}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div>
                            <span className="text-[var(--mg-muted-foreground)]"># docs</span>
                            <ul className="mt-3 space-y-2.5">
                                {docsLinks.map((link) => (
                                    <li key={link.label}>
                                        <a
                                            href={link.href}
                                            className="inline-flex items-center gap-2 text-[var(--mg-foreground)] transition-colors hover:text-[var(--mg-primary)]"
                                        >
                                            <span className="text-[var(--mg-muted-foreground)]">&gt;</span>
                                            {link.label}
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>

                {/* bottom bar */}
                <div className="mt-8 flex flex-col items-start justify-between gap-4 font-[family-name:var(--font-mg-mono)] text-xs text-[var(--mg-muted-foreground)] sm:flex-row sm:items-center">
                    <div className="flex items-center gap-2">
                        <span className="text-[var(--mg-primary)]">$</span>
                        <span>
                            MindGate — a lock daemon, not a lifestyle app.{' '}
                            <span className="text-[var(--mg-foreground)]">© 2026</span>
                        </span>
                        <span
                            aria-hidden
                            className="mg-footer-cursor inline-block h-[1em] w-[0.5em] translate-y-[0.15em] bg-[var(--mg-primary)] align-middle"
                        />
                    </div>

                    <Link
                        href="https://github.com/FaisBuilds/MindGate"
                        className="flex items-center gap-1.5 rounded border border-[var(--mg-muted)] px-3 py-1.5 text-[var(--mg-muted-foreground)] transition-colors hover:border-[var(--mg-primary)] hover:text-[var(--mg-foreground)]"
                    >
                        <span className="text-[var(--mg-primary)]">$</span>
                        star origin
                    </Link>
                </div>
            </div>

            <style>{`
                .mg-footer-cursor {
                    animation: mg-footer-blink 1s steps(1) infinite;
                }
                @media (prefers-reduced-motion: reduce) {
                    .mg-footer-cursor {
                        animation: none;
                        opacity: 1;
                    }
                }
                @keyframes mg-footer-blink {
                    0%, 49% { opacity: 1; }
                    50%, 100% { opacity: 0; }
                }
            `}</style>
        </footer>
    )
}