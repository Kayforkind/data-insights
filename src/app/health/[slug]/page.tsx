import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { HealthDisclaimerBanner } from "@/components/health/HealthDisclaimerBanner";
import { HealthImageFigure } from "@/components/health/HealthImageFigure";
import { HealthMechanismSvg } from "@/components/health/HealthMechanismSvg";
import { sectionMetaFor } from "@/lib/health/taxonomy";
import { findHealthEntryBySlug, mergeHealthAtlasEntries } from "@/lib/health/catalog/registry";
import { readDynamicHealthEntries } from "@/lib/health/dailyPipeline";
import { absUrl } from "@/lib/siteUrl";
import { buildPageMetadata } from "@/lib/seoMeta";
import type { LikelihoodTier, ViralClaimVerdict } from "@/lib/health/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = { params: Promise<{ slug: string }> };

const VERDICT_BADGE: Record<ViralClaimVerdict, { cls: string; icon: string }> = {
  Supported: {
    cls: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    icon: "✓",
  },
  "Nuanced / Overhyped": {
    cls: "border-amber-500/40 bg-amber-500/15 text-amber-300",
    icon: "≈",
  },
  "Unproven Marketing": {
    cls: "border-orange-500/40 bg-orange-500/15 text-orange-300",
    icon: "!",
  },
  "Dangerous Myth": {
    cls: "border-red-500/45 bg-red-500/15 text-red-300",
    icon: "✕",
  },
};

const LIKELIHOOD_STYLE: Record<LikelihoodTier, { border: string; badge: string; tag: string }> = {
  "more-likely": {
    border: "border-emerald-500/40 bg-emerald-500/5",
    badge: "bg-emerald-500/20 text-emerald-300",
    tag: "Higher Likelihood",
  },
  contextual: {
    border: "border-amber-500/40 bg-amber-500/5",
    badge: "bg-amber-500/20 text-amber-300",
    tag: "Contextual / Exposure-Specific",
  },
  "less-likely-urgent": {
    border: "border-red-500/50 bg-red-500/10",
    badge: "bg-red-500/20 text-red-300",
    tag: "Lower Base Rate · High Severity Red Flags",
  },
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const dynamicEntries = await readDynamicHealthEntries();
  const entry = findHealthEntryBySlug(slug, dynamicEntries);
  if (!entry) {
    return { title: "Entry Not Found — Health & Mind Atlas" };
  }
  return buildPageMetadata({
    title: `${entry.title} — Health & Mind Atlas`,
    description: entry.subtitle,
    path: `/health/${entry.slug}`,
    ogImage: entry.visualGallery[0]?.url,
  });
}

