'use client'

// Place at: components/sections/mindgate-get-started.tsx
// Import in app/page.tsx as: import { MindgateGetStarted } from "@/components/sections/mindgate-get-started"
// Render after <MindgateWhy />. Replaces both mindgate-how-it-works.tsx and
// mindgate-install.tsx — delete those two files, this is the merged version.
//
// Kept BOTH anchor ids since the header nav and the hero/header "Get MindGate"
// buttons already point at #install specifically — that anchor is preserved
// on the install half of this section so those links keep working unchanged.

import * as React from 'react'
import { Copy, Check } from 'lucide-react'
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

const COMMAND =
    'curl -fsSL https://raw.githubusercontent.com/FaisBuilds/MindGate/main/installer/Bootstrap.sh | bash'

function CommandBox() {
    const [copied, setCopied] = React.useState(false)

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(COMMAND)
            setCopied(true)
            setTimeout(() => setCopied(false), 1600)
        } catch {
            // clipboard unavailable — fail silently
        }
    }

    return (
        <div className="mg-command-scroll mt-4 flex items-start justify-between gap-3 rounded-lg border border-[var(--mg-muted)] bg-[var(--mg-background)] px-4 py-3">
            <div className="min-w-0 flex-1 overflow-x-auto whitespace-pre font-[family-name:var(--font-mg-mono)] text-[13px] text-[var(--mg-foreground)] sm:text-sm">
                <span className="text-[var(--mg-primary)]">$ </span>
                {COMMAND}
            </div>
            <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy install command"
                className="mt-0.5 flex shrink-0 items-center gap-1.5 rounded px-2 py-1 font-[family-name:var(--font-mg-mono)] text-xs text-[var(--mg-muted-foreground)] transition-colors hover:text-[var(--mg-foreground)]"
            >
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                {copied ? 'Copied' : 'Copy'}
            </button>
        </div>
    )
}

const HOW_STEPS = [
    {
        step: '01',
        title: 'Define your block list',
        description:
            'Domains, keywords, paths, subreddits \u2014 whatever you want gone, added however specific you need.',
    },
    {
        step: '02',
        title: 'Set a lock duration',
        description:
            'Pick a length, or lock with no end time at all. This is the last decision you get to make.',
    },
    {
        step: '03',
        title: 'The daemon enforces it',
        description:
            'Runs outside the browser. Refuses to shut down while a lock is active, and closes browser processes rather than let it lapse.',
    },
    {
        step: '04',
        title: 'It clears on its own',
        description:
            'No unlock button, because there isn\u2019t one. When the timer ends, the blocked tab returns to where it was headed.',
    },
]

const INSTALL_STEPS = [
    {
        title: 'Run the installer',
        description:
            'Installs git if it\u2019s missing, downloads MindGate, and runs the setup. You\u2019ll be asked for your password.',
        extra: <CommandBox />,
    },
    {
        title: 'Enable developer mode',
        description:
            'Open chrome://extensions and flip on Developer mode, top right of the page.',
    },
    {
        title: 'Load the extension',
        description:
            'Click Load unpacked and select the extension folder the installer created. MindGate is now watching.',
    },
]

