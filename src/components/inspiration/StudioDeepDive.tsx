"use client";

import { useState, useCallback, Fragment } from "react";
import type { StudioIdeaChecked } from "./HallOfFame";

/**
 * Expandable deep-dive for each studio idea. The collapsed card shows the
 * summary; expanding reveals a build sketch, the full market-check evidence,
 * and a pressure-test checklist the visitor can use to validate the idea.
 *
 * This is deliberately a client component: expand/collapse is local UI state
 * that should not trigger a server round-trip.
 */

const PRESSURE_TEST_ITEMS = [
  "Can you name the exact user who has this problem today?",
  "Does the market check show a direct competitor already doing this?",
  "Can a small team build the first version in under 90 days?",
  "Is there a credible distribution channel that reaches the audience?",
  "What is the single strongest reason this fails — and is it survivable?",
  "Does this idea depend on the leader's specific advantages (capital, network, brand)?",
] as const;

export function StudioDeepDive({ idea, index }: { idea: StudioIdeaChecked; index: number }) {
  const [expanded, setExpanded] = useState(false);
  const toggle = useCallback(() => setExpanded((prev) => !prev), []);

  return (
    <article className="paper-card overflow-hidden">
      <div className="grid lg:grid-cols-[64px_1fr_300px]">
        {/* Numeral */}
        <div className="hidden items-start justify-center border-b border-rule bg-navy-deep py-6 lg:flex lg:border-b-0 lg:border-r">
          <span className="font-serif-display text-4xl text-gold tnum">{String(index + 1).padStart(2, "0")}</span>
        </div>

        {/* The idea summary — always visible */}
        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h3 className="font-serif-display text-2xl font-semibold text-ink sm:text-3xl">{idea.name}</h3>
            <span className="rounded-full border border-rule bg-surface-2 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">{idea.format}</span>
          </div>
          <div className="mt-5 grid gap-5 md:grid-cols-3">
            <div><div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-gold">The problem</div><p className="mt-1.5 text-[12.5px] leading-5 text-ink">{idea.problem}</p></div>
            <div><div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-gold">The build</div><p className="mt-1.5 text-[12.5px] leading-5 text-ink-soft">{idea.build}</p></div>
            <div><div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-gold">The trigger</div><p className="mt-1.5 text-[12.5px] leading-5 text-muted">{idea.trigger}</p></div>
          </div>
          <div className="mt-6 grid gap-4 border-t border-rule pt-4 sm:grid-cols-3 text-[11.5px] leading-5">
            <p className="text-muted"><span className="font-semibold uppercase tracking-[0.1em] text-ink-soft">For </span> {idea.audience}</p>
            <p className="text-muted"><span className="font-semibold uppercase tracking-[0.1em] text-ink-soft">Distribution </span> {idea.distribution}</p>
            <p className="text-muted"><span className="font-semibold uppercase tracking-[0.1em] text-ink-soft">Risks </span> {idea.risks}</p>
          </div>

          {/* Expand toggle */}
          <button
            onClick={toggle}
            className="mt-5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-gold transition hover:text-gold-soft"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full border border-gold/50 text-[10px]">
              {expanded ? "−" : "+"}
            </span>
            {expanded ? "Close deep-dive" : "Open deep-dive — build sketch, market evidence, pressure test"}
          </button>

          {/* Deep-dive content */}
          {expanded && (
            <div className="mt-6 space-y-6 border-t border-rule pt-6">
              {/* Build sketch */}
              <div className="rounded-md border border-rule bg-surface p-5">
                <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-gold">Build sketch</div>
                <p className="mt-2 text-[12.5px] leading-6 text-ink-soft">{idea.build}</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-3 text-[11px] leading-5">
                  <div className="rounded-sm border border-rule bg-surface-2 p-3">
                    <div className="text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">MVP scope</div>
                    <p className="mt-1 text-ink-soft">The thinnest version that lets one user experience the core value.</p>
                  </div>
                  <div className="rounded-sm border border-rule bg-surface-2 p-3">
                    <div className="text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">First metric</div>
                    <p className="mt-1 text-ink-soft">What single number tells you it's working before it's polished?</p>
                  </div>
                  <div className="rounded-sm border border-rule bg-surface-2 p-3">
                    <div className="text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">90-day test</div>
                    <p className="mt-1 text-ink-soft">What can be proven or killed within one quarter?</p>
                  </div>
                </div>
              </div>

              {/* Market evidence */}
              {idea.marketCheck && (
                <div className="rounded-md border border-rule bg-surface p-5">
                  <div className="flex items-center justify-between">
                    <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-gold">Market-check evidence</div>
                    <span className={`rounded-full border px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.08em] ${MARKET_STYLES[idea.marketCheck.status] ?? "border-rule text-muted"}`}>
                      {idea.marketCheck.status.replace("-", " ")}
                    </span>
                  </div>
                  <p className="mt-3 text-[12px] leading-6 text-ink-soft">{idea.marketCheck.summary}</p>
                  {idea.marketCheck.sources.length > 0 && (
                    <div className="mt-4 space-y-2.5">
                      {idea.marketCheck.sources.map((source, srcIndex) => (
                        <a
                          key={source.url}
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group block rounded-sm border border-rule bg-surface-2 p-3 transition hover:border-gold/60"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <span className="line-clamp-2 text-[12px] leading-5 text-ink group-hover:text-gold">{source.title}</span>
                            <span className="shrink-0 text-[9px] uppercase tracking-[0.08em] text-muted">{new URL(source.url).hostname.replace(/^www\./, "")} ↗</span>
                          </div>
                          {source.snippet && <p className="mt-1 line-clamp-2 text-[10.5px] leading-4 text-muted">{source.snippet}</p>}
                        </a>
                      ))}
                    </div>
                  )}
                  <p className="mt-3 text-[9.5px] uppercase tracking-[0.1em] text-muted/70">
                    checked {new Date(idea.marketCheck.searchedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · shallow public search — a starting point, not a verdict
                  </p>
                </div>
              )}

              {/* Pressure-test checklist */}
              <div className="rounded-md border border-rule bg-surface p-5">
                <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-gold">Pressure-test checklist</div>
                <p className="mt-1.5 text-[11px] leading-5 text-muted">Six questions to ask before building. If three or more are "no," the idea needs rework.</p>
                <ul className="mt-4 space-y-2.5">
                  {PRESSURE_TEST_ITEMS.map((item, itemIndex) => (
                    <li key={itemIndex} className="flex items-start gap-3 text-[12px] leading-5 text-ink-soft">
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border border-rule bg-surface-2 text-[8px] text-muted">
                        {itemIndex + 1}
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Provenance */}
              <div className="flex items-center gap-2 border-t border-rule pt-4 text-[10px] uppercase tracking-[0.1em] text-muted/70">
                <span className="h-1.5 w-1.5 rounded-full bg-gold/60" />
                Inspired by the leader's documented pattern — not endorsed by them
              </div>
            </div>
          )}
        </div>

        {/* Market check panel — always visible */}
        <div className="border-t border-rule bg-surface-2 p-5 lg:border-l lg:border-t-0">
          <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Live market check</div>
          {idea.marketCheck ? (
            <>
              <div className="mt-2.5">
                <span className={`rounded-full border px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.08em] ${MARKET_STYLES[idea.marketCheck.status] ?? "border-rule text-muted"}`}>
                  {idea.marketCheck.status.replace("-", " ")}
                </span>
              </div>
              <p className="mt-2.5 text-[11.5px] leading-5 text-ink-soft">{idea.marketCheck.summary}</p>
              {idea.marketCheck.sources.length > 0 ? (
                <div className="mt-3 space-y-1.5 border-t border-rule pt-3">
                  {idea.marketCheck.sources.slice(0, 3).map((source) => (
                    <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" className="block line-clamp-2 text-[10.5px] leading-4 text-gold underline underline-offset-2">{source.title} ↗</a>
                  ))}
                </div>
              ) : null}
              <p className="mt-3 text-[9.5px] uppercase tracking-[0.1em] text-muted/70">
                checked {new Date(idea.marketCheck.searchedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · shallow search
              </p>
            </>
          ) : (
            <p className="mt-2.5 text-[11.5px] leading-5 text-muted">Check pending — the next research pass runs the brief public search automatically.</p>
          )}
        </div>
      </div>
    </article>
  );
}

const MARKET_STYLES: Record<string, string> = {
  "similar-exists": "border-gold/60 bg-gold/10 text-gold",
  "partially-served": "border-indigo/50 bg-indigo/10 text-indigo",
  "white-space": "border-emerald-500/50 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300",
  unverified: "border-dashed border-rule text-muted",
};
