"use client";

import { useEffect, useRef } from "react";

/**
 * The reading lamp (visual plan Phase 4 — the Briefing Room).
 *
 * A thin gold line at the top of the page that fills as the visitor reads —
 * the room's lamp warming over the spread. Scroll-driven, so it only moves
 * when the reader moves; rAF-throttled and transform-only, so it never
 * causes layout work.
 */
export function ReadingProgress() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    // A single transform write per scroll event — cheaper than the event
    // itself, so no rAF indirection (which also starves when the tab is
    // hidden, leaving the lamp frozen at its last position).
    const update = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      bar.style.transform = `scaleX(${progress})`;
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5">
      <div
        ref={barRef}
        className="h-full w-full origin-left bg-gradient-to-r from-gold to-gold-soft"
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  );
}
