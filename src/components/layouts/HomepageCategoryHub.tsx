"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlsoOn } from "@/components/layouts/LayoutBits";
import { PostedDate } from "@/components/PostedDate";
import { SmartImage } from "@/components/SmartImage";
import type { PortalCardData } from "@/lib/rights";
import { storyPath } from "@/lib/storySlug";
import { categorySlug } from "@/lib/themes";
import { SOURCES, type NewsCategory } from "@/lib/types";

export interface CategoryHubSection {
  id: string;
  label: string;
  color: string;
  pillarId: string;
  pillarLabel: string;
  heatScore: number;
  totalCount: number;
  stories: PortalCardData[];
}

export interface CategoryHubPillar {
  id: string;
  label: string;
}

function sourceLabel(id: PortalCardData["source"]): string {
  return SOURCES[id]?.label ?? id;
}

const INITIAL_ALL_DESKS = 12;

export function HomepageCategoryHub({
  sections,
  pillars,
}: {
  sections: readonly CategoryHubSection[];
  pillars: readonly CategoryHubPillar[];
}) {
  const [activePillar, setActivePillar] = useState<string>("all");
  const [expandedAll, setExpandedAll] = useState(false);

  const pillarTabs = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of sections) {
      counts.set(s.pillarId, (counts.get(s.pillarId) ?? 0) + 1);
    }
    return pillars
      .filter((p) => (counts.get(p.id) ?? 0) > 0)
      .map((p) => ({ ...p, deskCount: counts.get(p.id) ?? 0 }));
  }, [pillars, sections]);

  const filteredSections = useMemo(
    () =>
      activePillar === "all"
        ? sections
        : sections.filter((s) => s.pillarId === activePillar),
    [activePillar, sections],
  );

  const displayedSections =
    activePillar === "all" && !expandedAll
      ? filteredSections.slice(0, INITIAL_ALL_DESKS)
      : filteredSections;

  const hiddenCount = Math.max(0, filteredSections.length - displayedSections.length);

  function jumpToDesk(sectionId: string) {
    if (activePillar === "all" && !expandedAll) {
      const idx = filteredSections.findIndex((s) => s.id === sectionId);
      if (idx >= INITIAL_ALL_DESKS) {
        setExpandedAll(true);
      }
    }
    if (typeof window !== "undefined") {
      window.setTimeout(() => {
        document
          .getElementById(`fs-${sectionId}`)
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 40);
    }
  }

  return (
    <section id="fs-desks" className="scroll-mt-20 border-t-2 border-ink/80 bg-surface/30">
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        {/* Section Masthead */}
        <div className="flex flex-col gap-3 border-b border-rule pb-5 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex items-center gap-2.5 text-[10.5px] font-semibold uppercase tracking-[0.24em] text-gold">
              <span className="h-px w-7 bg-gold" />
              Best of the Best · By Domain &amp; Category
            </div>
            <h2 className="mt-1.5 font-serif-display text-2xl font-semibold text-ink sm:text-3xl">
              Every Active Desk, Ranked by Signal Conviction
            </h2>
            <p className="mt-1 max-w-2xl text-[13px] leading-5 text-muted">
              Desks are ordered dynamically by today&apos;s top story impact, cross-source
              corroboration, and 24-hour momentum—never raw arrival order. Filter by domain or
              jump directly to any desk.
            </p>
          </div>
          <Link
            href="/categories"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-gold/50 bg-gold/10 px-3.5 py-2 text-[11.5px] font-semibold text-gold-ink transition hover:bg-gold/20"
          >
            Full Category &amp; Archive Directory →
          </Link>
        </div>

        {/* 7-Pillar Domain Tabs */}
        <div
          role="tablist"
          aria-label="Filter homepage desks by domain"
          className="mt-5 flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activePillar === "all"}
            onClick={() => setActivePillar("all")}
            className={`rounded-sm px-3.5 py-2 text-[11.5px] font-semibold transition ${
              activePillar === "all"
                ? "bg-navy text-white shadow-sm"
                : "border border-rule bg-surface text-ink-soft hover:border-gold hover:text-gold-ink"
            }`}
          >
            ★ All Domains ({sections.length} Desks)
          </button>
          {pillarTabs.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={activePillar === p.id}
              onClick={() => setActivePillar(p.id)}
              className={`rounded-sm px-3 py-2 text-[11.5px] font-semibold transition ${
                activePillar === p.id
                  ? "bg-navy text-white shadow-sm"
                  : "border border-rule bg-surface text-ink-soft hover:border-gold hover:text-gold-ink"
              }`}
            >
              {p.label}{" "}
              <span className="tnum opacity-65">({p.deskCount})</span>
            </button>
          ))}
        </div>

        {/* All-Categories Quick-Jump Strip */}
        <div className="mt-4 rounded-sm border border-rule bg-surface/80 p-3">
          <div className="mb-2 flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
            <span>Quick Jump · {filteredSections.length} Active Category Desks</span>
            <span className="hidden sm:inline">Click to jump · ↗ opens full desk</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {filteredSections.map((s) => (
              <span
                key={s.id}
                className="inline-flex items-center overflow-hidden rounded-full border border-rule bg-background text-[11px] transition hover:border-gold"
              >
                <button
                  type="button"
                  onClick={() => jumpToDesk(s.id)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 font-medium text-ink transition hover:text-gold-ink"
                >
                  <span
                    aria-hidden
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ background: s.color }}
                  />
                  <span>{s.label}</span>
                  <span className="tnum text-[10px] text-muted">{s.totalCount}</span>
                </button>
                <Link
                  href={`/category/${categorySlug(s.id as NewsCategory)}`}
                  title={`Open full ${s.label} desk`}
                  className="border-l border-rule px-1.5 py-1 text-[10px] text-muted transition hover:bg-gold/15 hover:text-gold-ink"
                >
                  ↗
                </Link>
              </span>
            ))}
          </div>
        </div>

        {/* 2-Column Magazine Editorial Desk Cards */}
        <div className="mt-7 grid gap-6 lg:grid-cols-2">
          {displayedSections.map((section) => {
            const deskLead = section.stories[0];
            const runnersUp = section.stories.slice(1, 4);
            if (!deskLead) return null;
            const deskHref = `/category/${categorySlug(section.id as NewsCategory)}`;
            const leadHref = storyPath(deskLead);
            const leadSource = sourceLabel(deskLead.source);

            return (
              <section
                key={section.id}
                id={`fs-${section.id}`}
                className="paper-card scroll-mt-24 flex flex-col p-5"
              >
                {/* Desk Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-2.5">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ background: section.color }}
                    />
                    <h3
                      className="text-[11.5px] font-bold uppercase tracking-[0.2em]"
                      style={{ color: section.color }}
                    >
                      {section.label}
                    </h3>
                    <span className="hidden rounded-full border border-rule bg-background px-2 py-0.5 text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted sm:inline">
                      {section.pillarLabel}
                    </span>
                  </div>
                  <Link
                    href={deskHref}
                    className="text-[10.5px] font-semibold uppercase tracking-[0.15em] text-muted transition hover:text-gold-ink"
                  >
                    All {section.totalCount} →
                  </Link>
                </div>

                {/* #1 Best-of-the-Best Desk Lead */}
                <article className="mt-4 grid gap-4 sm:grid-cols-[190px_1fr] sm:items-start">
                  <Link
                    href={leadHref}
                    className="group block aspect-[16/10] overflow-hidden rounded-sm border border-rule/80 bg-surface-2"
                  >
                    {deskLead.imageUrl ? (
                      <SmartImage
                        src={deskLead.imageUrl}
                        alt={deskLead.title}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                        fallbackLabel={leadSource}
                      />
                    ) : (
                      <span
                        className="flex h-full w-full flex-col justify-between p-3"
                        style={{
                          background: `linear-gradient(150deg, ${section.color}33, #131f3a)`,
                        }}
                      >
                        <span
                          className="text-[9px] font-semibold uppercase tracking-[0.18em]"
                          style={{ color: section.color }}
                        >
                          {leadSource}
                        </span>
                        <span className="line-clamp-3 font-serif-display text-[13px] font-semibold leading-snug text-white/95">
                          {deskLead.title}
                        </span>
                      </span>
                    )}
                  </Link>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-muted">
                      <span className="font-semibold text-gold-ink">★ Top Pick</span>
                      {deskLead.impactScore != null ? (
                        <span className="tnum rounded-full border border-gold/40 bg-gold/10 px-1.5 py-0.5 text-[9.5px] font-semibold text-gold-ink">
                          Impact {deskLead.impactScore}
                        </span>
                      ) : null}
                      <span>{leadSource}</span>
                      <span>·</span>
                      <PostedDate at={deskLead.publishedAt} />
                    </div>
                    <Link href={leadHref} className="group mt-1.5 block">
                      <h4 className="line-clamp-2 font-serif-display text-[17px] font-semibold leading-snug text-ink transition group-hover:text-gold-ink">
                        {deskLead.title}
                      </h4>
                      <p className="mt-1 line-clamp-2 text-[12.5px] leading-5 text-ink-soft">
                        {deskLead.dek}
                      </p>
                    </Link>
                    {deskLead.insight ? (
                      <p className="mt-1.5 line-clamp-2 border-l-2 border-gold/60 pl-2.5 text-[11.5px] leading-4 text-ink">
                        <span className="font-semibold text-gold">◆ </span>
                        {deskLead.insight}
                      </p>
                    ) : null}
                    <AlsoOn card={deskLead} className="mt-1 block" />
                  </div>
                </article>

                {/* Top Runners-Up List */}
                {runnersUp.length > 0 ? (
                  <ul className="mt-4 divide-y divide-rule/70 border-t border-rule pt-2">
                    {runnersUp.map((card) => (
                      <li key={card.id} className="py-2.5 first:pt-1.5 last:pb-0">
                        <Link
                          href={storyPath(card)}
                          className="group flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <h5 className="line-clamp-2 font-serif-display text-[14px] font-semibold leading-snug text-ink transition group-hover:text-gold-ink">
                              {card.title}
                            </h5>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] uppercase tracking-[0.12em] text-muted">
                              <span>{sourceLabel(card.source)}</span>
                              <span>·</span>
                              <PostedDate at={card.publishedAt} />
                              {card.alsoOn && card.alsoOn.length > 0 ? (
                                <span className="font-semibold text-gold-ink">
                                  · +{card.alsoOn.length} outlets
                                </span>
                              ) : null}
                            </div>
                          </div>
                          {card.impactScore != null ? (
                            <span className="tnum mt-0.5 shrink-0 rounded-sm border border-rule bg-background px-1.5 py-0.5 text-[10px] font-semibold text-gold-ink">
                              {card.impactScore}
                            </span>
                          ) : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            );
          })}
        </div>

        {/* Expand Remaining Desks CTA */}
        {hiddenCount > 0 ? (
          <div className="mt-7 flex justify-center">
            <button
              type="button"
              onClick={() => setExpandedAll(true)}
              className="rounded-sm border border-gold/50 bg-surface px-6 py-2.5 text-[12.5px] font-semibold text-ink shadow-sm transition hover:border-gold hover:bg-gold/10 hover:text-gold-ink"
            >
              Show all {filteredSections.length} active category desks (+{hiddenCount} more) ↓
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
