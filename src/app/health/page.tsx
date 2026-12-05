import Link from "next/link";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { HealthDisclaimerBanner } from "@/components/health/HealthDisclaimerBanner";
import { HealthExplorerClient } from "@/components/health/HealthExplorerClient";
import { HEALTH_SECTIONS, HEALTH_WINGS } from "@/lib/health/taxonomy";
import { mergeHealthAtlasEntries, UPCOMING_HEALTH_TOPICS } from "@/lib/health/catalog/registry";
import { readDynamicHealthEntries, readHealthVlogLedger } from "@/lib/health/dailyPipeline";
import { readArchiveStories } from "@/lib/storyArchive";
import { storyPath } from "@/lib/storySlug";
import { absUrl } from "@/lib/siteUrl";
import { buildPageMetadata } from "@/lib/seoMeta";
import type { HealthSectionId, HealthWing } from "@/lib/health/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = buildPageMetadata({
  title: "Health, Symptom & Human Performance Atlas — Navigators Insights",
  description:
    "Free holistic health dictionary, symptom likelihood decoder, viral YouTube Shorts & vlog critical audit, and evidence-based confidence, motivation & leadership strategies backed by CDC, NIH & PubMed.",
  path: "/health",
});

type Props = {
  searchParams: Promise<{
    section?: string | string[];
    wing?: string | string[];
    q?: string | string[];
  }>;
};

