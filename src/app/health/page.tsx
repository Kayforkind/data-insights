import Link from "next/link";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import {
  HealthHubConceptBClient,
  type HubAuditClip,
} from "@/components/health/HealthHubConceptBClient";
import { HEALTH_SECTIONS, HEALTH_WINGS, sectionMetaFor } from "@/lib/health/taxonomy";
import { mergeHealthAtlasEntries, UPCOMING_HEALTH_TOPICS } from "@/lib/health/catalog/registry";
import { readDynamicHealthEntries, readHealthVlogLedger } from "@/lib/health/dailyPipeline";
import { readArchiveStories } from "@/lib/storyArchive";
import { storyPath } from "@/lib/storySlug";
import { absUrl } from "@/lib/siteUrl";
import { buildPageMetadata } from "@/lib/seoMeta";
import type { HealthAtlasEntry, HealthSectionId, HealthWing } from "@/lib/health/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = buildPageMetadata({
  title: "Health, Symptom & Human Performance Atlas — Navigators Insights",
  description:
    "Interactive Body & Brain Zone Triage Hub auditing 100 YouTube Shorts & vlogs daily against CDC, NIH/PubMed, and peer-reviewed trials across bites, symptoms, nutrition, sleep, confidence, leadership & burnout.",
  path: "/health",
  ogImage: "/health-atlas/hub-body-mind-map.jpg",
});

type Props = {
  searchParams: Promise<{
    section?: string | string[];
    wing?: string | string[];
    q?: string | string[];
  }>;
};

