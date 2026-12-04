"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PostedDate } from "@/components/PostedDate";
import type { CreatorBrief, CreatorFormat, CreatorNiche } from "@/lib/creatorStudio";

type SortBy = "creator" | "trend" | "hook" | "value";

const FORMAT_FILTERS: readonly ("All" | CreatorFormat)[] = [
  "All",
  "9:16 Viral Short (45–60s)",
  "16:9 Deep-Dive Video (8–12m)",
  "X / LinkedIn Carousel & Thread",
  "Data-Driven Newsletter Essay",
];

const NICHE_FILTERS: readonly ("All" | CreatorNiche)[] = [
  "All",
  "Money, Crypto & Markets",
  "AI & Tech",
  "Jobs & Business",
  "World, Gov & Demographics",
  "Science & Mindset",
];

const SORT_OPTIONS: readonly { key: SortBy; label: string }[] = [
  { key: "creator", label: "Top Creator Score" },
  { key: "trend", label: "Highest Trend Score" },
  { key: "hook", label: "Strongest Hook" },
  { key: "value", label: "Highest Value-Add" },
];

function formatPackMarkdown(b: CreatorBrief): string {
  return [
    `# Creator Content Brief: ${b.headlineAngle}`,
    `Format: ${b.recommendedFormat} | Creator Score: ${b.creatorScore}/100 (Trend ${b.trendScore} · Hook ${b.hookStrength} · Value ${b.valueAddScore} · Shelf-Life ${b.evergreenScore})`,
    `Desk: ${b.desk} (${b.niche}) | Source: ${b.sourceLabel}`,
    `Assessed Story: ${b.storyTitle}`,
    "",
    "## Opening Hook Options",
    ...b.hooks.map((h, i) => `${i + 1}. [${h.style}] ${h.text}`),
    "",
    "## Script / Post Beat Sheet",
    ...b.outlineBeats.map((beat) => `- ${beat.step} (${beat.timing}): ${beat.direction}`),
    "",
    "## On-Screen Visual / Chart Cue",
    b.visualCue,
    "",
    "## Why Audiences Save & Share This",
    b.valueProposition,
  ].join("\n");
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
}

function ScoreBar({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.12em]">
        <span className="text-muted">{label}</span>
        <span className={`font-semibold tnum ${highlight ? "text-gold-ink" : "text-ink"}`}>
          {value}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
        <div
          className={`h-full rounded-full ${
            highlight
              ? "bg-gradient-to-r from-amber-500 to-gold"
              : "bg-gradient-to-r from-indigo to-emerald-500"
          }`}
          style={{ width: `${Math.max(4, Math.min(100, value))}%` }}
        />
      </div>
    </div>
  );
}