export default async function HealthAtlasHubPage({ searchParams }: Props) {
  const sp = await searchParams;
  const rawSection = Array.isArray(sp.section) ? sp.section[0] : sp.section;
  const rawWing = Array.isArray(sp.wing) ? sp.wing[0] : sp.wing;
  const rawQuery = (Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? "";

  const validSection: HealthSectionId | "all" = HEALTH_SECTIONS.some((s) => s.id === rawSection)
    ? (rawSection as HealthSectionId)
    : "all";
  const validWing: HealthWing | "all" =
    rawWing === "body" || rawWing === "mind" ? rawWing : "all";

  const [dynamicEntries, ledger, allStories] = await Promise.all([
    readDynamicHealthEntries(),
    readHealthVlogLedger(),
    readArchiveStories(),
  ]);

  const entries = mergeHealthAtlasEntries(dynamicEntries);
  const totalVlogsAudited = Math.max(
    ledger.cumulativeVideosAudited,
    entries.reduce((sum, e) => sum + e.viralAudit.vlogsAndShortsReviewed, 0),
  );
  const totalVisuals = entries.reduce((sum, e) => sum + e.visualGallery.length + 1, 0);
  const totalRefs = entries.reduce((sum, e) => sum + e.references.length, 0);

  const liveWireStories = allStories
    .filter((s) =>
      (s.categories ?? []).some(
        (c) => c === "Biotech & Health" || c === "Motivation & Mindset",
      ),
    )
    .slice(0, 8);

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Navigators Insights — Holistic Health, Symptom & Human Performance Atlas",
    url: absUrl("/health"),
    description:
      "Evidence-based symptom & viral YouTube health claim audit dictionary spanning bites/vectors, biomarkers, nutrition, sleep, confidence, leadership, motivation, and burnout recovery.",
    isAccessibleForFree: true,
    hasPart: entries.map((e) => ({
      "@type": e.wing === "body" ? "MedicalWebPage" : "Article",
      name: e.title,
      url: absUrl(`/health/${e.slug}`),
    })),
  };

  return (
    <main className="min-h-full bg-background pb-16">
      <JsonLd data={collectionJsonLd} />
      <SiteNav />

      {/* Broadsheet Editorial Hero */}
      <header className="border-b border-rule bg-surface">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-12">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-gold">
            <span>Data &amp; Evidence Analytics Engine</span>
            <span aria-hidden className="text-rule">·</span>
            <span className="text-emerald-400">Free Public Encyclopedia</span>
          </div>
          <h1 className="mt-2.5 max-w-4xl font-serif-display text-3xl font-semibold tracking-tight text-ink sm:text-5xl">
            Health, Symptom &amp; Human Performance Atlas
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-ink-soft sm:text-[15px]">
            Most internet health advice is either textbook jargon or 60-second YouTube hype selling
            unproven fixes. We scan up to <strong className="text-ink">100 YouTube vlogs &amp; Shorts daily</strong>,
            critically audit viral claims against <strong className="text-ink">CDC, NIH/PubMed, and peer-reviewed trials</strong>,
            and map symptoms, bites, and high-stakes confidence &amp; leadership challenges into
            visual, likelihood-banded dossiers.
          </p>

          {/* Telemetry Ribbon */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-md border border-rule bg-surface-2/60 p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
                Live Evidence Dossiers
              </div>
              <div className="tnum mt-1 font-serif-display text-2xl font-semibold text-ink">
                {entries.length}{" "}
                <span className="font-sans text-xs font-normal text-gold">
                  +{UPCOMING_HEALTH_TOPICS.length} queued
                </span>
              </div>
            </div>
            <div className="rounded-md border border-rule bg-surface-2/60 p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
                YouTube Vlogs &amp; Shorts Audited
              </div>
              <div className="tnum mt-1 font-serif-display text-2xl font-semibold text-gold">
                {totalVlogsAudited.toLocaleString()}+
              </div>
            </div>
            <div className="rounded-md border border-rule bg-surface-2/60 p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
                Verified Photos &amp; Diagrams
              </div>
              <div className="tnum mt-1 font-serif-display text-2xl font-semibold text-ink">
                {totalVisuals}
              </div>
            </div>
            <div className="rounded-md border border-rule bg-surface-2/60 p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
                Primary Clinical Citations
              </div>
              <div className="tnum mt-1 font-serif-display text-2xl font-semibold text-emerald-400">
                {totalRefs}
              </div>
            </div>
          </div>

          <div className="mt-6">
            <HealthDisclaimerBanner wing="all" />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-12 px-5 pt-8 sm:px-8">
        {/* Interactive Symptom & Performance Dictionary */}
        <HealthExplorerClient
          entries={entries}
          initialSection={validSection}
          initialWing={validWing}
          initialQuery={rawQuery.trim()}
        />

        {/* Holistic 2-Wing / 8-Section Architecture Directory */}
        <section aria-labelledby="sections-heading" className="space-y-6">
          <div className="border-b border-rule pb-4">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
              Holistic Taxonomy · 2 Interconnected Wings
            </div>
            <h2
              id="sections-heading"
              className="mt-1 font-serif-display text-2xl font-semibold text-ink sm:text-3xl"
            >
              All 8 Health, Mind &amp; Leadership Sections
            </h2>
          </div>

          <div className="grid gap-8 lg:grid-cols-2">
            {HEALTH_WINGS.map((w) => {
              const wingSections = HEALTH_SECTIONS.filter((s) => s.wing === w.id);
              return (
                <div key={w.id} className="paper-card p-5 sm:p-6">
                  <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold">
                    {w.kicker}
                  </div>
                  <h3 className="mt-1 font-serif-display text-xl font-semibold text-ink">
                    {w.label}
                  </h3>
                  <p className="mt-1.5 text-xs leading-5 text-muted">{w.description}</p>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {wingSections.map((sec) => {
                      const secEntries = entries.filter((e) => e.sectionId === sec.id);
                      const queued = UPCOMING_HEALTH_TOPICS.filter((q) => q.sectionId === sec.id).length;
                      return (
                        <div
                          key={sec.id}
                          className="flex flex-col rounded-md border border-rule bg-surface-2/40 p-3.5"
                          style={{ borderTop: `3px solid ${sec.accent}` }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-ink">
                              <span aria-hidden className="mr-1.5">
                                {sec.icon}
                              </span>
                              {sec.shortLabel}
                            </span>
                            <span className="tnum rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-gold">
                              {secEntries.length} live · +{queued}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[11.5px] leading-5 text-muted">
                            {sec.description}
                          </p>
                          <div className="mt-3 space-y-1 border-t border-rule/60 pt-2">
                            {secEntries.map((entry) => (
                              <Link
                                key={entry.slug}
                                href={`/health/${entry.slug}`}
                                className="block truncate text-[11.5px] font-medium text-ink-soft hover:text-gold"
                              >
                                → {entry.title}
                              </Link>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Expanding Daily Queue Preview (Next 40 Topics) */}
        <section className="paper-card p-5 sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-4">
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
                Autonomous Daily Dictionary Pipeline
              </div>
              <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
                Next {UPCOMING_HEALTH_TOPICS.length} Topics Queued for Daily 100-Vlog &amp; PubMed Audits
              </h2>
            </div>
            <span className="text-xs text-muted">
              Added one-by-one from YouTube Shorts/vlogs + NIH PubMed + Wikimedia visuals
            </span>
          </div>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {UPCOMING_HEALTH_TOPICS.slice(0, 18).map((q) => (
              <div
                key={q.slug}
                className="rounded-md border border-rule/80 bg-surface-2/35 px-3.5 py-2.5 text-xs"
              >
                <div className="font-semibold text-ink-soft">{q.title}</div>
                <div className="mt-1 flex flex-wrap gap-1 text-[10.5px] text-muted">
                  {q.symptomHooks.slice(0, 3).map((hook) => (
                    <span key={hook} className="rounded-xs bg-surface px-1.5 py-0.5">
                      {hook}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Live Health & Mindset Wire Stories From Existing Ingestion Engine */}
        {liveWireStories.length > 0 ? (
          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-3">
              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
                  Live Intelligence Wire · Biotech, Health &amp; Mindset
                </div>
                <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
                  Latest Dissected Health &amp; Psychology Stories
                </h2>
              </div>
              <div className="flex gap-3 text-xs font-semibold">
                <Link href="/category/biotech-health" className="text-gold hover:underline">
                  Biotech &amp; Health Desk →
                </Link>
                <Link href="/category/motivation-mindset" className="text-gold hover:underline">
                  Motivation &amp; Mindset Desk →
                </Link>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {liveWireStories.map((story) => (
                <Link
                  key={story.id}
                  href={storyPath(story)}
                  className="flex flex-col rounded-md border border-rule bg-surface p-4 transition hover:border-gold/60"
                >
                  <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold">
                    {story.categories?.[0] ?? "Health"} · {story.source}
                  </span>
                  <h3 className="mt-1.5 line-clamp-3 font-serif-display text-[15px] font-semibold leading-snug text-ink">
                    {story.title}
                  </h3>
                  {story.enrichment?.summary || story.excerpt ? (
                    <p className="mt-2 line-clamp-3 text-xs leading-5 text-muted">
                      {story.enrichment?.summary || story.excerpt}
                    </p>
                  ) : null}
                  <span className="mt-auto pt-3 text-[11px] font-semibold text-gold">
                    Read Dossier →
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