function buildHubAuditClips(entries: readonly HealthAtlasEntry[]): HubAuditClip[] {
  const preferredOrder = [
    { slug: "lone-star-tick-alpha-gal-heartland-guide", deskLabel: "Tick & Alpha-Gal" },
    { slug: "mouth-taping-sleep-apnea-magnesium-audit", deskLabel: "Sleep Lab" },
    { slug: "seed-oils-inflammation-rct-audit", deskLabel: "Nutrition RCTs" },
    { slug: "burnout-allostatic-load-nervous-system-recovery", deskLabel: "Mind & Stress" },
    { slug: "high-stakes-confidence-executive-presence", deskLabel: "Confidence" },
  ];

  const clips: HubAuditClip[] = [];
  for (const item of preferredOrder) {
    if (clips.length >= 4) break;
    const entry = entries.find((e) => e.slug === item.slug);
    const vid = entry?.viralAudit.sampledVideos[0];
    if (entry && vid) {
      clips.push({ video: vid, slug: entry.slug, deskLabel: item.deskLabel });
    }
  }
  for (const entry of entries) {
    if (clips.length >= 4) break;
    if (clips.some((c) => c.slug === entry.slug)) continue;
    const vid = entry.viralAudit.sampledVideos[0];
    if (vid) {
      clips.push({
        video: vid,
        slug: entry.slug,
        deskLabel: sectionMetaFor(entry.sectionId).shortLabel,
      });
    }
  }
  return clips;
}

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
  const totalRefs = entries.reduce((sum, e) => sum + e.references.length, 0);
  const auditClips = buildHubAuditClips(entries);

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
    image: absUrl("/health-atlas/hub-body-mind-map.jpg"),
    description:
      "Interactive Body & Brain Map symptom & viral YouTube health claim audit dictionary spanning bites/vectors, biomarkers, nutrition, sleep, confidence, leadership, motivation, and burnout recovery.",
    isAccessibleForFree: true,
    hasPart: entries.map((e) => ({
      "@type": e.wing === "body" ? "MedicalWebPage" : "Article",
      name: e.title,
      url: absUrl(`/health/${e.slug}`),
      image: e.heroImageUrl ? absUrl(e.heroImageUrl) : e.visualGallery[0]?.url,
    })),
  };

  return (
    <main className="min-h-full bg-[#FCFCFA] pb-16 text-[#121212]">
      <JsonLd data={collectionJsonLd} />
      <SiteNav />

      {/* Hub Concept B Interactive Body & Brain Map Hero + Live Daily Audit Strip + Full Illustrated Dictionary */}
      <HealthHubConceptBClient
        entries={entries}
        auditClips={auditClips}
        totalVlogsAudited={totalVlogsAudited}
        totalRefs={totalRefs}
        queuedCount={UPCOMING_HEALTH_TOPICS.length}
        initialSection={validSection}
        initialWing={validWing}
        initialQuery={rawQuery.trim()}
      />

      <div className="mx-auto max-w-7xl space-y-12 px-4 pt-12 sm:px-8">
        {/* Holistic 2-Wing / 8-Section Architecture Directory */}
        <section aria-labelledby="sections-heading" className="space-y-6">
          <div className="border-b-2 border-[#18181B] pb-4">
            <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#2563EB]">
              HOLISTIC TAXONOMY · 2 INTERCONNECTED WINGS
            </div>
            <h2
              id="sections-heading"
              className="mt-1 font-serif-display text-2xl font-black text-[#121212] sm:text-3xl"
            >
              All 8 Health, Mind &amp; Leadership Sections
            </h2>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {HEALTH_WINGS.map((w) => {
              const wingSections = HEALTH_SECTIONS.filter((s) => s.wing === w.id);
              return (
                <div
                  key={w.id}
                  className="rounded-xl border-2 border-[#18181B] bg-white p-5 shadow-[4px_4px_0px_#18181B] sm:p-6"
                >
                  <div className="text-[10.5px] font-black uppercase tracking-[0.18em] text-[#E11D48]">
                    {w.kicker}
                  </div>
                  <h3 className="mt-1 font-serif-display text-xl font-black text-[#121212]">
                    {w.label}
                  </h3>
                  <p className="mt-1.5 text-xs leading-5 text-[#52525B]">{w.description}</p>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {wingSections.map((sec) => {
                      const secEntries = entries.filter((e) => e.sectionId === sec.id);
                      const queued = UPCOMING_HEALTH_TOPICS.filter(
                        (q) => q.sectionId === sec.id,
                      ).length;
                      return (
                        <div
                          key={sec.id}
                          className="flex flex-col rounded-lg border-[1.5px] border-[#18181B] bg-[#FCFCFA] p-3.5"
                          style={{ borderTop: `4px solid ${sec.accent}` }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-black text-[#121212]">
                              <span aria-hidden className="mr-1.5">
                                {sec.icon}
                              </span>
                              {sec.shortLabel}
                            </span>
                            <span className="tnum rounded-full border border-[#18181B] bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#121212]">
                              {secEntries.length} live · +{queued}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[11.5px] leading-5 text-[#52525B]">
                            {sec.description}
                          </p>
                          <div className="mt-3 space-y-1 border-t border-[#E4E4E7] pt-2">
                            {secEntries.map((entry) => (
                              <Link
                                key={entry.slug}
                                href={`/health/${entry.slug}`}
                                className="block truncate text-[11.5px] font-bold text-[#121212] hover:text-[#E11D48]"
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
        <section className="rounded-xl border-2 border-[#18181B] bg-white p-5 shadow-[4px_4px_0px_#18181B] sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-[#18181B] pb-4">
            <div>
              <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#047857]">
                AUTONOMOUS DAILY DICTIONARY PIPELINE
              </div>
              <h2 className="mt-1 font-serif-display text-2xl font-black text-[#121212]">
                Next {UPCOMING_HEALTH_TOPICS.length} Topics Queued for Daily 100-Vlog &amp; PubMed
                Audits
              </h2>
            </div>
            <span className="rounded-full border-[1.5px] border-[#18181B] bg-[#F3F2EC] px-3 py-1 text-xs font-bold text-[#121212]">
              Added daily · YouTube Shorts + PubMed + Studio Art
            </span>
          </div>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {UPCOMING_HEALTH_TOPICS.slice(0, 18).map((q) => (
              <div
                key={q.slug}
                className="rounded-lg border-[1.5px] border-[#18181B] bg-[#FCFCFA] px-3.5 py-2.5 text-xs"
              >
                <div className="font-extrabold text-[#121212]">{q.title}</div>
                <div className="mt-1.5 flex flex-wrap gap-1 text-[10.5px] font-semibold text-[#52525B]">
                  {q.symptomHooks.slice(0, 3).map((hook) => (
                    <span
                      key={hook}
                      className="rounded-full border border-[#D4D4D8] bg-white px-2 py-0.5"
                    >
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
            <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-[#18181B] pb-3">
              <div>
                <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#2563EB]">
                  LIVE INTELLIGENCE WIRE · BIOTECH, HEALTH &amp; MINDSET
                </div>
                <h2 className="mt-1 font-serif-display text-2xl font-black text-[#121212]">
                  Latest Dissected Health &amp; Psychology Stories
                </h2>
              </div>
              <div className="flex gap-3 text-xs font-extrabold">
                <Link
                  href="/category/biotech-health"
                  className="text-[#121212] underline decoration-[#E11D48] decoration-2 underline-offset-4 hover:text-[#E11D48]"
                >
                  Biotech &amp; Health Desk →
                </Link>
                <Link
                  href="/category/motivation-mindset"
                  className="text-[#121212] underline decoration-[#2563EB] decoration-2 underline-offset-4 hover:text-[#2563EB]"
                >
                  Motivation &amp; Mindset Desk →
                </Link>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {liveWireStories.map((story) => (
                <Link
                  key={story.id}
                  href={storyPath(story)}
                  className="flex flex-col rounded-xl border-2 border-[#18181B] bg-white p-4 shadow-[3px_3px_0px_#18181B] transition hover:-translate-y-0.5 hover:bg-[#FFFDF5]"
                >
                  <span className="text-[10px] font-black uppercase tracking-[0.14em] text-[#2563EB]">
                    {story.categories?.[0] ?? "Health"} · {story.source}
                  </span>
                  <h3 className="mt-1.5 line-clamp-3 font-serif-display text-[15px] font-black leading-snug text-[#121212]">
                    {story.title}
                  </h3>
                  {story.enrichment?.summary || story.excerpt ? (
                    <p className="mt-2 line-clamp-3 text-xs leading-5 text-[#52525B]">
                      {story.enrichment?.summary || story.excerpt}
                    </p>
                  ) : null}
                  <span className="mt-auto pt-3 text-[11px] font-black text-[#E11D48]">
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
