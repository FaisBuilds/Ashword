'use client'

import { Card } from '@/components/ui/card'
import { GithubLogo, ArrowUpRight } from '@phosphor-icons/react'

/**
 * ── EDIT THIS BLOCK PER PROJECT ──────────────────────────────
 * Everything on the page is driven from here. Swap the copy,
 * leave the JSX below alone unless you want to change layout.
 */
const content = {
  badge: 'Still building. Still improving.',
  heading: {
    line1: 'Built by one person.',
    line2: 'In a small room.', // rendered with the neon-text accent
  },
  subheading:
    'No team. No funding. No corporate roadmap. Just a stupid idea, a terminal, and three weeks of building.',
  origin: {
    title: 'The Origin',
    paragraphs: [
      '[Product] existed on [platform]. Nobody built it for [your platform]. That was enough reason.',
      '[Your project] started as a weekend experiment — [one-line premise]. A few weeks later it became a real app with [feature], [feature], and [feature]. Still shipping. Still improving.',
    ],
  },
  builder: {
    title: 'The Builder',
    name: 'Your Name',
    handle: '@yourhandle',
    avatarUrl: 'https://github.com/yourhandle.png',
    paragraphs: [
      "Self-taught developer. Builds things that probably shouldn't exist but somehow do. [Project] is one of them.",
      'Stack: [Framework] · [Backend] · [Tooling] · [Styling]. Built on [OS]. Deployed from a single repo. No overthinking, just shipping.',
    ],
    githubUrl: 'https://github.com/yourhandle',
    githubLabel: 'yourhandle',
  },
  whatsNext: {
    title: "What's Next",
    paragraphs: [
      '[Upcoming feature]. [Upcoming feature]. Things that probably shouldn\'t exist. [Project] is a living project — updates ship when they\'re ready.',
      'Follow the build on GitHub. Everything is open.',
    ],
  },
}
// ──────────────────────────────────────────────────────────────

export default function AboutUsPage() {
  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 right-0 w-[40vw] h-[40vh] bg-primary/8 rounded-full blur-[140px]" />
        <div className="absolute bottom-0 left-0 w-[40vw] h-[40vh] bg-secondary/8 rounded-full blur-[140px]" />
      </div>

      <div className="relative z-10">
        {/* Hero */}
        <section className="py-24 px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.04] border border-border text-sm text-muted-foreground">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              {content.badge}
            </div>
            <h1 className="font-heading text-5xl sm:text-6xl font-extrabold leading-tight tracking-tight text-balance">
              {content.heading.line1}
              <br />
              <span className="neon-text">{content.heading.line2}</span>
            </h1>
            <p className="text-lg text-muted-foreground leading-relaxed max-w-xl mx-auto text-pretty">
              {content.subheading}
            </p>
          </div>
        </section>

        {/* Story */}
        <section className="py-18 px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto space-y-6">
            <Card className="glow-card rounded-2xl p-8 md:p-10 space-y-5">
              <h2 className="font-heading text-2xl font-bold">{content.origin.title}</h2>
              {content.origin.paragraphs.map((p, i) => (
                <p key={i} className="text-muted-foreground leading-relaxed">
                  {p}
                </p>
              ))}
            </Card>

            <Card className="glow-card-red rounded-2xl p-8 md:p-10 space-y-5">
              <h2 className="font-heading text-2xl font-bold">{content.builder.title}</h2>
              <div className="flex items-center gap-4 mb-2">
                <img
                  src={content.builder.avatarUrl}
                  alt={`${content.builder.name}, the developer behind this project`}
                  className="w-14 h-14 rounded-full border border-border"
                />
                <div>
                  <p className="font-semibold text-foreground">{content.builder.name}</p>
                  <p className="text-sm text-muted-foreground">{content.builder.handle}</p>
                </div>
              </div>
              {content.builder.paragraphs.map((p, i) => (
                <p key={i} className="text-muted-foreground leading-relaxed">
                  {p}
                </p>
              ))}
              <a
                href={content.builder.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/[0.04] border border-border text-sm font-medium text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-all duration-200"
              >
                <GithubLogo weight="duotone" className="w-4 h-4" />
                {content.builder.githubLabel}
                <ArrowUpRight className="w-3 h-3" />
              </a>
            </Card>

            <Card className="glow-card rounded-2xl p-8 md:p-10 space-y-5">
              <h2 className="font-heading text-2xl font-bold">{content.whatsNext.title}</h2>
              {content.whatsNext.paragraphs.map((p, i) => (
                <p key={i} className="text-muted-foreground leading-relaxed">
                  {p}
                </p>
              ))}
            </Card>
          </div>
        </section>
      </div>
    </div>
  )
}