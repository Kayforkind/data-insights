"use client";

import Link from "next/link";
import { useState } from "react";

/**
 * The dossier folder (visual plan Phase 2 — the Atrium; component kit #2).
 *
 * Today's briefing sits on the atrium's front desk as a manila folder with
 * a brass tab. The night staff prepared it; the flap is closed. Opening it
 * lifts the flap once — 560ms, the room clock — and the morning briefing is
 * on the desk: the executive summary, the questions worth asking, the
 * themes of the day, and the way into the full report.
 *
 * The flap stays open for the visit (the researcher has read it); it is a
 * real object, not an accordion. Reduced motion opens it without travel.
 */
export type DeskBriefing = {
  date: string; // engraved on the brass tab
  executiveSummary: string;
  keyQuestions: string[];
  topThemes: { theme: string; count: number }[];
  storyCount: number;
  sourceCount: number;
  preparedAt: string; // museum label: when the night staff finished
};

export function DossierFolder({
  briefing,
  eyebrow = "The front desk",
  title = "The morning briefing",
}: {
  briefing: DeskBriefing;
  eyebrow?: string;
  title?: string;
}) {
  const [opened, setOpened] = useState(false);

  return (
    <div className="relative">
      <p className="museum-label mb-3">
        {eyebrow} · prepared overnight, {briefing.preparedAt}
      </p>

      {/* The folder */}
      <div className="folder relative min-h-[180px] select-none" onClick={() => setOpened(true)}>
        {/* Brass tab — the folder's one piece of hardware */}
        <div className="absolute -top-3 left-6 z-20 border border-gold/50 bg-navy-deep px-3 py-1.5 shadow-md">
          <span className="museum-label-gold tnum">{briefing.date}</span>
        </div>

        {/* The drawer/pocket of the folder — the briefing paper inside.
            Everything readable lives in the fold-out so a closed folder
            never shows its contents under the flap. */}
        <div
          className={`paper-card relative z-10 p-5 transition-all`}
          style={{ transitionDuration: "var(--dur-room)", transitionTimingFunction: "var(--ease-room)" }}
          data-open={opened}
        >
          <div data-folded={!opened} className="fold-out space-y-2">
            <div className="flex items-baseline justify-between gap-3 pb-1">
              <h3 className="font-serif-display text-xl font-semibold tracking-tight text-ink">
                {title}
              </h3>
              <span className="museum-label tnum">
                {briefing.storyCount} stories · {briefing.sourceCount} sources
              </span>
            </div>

            <p className="pb-1 font-serif-display text-[15px] leading-7 text-ink-soft">
              {briefing.executiveSummary}
            </p>

            {briefing.keyQuestions.slice(0, 3).map((q, i) => (
              <p key={i} className="flex gap-2 text-[13px] leading-6 text-ink-soft">
                <span aria-hidden className="museum-label-gold shrink-0 pt-0.5">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span>{q}</span>
              </p>
            ))}
            {briefing.topThemes.length > 0 ? (
              <p className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="museum-label mr-1">Themes:</span>
                {briefing.topThemes.slice(0, 4).map((t) => (
                  <span
                    key={t.theme}
                    className="border border-rule bg-surface-2 px-2 py-0.5 text-[11px] text-ink-soft"
                  >
                    {t.theme} <span className="tnum text-muted">{t.count}</span>
                  </span>
                ))}
              </p>
            ) : null}
            <Link
              href="/report"
              className="mt-3 inline-flex items-center gap-2 border border-gold/60 px-3.5 py-2 text-[13px] font-semibold text-gold transition hover:bg-gold hover:text-navy-deep"
              style={{ transitionDuration: "var(--dur-control)" }}
            >
              Open the full briefing →
            </Link>
          </div>
        </div>

        {/* The flap — covers the whole folder until opened; opens once,
            the way a real folder behaves (the plan forbids the accordion). */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpened(true);
          }}
          aria-expanded={opened}
          className={`folder-flap absolute inset-0 z-30 flex min-h-[inherit] cursor-pointer flex-col items-center justify-center gap-2 border border-rule bg-surface-2 text-center ${opened ? "flap-open" : ""}`}
        >
          <span className="font-serif-display text-lg font-semibold text-ink">
            Today&apos;s briefing is ready
          </span>
          <span className="museum-label">
            {opened ? "Opened — the briefing is on the desk" : "Open the folder"}
          </span>
        </button>
      </div>
    </div>
  );
}
