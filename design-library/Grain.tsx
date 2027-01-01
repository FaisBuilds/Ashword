"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

function buildGrainSVG(fillColor: string) {
  const encodedFill = fillColor.startsWith("#")
    ? `%23${fillColor.slice(1)}`
    : fillColor;
  return `url("data:image/svg+xml,%3Csvg viewBox='0 0 512 512' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' fill='${encodedFill}' opacity='0.35'/%3E%3C/svg%3E")`;
}

/**
 * GRAIN — noise texture overlay. Reads --grain-color from CSS at mount
 * time; opacity is controlled via the `opacityVar` CSS variable so each
 * usage site can theme it independently (e.g. --grain-opacity-hero).
 */
export function Grain({
  className,
  opacityVar = "--grain-opacity-default",
}: {
  className?: string;
  opacityVar?: string;
}) {
  const grainRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const color = getComputedStyle(document.documentElement)
      .getPropertyValue("--grain-color")
      .trim();
    if (color && grainRef.current) {
      grainRef.current.style.backgroundImage = buildGrainSVG(color);
    }
  }, []);

  return (
    <div
      ref={grainRef}
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 mix-blend-overlay", className)}
      style={{
        backgroundImage: buildGrainSVG("#000000"),
        opacity: `var(${opacityVar})`,
      }}
    />
  );
}