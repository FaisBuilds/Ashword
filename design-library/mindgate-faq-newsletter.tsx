'use client'

// Place at: components/sections/mindgate-faq-newsletter.tsx
// Import in app/page.tsx as: import { MindgateFaqNewsletter } from "@/components/sections/mindgate-faq-newsletter"
// Render after Features/Technical section, before <MindgateFooter />. id="faq" is
// what the header's "FAQ" nav link scrolls to.
//
// Newsletter form posts to /api/subscribe — see the companion API route below
// this component (separate file, since it's a backend route, not a UI section).

import * as React from 'react'
import { ArrowUpRight, Check, Loader2 } from 'lucide-react'
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '@/components/ui/accordion'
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

const FAQ_ITEMS = [
    {
        id: 'permissions',
        question: 'Why does the extension need access to all URLs?',
        answer:
            'It has to check every page you visit against your block list \u2014 a permission scoped to a handful of pre-approved sites would defeat the entire purpose.',
    },
    {
        id: 'incognito',
        question: 'Does it work in Incognito?',
        answer:
            'Not unless you manually flip "Allow in Incognito" for the extension \u2014 Chrome doesn\u2019t let an extension grant itself that access. Documented, deliberate scope boundary, not an oversight.',
    },
    {
        id: 'uninstall',
        question: 'Can I just uninstall it to get around a lock?',
        answer:
            'Yes, while unlocked. MVP1 is built to make impulsive bypass hard, not to make you unable to ever remove your own software from your own machine.',
    },
    {
        id: 'phone-home',
        question: 'Does it phone home?',
        answer:
            'No. No server exists to phone home to. No accounts, no analytics, no telemetry.',
    },
    {
        id: 'platforms',
        question: 'What platforms are actually supported right now?',
        answer:
            'Verified on Linux Mint + XFCE with Chrome. Expected to work on other systemd distros and Brave/Edge/Vivaldi/Opera, but not yet hands-on tested there. Firefox and non-systemd distros aren\u2019t supported in MVP1.',
    },
]

function NewsletterForm() {
    const [email, setEmail] = React.useState('')
    const [status, setStatus] = React.useState<
        'idle' | 'loading' | 'success' | 'error'
    >('idle')

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault()

        if (!email || !email.includes('@')) {
            setStatus('error')
            return
        }

        setStatus('loading')

        try {
            const res = await fetch('/api/subscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email }),
            })

            if (!res.ok) throw new Error('subscribe failed')

            setStatus('success')
        } catch {
            setStatus('error')
        }
    }

    if (status === 'success') {
        return (
            <div className="flex items-center gap-3 rounded-lg border border-[var(--mg-primary)]/30 bg-[var(--mg-primary)]/5 p-4">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--mg-primary)] text-[var(--mg-background)]">
                    <Check className="size-4" />
                </span>
                <p className="font-[family-name:var(--font-mg-mono)] text-sm text-[var(--mg-foreground)]">
                    You&rsquo;re on the list. Updates only &mdash; no noise.
                </p>
            </div>
        )
    }

    return (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3 sm:flex-row">
            <div className="min-w-0 flex-1">
                <label className="sr-only" htmlFor="mg-newsletter-email">
                    Email address
                </label>
                <input
                    id="mg-newsletter-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="you@domain.com"
                    value={email}
                    onChange={(e) => {
                        setEmail(e.target.value)
                        if (status === 'error') setStatus('idle')
                    }}
                    aria-invalid={status === 'error'}
                    className="h-11 w-full rounded-md border border-[var(--mg-muted)] bg-[var(--mg-background)] px-4 font-[family-name:var(--font-mg-mono)] text-sm text-[var(--mg-foreground)] outline-none placeholder:text-[var(--mg-muted-foreground)] focus:border-[var(--mg-primary)]"
                    required
                />
                {status === 'error' && (
                    <p className="mt-2 text-xs text-[var(--mg-accent)]">
                        Enter a valid email address.
                    </p>
                )}
            </div>
            <button
                type="submit"
                disabled={status === 'loading'}
                className="flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-md bg-[var(--mg-primary)] px-5 font-[family-name:var(--font-mg-mono)] text-sm font-medium text-[var(--mg-background)] transition-colors hover:brightness-110 disabled:opacity-60"
            >
                {status === 'loading' ? (
                    <Loader2 className="size-4 animate-spin" />
                ) : (
                    <ArrowUpRight className="size-4" />
                )}
                {status === 'loading' ? 'Joining\u2026' : 'Get updates'}
            </button>
        </form>
    )
}

export function MindgateFaqNewsletter() {
    return (
        <section
            id="faq"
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
                {/* ---- Newsletter ---- */}
                <div className="rounded-lg border border-[var(--mg-muted)] p-6 sm:p-8">
                    <p className="font-[family-name:var(--font-mg-mono)] text-xs uppercase tracking-[0.14em] text-[var(--mg-primary)]">
                        Stay in the loop
                    </p>
                    <h2 className="mt-3 max-w-lg font-[family-name:var(--font-mg-mono)] text-2xl font-medium leading-tight tracking-tight text-[var(--mg-foreground)] sm:text-3xl">
                        Get notified when new features and platforms ship.
                    </h2>
                    <p className="mt-3 max-w-md text-sm leading-relaxed text-[var(--mg-muted-foreground)]">
                        No accounts in the product itself &mdash; this is just an update
                        list. Unsubscribe anytime.
                    </p>
                    <div className="mt-6 max-w-md">
                        <NewsletterForm />
                    </div>
                </div>

                {/* ---- FAQ (merged in, was a separate section) ---- */}
                <div className="mt-24 grid gap-12 md:mt-32 md:grid-cols-2 md:gap-6">
                    <h2 className="max-w-sm font-[family-name:var(--font-mg-mono)] text-3xl font-medium leading-tight tracking-tight text-[var(--mg-foreground)] sm:text-4xl">
                        Frequently asked questions
                    </h2>

                    <div>
                        <Accordion type="single" collapsible className="w-full">
                            {FAQ_ITEMS.map((item) => (
                                <AccordionItem
                                    key={item.id}
                                    value={item.id}
                                    className="border-[var(--mg-muted)]"
                                >
                                    <AccordionTrigger className="cursor-pointer font-[family-name:var(--font-mg-mono)] text-base text-[var(--mg-foreground)] hover:no-underline">
                                        {item.question}
                                    </AccordionTrigger>
                                    <AccordionContent>
                                        <p className="text-sm leading-relaxed text-[var(--mg-muted-foreground)]">
                                            {item.answer}
                                        </p>
                                    </AccordionContent>
                                </AccordionItem>
                            ))}
                        </Accordion>

                        <p className="mt-6 text-sm text-[var(--mg-muted-foreground)]">
                            Full boundary list &mdash; what&rsquo;s defended against and
                            what isn&rsquo;t &mdash; lives in{' '}
                            <a
                                href="https://github.com/FaisBuilds/MindGate/blob/main/SCOPE.md"
                                className="font-medium text-[var(--mg-primary)] hover:underline"
                            >
                                SCOPE.md
                            </a>
                            .
                        </p>
                    </div>
                </div>
            </div>
        </section>
    )
}