export function MindgateGetStarted() {
    return (
        <section
            id="how-it-works"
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
            <div className="mx-auto max-w-6xl px-6 py-24 md:py-32">
                {/* ---- How it works ---- */}
                <div className="max-w-xl">
                    <h2 className="font-[family-name:var(--font-mg-mono)] text-3xl font-medium leading-tight tracking-tight text-[var(--mg-foreground)] sm:text-4xl">
                        How it works
                    </h2>
                    <p className="mt-4 text-base leading-relaxed text-[var(--mg-muted-foreground)] sm:text-lg">
                        Four steps, and only the first two are yours.
                    </p>
                </div>

                <div className="mt-16 grid gap-10 md:grid-cols-4 md:gap-0">
                    {HOW_STEPS.map((item, index) => (
                        <div
                            key={item.step}
                            className="relative flex gap-5 md:block md:px-6 md:first:pl-0 md:last:pr-0"
                        >
                            {index < HOW_STEPS.length - 1 && (
                                <div
                                    aria-hidden="true"
                                    className="absolute left-5 top-14 h-[calc(100%+2.5rem)] w-px bg-[var(--mg-muted)] md:left-1/2 md:top-6 md:h-px md:w-full"
                                />
                            )}
                            <div className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full border border-[var(--mg-primary)] bg-[var(--mg-background)] md:mx-auto md:size-12">
                                <span className="font-[family-name:var(--font-mg-mono)] text-sm font-medium text-[var(--mg-primary)]">
                                    {item.step}
                                </span>
                            </div>
                            <div className="relative z-10 bg-[var(--mg-background)] pt-1 md:mt-6 md:pt-0 md:text-center">
                                <h3 className="font-[family-name:var(--font-mg-mono)] text-base font-medium text-[var(--mg-foreground)]">
                                    {item.title}
                                </h3>
                                <p className="mt-2 text-sm leading-relaxed text-[var(--mg-muted-foreground)]">
                                    {item.description}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>

                {/* ---- Install steps (merged in, was a separate section) ---- */}
                <div id="install" className="mt-24 max-w-3xl md:mt-32">
                    <h3 className="font-[family-name:var(--font-mg-mono)] text-2xl font-medium leading-tight tracking-tight text-[var(--mg-foreground)] sm:text-3xl">
                        Install steps
                    </h3>
                    <p className="mt-4 text-base leading-relaxed text-[var(--mg-muted-foreground)] sm:text-lg">
                        MindGate ships as an unpacked extension you load yourself. That
                        isn&rsquo;t a corner cut &mdash; Chrome Web Store submission is
                        running in parallel, but v1 doesn&rsquo;t wait on a review
                        queue. It&rsquo;s open source top to bottom, so you can read
                        exactly what you&rsquo;re about to run before you run it.
                    </p>

                    <div className="mt-16 space-y-12">
                        {INSTALL_STEPS.map((item, index) => (
                            <div key={item.title} className="relative flex gap-5">
                                {index < INSTALL_STEPS.length - 1 && (
                                    <div
                                        aria-hidden="true"
                                        className="absolute left-5 top-12 h-[calc(100%+1.5rem)] w-px bg-[var(--mg-muted)]"
                                    />
                                )}
                                <div className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full border border-[var(--mg-primary)] bg-[var(--mg-background)]">
                                    <span className="font-[family-name:var(--font-mg-mono)] text-sm font-medium text-[var(--mg-primary)]">
                                        {index + 1}
                                    </span>
                                </div>
                                <div className="min-w-0 flex-1 pt-1.5">
                                    <h3 className="font-[family-name:var(--font-mg-mono)] text-base font-medium text-[var(--mg-foreground)]">
                                        {item.title}
                                    </h3>
                                    <p className="mt-2 text-sm leading-relaxed text-[var(--mg-muted-foreground)]">
                                        {item.description}
                                    </p>
                                    {item.extra}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <style>{`
                .mg-command-scroll > div {
                    scrollbar-width: thin;
                    scrollbar-color: var(--mg-primary) transparent;
                }
                .mg-command-scroll > div::-webkit-scrollbar {
                    height: 4px;
                }
                .mg-command-scroll > div::-webkit-scrollbar-track {
                    background: transparent;
                }
                .mg-command-scroll > div::-webkit-scrollbar-thumb {
                    background-color: var(--mg-primary);
                    border-radius: 9999px;
                    opacity: 0.5;
                }
                .mg-command-scroll > div::-webkit-scrollbar-thumb:hover {
                    background-color: var(--mg-primary);
                    opacity: 0.8;
                }
            `}</style>
        </section>
    )
}