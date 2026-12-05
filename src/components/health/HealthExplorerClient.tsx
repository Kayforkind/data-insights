"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  HEALTH_SECTIONS,
  HEALTH_WINGS,
  QUICK_SYMPTOM_CHIPS,
  sectionMetaFor,
} from "@/lib/health/taxonomy";
import { searchHealthDictionary } from "@/lib/health/catalog/registry";
import type {
  HealthAtlasEntry,
  HealthSectionId,
  HealthWing,
  ViralClaimVerdict,
} from "@/lib/health/types";

const VERDICT_STYLE: Record<ViralClaimVerdict, string> = {
  Supported: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  "Nuanced / Overhyped": "bg-amber-500/15 text-amber-300 border-amber-500/30",
  "Unproven Marketing": "bg-orange-500/15 text-orange-300 border-orange-500/30",
  "Dangerous Myth": "bg-red-500/15 text-red-300 border-red-500/35",
};

export function HealthExplorerClient({
  entries,
  initialSection = "all",
  initialWing = "all",
  initialQuery = "",
}: {
  entries: HealthAtlasEntry[];
  initialSection?: HealthSectionId | "all";
  initialWing?: HealthWing | "all";
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [wing, setWing] = useState<HealthWing | "all">(initialWing);
  const [sectionId, setSectionId] = useState<HealthSectionId | "all">(initialSection);

  const visibleSections = useMemo(
    () => (wing === "all" ? HEALTH_SECTIONS : HEALTH_SECTIONS.filter((s) => s.wing === wing)),
    [wing],
  );

  const hits = useMemo(
    () => searchHealthDictionary(entries, query, { wing, sectionId }),
    [entries, query, wing, sectionId],
  );

  const countForSection = (id: HealthSectionId) => entries.filter((e) => e.sectionId === id).length;

  return (
    <section id="symptom-dictionary" className="space-y-6">
      {/* Interactive Symptom, Exposure & Goal Input Box */}
      <div className="paper-card p-5 sm:p-7">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
              Interactive Symptom, Exposure &amp; Performance Dictionary
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink sm:text-3xl">
              Search Symptoms, Bites, Viral Health Claims, or Leadership Challenges
            </h2>
          </div>
          <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
            100% Free &amp; Open Access
          </span>
        </div>

        <p className="mt-2 max-w-3xl text-xs leading-5 text-muted sm:text-[13px]">
          Type what you are noticing or evaluating — our dictionary matches evidence-weighted{" "}
          <strong className="text-ink-soft">More Likely</strong>,{" "}
          <strong className="text-ink-soft">Contextual</strong>, and{" "}
          <strong className="text-ink-soft">Urgent Red-Flag</strong> likelihood bands alongside our
          critical audit of viral YouTube Shorts &amp; vlog advice.
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. 'tick with white star on back', 'hives after beef', 'puffy morning face', 'nervous in leadership meetings', 'burnout'..."
              aria-label="Search health symptoms, viral claims, confidence, and leadership strategies"
              className="w-full rounded-md border border-rule bg-surface px-4 py-3 text-sm text-ink placeholder:text-muted/70 focus:border-gold focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-sm border border-rule bg-surface-2 px-2 py-0.5 text-[11px] text-muted hover:text-ink"
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>

        {/* Quick Symptom & Goal Chips */}
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted">
            Try:
          </span>
          {QUICK_SYMPTOM_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => {
                setQuery(chip.query);
                setWing("all");
                setSectionId("all");
              }}
              className="rounded-full border border-rule bg-surface-2/70 px-2.5 py-1 text-[11.5px] text-ink-soft transition hover:border-gold hover:text-gold"
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Wing & 8-Section Filter Bar */}
        <div className="mt-5 space-y-3 border-t border-rule pt-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setWing("all");
                setSectionId("all");
              }}
              className={`rounded-sm border px-3 py-1.5 text-xs font-semibold transition ${
                wing === "all"
                  ? "border-gold bg-gold/15 text-gold"
                  : "border-rule bg-surface text-ink-soft hover:border-gold/50"
              }`}
            >
              All Wings ({entries.length})
            </button>
            {HEALTH_WINGS.map((w) => {
              const count = entries.filter((e) => e.wing === w.id).length;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    setWing(w.id);
                    setSectionId("all");
                  }}
                  className={`rounded-sm border px-3 py-1.5 text-xs font-semibold transition ${
                    wing === w.id
                      ? "border-gold bg-gold/15 text-gold"
                      : "border-rule bg-surface text-ink-soft hover:border-gold/50"
                  }`}
                >
                  {w.label} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSectionId("all")}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                sectionId === "all"
                  ? "border-gold/70 bg-gold/15 text-gold"
                  : "border-rule bg-surface-2/40 text-muted hover:text-ink"
              }`}
            >
              All 8 Sections
            </button>
            {visibleSections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => setSectionId(sec.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  sectionId === sec.id
                    ? "border-gold bg-gold/15 text-gold"
                    : "border-rule bg-surface-2/40 text-ink-soft hover:border-gold/50"
                }`}
              >
                <span aria-hidden>{sec.icon}</span>
                <span>{sec.shortLabel}</span>
                <span className="tnum text-[10px] opacity-70">({countForSection(sec.id)})</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <div>
          Showing <strong className="text-ink">{hits.length}</strong>{" "}
          {hits.length === 1 ? "evidence dossier" : "evidence dossiers"}
          {query.trim() ? (
            <>
              {" "}
              matching <span className="font-medium text-gold">&ldquo;{query.trim()}&rdquo;</span>
            </>
          ) : null}
        </div>
        <div className="text-[11px]">
          Every entry audits viral YouTube claims against primary CDC / NIH / peer-reviewed sources.
        </div>
      </div>

      {/* Empty Search Fallback */}
      {hits.length === 0 ? (
        <div className="paper-card p-8 text-center">
          <p className="font-serif-display text-lg font-semibold text-ink">
            No direct match for &ldquo;{query.trim()}&rdquo; yet
          </p>
          <p className="mx-auto mt-2 max-w-xl text-xs leading-5 text-muted">
            Our daily 100-video synthesis queue continuously adds new topics across all 8 sections.
            Try broader symptom words (e.g., &ldquo;tick&rdquo;, &ldquo;hives&rdquo;, &ldquo;puffy
            face&rdquo;, &ldquo;sleep&rdquo;, &ldquo;confidence&rdquo;, &ldquo;leadership&rdquo;,
            &ldquo;burnout&rdquo;) or reset filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setWing("all");
              setSectionId("all");
            }}
            className="mt-4 rounded-sm border border-gold bg-gold/15 px-4 py-2 text-xs font-semibold text-gold hover:bg-gold/25"
          >
            Show All Dictionary Dossiers
          </button>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {hits.map(({ entry, matchedTerms }) => {
            const sec = sectionMetaFor(entry.sectionId);
            const cover = entry.visualGallery[0];
            const mythCount = entry.viralAudit.claims.filter(
              (c) => c.verdict === "Dangerous Myth" || c.verdict === "Unproven Marketing",
            ).length;
            const supportedCount = entry.viralAudit.claims.filter(
              (c) => c.verdict === "Supported",
            ).length;
            const moreLikely = entry.likelihoodMatrix.bands[0];
            const urgent = entry.likelihoodMatrix.bands[2];

            return (
              <article
                key={entry.slug}
                className="group flex flex-col overflow-hidden rounded-lg border border-rule bg-surface transition hover:border-gold/60 hover:shadow-lg"
              >
                {/* Cover Photograph */}
                <Link
                  href={`/health/${entry.slug}`}
                  className="relative block aspect-[16/9] w-full overflow-hidden bg-[#0b1324]"
                >
                  {cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={cover.url}
                      alt={cover.alt}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                  ) : null}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080f1d]/90 via-transparent to-[#080f1d]/30" />
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    <span
                      className="inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white backdrop-blur-sm"
                      style={{
                        backgroundColor: `${sec.accent}cc`,
                        borderColor: `${sec.accent}`,
                      }}
                    >
                      <span aria-hidden>{sec.icon}</span>
                      {sec.shortLabel}
                    </span>
                  </div>
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 text-[10.5px] font-medium text-white/90">
                    <span className="truncate rounded-xs bg-black/55 px-2 py-0.5 backdrop-blur-sm">
                      {entry.viralAudit.vlogsAndShortsReviewed} YouTube Vlogs/Shorts Audited
                    </span>
                    <span className="shrink-0 rounded-xs bg-black/55 px-2 py-0.5 backdrop-blur-sm">
                      {entry.visualGallery.length + 1} Visuals
                    </span>
                  </div>
                </Link>

                {/* Card Body */}
                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2 text-[10.5px] text-muted">
                    <span className="font-semibold uppercase tracking-[0.14em] text-gold">
                      {entry.trendingBadge}
                    </span>
                    <span className="tnum shrink-0">{entry.readMinutes} min</span>
                  </div>

                  <h3 className="mt-2 font-serif-display text-lg font-semibold leading-snug text-ink group-hover:text-gold">
                    <Link href={`/health/${entry.slug}`}>{entry.title}</Link>
                  </h3>

                  <p className="mt-2 line-clamp-3 text-xs leading-5 text-ink-soft">
                    {entry.subtitle}
                  </p>

                  {/* Quick Likelihood Snapshot */}
                  <div className="mt-3 space-y-1.5 rounded-md border border-rule/80 bg-surface-2/50 p-2.5 text-[11px]">
                    <div className="flex items-start gap-1.5">
                      <span className="mt-0.5 shrink-0 font-bold text-emerald-400">●</span>
                      <span className="line-clamp-1 text-ink-soft">
                        <strong className="text-ink">More likely:</strong>{" "}
                        {moreLikely.label.replace(/^More Likely\s*·\s*/i, "")}
                      </span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <span className="mt-0.5 shrink-0 font-bold text-red-400">▲</span>
                      <span className="line-clamp-1 text-muted">
                        <strong className="text-red-300">Red flag:</strong>{" "}
                        {urgent.triggersAndClues[0]}
                      </span>
                    </div>
                  </div>

                  {/* Viral Audit Verdict Strip */}
                  <div className="mt-3 flex flex-wrap gap-1.5 text-[10.5px]">
                    {supportedCount > 0 ? (
                      <span
                        className={`rounded-full border px-2 py-0.5 font-semibold ${VERDICT_STYLE.Supported}`}
                      >
                        {supportedCount} Supported
                      </span>
                    ) : null}
                    {mythCount > 0 ? (
                      <span
                        className={`rounded-full border px-2 py-0.5 font-semibold ${VERDICT_STYLE["Dangerous Myth"]}`}
                      >
                        {mythCount} Myths / Unproven Audited
                      </span>
                    ) : null}
                    {matchedTerms.length > 0 ? (
                      <span className="rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 font-medium text-gold">
                        Matched: {matchedTerms.slice(0, 2).join(", ")}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-auto flex items-center justify-between border-t border-rule/70 pt-3.5 text-xs">
                    <span className="text-[11px] text-muted">
                      {entry.references.length} clinical citations
                    </span>
                    <Link
                      href={`/health/${entry.slug}`}
                      className="font-semibold text-gold transition hover:underline"
                    >
                      Open Evidence Dossier →
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
