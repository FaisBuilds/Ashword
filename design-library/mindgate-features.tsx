// Place at: components/sections/mindgate-features.tsx
// Import in app/page.tsx as: import { MindgateFeatures } from "@/components/sections/mindgate-features"
// Render after <MindgateInstall />. Its id="features" is what the header nav link scrolls to.

import type { CSSProperties, ReactNode } from 'react'
import { Globe, ScanSearch, Route, Users, GitFork, Lock } from 'lucide-react'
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

type Feature = {
    icon: ReactNode
    title: string
    description: string
    preview: string
    span: string
    featured?: boolean
}

const FEATURES: Feature[] = [
    {
        icon: <Globe className="size-4" />,
        title: 'Domain blocking',
        description:
            'Block a domain and every subdomain under it with a single rule.',
        preview: 'reddit.com  (+ subdomains)',
        span: 'lg:col-span-1',
    },
    {
        icon: <ScanSearch className="size-4" />,
        title: 'Keyword + DOM scanning',
        description:
            'Matched against the URL and the visible page text \u2014 on first load and on in-page navigation.',
        preview: 'scan: URL + DOM, on load + SPA nav',
        span: 'lg:col-span-1',
    },
    {
        icon: <Route className="size-4" />,
        title: 'Path blocking',
        description:
            'Block a specific path prefix under a domain, without touching the rest of the site.',
        preview: 'youtube.com/shorts/*',
        span: 'lg:col-span-1',
    },
    {
        icon: <Users className="size-4" />,
        title: 'Subreddit blocking',
        description:
            'A legacy rule type, matched directly against Reddit URLs.',
        preview: 'r/all, r/popular',
        span: 'lg:col-span-1',
    },
    {
        icon: <GitFork className="size-4" />,
        title: 'Daemon \u00d7 extension',
        description:
            'Two processes, one job split in half. The extension is a sensor \u2014 the only thing that knows what\u2019s blocked, matching URLs and page text as you browse. The daemon is the enforcer \u2014 it holds the lock and doesn\u2019t trust the browser to still be there.',
        preview: 'extension: detects   \u2192   daemon: enforces',
        span: 'sm:col-span-2 lg:col-span-2',
        featured: true,
    },
    {
        icon: <Lock className="size-4" />,
        title: 'Linux lock mechanics',
        description:
            'While locked, the daemon refuses its own shutdown command. It runs as a systemd service watching for the browser process \u2014 if Chrome or the extension disappears mid-lock, the daemon closes running browser processes rather than let protection quietly lapse.',
        preview: 'systemctl stop mindgate  \u2192  refused (lock active)',
        span: 'sm:col-span-2 lg:col-span-2',
        featured: true,
    },
]

export function MindgateFeatures() {
    return (
        <section
            id="features"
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
                <div className="max-w-xl">
                    <h2 className="font-[family-name:var(--font-mg-mono)] text-3xl font-medium leading-tight tracking-tight text-[var(--mg-foreground)] sm:text-4xl">
                        Features
                    </h2>
                    <p className="mt-4 text-base leading-relaxed text-[var(--mg-muted-foreground)] sm:text-lg">
                        The extension is the only thing that knows what&rsquo;s
                        blocked. The daemon is the only thing that can&rsquo;t be
                        talked out of it.
                    </p>
                </div>

                <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {FEATURES.map((feature) => (
                        <div
                            key={feature.title}
                            className={`rounded-lg border p-6 transition-colors ${feature.span} ${
                                feature.featured
                                    ? 'border-[var(--mg-primary)]/40 hover:border-[var(--mg-primary)]'
                                    : 'border-[var(--mg-muted)] hover:border-[var(--mg-primary)]/50'
                            }`}
                        >
                            <div className="flex size-9 items-center justify-center rounded-md border border-[var(--mg-muted)] text-[var(--mg-primary)]">
                                {feature.icon}
                            </div>
                            <h3 className="mt-4 font-[family-name:var(--font-mg-mono)] text-base font-medium text-[var(--mg-foreground)]">
                                {feature.title}
                            </h3>
                            <p
                                className={`mt-2 text-sm leading-relaxed text-[var(--mg-muted-foreground)] ${
                                    feature.featured ? 'max-w-xl' : ''
                                }`}
                            >
                                {feature.description}
                            </p>
                            <div className="mt-4 inline-block rounded bg-[var(--mg-muted)] px-2.5 py-1 font-[family-name:var(--font-mg-mono)] text-xs text-[var(--mg-muted-foreground)]">
                                {feature.preview}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    )
}