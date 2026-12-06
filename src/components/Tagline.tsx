"use client";
import React, { useEffect, useRef } from "react";
import { useStore } from "@/lib/store";

/**
 * Tagline reveal (ai-design-skills B11): each word starts muted and
 * activates to full color, in reading order, as it crosses a trigger
 * line while the section scrolls into view. IntersectionObserver per
 * word; under prefers-reduced-motion the final state shows at once.
 */
export default function Tagline() {
  const { t } = useStore();
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const words = el.querySelectorAll<HTMLElement>(".tagline-word");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      words.forEach((w) => w.classList.add("on"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("on");
            io.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -38% 0px", threshold: 0 }
    );
    words.forEach((w) => io.observe(w));
    return () => io.disconnect();
  }, [t.tagline]);

  return (
    <section className="tagline-section" aria-label="tagline">
      <p className="tagline" ref={ref}>
        {t.tagline.split(" ").map((word, i) => (
          <React.Fragment key={i}>
            <span className="tagline-word">{word}</span>{" "}
          </React.Fragment>
        ))}
      </p>
    </section>
  );
}