export default async function HealthEntryDetailPage({ params }: Props) {
  const { slug } = await params;
  const dynamicEntries = await readDynamicHealthEntries();
  const allEntries = mergeHealthAtlasEntries(dynamicEntries);
  const entry = findHealthEntryBySlug(slug, dynamicEntries);
  if (!entry) notFound();

  const sec = sectionMetaFor(entry.sectionId);
  const related = allEntries
    .filter((e) => e.slug !== entry.slug)
    .sort((a, b) => {
      const aScore = (a.sectionId === entry.sectionId ? 2 : 0) + (a.wing === entry.wing ? 1 : 0);
      const bScore = (b.sectionId === entry.sectionId ? 2 : 0) + (b.wing === entry.wing ? 1 : 0);
      return bScore - aScore;
    })
    .slice(0, 3);

  const schemaData = [
    {
      "@context": "https://schema.org",
      "@type": entry.wing === "body" ? "MedicalWebPage" : "Article",
      name: entry.title,
      headline: entry.title,
      description: entry.subtitle,
      url: absUrl(`/health/${entry.slug}`),
      dateModified: entry.updatedAt,
      isAccessibleForFree: true,
      author: {
        "@type": "Organization",
        name: "Navigators Insights Data & Evidence Synthesis Engine",
        url: absUrl("/methodology"),
      },
      citation: entry.references.map((r) => r.url),
      image: entry.visualGallery.map((v) => v.url),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: entry.viralAudit.claims.map((c) => ({
        "@type": "Question",
        name: `Evidence check: ${c.claim}`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `${c.verdict}: ${c.critique}`,
        },
      })),
    },
  ];

  return (
    <main className="min-h-full bg-background pb-16">
      <JsonLd data={schemaData} />
      <SiteNav />

      {/* Header & Breadcrumbs */}
      <header className="border-b border-rule bg-surface">
        <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-10">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-xs text-muted"
          >
            <Link href="/" className="hover:text-gold">
              Home
            </Link>
            <span aria-hidden>/</span>
            <Link href="/health" className="hover:text-gold">
              Health &amp; Mind Atlas
            </Link>
            <span aria-hidden>/</span>
            <Link href={`/health?section=${entry.sectionId}`} className="text-gold hover:underline">
              {sec.label}
            </Link>
          </nav>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px]">
            <span
              className="inline-flex items-center gap-1.5 rounded-sm px-2.5 py-0.5 font-bold uppercase tracking-[0.14em] text-white"
              style={{ backgroundColor: sec.accent }}
            >
              <span aria-hidden>{sec.icon}</span>
              {sec.shortLabel}
            </span>
            <span className="rounded-sm border border-gold/40 bg-gold/10 px-2.5 py-0.5 font-semibold text-gold">
              {entry.trendingBadge}
            </span>
            <span className="tnum text-muted">
              Updated {entry.updatedAt} · {entry.readMinutes} min read ·{" "}
              {entry.viralAudit.vlogsAndShortsReviewed} YouTube Vlogs/Shorts Audited
            </span>
          </div>

          <h1 className="mt-3 font-serif-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {entry.title}
          </h1>
          <p className="mt-3 text-sm leading-6 text-ink-soft sm:text-[15.5px]">{entry.subtitle}</p>

          {/* Symptom & Search Tags */}
          <div className="mt-4 flex flex-wrap gap-1.5">
            {entry.symptomKeywords.slice(0, 10).map((kw) => (
              <span
                key={kw}
                className="rounded-full border border-rule bg-surface-2/60 px-2.5 py-0.5 text-[11px] text-muted"
              >
                {kw}
              </span>
            ))}
          </div>

          <div className="mt-6">
            <HealthDisclaimerBanner wing={entry.wing} />
          </div>
        </div>
      </header>

      <article className="mx-auto max-w-5xl space-y-10 px-5 pt-8 sm:px-8">
        {/* 1. Our Synthesis & Understanding */}
        <section className="paper-card p-6 sm:p-8">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
            01 · Our Synthesis &amp; Understanding
          </div>
          <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
            How Navigators Insights Evaluates the Evidence
          </h2>
          <div className="mt-4 space-y-4 text-sm leading-7 text-ink-soft sm:text-[15px]">
            {entry.ourUnderstanding.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>
        </section>

        {/* 2. Analytical Visual Plate (Custom SVG Mechanism Diagram) */}
        <section className="space-y-4">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
            02 · Visual Mechanism &amp; Identification Diagram
          </div>
          <HealthMechanismSvg kind={entry.svgDiagramKind} title={entry.title} />
        </section>

        {/* 3. Multi-Image Visual Reference Gallery */}
        <section className="space-y-4">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
              03 · Visual Reference Gallery ({entry.visualGallery.length} Verified Plates)
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
              Photographic &amp; Anatomical References
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {entry.visualGallery.map((asset, idx) => (
              <HealthImageFigure key={asset.url} asset={asset} priority={idx < 2} />
            ))}
          </div>
        </section>

        {/* 4. Viral YouTube Vlogs & Shorts Critical Audit */}
        <section className="paper-card p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule pb-4">
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
                04 · Critical Audit of {entry.viralAudit.vlogsAndShortsReviewed} Viral YouTube Vlogs
                &amp; Shorts
              </div>
              <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
                What Creators Are Saying vs. What Clinical Data Proves
              </h2>
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-md border border-orange-500/30 bg-orange-500/5 p-4 text-xs leading-6">
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-orange-300">
                Dominant Viral Hook Pattern
              </div>
              <p className="mt-1.5 italic text-ink-soft">{entry.viralAudit.viralHookPattern}</p>
            </div>
            <div className="rounded-md border border-gold/35 bg-gold/5 p-4 text-xs leading-6">
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold">
                Our Critical Editorial Verdict
              </div>
              <p className="mt-1.5 font-medium text-ink">
                {entry.viralAudit.criticalVerdictSummary}
              </p>
            </div>
          </div>

          {/* Claim-by-Claim Audit Cards */}
          <div className="mt-6 space-y-3">
            {entry.viralAudit.claims.map((item) => {
              const style = VERDICT_BADGE[item.verdict];
              return (
                <div
                  key={item.claim}
                  className="rounded-md border border-rule bg-surface-2/40 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="max-w-2xl text-sm font-semibold text-ink">
                      &ldquo;{item.claim}&rdquo;
                    </h3>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${style.cls}`}
                    >
                      <span aria-hidden>{style.icon}</span>
                      {item.verdict}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-6 text-ink-soft sm:text-[13px]">
                    {item.critique}
                  </p>
                  <div className="mt-2 text-[10.5px] font-medium text-muted">
                    Evidence Grade: <span className="text-ink-soft">{item.evidenceStrength}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Sampled YouTube Videos */}
          {entry.viralAudit.sampledVideos.length > 0 ? (
            <div className="mt-7 border-t border-rule pt-5">
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-muted">
                Sampled YouTube Shorts &amp; Vlogs Included in This Audit
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {entry.viralAudit.sampledVideos.map((vid) => (
                  <a
                    key={vid.videoId}
                    href={vid.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col overflow-hidden rounded-md border border-rule bg-surface transition hover:border-gold"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-black">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={vid.thumbnailUrl}
                        alt={vid.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <span className="absolute right-2 top-2 rounded-xs bg-black/75 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                        {vid.format}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col p-2.5 text-xs">
                      <span className="line-clamp-2 font-semibold text-ink group-hover:text-gold">
                        {vid.title}
                      </span>
                      <span className="mt-auto pt-1.5 text-[10.5px] text-muted">
                        {vid.channelOrAngle} ↗
                      </span>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        {/* 5. Symptom & Likelihood Differential Matrix */}
        <section className="paper-card p-6 sm:p-8">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
            05 · Likelihood &amp; Differential Matrix (Population Patterns, Not Diagnosis)
          </div>
          <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
            {entry.likelihoodMatrix.questionPrompt}
          </h2>

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {entry.likelihoodMatrix.bands.map((band) => {
              const st = LIKELIHOOD_STYLE[band.tier];
              return (
                <div
                  key={band.tier}
                  className={`flex flex-col rounded-md border p-4 ${st.border}`}
                >
                  <span
                    className={`w-fit rounded-full px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.12em] ${st.badge}`}
                  >
                    {st.tag}
                  </span>
                  <h3 className="mt-2.5 font-serif-display text-base font-semibold text-ink">
                    {band.label}
                  </h3>
                  <div className="mt-1 text-[11px] font-medium text-gold">
                    {band.probabilityNote}
                  </div>
                  <p className="mt-2.5 text-xs leading-5 text-ink-soft">{band.explanation}</p>
                  <ul className="mt-3 space-y-1.5 border-t border-rule/60 pt-3 text-[11.5px] leading-5 text-muted">
                    {band.triggersAndClues.map((clue) => (
                      <li key={clue} className="flex gap-1.5">
                        <span className="shrink-0 text-gold">◆</span>
                        <span>{clue}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        {/* 6. Prevention, Remediation & Dangerous Viral Hacks to Avoid */}
        <section className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <div className="paper-card p-6 sm:p-7">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-emerald-400">
              06 · Evidence-Backed Prevention &amp; Remediation
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
              What Actually Works (Step-by-Step)
            </h2>
            <ol className="mt-5 space-y-4">
              {entry.protocols.preventionAndRemediation.map((step, i) => (
                <li
                  key={step.title}
                  className="rounded-md border border-rule bg-surface-2/40 p-4"
                >
                  <div className="flex items-start gap-3">
                    <span className="tnum inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border border-emerald-500/40 bg-emerald-500/15 font-mono text-xs font-bold text-emerald-300">
                      0{i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-ink">{step.title}</h3>
                      <p className="mt-1 text-xs leading-6 text-ink-soft">{step.action}</p>
                      <p className="mt-1.5 text-[11.5px] text-muted">
                        <strong className="text-ink-soft">Why it works:</strong> {step.mechanism}
                      </p>
                      <div className="mt-1.5 text-[10.5px] font-medium text-gold">
                        Basis: {step.evidenceNote}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="space-y-6">
            <div className="paper-card border-red-500/35 p-6">
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-red-400">
                What to Avoid · Harmful Viral Hacks
              </div>
              <h2 className="mt-1 font-serif-display text-xl font-semibold text-ink">
                Do NOT Try These Online Tips
              </h2>
              <ul className="mt-4 space-y-3 text-xs leading-5">
                {entry.protocols.whatToAvoid.map((item) => (
                  <li
                    key={item.mythAction}
                    className="rounded-md border border-red-500/25 bg-red-500/5 p-3"
                  >
                    <div className="font-semibold text-red-300">✕ {item.mythAction}</div>
                    <p className="mt-1 text-ink-soft">{item.whyHarmful}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="paper-card border-amber-500/35 p-6">
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-amber-300">
                Clinical Escalation Checklist
              </div>
              <h2 className="mt-1 font-serif-display text-xl font-semibold text-ink">
                When to Consult a Licensed Doctor
              </h2>
              <ul className="mt-3 space-y-2 text-xs leading-5 text-ink-soft">
                {entry.protocols.consultDoctorWhen.map((line) => (
                  <li key={line} className="flex gap-2">
                    <span className="shrink-0 font-bold text-amber-300">▸</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 7. Primary Clinical & Scientific References */}
        <section className="paper-card p-6 sm:p-8">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
            07 · Primary Sources &amp; Peer-Reviewed Citations
          </div>
          <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
            Verify Everything Directly
          </h2>
          <ol className="mt-4 space-y-3 text-xs">
            {entry.references.map((ref, idx) => (
              <li
                key={ref.url}
                className="flex flex-col gap-1 rounded-md border border-rule bg-surface-2/40 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-ink">
                    [{idx + 1}] {ref.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted">
                    {ref.publisher} ({ref.year}) — {ref.takeaway}
                  </div>
                </div>
                <a
                  href={ref.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-sm border border-gold/40 bg-gold/10 px-3 py-1.5 text-[11px] font-semibold text-gold hover:bg-gold/20"
                >
                  Open Source ↗
                </a>
              </li>
            ))}
          </ol>

          <div className="mt-6">
            <HealthDisclaimerBanner compact wing={entry.wing} />
          </div>
        </section>

        {/* Related Dossiers */}
        {related.length > 0 ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-rule pb-3">
              <h2 className="font-serif-display text-xl font-semibold text-ink">
                Continue Exploring the Health &amp; Mind Atlas
              </h2>
              <Link href="/health" className="text-xs font-semibold text-gold hover:underline">
                All Dossiers →
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {related.map((rel) => {
                const relSec = sectionMetaFor(rel.sectionId);
                return (
                  <Link
                    key={rel.slug}
                    href={`/health/${rel.slug}`}
                    className="flex flex-col rounded-md border border-rule bg-surface p-4 transition hover:border-gold/60"
                  >
                    <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold">
                      {relSec.icon} {relSec.shortLabel}
                    </span>
                    <h3 className="mt-1.5 font-serif-display text-base font-semibold leading-snug text-ink">
                      {rel.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-xs text-muted">{rel.subtitle}</p>
                    <span className="mt-auto pt-3 text-[11px] font-semibold text-gold">
                      Read Dossier →
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        ) : null}
      </article>
    </main>
  );
}
