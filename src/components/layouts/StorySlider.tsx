"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SmartImage } from "@/components/SmartImage";
import { CategoryChip } from "@/components/layouts/LayoutBits";
import { PostedDate } from "@/components/PostedDate";
import type { PortalCardData } from "@/lib/rights";
import { SOURCES } from "@/lib/types";

function sourceLabel(id: PortalCardData["source"]): string {
  return SOURCES[id]?.label ?? id;
}

/**
 * The story slider (Fusion homepage, position 0).
 *
 * A modern auto-advancing hero carousel over the day's top stories:
 * full-bleed art, gradient scrim, category chip, headline, "Read" CTA —
 * with a thumbnail filmstrip below that doubles as the control surface.
 *
 * Client component (the only interactive block on the page): pauses on
 * hover, respects prefers-reduced-motion, syncs the filmstrip highlight
 * with the active slide, and degrades to a plain stack without JS.
 */
export function StorySlider({ stories }: { stories: PortalCardData[] }) {
  const slides = stories.slice(0, 6);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const next = useCallback(() => setActive((a) => (a + 1) % slides.length), [slides.length]);

  useEffect(() => {
    if (paused || reduced.current || slides.length < 2) return;
    const t = setInterval(next, 6_000);
    return () => clearInterval(t);
  }, [paused, next, slides.length]);

  if (slides.length === 0) return null;
  const current = slides[active] ?? slides[0];

  return (
    <section
      aria-label="Top stories"
      className="relative bg-navy-deep"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Stage */}
      <div className="relative h-[420px] overflow-hidden sm:h-[480px] lg:h-[560px]">
        {slides.map((card, i) => (
          <Link
            key={card.id}
            href={`/story/${card.id}`}
            aria-hidden={i !== active}
            tabIndex={i === active ? 0 : -1}
            className={`absolute inset-0 transition-opacity duration-700 ${
              i === active ? "z-10 opacity-100" : "z-0 opacity-0"
            }`}
          >
            {card.imageUrl ? (
              <SmartImage
                src={card.imageUrl}
                alt={card.title}
                className="h-full w-full object-cover"
                fallbackLabel={sourceLabel(card.source)}
              />
            ) : (
              <div
                className="flex h-full w-full items-end p-8 sm:p-12"
                style={{ background: "linear-gradient(150deg, #1b2b4d 0%, #0f1c33 70%)" }}
              >
                <span className="font-serif-display text-[10px] uppercase tracking-[0.3em] text-gold/70">
                  {sourceLabel(card.source)}
                </span>
              </div>
            )}
            {/* Scrim: left-to-right readability gradient */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b1526] via-[#0b1526]/55 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0b1526]/70 via-transparent to-transparent" />

            <div className="absolute bottom-0 left-0 max-w-3xl p-8 sm:p-12">
              <div className="flex flex-wrap items-center gap-2.5">
                <CategoryChip card={card} />
                {card.impactScore != null ? (
                  <span className="rounded-full border border-gold/50 bg-gold/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-gold-soft tnum">
                    Impact {card.impactScore}/100
                  </span>
                ) : null}
              </div>
              <h2 className="mt-3 font-serif-display text-2xl font-semibold leading-tight text-white drop-shadow-sm sm:text-4xl lg:text-5xl">
                {card.title}
              </h2>
              <p className="mt-2 line-clamp-2 max-w-2xl text-[13px] leading-6 text-white/80 sm:text-[15px]">
                {card.dek}
              </p>
              {card.insight ? (
                <p className="mt-2 line-clamp-1 max-w-2xl border-l-2 border-gold/80 pl-3 text-[12.5px] leading-5 text-gold-soft">
                  <span className="mr-1.5 text-[10px] font-semibold uppercase tracking-[0.1em]">◆ Insight</span>
                  {card.insight}
                </p>
              ) : null}
              <div className="mt-4 flex items-center gap-4">
                <span className="gold-gradient rounded-sm px-5 py-2.5 text-[12.5px] font-semibold text-navy-deep">
                  Read the story →
                </span>
                <span className="text-[10.5px] uppercase tracking-[0.18em] text-white/70">
                  {sourceLabel(card.source)} · <PostedDate at={card.publishedAt} />
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Filmstrip: thumbnails double as navigation */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto border-t border-white/10 bg-[#0b1526] px-4 py-3 sm:px-8">
        {slides.map((card, i) => (
          <button
            key={card.id}
            onClick={() => setActive(i)}
            aria-label={`Show: ${card.title}`}
            aria-current={i === active}
            className={`relative h-14 w-24 shrink-0 overflow-hidden border transition ${
              i === active ? "border-gold" : "border-transparent opacity-60 hover:opacity-100"
            }`}
          >
            {card.imageUrl ? (
              <SmartImage
                src={card.imageUrl}
                alt=""
                className="h-full w-full object-cover"
                fallbackLabel={sourceLabel(card.source)}
              />
            ) : (
              <span className="flex h-full w-full items-center justify-center bg-[#16264a] px-1 text-center text-[8px] uppercase tracking-wider text-white/70">
                {sourceLabel(card.source)}
              </span>
            )}
            {i === active ? <span className="absolute inset-x-0 bottom-0 h-0.5 bg-gold" /> : null}
          </button>
        ))}
      </div>
    </section>
  );
}
