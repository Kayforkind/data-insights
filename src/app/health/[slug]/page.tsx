import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { HealthImageFigure } from "@/components/health/HealthImageFigure";
import { HealthMechanismSvg } from "@/components/health/HealthMechanismSvg";
import { HealthDiscussionSection } from "@/components/health/HealthDiscussionSection";
import {
  ConceptFiveDeskBannerIcon,
  ConceptFiveStepIllustration,
} from "@/components/health/ConceptFiveVisuals";
import {
  HEALTH_SECTIONS,
  HEALTH_SUBTOPIC_MAP,
  inferSubTopicForEntry,
  sectionMetaFor,
} from "@/lib/health/taxonomy";
import {
  computeTruthScorecard,
  findHealthEntryBySlug,
  mergeHealthAtlasEntries,
} from "@/lib/health/catalog/registry";
import { readHealthComments, visibleHealthComments } from "@/lib/health/comments";
import { readDynamicHealthEntries } from "@/lib/health/dailyPipeline";
import { absUrl } from "@/lib/siteUrl";
import { buildPageMetadata } from "@/lib/seoMeta";
import type {
  ConceptFiveShortStep,
  ConceptFiveStepIconKind,
  HealthAtlasEntry,
  HopeAndOutlookBlock,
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

function resolveHopeAndOutlook(entry: HealthAtlasEntry): HopeAndOutlookBlock {
  if (entry.hopeAndOutlook && entry.hopeAndOutlook.encouragingFacts.length > 0) {
    return entry.hopeAndOutlook;
  }
  const supportedClaims = entry.viralAudit.claims.filter((c) => c.verdict === "Supported");
  const topSteps = entry.protocols.preventionAndRemediation.slice(0, 2);
  const facts: string[] = [];
  if (supportedClaims[0]) {
    facts.push(`${supportedClaims[0].claim} (${supportedClaims[0].evidenceStrength}).`);
  }
  if (topSteps[0]) {
    facts.push(`${topSteps[0].title}: ${topSteps[0].action}`);
  }
  if (topSteps[1]) {
    facts.push(`${topSteps[1].title}: ${topSteps[1].evidenceNote}`);
  }
  while (facts.length < 3) {
    facts.push(
      "Most everyday symptoms and performance bottlenecks respond reliably once high-probability triggers are separated from viral noise.",
    );
  }
  return {
    headline:
      entry.wing === "mind"
        ? "High-stress cognitive patterns are trainable biological habits — not permanent personality flaws."
        : "Most cases are far more manageable and reversible than alarming short-form clips suggest once you focus on what actually works.",
    realisticTimeline:
      entry.wing === "mind"
        ? "Targeted nervous-system and behavioral resets often lower acute friction within days, with durable habit shifts compounding over 3–8 weeks."
        : "Foundational steps typically deliver noticeable comfort within 1–4 weeks, while deeper biological recovery builds steadily over 1–3 months.",
    encouragingFacts: facts.slice(0, 3),
  };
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

  const initialComments = visibleHealthComments(await readHealthComments(entry.slug));
  const sec = sectionMetaFor(entry.sectionId);
  const subTopicId = inferSubTopicForEntry(entry);
  const subMeta = HEALTH_SUBTOPIC_MAP[subTopicId];
  const scorecard = computeTruthScorecard(entry.viralAudit.claims);
  const actionSteps = resolveActionSteps(entry);
  const hopeBlock = resolveHopeAndOutlook(entry);
  const supportedClaims = entry.viralAudit.claims.filter((c) => c.verdict === "Supported");
  const mythAndOverhypedClaims = entry.viralAudit.claims.filter((c) => c.verdict !== "Supported");
  const totalClaims = Math.max(1, entry.viralAudit.claims.length);
  const supportedPct = Math.round((supportedClaims.length / totalClaims) * 100);
  const heroPhoto = entry.visualGallery[0];
  const heroSrc = entry.heroImageUrl ?? heroPhoto?.url ?? null;
  const heroAlt = entry.heroImageAlt ?? heroPhoto?.alt ?? entry.title;
  const usesBespokeStudioHero = Boolean(entry.heroImageUrl);
  const displayHeadline = entry.consumerHeadline || entry.title.toUpperCase();
  const heroBadge = entry.heroScaleBadge || `${entry.references.length} Clinical Sources`;
  const stripHeading = entry.actionStripTitle || "4 EVIDENCE-BACKED STEPS";

  // Pick 4 closely related guides (same sub-topic first, then same section, then cross-wing highlights).
  const otherEntries = allEntries.filter((e) => e.slug !== entry.slug);
  const deskStripEntries: HealthAtlasEntry[] = [];
  for (const cand of otherEntries) {
    if (deskStripEntries.length >= 4) break;
    if (inferSubTopicForEntry(cand) === subTopicId) deskStripEntries.push(cand);
  }
  for (const cand of otherEntries) {
    if (deskStripEntries.length >= 4) break;
    if (cand.sectionId === entry.sectionId && !deskStripEntries.some((d) => d.slug === cand.slug)) {
      deskStripEntries.push(cand);
    }
  }
  for (const cand of otherEntries) {
    if (deskStripEntries.length >= 4) break;
    if (!deskStripEntries.some((d) => d.slug === cand.slug)) deskStripEntries.push(cand);
  }

  const shortCardTitle = (e: HealthAtlasEntry): string => {
    const clean = (e.consumerHeadline || e.title).split(":")[0]!.trim();
    if (clean.length <= 36) return clean;
    return `${clean.slice(0, 35).trimEnd()}…`;
  };

  const schemaData = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
        { "@type": "ListItem", position: 2, name: "Health & Mind Atlas", item: absUrl("/health") },
        {
          "@type": "ListItem",
          position: 3,
          name: subMeta.label,
          item: absUrl(`/health?sub=${subMeta.id}`),
        },
        { "@type": "ListItem", position: 4, name: entry.title, item: absUrl(`/health/${entry.slug}`) },
      ],
    },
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
        name: "Navigators Insights",
        url: absUrl("/about#how-we-work"),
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
                  {sec.label}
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

            {/* Stamped Perforated Evidence Scorecard */}
            <div className="mt-7">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#121212]">
                EVIDENCE SCORECARD · CLAIMS VS. CLINICAL SCIENCE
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
                  <span className="line-clamp-1 font-medium">Studio Visual</span>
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

        {/* Evidence-Based Hope & Realistic Outlook */}
        <section
          id="what-gives-hope"
          aria-labelledby="hope-heading"
          className="rounded-xl border-2 border-[#18181B] bg-gradient-to-br from-[#ECFDF5] via-[#FCFCFA] to-[#EFF6FF] p-5 shadow-[4px_4px_0px_#18181B] sm:p-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#18181B] bg-[#10B981] px-3 py-0.5 text-[10.5px] font-black uppercase tracking-[0.14em] text-[#052E16]">
              ✦ EVIDENCE-BASED HOPE &amp; REALISTIC OUTLOOK
            </span>
            <Link
              href={`/health?sub=${subMeta.id}`}
              className="rounded-full border border-[#18181B] bg-white px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#121212] hover:bg-[#121212] hover:text-white"
            >
              {subMeta.icon} {subMeta.label}
            </Link>
          </div>
          <h2
            id="hope-heading"
            className="mt-3 font-serif-display text-xl font-black leading-snug text-[#121212] sm:text-2xl"
          >
            {hopeBlock.headline}
          </h2>
          <p className="mt-2 rounded-lg border border-[#10B981]/50 bg-white/90 px-3.5 py-2.5 text-xs font-semibold leading-5 text-[#065F46]">
            <strong className="uppercase tracking-[0.08em] text-[#047857]">
              Realistic Timeline:{" "}
            </strong>
            {hopeBlock.realisticTimeline}
          </p>
          <ul className="mt-3.5 grid gap-2.5 md:grid-cols-3">
            {hopeBlock.encouragingFacts.map((fact) => (
              <li
                key={fact}
                className="flex gap-2 rounded-lg border-[1.5px] border-[#18181B] bg-white p-3 text-xs leading-5 text-[#27272A]"
              >
                <span className="shrink-0 font-black text-[#059669]">✓</span>
                <span>{fact}</span>
              </li>
            ))}
          </ul>
        </section>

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
                02 · POPULAR CLAIMS VS. CLINICAL SCIENCE
              </div>
              <h2 className="mt-1 font-serif-display text-2xl font-black text-[#121212] sm:text-3xl">
                What People Hear Online vs. What Clinical Science Shows
              </h2>
            </div>
            <span className="rounded-full border-[1.5px] border-[#18181B] bg-[#F3F2EC] px-3 py-1 text-xs font-bold text-[#121212]">
              {entry.viralAudit.claims.length} Claims Checked
            </span>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border-[1.5px] border-[#18181B] bg-[#FFF1F2] p-4 text-xs leading-6">
              <div className="text-[10.5px] font-black uppercase tracking-[0.16em] text-[#BE123C]">
                Common Online Claim
              </div>
              <p className="mt-1.5 font-medium italic text-[#18181B]">
                {entry.viralAudit.viralHookPattern}
              </p>
            </div>
            <div className="rounded-lg border-[1.5px] border-[#18181B] bg-[#ECFDF5] p-4 text-xs leading-6">
              <div className="text-[10.5px] font-black uppercase tracking-[0.16em] text-[#047857]">
                Clinical Bottom Line
              </div>
              <p className="mt-1.5 font-semibold text-[#18181B]">
                {entry.viralAudit.criticalVerdictSummary}
              </p>
            </div>
          </div>

          {/* Proportional Evidence Balance Meter */}
          <div className="mt-5 rounded-lg border-[1.5px] border-[#18181B] bg-[#FCFCFA] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-black uppercase tracking-[0.1em]">
              <span className="text-[#047857]">
                ✓ What Works ({supportedClaims.length} Supported · {supportedPct}%)
              </span>
              <span className="text-[#BE123C]">
                ✕ Myths &amp; Overhyped Shortcuts ({mythAndOverhypedClaims.length} ·{" "}
                {100 - supportedPct}%)
              </span>
            </div>
            <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full border border-[#18181B] bg-[#E4E4E7]">
              {supportedPct > 0 ? (
                <div
                  style={{ width: `${supportedPct}%` }}
                  className="h-full bg-[#10B981]"
                  aria-hidden
                />
              ) : null}
              {100 - supportedPct > 0 ? (
                <div
                  style={{ width: `${100 - supportedPct}%` }}
                  className="h-full bg-[#E11D48]"
                  aria-hidden
                />
              ) : null}
            </div>
          </div>

          {/* Side-by-Side Strengthened Supported vs. Myths Comparison Board */}
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            {/* LEFT COLUMN: WHAT WORKS (SUPPORTED) */}
            <div className="flex flex-col rounded-xl border-2 border-[#18181B] bg-[#ECFDF5]/60 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 border-b-[1.5px] border-[#059669]/40 pb-3">
                <h3 className="text-xs font-black uppercase tracking-[0.14em] text-[#047857]">
                  ✓ WHAT WORKS · SUPPORTED BY CLINICAL SCIENCE
                </h3>
                <span className="tnum rounded-full border border-[#18181B] bg-[#10B981] px-2.5 py-0.5 text-[10.5px] font-black text-[#052E16]">
                  {supportedClaims.length}
                </span>
              </div>
              <div className="mt-3.5 space-y-3">
                {supportedClaims.map((item) => {
                  const stamp = VERDICT_STAMP[item.verdict];
                  return (
                    <div
                      key={item.claim}
                      className="rounded-lg border-[1.5px] border-[#18181B] bg-white p-3.5 shadow-[2px_2px_0px_#059669]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h4 className="text-sm font-extrabold leading-snug text-[#121212]">
                          &ldquo;{item.claim}&rdquo;
                        </h4>
                        <span
                          className={`shrink-0 rounded-md border-[1.5px] px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.08em] ${stamp.cls}`}
                        >
                          {stamp.label}
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-6 text-[#27272A]">{item.critique}</p>
                      <div className="mt-2 text-[10.5px] font-bold text-[#047857]">
                        Evidence Grade: <span className="text-[#121212]">{item.evidenceStrength}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* RIGHT COLUMN: WHAT DOESN'T WORK (MYTHS & OVERHYPED) */}
            <div className="flex flex-col rounded-xl border-2 border-[#18181B] bg-[#FFF1F2]/70 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 border-b-[1.5px] border-[#E11D48]/35 pb-3">
                <h3 className="text-xs font-black uppercase tracking-[0.14em] text-[#BE123C]">
                  ✕ WHAT DOESN&apos;T WORK · MYTHS &amp; OVERHYPED SHORTCUTS
                </h3>
                <span className="tnum rounded-full border border-[#18181B] bg-[#E11D48] px-2.5 py-0.5 text-[10.5px] font-black text-white">
                  {mythAndOverhypedClaims.length}
                </span>
              </div>
              <div className="mt-3.5 space-y-3">
                {mythAndOverhypedClaims.map((item) => {
                  const stamp = VERDICT_STAMP[item.verdict];
                  return (
                    <div
                      key={item.claim}
                      className="rounded-lg border-[1.5px] border-[#18181B] bg-white p-3.5 shadow-[2px_2px_0px_#E11D48]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h4 className="text-sm font-extrabold leading-snug text-[#121212]">
                          &ldquo;{item.claim}&rdquo;
                        </h4>
                        <span
                          className={`shrink-0 rounded-md border-[1.5px] px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.08em] ${stamp.cls}`}
                        >
                          {stamp.label}
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-6 text-[#27272A]">{item.critique}</p>
                      <div className="mt-2 text-[10.5px] font-bold text-[#BE123C]">
                        Evidence Grade: <span className="text-[#121212]">{item.evidenceStrength}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 3. Our Synthesis + Step-by-Step Protocol + Harmful Viral Hacks to Avoid */}
        <section id="full-protocol" className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <div className="space-y-6">
            {/* Clinical & Biological Overview */}
            <div className="rounded-xl border-2 border-[#18181B] bg-white p-6 shadow-[3px_3px_0px_#18181B]">
              <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#2563EB]">
                03 · CLINICAL &amp; BIOLOGICAL OVERVIEW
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

          <HealthMechanismSvg kind={entry.svgDiagramKind} title={entry.title} entry={entry} />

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

        {/* 7. Related Videos on This Topic (Moved to Bottom per Editorial Spec) */}
        {entry.viralAudit.sampledVideos.length > 0 ? (
          <section
            id="related-videos"
            aria-labelledby="related-videos-heading"
            className="rounded-xl border-2 border-[#18181B] bg-white p-6 shadow-[3px_3px_0px_#18181B] sm:p-8"
          >
            <div className="flex flex-wrap items-end justify-between gap-2 border-b-2 border-[#18181B] pb-4">
              <div>
                <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#52525B]">
                  07 · WATCH FURTHER · RELATED VIDEOS
                </div>
                <h2
                  id="related-videos-heading"
                  className="mt-1 font-serif-display text-2xl font-black text-[#121212]"
                >
                  Related Videos on This Topic
                </h2>
              </div>
              <span className="text-[11px] font-semibold text-[#52525B]">
                External explainers &amp; discussions
              </span>
            </div>
            <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {entry.viralAudit.sampledVideos.map((vid) => (
                <a
                  key={vid.videoId}
                  href={vid.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col overflow-hidden rounded-lg border-[1.5px] border-[#18181B] bg-[#FCFCFA] transition hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_#18181B]"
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
          </section>
        ) : null}

        {/* 8. Community Experiences & Discussion */}
        <HealthDiscussionSection
          slug={entry.slug}
          topicTitle={entry.title}
          initialComments={initialComments}
        />

        {/* Concept 5 Signature Bottom Strip: Vibrant 4-Card Related Guides */}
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
                      Read Guide →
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

          <p className="border-t border-[#D4D4D8] pt-4 text-center text-[11.5px] font-medium text-[#52525B]">
            For educational reference only — not medical advice; consult a licensed physician (call
            911 for emergencies).{" "}
            <Link
              href="/about#how-we-work"
              className="font-bold text-[#121212] underline decoration-[#E11D48] underline-offset-4 hover:text-[#E11D48]"
            >
              How we work →
            </Link>
          </p>
        </section>
      </article>
    </main>
  );
}
