import type { ReactNode } from "react"
import { Card, CardContent } from "@/components/ui/card"

export type FeatureBentoItem = {
  title: string
  description: string
  imageSlot: ReactNode
}

type FeatureBentoProps = {
  features: FeatureBentoItem[]
}

const tileClasses = [
  "col-span-1 row-span-1 @[30rem]:col-span-2 @[48rem]:row-span-2",
  "col-span-1 row-span-1 @[30rem]:col-span-2",
  "col-span-1 row-span-1",
  "col-span-1 row-span-1",
  "col-span-1 row-span-1",
  "col-span-1 row-span-1",
]

export function FeatureBento({ features }: FeatureBentoProps) {
  return (
    <section className="@container w-full" aria-label="Features">
      <div className="grid grid-cols-1 gap-4 @[30rem]:grid-cols-2 @[48rem]:grid-cols-4">
        {features.slice(0, 6).map((feature, index) => (
          <Card
            key={`${feature.title}-${index}`}
            className={`group overflow-hidden border-border bg-card transition duration-300 hover:-translate-y-0.5 hover:scale-[1.01] hover:border-foreground/25 ${tileClasses[index] ?? ""}`}
          >
            <div className="relative flex min-h-40 items-center justify-center overflow-hidden bg-muted/60 p-6 @[48rem]:min-h-44">
              <div className="absolute inset-0 bg-gradient-to-br from-muted via-muted/60 to-card" />
              <div className="relative z-10 flex h-full w-full items-center justify-center">
                {feature.imageSlot}
              </div>
            </div>
            <CardContent className="space-y-2 p-5">
              <h3 className="font-semibold leading-tight text-card-foreground">
                {feature.title}
              </h3>
              <p className="text-sm leading-6 text-muted-foreground">
                {feature.description}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  )
}