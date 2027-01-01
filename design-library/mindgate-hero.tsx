'use client'

// Place at: components/sections/mindgate-hero.tsx
// Imported by app/page.tsx as: import { MindgateHero } from "@/components/sections/mindgate-hero"

import * as React from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Copy, Check } from 'lucide-react'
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

const OUTPUT_LINES = [
    '-> git not found, installing...',
    '-> Downloading MindGate...',
    '-> Running installer (you may be asked for your password)...',
    '✔ MindGate installed',
]

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function BootstrapTerminal() {
    const [typedChars, setTypedChars] = React.useState(0)
    const [visibleLines, setVisibleLines] = React.useState(0)
    const [done, setDone] = React.useState(false)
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

    React.useEffect(() => {
        let cancelled = false
        const prefersReduced =
            typeof window !== 'undefined' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches

        if (prefersReduced) {
            const frame = requestAnimationFrame(() => {
                setTypedChars(COMMAND.length)
                setVisibleLines(OUTPUT_LINES.length)
                setDone(true)
            })
            return () => cancelAnimationFrame(frame)
        }

        const run = async () => {
            for (let i = 1; i <= COMMAND.length; i++) {
                if (cancelled) return
                setTypedChars(i)
                await sleep(18)
            }
            await sleep(450)
            for (let i = 1; i <= OUTPUT_LINES.length; i++) {
                if (cancelled) return
                setVisibleLines(i)
                await sleep(360)
            }
            if (!cancelled) setDone(true)
        }

        run()
        return () => {
            cancelled = true
        }
    }, [])

    return (
        <div className="relative w-full max-w-xl">
            {/* faint cool haze behind the panel — just enough to separate it from
                the hero's warm field, without reading as a colored glow */}
            <div
                aria-hidden
                className="pointer-events-none absolute -inset-10 -z-10 rounded-[2rem] opacity-50 blur-3xl"
                style={{
                    background:
                        'radial-gradient(closest-side, oklch(0.4 0.02 250 / 0.4), transparent 70%)',
                }}
            />

            <div className="mg-terminal relative isolate overflow-hidden rounded-lg border border-[oklch(0.85_0.02_250_/_0.16)] bg-[oklch(0.3_0.015_250_/_0.28)] shadow-[0_0_0_1px_rgba(0,0,0,0.25),0_25px_70px_-15px_rgba(0,0,0,0.55)] backdrop-blur-2xl backdrop-saturate-150">
                {/* glass sheen — diagonal highlight + soft top glow, the actual
                    "frosted glass" layer, sitting behind the content but above
                    the blurred backdrop */}
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 -z-10"
                    style={{
                        background:
                            'radial-gradient(120% 60% at 15% 0%, oklch(0.95 0.01 250 / 0.16), transparent 55%), linear-gradient(135deg, oklch(1 0 0 / 0.06), transparent 45%)',
                    }}
                />
                {/* inner edge highlight, top + left, like light catching the glass rim */}
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 -z-10 rounded-lg shadow-[inset_1px_1px_0_oklch(1_0_0_/_0.08),inset_0_-1px_0_oklch(0_0_0_/_0.2)]"
                />
                <div className="flex items-center justify-between gap-2 border-b border-[oklch(0.85_0.02_250_/_0.12)] bg-[oklch(0.15_0.01_250_/_0.25)] px-4 py-2.5">
                    <div className="flex items-center gap-2">
                        <span className="size-2.5 rounded-full bg-[var(--mg-accent)]" />
                        <span className="size-2.5 rounded-full bg-[var(--mg-primary)]" />
                        <span className="size-2.5 rounded-full bg-[oklch(0.6_0.01_250_/_0.6)]" />
                        <span className="ml-2 font-[family-name:var(--font-mg-mono)] text-xs text-[var(--mg-muted-foreground)]">
                            bash — mindgate install
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={handleCopy}
                        aria-label="Copy install command"
                        className="flex items-center gap-1.5 rounded px-2 py-1 font-[family-name:var(--font-mg-mono)] text-xs text-[var(--mg-muted-foreground)] transition-colors hover:text-[var(--mg-foreground)]"
                    >
                        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                        {copied ? 'Copied' : 'Copy'}
                    </button>
                </div>
                <div className="overflow-x-auto px-4 py-5 font-[family-name:var(--font-mg-mono)] text-[13px] leading-relaxed sm:text-sm">
                    <div className="whitespace-pre-wrap break-all text-[var(--mg-foreground)]">
                        <span className="text-[var(--mg-primary)]">$ </span>
                        {COMMAND.slice(0, typedChars)}
                        {!done && (
                            <span className="mg-cursor inline-block h-[1em] w-[0.55em] translate-y-[0.15em] bg-[var(--mg-primary)] align-middle" />
                        )}
                    </div>
                    <div className="mt-2 space-y-1 text-[var(--mg-muted-foreground)]">
                        {OUTPUT_LINES.slice(0, visibleLines).map((line, i) => (
                            <div
                                key={line}
                                className={
                                    i === OUTPUT_LINES.length - 1 && visibleLines === OUTPUT_LINES.length
                                        ? 'text-[var(--mg-foreground)]'
                                        : undefined
                                }
                            >
                                {line}
                            </div>
                        ))}
                    </div>
                    {done && (
                        <div className="mt-2 text-[var(--mg-foreground)]">
                            <span className="text-[var(--mg-primary)]">$ </span>
                            <span className="mg-cursor inline-block h-[1em] w-[0.55em] translate-y-[0.15em] bg-[var(--mg-primary)] align-middle" />
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

export function MindgateHero() {
    return (
        <section
            className={`${plexMono.variable} ${plexSans.variable} relative overflow-hidden bg-[var(--mg-background)] font-[family-name:var(--font-mg-sans)]`}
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
            {/* background photo — dark stormy sky/sea on the left (behind the
                copy), the lit, roped mast on the right (behind the terminal).
                Bound to the mast, not guarded by it — the Ulysses framing for
                a lock you can't talk your way out of. */}
            <Image
                src="/mindgate-hero-bg.png"
                alt=""
                fill
                priority
                sizes="100vw"
                className="object-cover object-[66%_38%] opacity-80"
                style={{ filter: 'brightness(0.9) saturate(0.85) contrast(1.05)' }}
            />

            {/* left-to-right scrim so the headline stays legible over the photo */}
            <div
                aria-hidden
                className="pointer-events-none absolute inset-0"
                style={{
                    background:
                        'linear-gradient(100deg, oklch(0.08 0.01 30) 0%, oklch(0.08 0.01 30 / 0.92) 22%, oklch(0.08 0.01 30 / 0.55) 42%, transparent 62%)',
                }}
            />
            {/* top + bottom fade so the hero blends into the flat sections above/below */}
            <div
                aria-hidden
                className="pointer-events-none absolute inset-0"
                style={{
                    background:
                        'linear-gradient(180deg, oklch(0.08 0.01 30 / 0.5) 0%, transparent 22%, transparent 72%, oklch(0.08 0.01 30) 100%)',
                }}
            />

            <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-6 pb-24 pt-32 md:grid-cols-2 md:pb-32 md:pt-40">
                <div>
                    <h1 className="max-w-lg font-[family-name:var(--font-mg-mono)] text-4xl font-medium leading-[1.15] tracking-tight text-[var(--mg-foreground)] sm:text-5xl">
                        Once it&rsquo;s locked, there&rsquo;s no unlocking it early.
                    </h1>

                    <p className="mt-6 max-w-md text-base leading-relaxed text-[var(--mg-muted-foreground)] sm:text-lg">
                        Set the sites, keywords, and paths you want gone, then start a
                        lock. A background daemon holds it until your timer runs out.
                        Closing the browser doesn&rsquo;t end it. Killing the extension
                        doesn&rsquo;t end it. Nothing does, until the clock says so.
                    </p>

                    <div className="mt-9 flex flex-wrap items-center gap-4">
                        <Link
                            href="#install"
                            className="rounded-md bg-[var(--mg-primary)] px-5 py-2.5 font-[family-name:var(--font-mg-mono)] text-sm font-medium text-[var(--mg-background)] transition-colors hover:brightness-110"
                        >
                            Get MindGate
                        </Link>
                        <Link
                            href="https://github.com/FaisBuilds/MindGate"
                            className="font-[family-name:var(--font-mg-mono)] text-sm text-[var(--mg-muted-foreground)] underline decoration-[var(--mg-muted)] underline-offset-4 transition-colors hover:text-[var(--mg-foreground)]"
                        >
                            View the source
                        </Link>
                    </div>

                    <p className="mt-6 font-[family-name:var(--font-mg-mono)] text-xs text-[var(--mg-muted-foreground)]">
                        Free, open source. Verified on Linux Mint + XFCE.
                    </p>
                </div>

                <div className="flex justify-start md:justify-end">
                    <BootstrapTerminal />
                </div>
            </div>

            <style>{`
                .mg-cursor {
                    animation: mg-blink 1s steps(1) infinite;
                }
                @media (prefers-reduced-motion: reduce) {
                    .mg-cursor {
                        animation: none;
                        opacity: 1;
                    }
                }
                @keyframes mg-blink {
                    0%, 49% { opacity: 1; }
                    50%, 100% { opacity: 0; }
                }
                @media (prefers-reduced-transparency: reduce) {
                    .mg-terminal {
                        background: oklch(0.16 0.01 250) !important;
                        backdrop-filter: none !important;
                        -webkit-backdrop-filter: none !important;
                    }
                }
            `}</style>
        </section>
    )
}