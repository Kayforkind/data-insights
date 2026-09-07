"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The dial (visual plan Phase 5 — the Observatory; component kit #4).
 *
 * A serif tabular numeral that counts up on first reveal (560ms, the object
 * clock) over a needle arc. The honesty rule from the plan: a dial only
 * exists where a real number backs it — the numeral is the real value and
 * the needle shows that value's real position on a declared scale (0..max).
 * Reduced motion: the numeral appears at full value, needle set directly.
 */
export function Dial({
  value,
  max,
  label,
  sub,
  decimals = 0,
  suffix,
}: {
  value: number;
  max: number;
  label: string;
  sub?: string;
  decimals?: number;
  suffix?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(0);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setShown(value);
      setRevealed(true);
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        setRevealed(true);
        // Count up on the object clock: 560ms, ease-out.
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / 560);
          const eased = 1 - Math.pow(1 - t, 3);
          setShown(value * eased);
          if (t < 1) requestAnimationFrame(tick);
          else setShown(value);
        };
        requestAnimationFrame(tick);
      },
      { rootMargin: "-40px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [value]);

  // Needle: the value's real position on the declared scale, mapped onto
  // a -70deg..+70deg sweep. Clamped, never decorative.
  const angle = -70 + Math.min(1, Math.max(0, value / max)) * 140;

  return (
    <div ref={ref} className="flex flex-col items-center px-3 py-4 text-center">
      <div className="font-serif-display text-[30px] font-semibold leading-none text-ink tnum">
        {shown.toFixed(decimals)}
        {suffix ? <span className="text-[18px] text-ink-soft">{suffix}</span> : null}
      </div>
      {/* The needle arc */}
      <svg viewBox="0 0 100 34" className="mt-2 w-full max-w-[130px]" aria-hidden>
        <path d="M 8 30 A 42 42 0 0 1 92 30" fill="none" stroke="var(--rule)" strokeWidth="1.5" />
        {[0, 35, 70, 105, 140].map((deg) => {
          const rad = ((deg - 70) * Math.PI) / 180;
          const x1 = 50 + Math.sin(rad) * 38;
          const y1 = 30 - Math.cos(rad) * 38;
          const x2 = 50 + Math.sin(rad) * 42;
          const y2 = 30 - Math.cos(rad) * 42;
          return <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--gold)" strokeWidth="1" opacity="0.55" />;
        })}
        <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: "50px 30px", transition: revealed ? "none" : undefined }}>
          <line x1="50" y1="30" x2="50" y2="6" stroke="var(--gold)" strokeWidth="2" />
          <circle cx="50" cy="30" r="2.5" fill="var(--gold)" />
        </g>
      </svg>
      <div className="museum-label mt-2">{label}</div>
      {sub ? <div className="mt-0.5 text-[11px] text-muted">{sub}</div> : null}
    </div>
  );
}
