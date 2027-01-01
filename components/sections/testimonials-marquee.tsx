import { Marquee } from "@/components/ui/marquee"

const testimonials = [
  {
    quote: "Exceeded our expectations with innovative designs that brought our vision to life - a truly remarkable creative agency.",
    name: "Samantha Johnson",
    title: "CEO and Co-founder of ABC Company",
    avatar: "/avatars/samantha.jpg",
  },
  {
    quote: "Their ability to capture our brand essence in every project is unparalleled - an invaluable creative collaborator.",
    name: "Isabella Rodriguez",
    title: "CEO and Co-founder of ABC Company",
    avatar: "/avatars/isabella.jpg",
  },
  {
    quote: "Creative geniuses who listen, understand, and craft captivating visuals - an agency that truly understands our needs.",
    name: "Gabrielle Williams",
    title: "CEO and Co-founder of ABC Company",
    avatar: "/avatars/gabrielle.jpg",
  },
  {
    quote: "A refreshing and imaginative agency that consistently delivers exceptional results - highly recommended for any project.",
    name: "Victoria Thompson",
    title: "CEO and Co-founder of ABC Company",
    avatar: "/avatars/victoria.jpg",
  },
  {
    quote: "Their team's artistic flair and strategic approach resulted in remarkable campaigns - a reliable creative partner.",
    name: "John Peter",
    title: "CEO and Co-founder of ABC Company",
    avatar: "/avatars/john.jpg",
  },
  {
    quote: "From concept to execution, their creativity knows no bounds - a game-changer for our brand's success.",
    name: "Natalie Martinez",
    title: "CEO and Co-founder of ABC Company",
    avatar: "/avatars/natalie.jpg",
  },
]

function TestimonialCard({
  quote,
  name,
  title,
  avatar,
}: {
  quote: string
  name: string
  title: string
  avatar: string
}) {
  return (
    <div className="w-80 shrink-0 rounded-xl border bg-card p-6 shadow-sm">
      <span className="text-3xl text-primary">&ldquo;</span>
      <p className="mt-2 text-sm text-muted-foreground">{quote}</p>
      <div className="mt-4 flex items-center gap-3">
        <img
          src={avatar}
          alt={name}
          className="h-9 w-9 rounded-full object-cover"
        />
        <div>
          <p className="text-sm font-medium">{name}</p>
          <p className="text-xs text-muted-foreground">{title}</p>
        </div>
      </div>
    </div>
  )
}

export function TestimonialsMarquee() {
  const firstRow = testimonials.slice(0, testimonials.length / 2)
  const secondRow = testimonials.slice(testimonials.length / 2)

  return (
    <section className="relative py-20">
      <div className="mx-auto max-w-3xl text-center">
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          What people say about our presence.
        </h2>
      </div>

      <div className="relative mt-12 flex flex-col gap-4 overflow-hidden">
        <Marquee pauseOnHover className="[--duration:30s]">
          {firstRow.map((t) => (
            <TestimonialCard key={t.name} {...t} />
          ))}
        </Marquee>
        <Marquee reverse pauseOnHover className="[--duration:30s]">
          {secondRow.map((t) => (
            <TestimonialCard key={t.name} {...t} />
          ))}
        </Marquee>

        {/* fade edges — the effect you saw in the screenshot */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-background"></div>
        <div className="pointer-events-none absolute inset-y-0 right-0 w-1/4 bg-gradient-to-l from-background"></div>
      </div>
    </section>
  )
}
