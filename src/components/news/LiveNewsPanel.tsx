"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { primaryCategory, categoryColor } from "@/lib/categories";
import type { PortalCardData } from "@/lib/rights";
import { storyPath } from "@/lib/storySlug";
import { SmartImage } from "@/components/SmartImage";
import { AtriumSky } from "@/components/atrium/AtriumSky";
import { RefreshButton } from "@/components/portal/RefreshButton";
import type { RefreshResponse } from "@/components/portal/RefreshButton";

import { PostedDate } from "@/components/PostedDate";

const SLIDE_COUNT = 14;
const AUTOPLAY_MS = 6000;
const POLL_MS = 90_000;

function idsOf(cards: PortalCardData[]): Set<string> {
  return new Set(cards.map((c) => c.id));
}

/** Subscribe to the user's reduced-motion preference without setState-in-effect. */
function subscribeReducedMotion(onChange: () => void): () => void {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/**
 * "Latest news" slider + refresh control.
 *
 * - Slider: autoplaying, swipeable, keyboard-navigable carousel of the
 *   newest archived stories; every slide links to /story/{id}.
 * - Refresh: sits right under the slider. Pressing it re-ingests live
 *   sources and updates the slider in place. Older stories are never
 *   removed — the API returns the merged archive.
 * - Auto-poll: quietly checks for newer content every 90s so the page
 *   stays fresh without any interaction.
 */
export function LiveNewsPanel({ initialStories }: { initialStories: PortalCardData[] }) {
  const [stories, setStories] = useState<PortalCardData[]>(initialStories.slice(0, SLIDE_COUNT));
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [freshCount, setFreshCount] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const knownIds = useRef<Set<string>>(idsOf(initialStories));

  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );

  const count = stories.length;

  const goTo = useCallback(
    (next: number) => {
      if (count === 0) return;
      setIndex(((next % count) + count) % count);
    },
    [count],
  );

  // Autoplay (paused on hover/focus, user toggle, or reduced motion).
  const playing = !paused && !userPaused && !reducedMotion && count > 1;
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % count), AUTOPLAY_MS);
    return () => clearTimeout(t);
  }, [index, playing, count]);

  const applyCards = useCallback((cards: PortalCardData[]) => {
    if (!Array.isArray(cards) || cards.length === 0) return;
    const fresh = cards.filter((c) => !knownIds.current.has(c.id)).length;
    knownIds.current = idsOf(cards);
    setStories(cards.slice(0, SLIDE_COUNT));
    setIndex(0);
    setLastUpdated(Date.now());
    setFreshCount((prev) => (fresh > prev ? fresh : 0));
  }, []);

  const onRefreshed = useCallback(
    (data: RefreshResponse) => {
      applyCards(data.cards as PortalCardData[]);
    },
    [applyCards],
  );

  // Silent auto-check for newer content — the page updates itself.
  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const res = await fetch("/api/portal", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { cards?: PortalCardData[] };
        if (data.cards) {
          const newest = data.cards[0]?.id;
          if (newest && !knownIds.current.has(newest)) applyCards(data.cards);
        }
      } catch {
        // Offline or slow — try again next tick.
      }
    }, POLL_MS);
    return () => clearInterval(id);
  }, [applyCards]);

  const slides = stories;

  return (
    <section
      aria-label="Latest news"
      className="ink-gradient relative overflow-hidden border-b border-white/10 text-white"
    >
      {/* The atrium skylight: the institute-at-night sky behind the slider.
          The ink-gradient above stays as the no-WebGL fallback paint. */}
      <AtriumSky />
      <div className="relative mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="live-dot inline-block h-2 w-2 rounded-full bg-emerald-400" aria-hidden />
            <span className="text-[11px] uppercase tracking-[0.3em] text-gold-soft">01 / Latest news</span>
            <span className="rounded-full border border-white/15 px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-white/60">
              {new Set(slides.map((s) => s.source)).size || "…"} sources
            </span>
            <button
              type="button"
              onClick={() => setUserPaused((p) => !p)}
              aria-label={userPaused ? "Play carousel" : "Pause carousel"}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/20 text-[10px] text-white/70 transition hover:border-gold hover:text-gold"
            >
              {userPaused ? "▶" : "❚❚"}
            </button>
          </div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-white/45">
            {lastUpdated ? (
              <>
                Updated <PostedDate at={lastUpdated} withTime className="text-white/45" />
              </>
            ) : (
              "Live feed"
            )}
          </p>
        </div>

        {/* Slider */}
        <div
          className="relative mt-5 overflow-hidden rounded-md border border-white/10 bg-navy-deep shadow-2xl"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const start = touchStartX.current;
            touchStartX.current = null;
            if (start == null) return;
            const delta = (e.changedTouches[0]?.clientX ?? start) - start;
            if (Math.abs(delta) > 48) goTo(index + (delta < 0 ? 1 : -1));
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") goTo(index + 1);
            if (e.key === "ArrowLeft") goTo(index - 1);
          }}
          tabIndex={0}
          role="region"
          aria-roledescription="carousel"
        >
          <div
            className={`flex ${reducedMotion ? "" : "transition-transform duration-700 ease-[cubic-bezier(0.22,0.61,0.36,1)]"}`}
            style={{ transform: `translateX(-${index * 100}%)` }}
          >
            {slides.map((story, i) => {
              const desk = primaryCategory(story.categories);
              const accent = categoryColor(desk);
              const active = i === index;
              return (
                <article
                  key={story.id}
                  className="relative h-[420px] w-full shrink-0 sm:h-[440px]"
                  aria-hidden={!active}
                >
                  <span className="absolute right-4 top-4 z-10 rounded-sm bg-black/45 px-2 py-1 text-[10px] font-medium text-white/85 tnum backdrop-blur-sm">
                    {String(i + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
                  </span>
                  <Link
                    href={storyPath(story)}
                    className="absolute inset-0"
                    tabIndex={active ? 0 : -1}
                    aria-label={story.title}
                  >
                    <SmartImage
                      src={story.imageUrl ?? undefined}
                      alt={story.title}
                      className="h-full w-full object-cover"
                      fallbackLabel={desk}
                      fallbackAccent={accent}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/50 to-black/10" />
                  </Link>
                  <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.16em]">
                      <span className="inline-flex items-center gap-1.5 rounded-sm px-2 py-1" style={{ background: `${accent}33` }}>
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: accent }} />
                        <span className="text-white">{desk}</span>
                      </span>
                      <span className="text-white/60">
                        <PostedDate at={story.publishedAt} withTime className="text-white/60" />
                      </span>
                      {story.score != null && story.score > 0 ? (
                        <span className="text-white/60">▲ {story.score.toLocaleString("en-US")}</span>
                      ) : null}
                      {story.winning ? (
                        <span className="rounded-sm bg-gold/25 px-1.5 py-0.5 text-[9px] font-semibold tracking-[0.12em] text-gold-soft">
                          Winning
                        </span>
                      ) : null}
                    </div>
                    <h3 className="title-shadow mt-3 max-w-4xl font-serif-display text-2xl font-semibold leading-snug text-balance sm:text-4xl sm:leading-tight">
                      <Link
                        href={storyPath(story)}
                        className="hover:text-gold-soft"
                        tabIndex={active ? 0 : -1}
                      >
                        {story.title}
                      </Link>
                    </h3>
                    {story.excerpt ? (
                      <p className="title-shadow mt-2 hidden max-w-3xl text-sm leading-6 text-white/80 line-clamp-2 sm:block">
                        {story.excerpt}
                      </p>
                    ) : null}
                    <div className="mt-4 flex items-center gap-3">
                      <Link
                        href={storyPath(story)}
                        tabIndex={active ? 0 : -1}
                        className="gold-gradient inline-flex items-center gap-2 rounded-sm px-4 py-2 text-xs font-semibold text-navy-deep transition hover:-translate-y-0.5"
                      >
                        Read the full story →
                      </Link>
                      <a
                        href={story.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        tabIndex={active ? 0 : -1}
                        className="text-xs font-medium text-white/70 underline decoration-white/30 underline-offset-4 transition hover:text-gold-soft"
                      >
                        Original ↗
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Autoplay progress */}
          {playing ? (
            <div key={index} className="slider-progress absolute bottom-0 left-0 z-10 h-[3px] w-full bg-gold" aria-hidden />
          ) : null}

          {/* Arrows */}
          <button
            type="button"
            aria-label="Previous story"
            onClick={() => goTo(index - 1)}
            className="absolute left-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/45 text-lg text-white backdrop-blur transition hover:border-gold hover:bg-gold hover:text-navy-deep"
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Next story"
            onClick={() => goTo(index + 1)}
            className="absolute right-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/45 text-lg text-white backdrop-blur transition hover:border-gold hover:bg-gold hover:text-navy-deep"
          >
            ›
          </button>
        </div>

        {/* Dots (mobile) */}
        <div className="mt-4 flex items-center justify-center gap-1.5 sm:hidden">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Go to story ${i + 1}`}
              onClick={() => goTo(i)}
              className={`h-1.5 rounded-full transition-all ${i === index ? "w-6 bg-gold" : "w-1.5 bg-white/30"}`}
            />
          ))}
        </div>

        {/* Thumbnails (desktop) */}
        <div className="mt-4 hidden gap-2 sm:grid" style={{ gridTemplateColumns: `repeat(${Math.min(slides.length, 7)}, minmax(0, 1fr))` }}>
          {slides.slice(0, 7).map((story, i) => (
            <button
              key={story.id}
              type="button"
              onClick={() => goTo(i)}
              className={`group overflow-hidden rounded-sm border text-left transition ${
                i === index ? "border-gold ring-1 ring-gold" : "border-white/10 opacity-60 hover:opacity-100"
              }`}
              aria-label={`Show: ${story.title}`}
            >
              <SmartImage
                src={story.imageUrl ?? undefined}
                alt=""
                className="h-16 w-full object-cover"
                fallbackLabel={primaryCategory(story.categories)}
                fallbackAccent={categoryColor(primaryCategory(story.categories))}
              />
            </button>
          ))}
        </div>

        {/* Refresh right under the slider */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <span onClick={(e) => e.stopPropagation()}>
              <RefreshButton onRefreshed={onRefreshed} />
            </span>
            <p className="text-xs text-white/60" aria-live="polite">
              {freshCount > 0 ? (
                <span className="font-semibold text-gold-soft">+{freshCount} new {freshCount === 1 ? "story" : "stories"} added — older stories kept below</span>
              ) : (
                <span>
                  Pulls the live feeds now; older stories are never removed. Auto-checks for new content every 90s.
                </span>
              )}
            </p>
          </div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-white/40">
            <span>{count} shown · full river <Link href="/#river" className="underline underline-offset-2 hover:text-gold-soft">below</Link></span>
          </p>
        </div>
      </div>
    </section>
  );
}
