'use client'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'

/**
 * ── EDIT THIS BLOCK PER PROJECT ──────────────────────────────
 * Swap the copy, leave the JSX below alone unless you want to
 * change layout. Add/remove entries freely — the accordion
 * and alternating card colors adapt automatically.
 */

const pageContent = {
  eyebrow: 'Support',
  heading: {
    line1: 'Frequently asked',
    accent: 'questions.',
  },
  subheading: "Got questions? We've got answers.",
}

const faqs = [
  {
    q: 'Is [Product] safe to install?',
    a: 'Yes. [Product] is open source — you can inspect every line of code on GitHub. It requests only [permission], [permission]. No data collected beyond what\'s described below.',
  },
  {
    q: 'What platforms does it support?',
    a: '[Platform]. [One sentence on why, or what\'s planned next.]',
  },
  {
    q: 'Is it really free?',
    a: 'Yes, completely free. No ads, no subscriptions, no hidden costs.',
  },
  {
    q: 'Do I need an account?',
    a: '[Describe onboarding — e.g. pick a username, no email/password required.]',
  },
  {
    q: 'Does it collect my data?',
    a: '[List exactly what is stored, e.g. username and score for a leaderboard. Nothing else.]',
  },
  {
    q: 'Does it work offline?',
    a: '[Describe what works offline vs. what needs a connection.]',
  },
  {
    q: 'How do I install it?',
    a: '[Step-by-step install instructions — download link, permissions to enable, install steps.]',
  },
  {
    q: 'Why not on the [App Store / Play Store]?',
    a: '[Reasoning — e.g. faster iteration, no review delays, staying independent.]',
  },
] as const

export default function FAQPage() {
  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 right-0 w-[40vw] h-[40vh] bg-primary/8 rounded-full blur-[140px]" />
        <div className="absolute bottom-0 left-0 w-[40vw] h-[40vh] bg-secondary/8 rounded-full blur-[140px]" />
      </div>

      <div className="relative z-10">
        <section className="py-24 px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto">
            <div className="text-center mb-16 space-y-5">
              <p className="eyebrow text-xs font-medium text-primary">{pageContent.eyebrow}</p>
              <h1 className="font-heading text-5xl sm:text-6xl font-extrabold tracking-tight text-balance">
                {pageContent.heading.line1}{' '}
                <span className="neon-text">{pageContent.heading.accent}</span>
              </h1>
              <p className="text-lg text-muted-foreground">{pageContent.subheading}</p>
            </div>

            <div className="w-full space-y-4">
              <Accordion type="single" collapsible className="w-full space-y-4">
                {faqs.map((faq, i) => (
                  <AccordionItem
                    key={faq.q}
                    value={`q${i + 1}`}
                    className={`rounded-2xl border-0 px-6 ${
                      i % 2 === 0 ? 'glow-card-red' : 'glow-card'
                    }`}
                  >
                    <AccordionTrigger className="hover:no-underline text-left font-heading font-semibold text-base py-5">
                      {faq.q}
                    </AccordionTrigger>
                    <AccordionContent className="text-muted-foreground leading-relaxed pb-5">
                      {faq.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}