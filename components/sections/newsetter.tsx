'use client'

import { useState } from 'react'
import { ArrowUpRight, Check, Loader2, Sparkles } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

type NewsletterSignupProps = {
  className?: string
  eyebrow?: string
  title?: string
  description?: string
  buttonLabel?: string
  successMessage?: string
  onSubmit?: (email: string) => Promise<void> | void
}

export function NewsletterSignup({
  className,
  eyebrow = 'The Signal / Every other Tuesday',
  title = 'Good ideas, shipped.',
  description = 'A short field note for SaaS builders. Product thinking, practical growth, and the occasional spicy opinion.',
  buttonLabel = 'Get the signal',
  successMessage = "You're on the list. See you in the next dispatch.",
  onSubmit,
}: NewsletterSignupProps) {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<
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
      await onSubmit?.(email)
      setStatus('success')
    } catch {
      setStatus('error')
    }
  }

  const isSuccess = status === 'success'

  return (
    <Card
      className={cn(
        'newsletter-card relative isolate overflow-hidden border-border/70 bg-card/80 shadow-2xl shadow-primary/5 backdrop-blur-sm',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="newsletter-grid pointer-events-none absolute inset-0 opacity-70"
      />

      <div
        aria-hidden="true"
        className="newsletter-orbit pointer-events-none absolute -right-24 -top-24 size-64 rounded-full border border-primary/15"
      />

      <div
        aria-hidden="true"
        className="newsletter-orbit newsletter-orbit-delayed pointer-events-none absolute -right-12 -top-12 size-40 rounded-full border border-primary/10"
      />

      <CardHeader className="relative gap-5 p-5 sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <Badge
            variant="secondary"
            className="min-w-0 max-w-full gap-1.5 rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em]"
          >
            <Sparkles aria-hidden="true" data-icon="inline-start" />
            <span className="truncate">{eyebrow}</span>
          </Badge>

          <span className="hidden shrink-0 font-mono text-xs text-muted-foreground sm:block">
            01 / 01
          </span>
        </div>

        <div className="max-w-xl">
          <CardTitle className="text-balance text-2xl font-semibold tracking-[-0.04em] sm:text-4xl">
            {title}
          </CardTitle>

          <CardDescription className="mt-3 max-w-lg text-pretty text-base leading-7">
            {description}
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="relative p-5 pt-0 sm:p-8 sm:pt-0">
        {isSuccess ? (
          <div
            className="newsletter-success flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4"
            role="status"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Check aria-hidden="true" data-icon="inline-start" />
            </span>

            <p className="text-sm font-medium">{successMessage}</p>
          </div>
        ) : (
          <form
            className="flex flex-col gap-3 sm:flex-row"
            onSubmit={handleSubmit}
            noValidate
          >
            <div className="min-w-0 flex-1">
              <label className="sr-only" htmlFor="newsletter-email">
                Email address
              </label>

              <Input
                id="newsletter-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)

                  if (status === 'error') {
                    setStatus('idle')
                  }
                }}
                aria-invalid={status === 'error'}
                aria-describedby={
                  status === 'error'
                    ? 'newsletter-error'
                    : 'newsletter-note'
                }
                className="h-11 rounded-lg bg-background/80 px-4"
                required
              />

              {status === 'error' ? (
                <p
                  id="newsletter-error"
                  className="mt-2 text-xs text-destructive"
                  role="alert"
                >
                  Enter a valid email address.
                </p>
              ) : (
                <p
                  id="newsletter-note"
                  className="mt-2 text-xs text-muted-foreground"
                >
                  No noise. Unsubscribe anytime.
                </p>
              )}
            </div>

            <Button
              type="submit"
              size="lg"
              className="h-11 w-full rounded-lg px-5 sm:w-auto"
              disabled={status === 'loading'}
            >
              {status === 'loading' ? (
                <Loader2
                  aria-hidden="true"
                  data-icon="inline-start"
                  className="animate-spin"
                />
              ) : (
                <ArrowUpRight
                  aria-hidden="true"
                  data-icon="inline-end"
                />
              )}

              {status === 'loading' ? 'Joining…' : buttonLabel}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  )
}

export default NewsletterSignup