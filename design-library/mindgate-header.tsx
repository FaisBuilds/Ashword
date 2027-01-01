'use client'

// Place at: components/sections/mindgate-header.tsx
// Assumes /public/icon128.png (the icon you provided) is present in the project's public folder.
//
// Nav items and CTA buttons now use plain <a> tags instead of next/link for
// same-page anchors — next/link's client-side routing often ignores
// `scroll-behavior: smooth`, plain <a> tags respect it correctly.
// Also add `scroll-behavior: smooth;` to the `html` selector in globals.css
// if you haven't already — both changes are needed together.

import * as React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Menu, X } from 'lucide-react'
import { IBM_Plex_Mono } from 'next/font/google'

const plexMono = IBM_Plex_Mono({
    subsets: ['latin'],
    weight: ['400', '500', '600'],
    variable: '--font-mg-mono',
})

const navItems = [
    { name: 'Why MindGate', href: '#why' },
    { name: 'Get Started', href: '#how-it-works' },
    { name: 'Features', href: '#features' },
    { name: 'FAQ', href: '#faq' },
]

export function MindgateHeader() {
    const [menuOpen, setMenuOpen] = React.useState(false)

    React.useEffect(() => {
        if (!menuOpen) return

        const mediaQuery = window.matchMedia('(max-width: 1023px)')
        const updateOverflow = () => {
            document.documentElement.classList.toggle('overflow-hidden', mediaQuery.matches)
        }

        updateOverflow()
        mediaQuery.addEventListener('change', updateOverflow)

        return () => {
            mediaQuery.removeEventListener('change', updateOverflow)
            document.documentElement.classList.remove('overflow-hidden')
        }
    }, [menuOpen])

    return (
        <header
            className={`${plexMono.variable} font-[family-name:var(--font-mg-mono)]`}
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
            <nav
                data-state={menuOpen && 'active'}
                className="fixed top-0 z-50 w-full bg-[var(--mg-background)] data-[state=active]:bottom-0"
            >
                <div className="mx-auto max-w-7xl px-6">
                    <div className="relative flex flex-wrap items-center justify-between py-4 max-lg:gap-6">
                        <div className="flex w-full items-center justify-between gap-12 lg:w-auto">
                            <Link href="/" aria-label="MindGate home" className="flex items-center gap-2.5">
                                <Image
                                    src="/icon128.png"
                                    alt="MindGate"
                                    width={28}
                                    height={28}
                                    className="size-7"
                                />
                                <span className="text-base font-medium tracking-tight text-[var(--mg-foreground)]">
                                    MindGate
                                </span>
                            </Link>

                            <button
                                onClick={() => setMenuOpen(!menuOpen)}
                                aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                                className="relative z-20 block cursor-pointer text-[var(--mg-foreground)] lg:hidden"
                            >
                                {menuOpen ? <X className="size-6" /> : <Menu className="size-6" />}
                            </button>

                            <ul className="hidden gap-8 text-sm lg:flex">
                                {navItems.map((item) => (
                                    <li key={item.name}>
                                        <a
                                            href={item.href}
                                            className="text-[var(--mg-muted-foreground)] transition-colors duration-150 hover:text-[var(--mg-foreground)]"
                                        >
                                            {item.name}
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className="hidden lg:block">
                            <a
                                href="#install"
                                className="rounded-md bg-[var(--mg-primary)] px-4 py-2 text-sm font-medium text-[var(--mg-background)] transition-colors hover:brightness-110"
                            >
                                Get MindGate
                            </a>
                        </div>
                    </div>

                    {menuOpen && (
                        <div className="flex w-full flex-col gap-6 pb-8 lg:hidden">
                            <ul className="w-full">
                                {navItems.map((item) => (
                                    <li key={item.name}>
                                        <a
                                            href={item.href}
                                            onClick={() => setMenuOpen(false)}
                                            className="block py-3 text-xl font-medium text-[var(--mg-foreground)]"
                                        >
                                            {item.name}
                                        </a>
                                    </li>
                                ))}
                            </ul>
                            <a
                                href="#install"
                                onClick={() => setMenuOpen(false)}
                                className="w-fit rounded-md bg-[var(--mg-primary)] px-4 py-2.5 text-sm font-medium text-[var(--mg-background)]"
                            >
                                Get MindGate
                            </a>
                        </div>
                    )}
                </div>
            </nav>
        </header>
    )
}