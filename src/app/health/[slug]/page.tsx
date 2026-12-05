import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { HealthImageFigure } from "@/components/health/HealthImageFigure";
import { HealthMechanismSvg } from "@/components/health/HealthMechanismSvg";
import {
  ConceptFiveDeskBannerIcon,
  ConceptFiveStepIllustration,
} from "@/components/health/ConceptFiveVisuals";
import { HEALTH_SECTIONS, sectionMetaFor } from "@/lib/health/taxonomy";
import {
  computeTruthScorecard,
  findHealthEntryBySlug,
  mergeHealthAtlasEntries,
} from "@/lib/health/catalog/registry";
import { readDynamicHealthEntries } from "@/lib/health/dailyPipeline";
import { absUrl } from "@/lib/siteUrl";
import { buildPageMetadata } from "@/lib/seoMeta";
import type {
  ConceptFiveShortStep,
  ConceptFiveStepIconKind,
  HealthAtlasEntry,
  LikelihoodTier,
  ViralClaimVerdict,
} from "@/lib/health/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = { params: Promise<{ slug: string }> };

const VERDICT_STAMP: Record<ViralClaimVerdict, { cls: string; label: string }> = {
  Supported: {
    cls: "bg-[#10B981] text-[#052E16] border-[#121212]",
    label: "SUPPORTED",
  },
  "Nuanced / Overhyped": {
    cls: "bg-[#F59E0B] text-[#121212] border-[#121212]",
    label: "OVERHYPED",
  },
  "Unproven Marketing": {
    cls: "bg-[#F97316] text-white border-[#121212]",
    label: "UNPROVEN",
  },
  "Dangerous Myth": {
    cls: "bg-[#E11D48] text-white border-[#121212]",
    label: "DANGEROUS MYTH",
  },
};

const LIKELIHOOD_CARD_THEME: Record<
  LikelihoodTier,
  { headerBg: string; headerText: string; tag: string }
> = {
  "more-likely": {
    headerBg: "bg-[#10B981]",
    headerText: "text-[#052E16]",
    tag: "MORE LIKELY · EVERYDAY / PRIMARY",
  },
  contextual: {
    headerBg: "bg-[#F59E0B]",
    headerText: "text-[#121212]",
    tag: "CONTEXTUAL · EXPOSURE-SPECIFIC",
  },
  "less-likely-urgent": {
    headerBg: "bg-[#E11D48]",
    headerText: "text-white",
    tag: "LESS LIKELY · URGENT RED FLAGS",
  },
};

const DESK_BANNER_PALETTE = [
  { bg: "bg-[#10B981]", text: "text-white" },
  { bg: "bg-[#F59E0B]", text: "text-[#121212]" },
  { bg: "bg-[#2563EB]", text: "text-white" },
  { bg: "bg-[#E11D48]", text: "text-white" },
] as const;

function defaultStepIconForWing(wing: HealthAtlasEntry["wing"], idx: number): ConceptFiveStepIconKind {
  if (wing === "mind") {
    const mindIcons: ConceptFiveStepIconKind[] = [
      "vagus-sigh",
      "podium-speak",
      "focus-timer",
      "boundary-shield",
    ];
    return mindIcons[idx % mindIcons.length]!;
  }
  const bodyIcons: ConceptFiveStepIconKind[] = [
    "water-salt",
    "phone-calendar",
    "sunlight-clock",
    "doctor-check",
  ];
  return bodyIcons[idx % bodyIcons.length]!;
}

function resolveActionSteps(entry: HealthAtlasEntry): ConceptFiveShortStep[] {
  if (entry.shortSteps && entry.shortSteps.length >= 4) {
    return entry.shortSteps.slice(0, 4);
  }
  return entry.protocols.preventionAndRemediation.slice(0, 4).map((p, idx) => ({
    stepTitle: p.title,
    iconKind: defaultStepIconForWing(entry.wing, idx),
    summary: p.action,
  }));
}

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
    ogImage: entry.heroImageUrl ?? entry.visualGallery[0]?.url,
  });
}

