"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { effectStyle, type Effects } from "@/lib/sites/effects";
import "./motion.css";
import { paletteStyle, type Palette } from "@/lib/sites/design";

export function SectionFrame({ effects, first, children, palette }: {
  effects: Effects; first: boolean; children: ReactNode; palette?: Palette;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const motion = effects.motion ?? "none";
  useEffect(() => {
    const el = ref.current;
    if (!el || first || motion === "none" || !("IntersectionObserver" in window)
      || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Keep server-rendered content visible if scripts are unavailable.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      el.dataset.motion = motion;
      observer.disconnect();
    }, { rootMargin: "80px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [first, motion]);
  return <div className="section-frame" ref={ref} style={{ ...effectStyle(effects), ...paletteStyle(palette ?? {}),
    backgroundColor: palette?.background, color: palette?.ink }}
    data-motion={first ? motion : undefined}>{children}</div>;
}
