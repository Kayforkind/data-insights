"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PostedDate } from "@/components/PostedDate";
import type {
  AnalyticsDomain,
  CorpusAnalyticsSummary,
  QuantitativeFact,
  StorylineTrend,
  StoryScatterPoint,
} from "@/lib/storyTrendAnalytics";

const DOMAINS: readonly AnalyticsDomain[] = [
  "All",
  "Tech & AI",
  "Markets & Money",
  "Gov & Policy",
  "Jobs & Business",
  "Demographics & Data",
  "Science & Climate",
];

function MiniSparkBars({ counts, color }: { counts: readonly number[]; color: string }) {
  const max = Math.max(1, ...counts);
  return (
    <svg
      viewBox="0 0 56 18"
      className="h-4 w-14 shrink-0"
      role="img"
      aria-label={`7-day storyline counts: ${counts.join(", ")}`}
    >
      {counts.map((c, idx) => {
        const h = c === 0 ? 2 : Math.max(4, Math.round((c / max) * 16));
        return (
          <rect
            key={idx}
            x={idx * 8}
            y={18 - h}
            width="5"
            height={h}
            rx="1"
            fill={c === 0 ? "currentColor" : color}
            opacity={c === 0 ? 0.16 : 0.85}
          />
        );
      })}
    </svg>
  );
}

