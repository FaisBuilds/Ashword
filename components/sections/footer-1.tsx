import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { LogoIcon } from '@/components/sections/logo'

const footerLinks = [
    {
        name: 'Product',
        links: [
            { href: '#features', label: 'Features' },
            { href: '#pricing', label: 'Pricing' },
            { href: '#faq', label: 'FAQ' },
        ],
    },
    {
        name: 'Account',
        links: [
            { href: '/login', label: 'Log in' },
            { href: '/sign-up', label: 'Create account' },
            { href: '/billing', label: 'Billing' },
        ],
    },
]

export default function Footer() {
    return (
        <footer id="footer">
            <div className="mx-auto max-w-7xl space-y-16 px-6 pb-16 pt-32">
                <div className="grid grid-cols-2 gap-x-3 gap-y-12 sm:grid-cols-3">
                    <div className="max-lg:col-span-full">
                        <Link
                            href="/"
                            aria-label="go home"
                        >
                            <LogoIcon uniColor />
                        </Link>
                    </div>

                    {footerLinks.map((linksGroup, index) => (
                        <div key={index}>
                            <span className="text-sm font-medium">{linksGroup.name}</span>
                            <ul className="mt-4 list-inside space-y-4">
                                {linksGroup.links.map((link, index) => (
                                    <li key={index}>
                                        <Link
                                            href={link.href}
                                            className="hover:text-primary text-muted-foreground text-sm duration-150"
                                        >
                                            {link.label}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                    <div className="max-w-xs">
                        <span className="text-sm font-medium">Ready to get started?</span>
                        <p className="text-muted-foreground mt-4 text-sm">
                            Create an account and start building with the app.
                        </p>
                        <Button asChild size="sm" className="mt-4">
                            <Link href="/sign-up">Create account</Link>
                        </Button>
                    </div>
                </div>
                <div className="mt-16">
                    <span className="text-muted-foreground block text-sm">
                        &copy; {new Date().getFullYear()} {process.env.NEXT_PUBLIC_APP_NAME ?? 'FLINT'}
                    </span>
                </div>
            </div>
        </footer>
    )
}
