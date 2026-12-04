"use client";

import Link from "next/link";
import { storyPath } from "@/lib/storySlug";
import type { NewsCategory } from "@/lib/types";

/**
 * The dispatches strip (visual plan Phase 1 — the shell). The old wire
 * ticker's red "LIVE" badge becomes a brass lamp: the gold lamp-dot is the
 * strip's one live light, the label carries the last refresh time when the
 * room knows it, and the strip itself is a navy band with hairline brass
 * rules instead of a floating black bar. Pure CSS marquee, pauses on hover,
 * disabled for reduced-motion users.
 */
export function LiveTicker({
  items,
  label = "LIVE",
  asOf,
}: {
  items: { id: string; title: string; source: string; categories?: NewsCategory[] }[];
  label?: string;
  /** The newest dispatch's timestamp, shown as the lamp's honest caption. */
  asOf?: string;
}) {
  if (items.length === 0) return null;
  const doubled = [...items, ...items];

  return (
    <div className="marquee relative flex items-stretch overflow-hidden border-y border-gold/25 bg-navy-deep/90 text-white">
      <span
        className="z-10 flex shrink-0 items-center gap-2 border-r border-gold/25 px-3 py-2"
        title={asOf ? `Dispatches — refreshed ${asOf}` : "Dispatches"}
      >
        <span
          aria-hidden
          className="lamp-live inline-block h-1.5 w-1.5 rounded-full bg-gold-soft"
        />
        <span className="museum-label-gold">
          {label}
          {asOf ? ` · ${asOf}` : ""}
        </span>
      </span>
      <div className="relative flex flex-1 items-center overflow-hidden">
        <div className="marquee-track py-2">
          {doubled.map((item, i) => (
            <Link
              key={`${item.id}-${i}`}
              href={storyPath(item)}
              className="mx-5 inline-flex items-center gap-2 text-xs text-white/80 transition hover:text-gold-soft"
              style={{ transitionDuration: "var(--dur-control)" }}
              tabIndex={i < items.length ? 0 : -1}
            >
              <span className="museum-label-gold">{item.source}</span>
              <span className="max-w-[420px] truncate">{item.title}</span>
              <span aria-hidden className="text-gold/40">
                •
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