export function StoryDrivenAnalytics({
  storylines,
  scatterPoints,
  facts,
  summary,
  compact = false,
}: {
  storylines: readonly StorylineTrend[];
  scatterPoints: readonly StoryScatterPoint[];
  facts: readonly QuantitativeFact[];
  summary: CorpusAnalyticsSummary;
  compact?: boolean;
}) {
  const [domain, setDomain] = useState<AnalyticsDomain>("All");
  const [selectedPointId, setSelectedPointId] = useState<string | null>(
    scatterPoints[0]?.id ?? null,
  );

  const visibleStorylines = useMemo(
    () =>
      domain === "All"
        ? storylines
        : storylines.filter((s) => s.domain === domain),
    [storylines, domain],
  );

  const visibleScatter = useMemo(
    () =>
      domain === "All"
        ? scatterPoints
        : scatterPoints.filter((p) => p.domain === domain),
    [scatterPoints, domain],
  );

  const visibleFacts = useMemo(
    () =>
      domain === "All"
        ? facts
        : facts.filter((f) => f.domain === domain),
    [facts, domain],
  );

  const activePoint =
    visibleScatter.find((p) => p.id === selectedPointId) ?? visibleScatter[0] ?? null;

  return (
    <div className="space-y-8">
      {/* KPI Telemetry Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="paper-card p-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
            24h Story Velocity
          </div>
          <div className="mt-1 font-serif-display text-2xl font-bold text-ink tnum">
            {summary.stories24h.toLocaleString("en-US")}
          </div>
          <div className="text-[11px] text-muted">Active dispatches analyzed in 24h</div>
        </div>
        <div className="paper-card p-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
            Hard-Data Signals
          </div>
          <div className="mt-1 font-serif-display text-2xl font-bold text-gold-ink tnum">
            {summary.quantitativeCount.toLocaleString("en-US")}
          </div>
          <div className="text-[11px] text-muted">Stories carrying $, %, headcount or scale</div>
        </div>
        <div className="paper-card p-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
            Multi-Source Events
          </div>
          <div className="mt-1 font-serif-display text-2xl font-bold text-indigo tnum">
            {summary.corroboratedCount.toLocaleString("en-US")}
          </div>
          <div className="text-[11px] text-muted">Corroborated across independent desks</div>
        </div>
        <div className="paper-card p-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
            Opportunity Blueprints
          </div>
          <div className="mt-1 font-serif-display text-2xl font-bold text-emerald-700 dark:text-emerald-300 tnum">
            {summary.ideasCount.toLocaleString("en-US")}
          </div>
          <div className="text-[11px] text-muted">
            <Link href="/ideas" className="underline hover:text-gold-ink">
              Sparked from real stories →
            </Link>
          </div>
        </div>
      </div>

      {/* Domain Filter Rail */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
        <div className="flex flex-wrap gap-1.5">
          {DOMAINS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDomain(d)}
              className={`rounded-full px-3 py-1.5 text-[11.5px] font-medium transition ${
                domain === d
                  ? "bg-navy text-white"
                  : "border border-rule bg-surface text-ink-soft hover:border-gold hover:text-gold-ink"
              }`}
            >
              {d}
            </button>
          ))}
        </div>
        {!compact ? null : (
          <Link
            href="/analytics"
            className="text-xs font-semibold text-gold-ink hover:underline"
          >
            Open Full Data Analytics &amp; Money Flows Hub →
          </Link>
        )}
      </div>

      {/* Visual 1 — Story-Wise Trend Velocity & Relevant-Stories Chart */}
      <section className="paper-card p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-3">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold">
              Story-Driven Trend Chart · Relevant Stories Per Storyline
            </div>
            <h3 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
              Active Storylines Ranked by Velocity, Impact &amp; Corroboration
            </h3>
          </div>
          <span className="text-[11px] text-muted">
            Every bar links directly to the real stories and sparked opportunities behind it
          </span>
        </div>

        {visibleStorylines.length > 0 ? (
          <div className="mt-4 divide-y divide-rule">
            {visibleStorylines.map((line) => (
              <div key={line.id} className="py-4">
                <div className="grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] lg:items-center">
                  {/* Storyline title + desk + corroborating sources */}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="rounded-sm px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white"
                        style={{ background: line.color }}
                      >
                        {line.desk}
                      </span>
                      <span className="text-[11px] font-semibold text-ink-soft tnum">
                        {line.storyCount} relevant {line.storyCount === 1 ? "story" : "stories"}
                      </span>
                      <span className="text-[11px] text-muted tnum">
                        · {line.corroboratingSources.length}{" "}
                        {line.corroboratingSources.length === 1 ? "source" : "sources"}
                      </span>
                    </div>
                    <h4 className="mt-1.5 font-serif-display text-lg font-semibold leading-snug text-ink">
                      {line.trendHref ? (
                        <Link href={line.trendHref} className="transition hover:text-gold-ink">
                          {line.title}
                        </Link>
                      ) : (
                        <Link
                          href={line.relevantStories[0]?.href ?? "/trends"}
                          className="transition hover:text-gold-ink"
                        >
                          {line.title}
                        </Link>
                      )}
                    </h4>
                  </div>

                  {/* Momentum & Impact visual bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10.5px] text-muted tnum">
                      <span>Velocity {line.momentumScore}/100</span>
                      <span>Avg Impact {line.avgImpact}/100</span>
                    </div>
                    <div className="relative h-3 w-full overflow-hidden rounded-sm bg-surface-3">
                      <div
                        className="h-full rounded-sm transition-all"
                        style={{
                          width: `${Math.max(8, line.momentumScore)}%`,
                          background: line.color,
                        }}
                      />
                      <span
                        className="absolute inset-y-0 w-0.5 bg-gold"
                        style={{ left: `${Math.min(98, line.avgImpact)}%` }}
                        title={`Average Impact: ${line.avgImpact}/100`}
                      />
                    </div>
                  </div>

                  {/* 7-day sparkline */}
                  <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.12em] text-muted">
                    <span>7d</span>
                    <MiniSparkBars counts={line.dailyCounts} color={line.color} />
                  </div>
                </div>

                {/* Inline Relevant Stories Driving This Trend */}
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {line.relevantStories.map((st) => (
                    <Link
                      key={st.id}
                      href={st.href}
                      className="flex items-start justify-between gap-2 rounded-sm border border-rule bg-surface-2/50 px-3 py-2 text-[12px] transition hover:border-gold hover:bg-surface"
                    >
                      <span className="min-w-0">
                        <span className="block font-medium leading-snug text-ink line-clamp-1">
                          ▸ {st.title}
                        </span>
                        <span className="mt-0.5 block text-[10.5px] text-muted">
                          {st.sourceLabel} · <PostedDate at={st.publishedAt} />
                        </span>
                      </span>
                      <span className="shrink-0 rounded-sm bg-gold/10 px-1.5 py-0.5 text-[10px] font-semibold text-gold-ink tnum">
                        {st.impactScore}
                      </span>
                    </Link>
                  ))}
                </div>

                {line.sparkedIdeas.length > 0 ? (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="font-semibold uppercase tracking-[0.12em] text-emerald-700 dark:text-emerald-300">
                      Sparked Opportunity:
                    </span>
                    {line.sparkedIdeas.map((idea) => (
                      <Link
                        key={idea.id}
                        href={idea.href}
                        className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                      >
                        💡 {idea.title} ({idea.conviction}) →
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-muted">
            No active storylines in this domain filter yet — switch to All to inspect every cluster.
          </p>
        )}
      </section>

      {/* Visual 2 — Interactive 2D Story Impact × Velocity Scatter Matrix */}
      <section className="paper-card p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-3">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold">
              Interactive Signal Matrix · Click Any Plotted Story
            </div>
            <h3 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
              Story Impact vs. Multi-Source Velocity
            </h3>
          </div>
          <span className="text-[11px] text-muted">
            Top-right quadrant = highest impact + strongest cross-source momentum
          </span>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-[1.45fr_1fr]">
          <div className="rounded-sm border border-rule bg-surface-2/40 p-3">
            <svg
              viewBox="0 0 520 280"
              className="h-auto w-full"
              role="img"
              aria-label="Interactive scatter plot of stories by Impact Score versus Velocity"
            >
              {/* Grid lines */}
              {[0, 1, 2, 3, 4].map((i) => {
                const y = 24 + i * 54;
                const x = 44 + i * 114;
                return (
                  <g key={i}>
                    <line
                      x1="44"
                      y1={y}
                      x2="500"
                      y2={y}
                      stroke="currentColor"
                      opacity="0.1"
                      strokeDasharray="3 3"
                    />
                    <line
                      x1={x}
                      y1="24"
                      x2={x}
                      y2="240"
                      stroke="currentColor"
                      opacity="0.1"
                      strokeDasharray="3 3"
                    />
                  </g>
                );
              })}

              {/* Quadrant highlight */}
              <rect
                x="272"
                y="24"
                width="228"
                height="108"
                fill="#b88b3d"
                opacity="0.06"
              />
              <text
                x="494"
                y="38"
                textAnchor="end"
                fontSize="9.5"
                fill="#b88b3d"
                fontWeight="700"
              >
                HIGH-CONVICTION ACTION ZONE
              </text>

              {/* Axis labels */}
              <text x="272" y="270" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.65">
                Assessed Impact Score (40 → 100)
              </text>
              <text
                x="14"
                y="132"
                textAnchor="middle"
                fontSize="10"
                fill="currentColor"
                opacity="0.65"
                transform="rotate(-90 14 132)"
              >
                Velocity &amp; Corroboration
              </text>

              {/* Story bubbles */}
              {visibleScatter.map((pt) => {
                const cx = 44 + ((pt.impact - 40) / 60) * 450;
                const cy = 240 - (pt.velocity / 100) * 212;
                const r = Math.min(13, 6 + pt.corroboration * 1.6 + pt.ideasCount * 1.4);
                const isSelected = activePoint?.id === pt.id;
                return (
                  <g
                    key={pt.id}
                    onClick={() => setSelectedPointId(pt.id)}
                    onMouseEnter={() => setSelectedPointId(pt.id)}
                    className="cursor-pointer"
                  >
                    {isSelected ? (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={r + 5}
                        fill="none"
                        stroke="#d4a64a"
                        strokeWidth="2"
                      />
                    ) : null}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r}
                      fill={pt.color}
                      opacity={isSelected ? 0.98 : 0.76}
                      stroke="#ffffff"
                      strokeWidth={isSelected ? 1.8 : 0.9}
                    >
                      <title>{`${pt.title} (Impact ${pt.impact}, Velocity ${pt.velocity})`}</title>
                    </circle>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Story Inspector */}
          <div className="flex flex-col justify-between rounded-sm border border-rule bg-surface-2/60 p-4">
            {activePoint ? (
              <>
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className="rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white"
                      style={{ background: activePoint.color }}
                    >
                      {activePoint.desk}
                    </span>
                    <span className="text-[11px] text-muted">
                      {activePoint.sourceLabel} · <PostedDate at={activePoint.publishedAt} />
                    </span>
                  </div>
                  <h4 className="mt-3 font-serif-display text-lg font-semibold leading-snug text-ink">
                    {activePoint.title}
                  </h4>
                  <p className="mt-2 line-clamp-4 text-[13px] leading-6 text-ink-soft">
                    {activePoint.summary}
                  </p>
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-sm border border-rule bg-surface p-2">
                      <div className="text-[9.5px] uppercase tracking-[0.12em] text-muted">Impact</div>
                      <div className="font-serif-display text-lg font-bold text-ink tnum">
                        {activePoint.impact}
                      </div>
                    </div>
                    <div className="rounded-sm border border-rule bg-surface p-2">
                      <div className="text-[9.5px] uppercase tracking-[0.12em] text-muted">Velocity</div>
                      <div className="font-serif-display text-lg font-bold text-gold-ink tnum">
                        {activePoint.velocity}
                      </div>
                    </div>
                    <div className="rounded-sm border border-rule bg-surface p-2">
                      <div className="text-[9.5px] uppercase tracking-[0.12em] text-muted">Sources</div>
                      <div className="font-serif-display text-lg font-bold text-indigo tnum">
                        {activePoint.corroboration}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 text-xs font-semibold">
                  <Link href={activePoint.href} className="text-gold-ink hover:underline">
                    Open full causal story brief →
                  </Link>
                  {activePoint.ideasCount > 0 ? (
                    <span className="text-emerald-700 dark:text-emerald-300 tnum">
                      💡 {activePoint.ideasCount} sparked {activePoint.ideasCount === 1 ? "idea" : "ideas"}
                    </span>
                  ) : null}
                </div>
              </>
            ) : (
              <p className="text-sm text-muted">Select a plotted story to inspect its metrics.</p>
            )}
          </div>
        </div>
      </section>

      {/* Visual 3 — "By The Numbers" Quantitative Empirical Data Wall */}
      {visibleFacts.length > 0 ? (
        <section>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold">
                By The Numbers · Empirical Data Extracted From Assessed Stories
              </div>
              <h3 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
                Hard Capital, Labor, Demographic &amp; Performance Figures
              </h3>
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleFacts.slice(0, compact ? 6 : 12).map((fact) => (
              <Link
                key={fact.id}
                href={fact.storyHref}
                className="paper-card paper-card-hover flex flex-col justify-between p-4"
                style={{ borderLeft: `3px solid ${fact.color}` }}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-serif-display text-2xl font-bold text-gold-ink tnum">
                      {fact.figure}
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                      {fact.desk}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-3 text-[12.5px] leading-5 text-ink">
                    {fact.contextClause}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-rule pt-2 text-[10.5px] text-muted">
                  <span className="truncate">{fact.sourceLabel}</span>
                  <span className="shrink-0 font-semibold text-indigo">Story →</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