export function CreatorStudioExplorer({ briefs }: { briefs: readonly CreatorBrief[] }) {
  const [format, setFormat] = useState<"All" | CreatorFormat>("All");
  const [niche, setNiche] = useState<"All" | CreatorNiche>("All");
  const [sortBy, setSortBy] = useState<SortBy>("creator");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visible = useMemo(() => {
    const filtered = briefs.filter((b) => {
      if (format !== "All" && b.recommendedFormat !== format) return false;
      if (niche !== "All" && b.niche !== niche) return false;
      return true;
    });
    return [...filtered].sort((a, b) => {
      if (sortBy === "trend") return b.trendScore - a.trendScore || b.creatorScore - a.creatorScore;
      if (sortBy === "hook") return b.hookStrength - a.hookStrength || b.creatorScore - a.creatorScore;
      if (sortBy === "value") return b.valueAddScore - a.valueAddScore || b.creatorScore - a.creatorScore;
      return b.creatorScore - a.creatorScore || b.trendScore - a.trendScore;
    });
  }, [briefs, format, niche, sortBy]);

  async function onCopyBrief(b: CreatorBrief) {
    if (await copyText(formatPackMarkdown(b))) {
      setCopiedId(b.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === b.id ? null : prev)), 2200);
    }
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="paper-card space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">
              Filter by Creator Format
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {FORMAT_FILTERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFormat(f)}
                  className={`rounded-full px-3 py-1.5 text-[11.5px] font-medium transition ${
                    format === f
                      ? "bg-navy text-white"
                      : "border border-rule bg-surface text-ink-soft hover:border-gold hover:text-gold-ink"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {SORT_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSortBy(opt.key)}
                className={`rounded-sm border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  sortBy === opt.key
                    ? "border-gold bg-gold/15 text-gold-ink"
                    : "border-rule bg-surface text-muted hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-rule pt-3">
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
            Creator Niche
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {NICHE_FILTERS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setNiche(n)}
                className={`rounded-full px-3 py-1 text-[11.5px] font-medium transition ${
                  niche === n
                    ? "bg-gold text-navy-deep font-semibold"
                    : "border border-rule bg-surface-2 text-ink-soft hover:border-gold hover:text-ink"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between text-xs text-muted">
        <span>
          Showing <strong className="text-ink tnum">{visible.length}</strong> scored creator content
          briefs
        </span>
        <span>Every brief traces back to an assessed story &amp; live trend signal</span>
      </div>

      {/* Grid of Creator Brief Cards */}
      {visible.length > 0 ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {visible.map((b) => (
            <article key={b.id} className="paper-card paper-card-hover flex flex-col p-5">
              {/* Top pills */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white"
                    style={{ background: b.color }}
                  >
                    {b.desk}
                  </span>
                  <span className="rounded-sm border border-rule bg-surface-2 px-2 py-0.5 text-[10px] font-semibold text-ink-soft">
                    {b.recommendedFormat}
                  </span>
                  {b.hardNumberBadge ? (
                    <span className="rounded-sm border border-gold/45 bg-gold/10 px-2 py-0.5 text-[10px] font-semibold text-gold-ink tnum">
                      Stat: {b.hardNumberBadge}
                    </span>
                  ) : null}
                </div>
                <span className="rounded-sm border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 tnum">
                  Score {b.creatorScore}/100
                </span>
              </div>

              {/* Packaging Angle */}
              <h3 className="mt-3 font-serif-display text-xl font-semibold leading-snug text-ink">
                {b.headlineAngle}
              </h3>

              {/* Originating Story & Trend Badge */}
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11.5px] text-muted">
                <span>Source: {b.sourceLabel}</span>
                <span>·</span>
                <PostedDate at={b.publishedAt} />
                {b.corroborationCount > 1 ? (
                  <>
                    <span>·</span>
                    <span className="font-semibold text-indigo tnum">
                      {b.corroborationCount} corroborating outlets
                    </span>
                  </>
                ) : null}
                {b.matchedTrendTitle ? (
                  <span className="rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 text-[10px] font-semibold text-gold-ink">
                    Trending: {b.matchedTrendTitle}
                  </span>
                ) : null}
              </div>

              {/* 4-Pillar Score Grid */}
              <div className="mt-4 grid grid-cols-2 gap-3 rounded-sm border border-rule bg-surface-2/60 p-3 sm:grid-cols-4">
                <ScoreBar label="Trend" value={b.trendScore} highlight />
                <ScoreBar label="Hook" value={b.hookStrength} />
                <ScoreBar label="Value" value={b.valueAddScore} />
                <ScoreBar label="Shelf" value={b.evergreenScore} />
              </div>

              {/* Value Prop */}
              <p className="mt-3 text-[13px] leading-6 text-ink-soft">
                <strong className="text-ink">Audience Value-Add: </strong>
                {b.valueProposition}
              </p>

              {/* 3 Opening Hooks */}
              <div className="mt-3 space-y-2 rounded-sm border border-rule bg-surface p-3">
                <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold">
                  3 Scroll-Stopping Opening Hooks
                </div>
                {b.hooks.map((hook) => (
                  <p key={hook.style} className="text-[12.5px] leading-5 text-ink">
                    <span className="font-semibold text-indigo">{hook.style}: </span>
                    {hook.text}
                  </p>
                ))}
              </div>

              {/* Expandable Beat Sheet & Visual Cue */}
              <details className="mt-3 rounded-sm border border-rule bg-surface-2/50 px-3.5 py-2.5">
                <summary className="cursor-pointer list-none text-[11px] font-semibold uppercase tracking-[0.14em] text-ink">
                  🎬 Script Beat Sheet &amp; On-Screen Visual Cue ▾
                </summary>
                <div className="mt-3 space-y-2.5 text-[12.5px] leading-5 text-ink-soft">
                  {b.outlineBeats.map((beat) => (
                    <div key={beat.step}>
                      <div className="font-semibold text-ink">
                        {beat.step}{" "}
                        <span className="font-mono text-[10.5px] font-normal text-gold-ink">
                          ({beat.timing})
                        </span>
                      </div>
                      <p className="mt-0.5">{beat.direction}</p>
                    </div>
                  ))}
                  <div className="rounded-sm border border-gold/35 bg-gold/[0.06] p-2.5 text-ink">
                    <strong className="text-[10.5px] uppercase tracking-[0.14em] text-gold-ink">
                      Visual / Chart Cue:{" "}
                    </strong>
                    {b.visualCue}
                  </div>
                </div>
              </details>

              {/* Footer Actions */}
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3.5 mt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void onCopyBrief(b)}
                    className="gold-gradient inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-[11.5px] font-semibold text-navy-deep transition hover:-translate-y-0.5"
                  >
                    <span aria-hidden>{copiedId === b.id ? "✓" : "⧉"}</span>
                    <span>{copiedId === b.id ? "Copied Script Pack" : "Copy Script & Hooks"}</span>
                  </button>
                  <Link
                    href={b.storyHref}
                    className="rounded-sm border border-rule bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-ink-soft transition hover:border-gold hover:text-gold-ink"
                  >
                    Assessed Story →
                  </Link>
                </div>
                {b.linkedIdeaHref && b.linkedIdeaTitle ? (
                  <Link
                    href={b.linkedIdeaHref}
                    className="text-[11px] font-semibold text-indigo hover:underline"
                    title={b.linkedIdeaTitle}
                  >
                    💡 Linked Opportunity →
                  </Link>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="paper-card p-10 text-center">
          <p className="font-serif-display text-xl text-ink">
            No creator briefs match that format + niche combination right now.
          </p>
          <button
            type="button"
            onClick={() => {
              setFormat("All");
              setNiche("All");
            }}
            className="mt-4 rounded-sm bg-navy px-4 py-2 text-xs font-semibold text-white"
          >
            Reset filters
          </button>
        </div>
      )}
    </div>
  );
}
