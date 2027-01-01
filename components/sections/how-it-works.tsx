import * as React from "react"

export type HowItWorksStep = {
  step: React.ReactNode
  title: string
  description: string
}

export type HowItWorksProps = {
  heading?: string
  subheading?: string
  steps: HowItWorksStep[]
  className?: string
}

export function HowItWorks({
  heading = "How it works",
  subheading = "Get started in just a few simple steps.",
  steps,
  className,
}: HowItWorksProps) {
  return (
    <section className={`py-20 ${className ?? ""}`}>
      <div className="mx-auto max-w-6xl px-6">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <h2 className="text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {heading}
          </h2>
          <p className="mt-4 text-pretty leading-6 text-muted-foreground">
            {subheading}
          </p>
        </div>
        <div className="grid gap-10 md:grid-cols-3 md:gap-0">
          {steps.map((item, index) => (
            <div
              key={index}
              className="relative flex gap-5 md:block md:px-8 md:first:pl-0 md:last:pr-0"
            >
              {index < steps.length - 1 && (
                <div
                  aria-hidden="true"
                  className="absolute left-5 top-14 h-[calc(100%+2.5rem)] w-px bg-border md:left-1/2 md:top-8 md:h-px md:w-full"
                />
              )}
              <div className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full bg-background ring-1 ring-border md:mx-auto md:size-16">
                <span className="text-xl font-bold text-foreground md:text-2xl">
                  {item.step}
                </span>
              </div>
              <div className="relative z-10 bg-background pt-1 md:mt-6 md:pt-0 md:text-center">
                <h3 className="font-semibold text-foreground">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}