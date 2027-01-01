import Image from "next/image";

export type Project = {
  title: string;
  script: string;
  href: string;
  image: string;
};

/**
 * NOTE on the white-line compositor artifact:
 * The section gets its own paint/stacking context via `contain: paint`
 * + `isolation: isolate`. This forces the browser to treat it as an
 * independent GPU compositing layer with a clipped paint boundary, so a
 * stale tile edge from the section above can't bleed through when the
 * layer is re-promoted after a tab switch + arrow-key scroll.
 * `overflow: hidden` alone wasn't enough because it doesn't establish
 * containment — this does. If it still reproduces, next thing to try
 * is forcing a dedicated layer with `transform: translateZ(0)` on this
 * same node (try contain/isolation first — cheaper, doesn't fight text
 * rendering like a forced layer sometimes does).
 */
const cardContainmentStyle: React.CSSProperties = {
  background: "var(--portfolio-bg)",
  marginBottom: "-1px",
  contain: "paint",
  isolation: "isolate",
};

export function ProjectCard({ project, priority = false }: { project: Project; priority?: boolean }) {
  return (
    <section className="relative flex w-full min-h-screen" style={cardContainmentStyle}>
      <a
        href={project.href}
        target="_blank"
        rel="noopener noreferrer"
        className="group relative flex w-full min-h-screen items-center justify-center overflow-hidden project-link"
      >
        <Image
          src={project.image}
          alt={project.title}
          fill
          priority={priority}
          sizes="100vw"
          className="object-cover object-center transition-transform duration-[1400ms] ease-out group-hover:scale-[1.04]"
          style={{ background: "var(--portfolio-bg)" }}
        />
        <div
          className="absolute inset-0 transition-colors duration-700"
          style={{ backgroundColor: "var(--project-overlay-color)" }}
          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--project-overlay-hover-color)")}
          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "var(--project-overlay-color)")}
        />
        <div className="relative z-10 text-center px-6 max-w-2xl mx-auto">
          <h3
            className="text-[clamp(1rem,12vw,8rem)] font-extrabold uppercase leading-[0.85] tracking-[-0.03em]"
            style={{ color: "var(--project-title-color)", textShadow: "0 2px 24px var(--project-title-shadow-color)" }}
          >
            {project.title}
          </h3>
          <p
            className="mt-2 font-[family-name:var(--font-portfolio-script)] text-[clamp(3.5rem,10vw,9rem)] tracking-[0.045em] leading-none"
            style={{ textShadow: "0 2px 12px var(--project-script-shadow-color)" }}
          >
            {project.script}
          </p>
        </div>
      </a>
    </section>
  );
}