export default async function HealthEntryDetailPage({ params }: Props) {
  const { slug } = await params;
  const dynamicEntries = await readDynamicHealthEntries();
  const allEntries = mergeHealthAtlasEntries(dynamicEntries);
  const entry = findHealthEntryBySlug(slug, dynamicEntries);
  if (!entry) notFound();

  const sec = sectionMetaFor(entry.sectionId);
  const scorecard = computeTruthScorecard(entry.viralAudit.claims);
  const actionSteps = resolveActionSteps(entry);
  const heroPhoto = entry.visualGallery[0];
  const heroSrc = entry.heroImageUrl ?? heroPhoto?.url ?? null;
  const heroAlt = entry.heroImageAlt ?? heroPhoto?.alt ?? entry.title;
  const usesBespokeStudioHero = Boolean(entry.heroImageUrl);
  const displayHeadline = entry.consumerHeadline || entry.title.toUpperCase();
  const heroBadge = entry.heroScaleBadge || `${entry.viralAudit.vlogsAndShortsReviewed} Shorts Audited`;
  const stripHeading = entry.actionStripTitle || "4 EVIDENCE-BACKED STEPS";

  // Pick 4 distinct spotlight dossiers spanning both Body & Mind for Concept 5's vibrant bottom strip.
  const otherEntries = allEntries.filter((e) => e.slug !== entry.slug);
  const preferredSlugs = [
    "cortisol-face-puffiness-stress-biomarkers",
    "seed-oils-inflammation-rct-audit",
    "high-stakes-confidence-executive-presence",
    "burnout-allostatic-load-nervous-system-recovery",
    "lone-star-tick-alpha-gal-heartland-guide",
  ];
  const deskStripEntries: HealthAtlasEntry[] = [];
  for (const pref of preferredSlugs) {
    const found = otherEntries.find((e) => e.slug === pref);
    if (found && deskStripEntries.length < 4) deskStripEntries.push(found);
  }
  for (const fallback of otherEntries) {
    if (deskStripEntries.length >= 4) break;
    if (!deskStripEntries.some((d) => d.slug === fallback.slug)) deskStripEntries.push(fallback);
  }

  const shortCardTitle = (e: HealthAtlasEntry): string => {
    switch (e.slug) {
      case "cortisol-face-puffiness-stress-biomarkers":
        return "Cortisol Face Audit";
      case "seed-oils-inflammation-rct-audit":
        return "Seed Oils RCTs";
      case "high-stakes-confidence-executive-presence":
        return "Executive Confidence";
      case "burnout-allostatic-load-nervous-system-recovery":
        return "Burnout Recovery";
      case "lone-star-tick-alpha-gal-heartland-guide":
        return "Lone Star Tick Guide";
      case "microplastics-exposure-detox-myths":
        return "Microplastics Audit";
      case "mouth-taping-sleep-apnea-magnesium-audit":
        return "Mouth Taping & Sleep";
      case "leadership-under-pressure-scarf-decisions":
        return "Leadership & SCARF";
      case "dopamine-detox-myths-ultradian-focus":
        return "Dopamine & Focus";
      default:
        return sectionMetaFor(e.sectionId).shortLabel;
    }
  };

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
      image: [
        ...(entry.heroImageUrl ? [absUrl(entry.heroImageUrl)] : []),
        ...entry.visualGallery.map((v) => (v.url.startsWith("/") ? absUrl(v.url) : v.url)),
      ],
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
    <main className="min-h-full bg-[#FCFCFA] text-[#121212] pb-16">
      <JsonLd data={schemaData} />
      <SiteNav />

      {/* Concept 5 Magazine Masthead Bar */}
      <div className="border-b-2 border-[#18181B] bg-[#FCFCFA]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/health"
              className="font-serif-display text-lg font-black uppercase tracking-tight text-[#121212] hover:text-[#E11D48] sm:text-xl"
            >
              NAVIGATORS <span className="text-[#E11D48]">·</span> HEALTH &amp; MIND
            </Link>
            <span aria-hidden className="hidden text-[#A1A1AA] sm:inline">
              /
            </span>
            <Link
              href={`/health?section=${entry.sectionId}`}
              className="hidden items-center gap-1 rounded-full border border-[#18181B] bg-[#F3F2EC] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#121212] hover:bg-[#121212] hover:text-white sm:inline-flex"
            >
              <span aria-hidden>{sec.icon}</span>
              {sec.shortLabel}
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <form action="/health" method="get" className="relative">
              <input
                type="search"
                name="q"
                placeholder="Search symptoms or claims..."
                aria-label="Search Health and Mind Atlas"
                className="w-48 rounded-full border-[1.5px] border-[#18181B] bg-white px-3.5 py-1.5 text-xs font-medium text-[#121212] placeholder:text-[#71717A] focus:outline-none focus:ring-2 focus:ring-[#121212] sm:w-64"
              />
            </form>
            <Link
              href="/health"
              className="rounded-full border-[1.5px] border-[#18181B] bg-white px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#121212] transition hover:bg-[#121212] hover:text-white"
            >
              FREE PUBLIC GUIDE
            </Link>
          </div>
        </div>
      </div>

      {/* Concept 5 Asymmetric 50/50 Bordered Hero Split */}
      <header className="border-b-2 border-[#18181B] bg-[#FCFCFA]">
        <div className="mx-auto grid max-w-7xl lg:grid-cols-2">
          {/* Left Hero Column: Bold Consumer Headline + Perforated Truth Scorecard */}
          <div className="flex flex-col justify-between p-5 sm:p-8 lg:border-r-2 lg:border-[#18181B] lg:p-10">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#52525B]">
                <span className="rounded-xs bg-[#121212] px-2 py-0.5 text-white">
                  {entry.viralAudit.vlogsAndShortsReviewed} YOUTUBE VLOGS &amp; SHORTS AUDITED
                </span>
                <span>·</span>
                <span>UPDATED {entry.updatedAt}</span>
                <span>·</span>
                <span>{entry.readMinutes} MIN READ</span>
              </div>

              <h1 className="mt-4 font-serif-display text-3xl font-black uppercase leading-[1.03] tracking-tight text-[#121212] sm:text-5xl">
                {displayHeadline}
              </h1>

              <p className="mt-3.5 text-sm font-medium leading-6 text-[#3F3F46] sm:text-[15.5px]">
                {entry.subtitle}
              </p>
            </div>

            {/* Stamped Perforated Truth Scorecard */}
            <div className="mt-7">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#121212]">
                TRUTH SCORECARD · VIRAL CLAIMS AUDITED AGAINST CLINICAL DATA
              </div>
              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <a
                  href="#viral-audit"
                  className="flex items-center overflow-hidden rounded-lg border-2 border-[#18181B] bg-[#10B981] text-[#052E16] shadow-[3px_3px_0px_#18181B] transition hover:-translate-y-0.5"
                >
                  <span className="tnum flex h-full items-center justify-center border-r-2 border-dashed border-[#18181B]/70 px-3.5 py-2.5 text-2xl font-black">
                    {scorecard.supported}
                  </span>
                  <span className="px-3 py-2 text-xs font-black uppercase leading-tight tracking-[0.06em]">
                    SUPPORTED
                  </span>
                </a>

                <a
                  href="#viral-audit"
                  className="flex items-center overflow-hidden rounded-lg border-2 border-[#18181B] bg-[#F59E0B] text-[#121212] shadow-[3px_3px_0px_#18181B] transition hover:-translate-y-0.5"
                >
                  <span className="tnum flex h-full items-center justify-center border-r-2 border-dashed border-[#18181B]/70 px-3.5 py-2.5 text-2xl font-black">
                    {scorecard.overhyped}
                  </span>
                  <span className="px-3 py-2 text-xs font-black uppercase leading-tight tracking-[0.06em]">
                    OVERHYPED
                  </span>
                </a>

                <a
                  href="#viral-audit"
                  className="flex items-center overflow-hidden rounded-lg border-2 border-[#18181B] bg-[#E11D48] text-white shadow-[3px_3px_0px_#18181B] transition hover:-translate-y-0.5"
                >
                  <span className="tnum flex h-full items-center justify-center border-r-2 border-dashed border-white/60 px-3.5 py-2.5 text-2xl font-black">
                    {scorecard.mythsAndUnproven}
                  </span>
                  <span className="px-3 py-2 text-xs font-black uppercase leading-tight tracking-[0.06em]">
                    DANGEROUS MYTHS
                  </span>
                </a>
              </div>
            </div>
          </div>

          {/* Right Hero Column: Bespoke Nano Banana Studio Artwork + Scale Pill */}
          <div className="relative flex flex-col justify-between bg-[#F3F2EC] p-5 sm:p-8">
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border-2 border-[#18181B] bg-[#081121] shadow-[4px_4px_0px_#18181B]">
              {heroSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={heroSrc}
                  alt={heroAlt}
                  loading="eager"
                  referrerPolicy={usesBespokeStudioHero ? undefined : "no-referrer"}
                  className="h-full w-full object-cover"
                />
              ) : null}
              <span className="absolute bottom-3 right-3 rounded-full border-[1.5px] border-[#18181B] bg-white/95 px-3.5 py-1 text-xs font-extrabold text-[#121212] shadow-sm backdrop-blur-xs">
                {heroBadge}
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#52525B]">
              {usesBespokeStudioHero ? (
                <>
                  <span className="line-clamp-1 font-medium">
                    Editorial Studio Artwork · Navigators Health &amp; Mind Visual Desk
                  </span>
                  <a
                    href="#visual-plates"
                    className="shrink-0 font-bold text-[#121212] underline decoration-[#E11D48] underline-offset-2 hover:text-[#E11D48]"
                  >
                    {entry.visualGallery.length} Clinical Reference Photos ↓
                  </a>
                </>
              ) : heroPhoto ? (
                <>
                  <span className="line-clamp-1 font-medium">{heroPhoto.caption}</span>
                  <a
                    href={heroPhoto.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 font-bold text-[#121212] underline decoration-[#E11D48] underline-offset-2"
                  >
                    {heroPhoto.credit} ↗
                  </a>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <article className="mx-auto max-w-7xl space-y-10 px-4 pt-7 sm:px-8">
        {/* Concept 5 Signature Middle Strip: 4-Panel Illustrated Action Cards */}
        <section aria-labelledby="four-steps-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="four-steps-heading"
              className="text-xs font-black uppercase tracking-[0.18em] text-[#121212]"
            >
              {stripHeading}
            </h2>
            <a
              href="#full-protocol"
              className="text-xs font-bold text-[#2563EB] hover:underline"
            >
              See full step-by-step protocol ↓
            </a>
          </div>
          <div className="mt-3 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {actionSteps.map((step, idx) => (
              <div
                key={step.stepTitle}
                className="flex items-center gap-3.5 rounded-xl border-[1.5px] border-[#18181B] bg-white p-3.5 shadow-[3px_3px_0px_#18181B]"
              >
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-[#D4D4D8] bg-[#F3F2EC]">
                  <ConceptFiveStepIllustration kind={step.iconKind} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-serif-display text-[15px] font-black leading-snug text-[#121212]">
                    0{idx + 1} · {step.stepTitle}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11.5px] leading-4 text-[#52525B]">
                    {step.summary}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* High-Contrast Daylight Informational Synthesis & Non-Responsibility Banner */}
        <aside
          role="note"
          aria-label="Informational synthesis and non-responsibility disclaimer"
          className="rounded-xl border-2 border-[#18181B] bg-[#FEF9C3] p-4 text-xs leading-5 text-[#18181B] sm:p-5"
        >
          <div className="flex flex-wrap items-start gap-3">
            <span
              aria-hidden
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-[1.5px] border-[#18181B] bg-[#F59E0B] text-xs font-black text-[#121212]"
            >
              !
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-[11px] font-black uppercase tracking-[0.16em] text-[#121212]">
                Informational Internet &amp; Data Synthesis Only · Not Medical Advice · Zero Liability
              </div>
              <p className="text-[#27272A]">
                Navigators Insights synthesizes public health data (CDC, NIH/PubMed, peer-reviewed
                studies) and critically audits viral YouTube Shorts &amp; vlogs for informational
                literacy.{" "}
                <strong>
                  This page is NOT a clinical diagnosis, treatment plan, or substitute for a
                  licensed physician.
                </strong>{" "}
                Likelihood tiers show population-level patterns only; NavigatorsLab assumes zero
                responsibility for personal health decisions.
              </p>
              {entry.wing === "body" ? (
                <p className="font-bold text-[#BE123C]">
                  Emergency Red-Flag Rule: Throat/tongue swelling, wheezing, chest pain, fainting,
                  or high fever after an insect/tick bite require immediate emergency care (call 911
                  or local emergency services).
                </p>
              ) : null}
            </div>
          </div>
        </aside>

        {/* 1. Symptom & Likelihood Differential Matrix (3-Column Stamped Magazine Cards) */}
        <section id="likelihood-decoder" className="space-y-4">
          <div>
            <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#2563EB]">
              01 · LIKELIHOOD &amp; DIFFERENTIAL DECODER
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-black text-[#121212] sm:text-3xl">
              {entry.likelihoodMatrix.questionPrompt}
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {entry.likelihoodMatrix.bands.map((band) => {
              const theme = LIKELIHOOD_CARD_THEME[band.tier];
              return (
                <div
                  key={band.tier}
                  className="flex flex-col overflow-hidden rounded-xl border-2 border-[#18181B] bg-white shadow-[3px_3px_0px_#18181B]"
                >
                  <div
                    className={`border-b-2 border-[#18181B] px-4 py-2 text-[10.5px] font-black uppercase tracking-[0.14em] ${theme.headerBg} ${theme.headerText}`}
                  >
                    {theme.tag}
                  </div>
                  <div className="flex flex-1 flex-col p-4 sm:p-5">
                    <h3 className="font-serif-display text-lg font-extrabold leading-snug text-[#121212]">
                      {band.label}
                    </h3>
                    <div className="mt-1 text-xs font-bold text-[#2563EB]">
                      {band.probabilityNote}
                    </div>
                    <p className="mt-2.5 text-xs leading-6 text-[#3F3F46]">{band.explanation}</p>
                    <ul className="mt-3.5 space-y-1.5 border-t border-[#E4E4E7] pt-3 text-xs leading-5 text-[#27272A]">
                      {band.triggersAndClues.map((clue) => (
                        <li key={clue} className="flex gap-2">
                          <span className="shrink-0 font-black text-[#121212]">▸</span>
                          <span>{clue}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. Viral YouTube Shorts & Vlogs Critical Audit */}
        <section
          id="viral-audit"
          className="rounded-xl border-2 border-[#18181B] bg-white p-5 shadow-[4px_4px_0px_#18181B] sm:p-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-[#18181B] pb-4">
            <div>
              <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#E11D48]">
                02 · CRITICAL AUDIT OF {entry.viralAudit.vlogsAndShortsReviewed} YOUTUBE VLOGS &amp;
                SHORTS
              </div>
              <h2 className="mt-1 font-serif-display text-2xl font-black text-[#121212] sm:text-3xl">
                What Creators Claim vs. What Clinical Science Shows
              </h2>
            </div>
            <span className="rounded-full border-[1.5px] border-[#18181B] bg-[#F3F2EC] px-3 py-1 text-xs font-bold text-[#121212]">
              {entry.viralAudit.claims.length} Claims Graded
            </span>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border-[1.5px] border-[#18181B] bg-[#FFF1F2] p-4 text-xs leading-6">
              <div className="text-[10.5px] font-black uppercase tracking-[0.16em] text-[#BE123C]">
                Dominant Viral YouTube Hook Pattern
              </div>
              <p className="mt-1.5 font-medium italic text-[#18181B]">
                {entry.viralAudit.viralHookPattern}
              </p>
            </div>
            <div className="rounded-lg border-[1.5px] border-[#18181B] bg-[#ECFDF5] p-4 text-xs leading-6">
              <div className="text-[10.5px] font-black uppercase tracking-[0.16em] text-[#047857]">
                Navigators Critical Editorial Verdict
              </div>
              <p className="mt-1.5 font-semibold text-[#18181B]">
                {entry.viralAudit.criticalVerdictSummary}
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {entry.viralAudit.claims.map((item) => {
              const stamp = VERDICT_STAMP[item.verdict];
              return (
                <div
                  key={item.claim}
                  className="rounded-lg border-[1.5px] border-[#18181B] bg-[#FCFCFA] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <h3 className="max-w-3xl text-sm font-extrabold text-[#121212] sm:text-[15px]">
                      &ldquo;{item.claim}&rdquo;
                    </h3>
                    <span
                      className={`shrink-0 rounded-md border-[1.5px] px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-[0.08em] ${stamp.cls}`}
                    >
                      {stamp.label}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-6 text-[#3F3F46] sm:text-[13.5px]">
                    {item.critique}
                  </p>
                  <div className="mt-2 text-[11px] font-bold text-[#52525B]">
                    Evidence Grade: <span className="text-[#121212]">{item.evidenceStrength}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {entry.viralAudit.sampledVideos.length > 0 ? (
            <div className="mt-7 border-t-2 border-[#E4E4E7] pt-5">
              <div className="text-[11px] font-black uppercase tracking-[0.18em] text-[#52525B]">
                Sampled YouTube Shorts &amp; Vlogs Referenced in This Audit
              </div>
              <div className="mt-3 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                {entry.viralAudit.sampledVideos.map((vid) => (
                  <a
                    key={vid.videoId}
                    href={vid.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col overflow-hidden rounded-lg border-[1.5px] border-[#18181B] bg-white transition hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_#18181B]"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-[#121212]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={vid.thumbnailUrl}
                        alt={vid.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <span className="absolute right-2 top-2 rounded-xs bg-[#121212]/85 px-1.5 py-0.5 text-[10px] font-black uppercase text-white">
                        {vid.format}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col p-3 text-xs">
                      <span className="line-clamp-2 font-bold text-[#121212] group-hover:text-[#E11D48]">
                        {vid.title}
                      </span>
                      <span className="mt-auto pt-1.5 text-[10.5px] font-medium text-[#52525B]">
                        {vid.channelOrAngle} ↗
                      </span>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        {/* 3. Our Synthesis + Step-by-Step Protocol + Harmful Viral Hacks to Avoid */}
        <section id="full-protocol" className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <div className="space-y-6">
            {/* Our Synthesis */}
            <div className="rounded-xl border-2 border-[#18181B] bg-white p-6 shadow-[3px_3px_0px_#18181B]">
              <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#2563EB]">
                03 · OUR SYNTHESIS &amp; UNDERSTANDING
              </div>
              <h2 className="mt-1 font-serif-display text-2xl font-black text-[#121212]">
                {entry.title}
              </h2>
              <div className="mt-4 space-y-3.5 text-sm leading-7 text-[#27272A]">
                {entry.ourUnderstanding.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>
            </div>

            {/* Full Evidence-Backed Protocols */}
            <div className="rounded-xl border-2 border-[#18181B] bg-white p-6 shadow-[3px_3px_0px_#18181B]">
              <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#047857]">
                04 · PREVENTION &amp; REMEDIATION PROTOCOL
              </div>
              <h2 className="mt-1 font-serif-display text-2xl font-black text-[#121212]">
                Detailed Evidence-Backed Steps
              </h2>
              <ol className="mt-4 space-y-3.5">
                {entry.protocols.preventionAndRemediation.map((step, i) => (
                  <li
                    key={step.title}
                    className="rounded-lg border-[1.5px] border-[#18181B] bg-[#FCFCFA] p-4"
                  >
                    <div className="flex items-start gap-3">
                      <span className="tnum inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-[1.5px] border-[#18181B] bg-[#10B981] font-mono text-xs font-black text-[#052E16]">
                        0{i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-extrabold text-[#121212]">{step.title}</h3>
                        <p className="mt-1 text-xs leading-6 text-[#27272A]">{step.action}</p>
                        <p className="mt-1.5 text-xs text-[#52525B]">
                          <strong className="text-[#121212]">Mechanism:</strong> {step.mechanism}
                        </p>
                        <div className="mt-1.5 text-[11px] font-bold text-[#047857]">
                          Evidence: {step.evidenceNote}
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="space-y-6">
            {/* Dangerous Myths to Avoid */}
            <div className="rounded-xl border-2 border-[#18181B] bg-[#FFF1F2] p-6 shadow-[3px_3px_0px_#18181B]">
              <div className="inline-block rounded-xs bg-[#E11D48] px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-[0.16em] text-white">
                DO NOT TRY THESE VIRAL HACKS
              </div>
              <h2 className="mt-2 font-serif-display text-xl font-black text-[#121212]">
                Harmful Online Myths to Avoid
              </h2>
              <ul className="mt-4 space-y-3 text-xs leading-5">
                {entry.protocols.whatToAvoid.map((item) => (
                  <li
                    key={item.mythAction}
                    className="rounded-lg border-[1.5px] border-[#18181B] bg-white p-3.5"
                  >
                    <div className="font-extrabold text-[#BE123C]">✕ {item.mythAction}</div>
                    <p className="mt-1 text-[#27272A]">{item.whyHarmful}</p>
                  </li>
                ))}
              </ul>
            </div>

            {/* Doctor Escalation Checklist */}
            <div className="rounded-xl border-2 border-[#18181B] bg-[#FEF9C3] p-6 shadow-[3px_3px_0px_#18181B]">
              <div className="inline-block rounded-xs bg-[#121212] px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-[0.16em] text-[#FDE047]">
                CLINICAL ESCALATION CHECKLIST
              </div>
              <h2 className="mt-2 font-serif-display text-xl font-black text-[#121212]">
                When to Consult a Licensed Doctor
              </h2>
              <ul className="mt-3.5 space-y-2.5 text-xs leading-5 text-[#18181B]">
                {entry.protocols.consultDoctorWhen.map((line) => (
                  <li key={line} className="flex gap-2 font-medium">
                    <span className="shrink-0 font-black text-[#BE123C]">▸</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 4. Analytical Mechanism Diagram + Multi-Photo Gallery */}
        <section id="visual-plates" className="space-y-5">
          <div>
            <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#2563EB]">
              05 · ANALYTICAL MECHANISM DIAGRAM &amp; PHOTO GALLERY
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-black text-[#121212]">
              Visual Identification &amp; Physiological Reference Plates
            </h2>
          </div>

          <HealthMechanismSvg kind={entry.svgDiagramKind} title={entry.title} />

          <div className="grid gap-4 sm:grid-cols-2">
            {entry.visualGallery.map((asset, idx) => (
              <div
                key={asset.url}
                className="overflow-hidden rounded-xl border-2 border-[#18181B] bg-white shadow-[3px_3px_0px_#18181B]"
              >
                <HealthImageFigure asset={asset} priority={idx === 0} />
              </div>
            ))}
          </div>
        </section>

        {/* 5. Primary Peer-Reviewed Sources & Citations */}
        <section className="rounded-xl border-2 border-[#18181B] bg-white p-6 shadow-[3px_3px_0px_#18181B] sm:p-8">
          <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#121212]">
            06 · PRIMARY CLINICAL &amp; SCIENTIFIC REFERENCES
          </div>
          <h2 className="mt-1 font-serif-display text-2xl font-black text-[#121212]">
            Verify Every Claim Directly
          </h2>
          <ol className="mt-4 space-y-3 text-xs">
            {entry.references.map((ref, idx) => (
              <li
                key={ref.url}
                className="flex flex-col gap-2 rounded-lg border-[1.5px] border-[#18181B] bg-[#FCFCFA] p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="font-extrabold text-[#121212]">
                    [{idx + 1}] {ref.title}
                  </div>
                  <div className="mt-0.5 text-[#52525B]">
                    <strong className="text-[#121212]">
                      {ref.publisher} ({ref.year})
                    </strong>{" "}
                    — {ref.takeaway}
                  </div>
                </div>
                <a
                  href={ref.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-md border-[1.5px] border-[#18181B] bg-[#121212] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#E11D48]"
                >
                  Open Source ↗
                </a>
              </li>
            ))}
          </ol>
        </section>

        {/* Concept 5 Signature Bottom Strip: Vibrant 4-Card "EXPLORE ALL 8 HEALTH & MIND DESKS" */}
        <section aria-labelledby="explore-desks-heading" className="space-y-4 pt-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="explore-desks-heading"
              className="text-xs font-black uppercase tracking-[0.18em] text-[#121212]"
            >
              EXPLORE ALL 8 HEALTH &amp; MIND DESKS
            </h2>
            <Link
              href="/health"
              className="text-xs font-extrabold text-[#121212] underline decoration-[#E11D48] decoration-2 underline-offset-4 hover:text-[#E11D48]"
            >
              Open Full Interactive Dictionary →
            </Link>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {deskStripEntries.map((rel, idx) => {
              const palette = DESK_BANNER_PALETTE[idx % DESK_BANNER_PALETTE.length]!;
              return (
                <Link
                  key={rel.slug}
                  href={`/health/${rel.slug}`}
                  className={`group flex items-center justify-between gap-3 rounded-xl border-2 border-[#18181B] p-4 shadow-[3px_3px_0px_#18181B] transition hover:-translate-y-0.5 ${palette.bg} ${palette.text}`}
                >
                  <div className="min-w-0">
                    <span className="block font-serif-display text-xl font-black leading-[1.08] tracking-tight">
                      {shortCardTitle(rel)}
                    </span>
                    <span className="mt-1.5 inline-block text-[10.5px] font-extrabold uppercase tracking-[0.12em] opacity-90">
                      Read Audit →
                    </span>
                  </div>
                  <ConceptFiveDeskBannerIcon sectionId={rel.sectionId} />
                </Link>
              );
            })}
          </div>

          {/* All 8 Section Quick Pills */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {HEALTH_SECTIONS.map((s) => (
              <Link
                key={s.id}
                href={`/health?section=${s.id}`}
                className="inline-flex items-center gap-1 rounded-full border border-[#18181B] bg-white px-3 py-1 text-[11px] font-bold text-[#121212] transition hover:bg-[#121212] hover:text-white"
              >
                <span aria-hidden>{s.icon}</span>
                {s.shortLabel}
              </Link>
            ))}
          </div>

          <p className="pt-2 text-center text-[11px] font-medium text-[#52525B]">
            Educational evidence synthesis only · Not medical advice · Always consult a licensed
            physician.
          </p>
        </section>
      </article>
    </main>
  );
}
