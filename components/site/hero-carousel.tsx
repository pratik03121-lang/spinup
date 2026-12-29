"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { SiteImage } from "@/lib/sites/types";

export function HeroCarousel({
  slides,
  priority = false,
}: {
  slides: SiteImage[];
  priority?: boolean;
}) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (paused || hovered || focused || slides.length < 2 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % slides.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [focused, hovered, paused, slides.length]);

  if (!slides.length) return null;

  return (
    <div
      className="t-hero__carousel"
      role="region"
      aria-label="Featured photos"
      aria-roledescription="carousel"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
          setFocused(false);
        }
      }}
    >
      <div className="t-hero__slides" aria-live="off">
        {slides.map((slide, index) => (
          <div
            className={`t-hero__slide${index === active ? " is-active" : ""}`}
            key={slide.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${slides.length}`}
            aria-hidden={index !== active}
          >
            <Image
              src={slide.src}
              alt={slide.alt}
              fill
              priority={priority && index === 0}
              sizes="100vw"
            />
          </div>
        ))}
      </div>
      {slides.length > 1 && (
        <div className="t-hero__controls" role="group" aria-label="Banner controls">
          <button
            type="button"
            className="t-hero__control"
            aria-label="Previous banner image"
            onClick={() => setActive((current) => (current - 1 + slides.length) % slides.length)}
          >
            ‹
          </button>
          <div className="t-hero__indicators" aria-label="Choose banner image">
            {slides.map((slide, index) => (
              <button
                type="button"
                key={slide.id}
                className={`t-hero__indicator${index === active ? " is-active" : ""}`}
                aria-label={`Show banner image ${index + 1}`}
                aria-current={index === active ? "true" : undefined}
                onClick={() => setActive(index)}
              />
            ))}
          </div>
          <button
            type="button"
            className="t-hero__control"
            aria-label="Next banner image"
            onClick={() => setActive((current) => (current + 1) % slides.length)}
          >
            ›
          </button>
          <button
            type="button"
            className="t-hero__control t-hero__pause"
            aria-label={paused ? "Resume banner rotation" : "Pause banner rotation"}
            aria-pressed={paused}
            onClick={() => setPaused((current) => !current)}
          >
            {paused ? "Play" : "Pause"}
          </button>
        </div>
      )}
    </div>
  );
}
