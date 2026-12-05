"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  HEALTH_SECTIONS,
  HEALTH_SUBTOPICS,
  HEALTH_WINGS,
  QUICK_SYMPTOM_CHIPS,
  inferSubTopicForEntry,
  sectionMetaFor,
} from "@/lib/health/taxonomy";
import {
  computeTruthScorecard,
  searchHealthDictionary,
} from "@/lib/health/catalog/registry";
import type {
  HealthAtlasEntry,
  HealthSectionId,
  HealthSubTopicId,
  HealthWing,
  SampledYoutubeVideo,
} from "@/lib/health/types";

const GUIDES_PER_PAGE = 24;

export interface HubAuditClip {
  video: SampledYoutubeVideo;
  slug: string;
  deskLabel: string;
}

interface AnatomicalZonePin {
  sectionId: HealthSectionId;
  wing: HealthWing;
  label: string;
  /** Pin pill positioning on the 16:9 interactive stage */
  posStyle: { left?: string; right?: string; top: string };
  /** Leader start (from pill edge) and target dot in 1000 x 562.5 SVG space */
  lineFrom: [number, number];
  dotAt: [number, number];
  dotColor: string;
  pillIdleClass: string;
  pillActiveClass: string;
}

const ANATOMICAL_ZONE_PINS: readonly AnatomicalZonePin[] = [
  // Wing I — BODY ZONES (left glowing torso)
  {
    sectionId: "infectious-vectors",
    wing: "body",
    label: "Skin & Bites",
    posStyle: { left: "2.2%", top: "36%" },
    lineFrom: [132, 220],
    dotAt: [164, 250],
    dotColor: "#F59E0B",
    pillIdleClass:
      "bg-[#F59E0B] text-[#121212] border-[#18181B] hover:bg-[#FBBF24]",
    pillActiveClass:
      "bg-[#FBBF24] text-[#121212] border-white ring-2 ring-[#FDE047] shadow-[0_0_20px_rgba(251,191,36,0.75)] scale-105",
  },
  {
    sectionId: "sleep-longevity",
    wing: "body",
    label: "Airways & Sleep",
    posStyle: { left: "2.2%", top: "53%" },
    lineFrom: [158, 315],
    dotAt: [232, 315],
    dotColor: "#38BDF8",
    pillIdleClass:
      "bg-[#2563EB] text-white border-[#18181B] hover:bg-[#3B82F6]",
    pillActiveClass:
      "bg-[#3B82F6] text-white border-white ring-2 ring-[#7DD3FC] shadow-[0_0_20px_rgba(56,189,248,0.8)] scale-105",
  },
  {
    sectionId: "nutrition-metabolism",
    wing: "body",
    label: "Gut & Diet",
    posStyle: { left: "2.2%", top: "70%" },
    lineFrom: [122, 412],
    dotAt: [280, 412],
    dotColor: "#10B981",
    pillIdleClass:
      "bg-[#10B981] text-[#052E16] border-[#18181B] hover:bg-[#34D399]",
    pillActiveClass:
      "bg-[#34D399] text-[#052E16] border-white ring-2 ring-[#6EE7B7] shadow-[0_0_20px_rgba(16,185,129,0.8)] scale-105",
  },
  {
    sectionId: "symptoms-triage",
    wing: "body",
    label: "Stress Hormones",
    posStyle: { left: "29.5%", top: "82%" },
    lineFrom: [320, 476],
    dotAt: [252, 448],
    dotColor: "#FB7185",
    pillIdleClass:
      "bg-[#E11D48] text-white border-[#18181B] hover:bg-[#F43F5E]",
    pillActiveClass:
      "bg-[#F43F5E] text-white border-white ring-2 ring-[#FDA4AF] shadow-[0_0_20px_rgba(244,63,94,0.8)] scale-105",
  },

  // Wing II — MIND & LEADERSHIP (right glowing sagittal brain)
  {
    sectionId: "confidence-presence",
    wing: "mind",
    label: "Confidence",
    posStyle: { left: "48.5%", top: "21%" },
    lineFrom: [565, 136],
    dotAt: [644, 198],
    dotColor: "#38BDF8",
    pillIdleClass:
      "bg-white text-[#121212] border-[#18181B] hover:bg-[#F3F2EC]",
    pillActiveClass:
      "bg-[#FEF08A] text-[#121212] border-[#18181B] ring-2 ring-[#38BDF8] shadow-[0_0_20px_rgba(56,189,248,0.8)] scale-105",
  },
  {
    sectionId: "leadership-decisions",
    wing: "mind",
    label: "Leadership",
    posStyle: { right: "2.2%", top: "14%" },
    lineFrom: [858, 96],
    dotAt: [754, 146],
    dotColor: "#FBBF24",
    pillIdleClass:
      "bg-white text-[#121212] border-[#18181B] hover:bg-[#F3F2EC]",
    pillActiveClass:
      "bg-[#FEF08A] text-[#121212] border-[#18181B] ring-2 ring-[#FBBF24] shadow-[0_0_20px_rgba(251,191,36,0.8)] scale-105",
  },
  {
    sectionId: "motivation-focus",
    wing: "mind",
    label: "Deep Focus",
    posStyle: { right: "2.2%", top: "39%" },
    lineFrom: [856, 236],
    dotAt: [736, 212],
    dotColor: "#F59E0B",
    pillIdleClass:
      "bg-white text-[#121212] border-[#18181B] hover:bg-[#F3F2EC]",
    pillActiveClass:
      "bg-[#FEF08A] text-[#121212] border-[#18181B] ring-2 ring-[#F59E0B] shadow-[0_0_20px_rgba(245,158,11,0.8)] scale-105",
  },
  {
    sectionId: "stress-burnout",
    wing: "mind",
    label: "Burnout",
    posStyle: { right: "2.2%", top: "69%" },
    lineFrom: [872, 404],
    dotAt: [776, 354],
    dotColor: "#2DD4BF",
    pillIdleClass:
      "bg-white text-[#121212] border-[#18181B] hover:bg-[#F3F2EC]",
    pillActiveClass:
      "bg-[#FEF08A] text-[#121212] border-[#18181B] ring-2 ring-[#2DD4BF] shadow-[0_0_20px_rgba(45,212,191,0.8)] scale-105",
  },
];

function compactDossierTitle(entry: HealthAtlasEntry): string {
  switch (entry.slug) {
    case "lone-star-tick-alpha-gal-heartland-guide":
      return "Lone Star Tick & Alpha-Gal";
    case "cortisol-face-puffiness-stress-biomarkers":
      return "Cortisol Face vs. Fluid Shifts";
    case "seed-oils-inflammation-rct-audit":
      return "Seed Oils vs. Human RCTs";
    case "microplastics-exposure-detox-myths":
      return "Microplastics & Detox Myths";
    case "mouth-taping-sleep-apnea-magnesium-audit":
      return "Mouth Taping & Sleep Apnea";
    case "high-stakes-confidence-executive-presence":
      return "High-Stakes Executive Confidence";
    case "leadership-under-pressure-scarf-decisions":
      return "Leadership & SCARF Safety";
    case "dopamine-detox-myths-ultradian-focus":
      return "Dopamine Detox & 90m Focus";
    case "burnout-allostatic-load-nervous-system-recovery":
      return "Burnout & Allostatic Recovery";
    default:
      return entry.title;
  }
}

export function HealthHubConceptBClient({
  entries,
  auditClips,
  totalRefs,
  initialSection = "all",
  initialSubTopic = "all",
  initialWing = "all",
  initialQuery = "",
  initialPage = 1,
}: {
  entries: HealthAtlasEntry[];
  auditClips: HubAuditClip[];
  totalRefs: number;
  initialSection?: HealthSectionId | "all";
  initialSubTopic?: HealthSubTopicId | "all";
  initialWing?: HealthWing | "all";
  initialQuery?: string;
  initialPage?: number;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [wing, setWing] = useState<HealthWing | "all">(initialWing);
  const [sectionId, setSectionId] = useState<HealthSectionId | "all">(initialSection);
  const [subTopic, setSubTopic] = useState<HealthSubTopicId | "all">(initialSubTopic);
  const [page, setPage] = useState(Math.max(1, initialPage));

  const hits = useMemo(
    () => searchHealthDictionary(entries, query, { wing, sectionId, subTopic }),
    [entries, query, wing, sectionId, subTopic],
  );

  const subTopicCounts = useMemo(() => {
    const counts: Partial<Record<HealthSubTopicId, number>> = {};
    for (const e of entries) {
      const st = inferSubTopicForEntry(e);
      counts[st] = (counts[st] ?? 0) + 1;
    }
    return counts;
  }, [entries]);

  const totalPages = Math.max(1, Math.ceil(hits.length / GUIDES_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pagedHits = useMemo(() => {
    const start = (safePage - 1) * GUIDES_PER_PAGE;
    return hits.slice(start, start + GUIDES_PER_PAGE);
  }, [hits, safePage]);

  // Featured right-hand triage stack: when unfiltered, highlight our 3 signature cross-wing dossiers
  // (Lone Star Tick, Rosemary vs Minoxidil, Hydroxyapatite vs Fluoride) so above-the-fold stays crisp.
  const isUnfiltered =
    !query.trim() && wing === "all" && sectionId === "all" && subTopic === "all";
  const rightRailHits = useMemo(() => {
    if (!isUnfiltered) return hits.slice(0, 4);
    const featuredSlugs = [
      "lone-star-tick-alpha-gal-heartland-guide",
      "rosemary-oil-vs-minoxidil-hair-regrowth-guide",
      "hydroxyapatite-vs-fluoride-toothpaste-remineralization",
    ];
    const picked: typeof hits = [];
    for (const slug of featuredSlugs) {
      const h = hits.find((item) => item.entry.slug === slug);
      if (h) picked.push(h);
    }
    for (const h of hits) {
      if (picked.length >= 3) break;
      if (!picked.some((p) => p.entry.slug === h.entry.slug)) picked.push(h);
    }
    return picked;
  }, [hits, isUnfiltered]);

  const activePin = ANATOMICAL_ZONE_PINS.find((p) => p.sectionId === sectionId) ?? null;
  const activeSubMeta = HEALTH_SUBTOPICS.find((s) => s.id === subTopic) ?? null;

  const toggleZonePin = (pin: AnatomicalZonePin) => {
    setPage(1);
    setSubTopic("all");
    if (sectionId === pin.sectionId) {
      setSectionId("all");
      setWing("all");
    } else {
      setSectionId(pin.sectionId);
      setWing(pin.wing);
    }
  };

  const resetAllFilters = () => {
    setQuery("");
    setWing("all");
    setSectionId("all");
    setSubTopic("all");
    setPage(1);
  };

  const buildPageHref = (targetPage: number): string => {
    const params = new URLSearchParams();
    if (wing !== "all") params.set("wing", wing);
    if (sectionId !== "all") params.set("section", sectionId);
    if (subTopic !== "all") params.set("sub", subTopic);
    if (query.trim()) params.set("q", query.trim());
    if (targetPage > 1) params.set("page", String(targetPage));
    const qs = params.toString();
    return qs ? `/health?${qs}#all-evidence-dossiers` : "/health#all-evidence-dossiers";
  };

  return (
    <>
      {/* Hub Concept B Masthead Bar — Crisp Editorial Ink Borders + Live Pill Search */}
      <header className="border-b-2 border-[#18181B] bg-[#FCFCFA]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
          <div className="flex items-center gap-2.5">
            <Link
              href="/health"
              onClick={resetAllFilters}
              className="font-serif-display text-lg font-black uppercase tracking-tight text-[#121212] hover:text-[#E11D48] sm:text-2xl"
            >
              NAVIGATORS <span className="text-[#E11D48]">·</span> HEALTH &amp; MIND
            </Link>
          </div>

          <div className="relative order-3 w-full sm:order-2 sm:max-w-md sm:flex-1 lg:max-w-lg">
            <span
              aria-hidden
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#52525B]"
            >
              🔍
            </span>
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Tap a body or mind zone — or type symptoms..."
              aria-label="Tap a body or mind zone or type symptoms, bites, viral claims, or leadership topics"
              className="w-full rounded-full border-2 border-[#18181B] bg-white py-2 pl-9 pr-16 text-xs font-medium text-[#121212] placeholder:text-[#71717A] shadow-[2px_2px_0px_#18181B] focus:outline-none focus:ring-2 focus:ring-[#2563EB] sm:text-sm"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full border border-[#18181B] bg-[#F3F2EC] px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase text-[#121212] hover:bg-[#121212] hover:text-white"
              >
                Clear
              </button>
            ) : null}
          </div>

          <div className="order-2 flex items-center gap-2 sm:order-3">
            <span className="rounded-full border-2 border-[#18181B] bg-gradient-to-r from-[#ECFDF5] via-white to-[#EFF6FF] px-3.5 py-1.5 text-[11px] font-black uppercase tracking-[0.12em] text-[#121212] shadow-[2px_2px_0px_#18181B]">
              FREE PUBLIC ATLAS
            </span>
          </div>
        </div>
      </header>

      {/* Hub Concept B Above-the-Fold Hero: Interactive Body & Brain Map + Matched Evidence Dossiers */}
      <section
        aria-label="Interactive Body and Brain Zone Triage Map"
        className="mx-auto max-w-7xl px-4 pt-6 sm:px-8 sm:pt-7"
      >
        <div className="grid items-stretch gap-6 lg:grid-cols-[1.16fr_0.84fr]">
          {/* LEFT STAGE: Bespoke Nano Banana Bioluminescent Dual Torso + Brain Plate + 8 Clickable Zone Pins */}
          <div className="flex flex-col">
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border-2 border-[#18181B] bg-[#040D1B] shadow-[5px_5px_0px_#18181B]">
              {/* Bespoke 16:9 Nano Banana Studio Plate */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/health-atlas/hub-body-mind-map.jpg"
                alt="Interactive luminous dual human torso and sagittal brain anatomical map for selecting body symptom zones and mind or leadership performance zones"
                loading="eager"
                className="h-full w-full object-cover select-none"
              />

              {/* Subtle center split divider */}
              <div
                aria-hidden
                className="pointer-events-none absolute bottom-4 left-1/2 top-4 hidden w-px bg-gradient-to-b from-transparent via-white/15 to-transparent sm:block"
              />

              {/* Stage Top Headers matching Hub Concept B */}
              <div className="pointer-events-none absolute inset-x-0 top-2.5 flex items-center justify-between px-4 sm:top-3.5 sm:px-6">
                <div className="w-1/2 text-center">
                  <span className="font-serif-display text-[11px] font-black uppercase tracking-[0.18em] text-[#38BDF8] drop-shadow-[0_1px_8px_rgba(56,189,248,0.45)] sm:text-sm md:text-base">
                    BODY ZONES
                  </span>
                </div>
                <div className="w-1/2 text-center">
                  <span className="font-serif-display text-[11px] font-black uppercase tracking-[0.16em] text-[#60A5FA] drop-shadow-[0_1px_8px_rgba(96,165,250,0.45)] sm:text-sm md:text-base">
                    MIND &amp; LEADERSHIP
                  </span>
                </div>
              </div>

              {/* Crisp SVG Leader Lines & Glowing Anatomical Target Dots (sm+) */}
              <svg
                viewBox="0 0 1000 562.5"
                aria-hidden
                className="pointer-events-none absolute inset-0 hidden h-full w-full sm:block"
              >
                {ANATOMICAL_ZONE_PINS.map((pin) => {
                  const isActive = sectionId === pin.sectionId;
                  return (
                    <g key={pin.sectionId}>
                      <line
                        x1={pin.lineFrom[0]}
                        y1={pin.lineFrom[1]}
                        x2={pin.dotAt[0]}
                        y2={pin.dotAt[1]}
                        stroke={isActive ? "#FFFFFF" : "rgba(255,255,255,0.72)"}
                        strokeWidth={isActive ? 2.8 : 1.75}
                        strokeLinecap="round"
                      />
                      {isActive ? (
                        <circle
                          cx={pin.dotAt[0]}
                          cy={pin.dotAt[1]}
                          r={14}
                          fill={pin.dotColor}
                          fillOpacity={0.32}
                        />
                      ) : null}
                      <circle
                        cx={pin.dotAt[0]}
                        cy={pin.dotAt[1]}
                        r={isActive ? 7.5 : 5.5}
                        fill={pin.dotColor}
                        stroke="#FFFFFF"
                        strokeWidth={2}
                      />
                    </g>
                  );
                })}
              </svg>

              {/* 8 Interactive Clickable Zone Pin Pills overlaid cleanly over negative space (sm+) */}
              <div className="hidden sm:block">
                {ANATOMICAL_ZONE_PINS.map((pin) => {
                  const isActive = sectionId === pin.sectionId;
                  return (
                    <button
                      key={pin.sectionId}
                      type="button"
                      onClick={() => toggleZonePin(pin)}
                      aria-pressed={isActive}
                      style={pin.posStyle}
                      className={`absolute z-10 cursor-pointer rounded-full border-[1.75px] px-2.5 py-1 text-[11px] font-black tracking-tight transition duration-150 md:px-3 md:py-1 md:text-xs ${
                        isActive ? pin.pillActiveClass : pin.pillIdleClass
                      }`}
                    >
                      {pin.label}
                    </button>
                  );
                })}
              </div>

              {/* Subtle bottom status indicator inside map */}
              <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.14em] text-white/75">
                <span className="rounded-full bg-[#040D1B]/80 px-2.5 py-0.5 backdrop-blur-xs">
                  {activePin
                    ? `Active Zone: ${activePin.label}`
                    : "Click any pin to explore Body or Mind"}
                </span>
                <span className="hidden rounded-full bg-[#040D1B]/80 px-2.5 py-0.5 backdrop-blur-xs md:inline">
                  {entries.length} Visual Guides
                </span>
              </div>
            </div>

            {/* Mobile-First 2x4 Tap Grid (visible below sm so small phone screens get effortless 1-tap access) */}
            <div className="mt-3 grid grid-cols-2 gap-2 sm:hidden">
              {ANATOMICAL_ZONE_PINS.map((pin) => {
                const isActive = sectionId === pin.sectionId;
                return (
                  <button
                    key={pin.sectionId}
                    type="button"
                    onClick={() => toggleZonePin(pin)}
                    aria-pressed={isActive}
                    className={`rounded-full border-[1.75px] px-3 py-1.5 text-xs font-black transition ${
                      isActive ? pin.pillActiveClass : pin.pillIdleClass
                    }`}
                  >
                    {pin.label}
                  </button>
                );
              })}
            </div>

            {/* Subtle Filter Control / Reset Strip under Map */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className={`rounded-full border-[1.5px] border-[#18181B] px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em] transition ${
                    isUnfiltered
                      ? "bg-[#121212] text-white"
                      : "bg-white text-[#121212] hover:bg-[#F3F2EC]"
                  }`}
                >
                  All 8 Zones ({entries.length})
                </button>
                {HEALTH_WINGS.map((w) => {
                  const count = entries.filter((e) => e.wing === w.id).length;
                  const active = wing === w.id && sectionId === "all";
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        setWing(w.id);
                        setSectionId("all");
                        setSubTopic("all");
                        setPage(1);
                      }}
                      className={`rounded-full border-[1.5px] border-[#18181B] px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em] transition ${
                        active
                          ? "bg-[#2563EB] text-white"
                          : "bg-white text-[#121212] hover:bg-[#F3F2EC]"
                      }`}
                    >
                      {w.id === "body" ? "Body Wing" : "Mind Wing"} ({count})
                    </button>
                  );
                })}
              </div>

              {activePin || query.trim() ? (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-[11px] font-black uppercase tracking-[0.1em] text-[#E11D48] hover:underline"
                >
                  Reset Filter ×
                </button>
              ) : (
                <span className="text-[11px] font-semibold text-[#52525B]">
                  {totalRefs} peer-reviewed citations · Zero paywall
                </span>
              )}
            </div>
          </div>

          {/* RIGHT STAGE: MATCHED EVIDENCE DOSSIERS (Concept 5 White Ink-Bordered Cards) */}
          <div className="flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h1 className="font-serif-display text-xl font-black uppercase tracking-tight text-[#121212] sm:text-2xl">
                  MATCHED EVIDENCE DOSSIERS
                </h1>
                <span className="tnum rounded-full border-[1.5px] border-[#18181B] bg-[#F3F2EC] px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-[0.08em] text-[#121212]">
                  {hits.length} {hits.length === 1 ? "Match" : "Matches"}
                </span>
              </div>

              {activePin || query.trim() ? (
                <p className="mt-1 text-xs font-semibold text-[#52525B]">
                  {activePin ? (
                    <>
                      Zone: <span className="text-[#121212]">{activePin.label}</span>
                    </>
                  ) : null}
                  {activePin && query.trim() ? " · " : null}
                  {query.trim() ? (
                    <>
                      Query: <span className="text-[#2563EB]">&ldquo;{query.trim()}&rdquo;</span>
                    </>
                  ) : null}
                </p>
              ) : null}

              {rightRailHits.length === 0 ? (
                <div className="mt-3 rounded-xl border-2 border-[#18181B] bg-white p-6 text-center shadow-[4px_4px_0px_#18181B]">
                  <p className="font-serif-display text-lg font-black text-[#121212]">
                    No direct match for &ldquo;{query.trim()}&rdquo; yet
                  </p>
                  <p className="mt-1.5 text-xs leading-5 text-[#52525B]">
                    Try &ldquo;white star tick&rdquo;, &ldquo;cortisol face&rdquo;, &ldquo;seed
                    oils&rdquo;, &ldquo;mouth taping&rdquo;, &ldquo;confidence&rdquo;, or tap any
                    zone pin on the map.
                  </p>
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="mt-3 rounded-full border-2 border-[#18181B] bg-[#121212] px-4 py-1.5 text-xs font-extrabold uppercase text-white hover:bg-[#E11D48]"
                  >
                    Show All {entries.length} Dossiers
                  </button>
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  {rightRailHits.map(({ entry, matchedTerms }) => {
                    const sc = computeTruthScorecard(entry.viralAudit.claims);
                    const sec = sectionMetaFor(entry.sectionId);
                    const thumbSrc = entry.heroImageUrl ?? entry.visualGallery[0]?.url;
                    const secondBadgeCount =
                      sc.mythsAndUnproven > 0 ? sc.mythsAndUnproven : sc.overhyped;
                    const secondBadgeLabel =
                      sc.mythsAndUnproven > 0
                        ? sc.mythsAndUnproven === 1
                          ? "MYTH"
                          : "MYTHS"
                        : "OVERHYPED";

                    return (
                      <Link
                        key={entry.slug}
                        href={`/health/${entry.slug}`}
                        className="group flex items-center gap-3.5 rounded-xl border-2 border-[#18181B] bg-white p-3 shadow-[4px_4px_0px_#18181B] transition hover:-translate-y-0.5 hover:bg-[#FFFDF5]"
                      >
                        <div className="h-20 w-24 shrink-0 overflow-hidden rounded-lg border-[1.5px] border-[#18181B] bg-[#081121] sm:h-[84px] sm:w-[104px]">
                          {thumbSrc ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thumbSrc}
                              alt={entry.heroImageAlt ?? entry.title}
                              loading="eager"
                              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                            />
                          ) : null}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#52525B]">
                            <span>{sec.shortLabel}</span>
                            <span>·</span>
                            <span>{entry.readMinutes} min read</span>
                          </div>
                          <h2 className="mt-0.5 line-clamp-2 font-serif-display text-lg font-black leading-[1.14] text-[#121212] group-hover:text-[#E11D48] sm:text-[19px]">
                            {compactDossierTitle(entry)}
                          </h2>
                          {matchedTerms.length > 0 ? (
                            <p className="mt-0.5 truncate text-[11px] font-semibold text-[#2563EB]">
                              Matched: {matchedTerms.slice(0, 2).join(", ")}
                            </p>
                          ) : null}
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <span className="tnum rounded-full border-[1.5px] border-[#18181B] bg-[#10B981] px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-[0.05em] text-[#052E16]">
                              {sc.supported} SUPPORTED
                            </span>
                            {secondBadgeCount > 0 ? (
                              <span className="tnum rounded-full border-[1.5px] border-[#18181B] bg-[#E11D48] px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-[0.05em] text-white">
                                {secondBadgeCount} {secondBadgeLabel}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between pt-1">
              <a
                href="#all-evidence-dossiers"
                className="text-xs font-black uppercase tracking-[0.12em] text-[#121212] underline decoration-[#E11D48] decoration-2 underline-offset-4 hover:text-[#E11D48]"
              >
                Browse All {hits.length} Illustrated Dossiers ↓
              </a>
              <span className="text-[11px] font-semibold text-[#52525B]">
                Updated Daily
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Hub Concept B Signature Middle Strip: Popular Online Claims vs. Clinical Evidence */}
      <section
        aria-label="Popular online claims compared against clinical evidence"
        className="mt-7 border-y-2 border-[#18181B] bg-white"
      >
        <div className="mx-auto grid max-w-7xl items-center gap-5 px-4 py-5 sm:px-8 lg:grid-cols-[0.95fr_2.05fr]">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#18181B] bg-[#FFF1F2] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.14em] text-[#BE123C]">
              <span className="inline-block h-2 w-2 rounded-full bg-[#E11D48]" />
              Popular Topics
            </div>
            <h2 className="mt-2 font-serif-display text-xl font-black uppercase leading-[1.08] tracking-tight text-[#121212] sm:text-2xl">
              POPULAR CLAIMS VS. CLINICAL EVIDENCE
            </h2>
            <p className="mt-1.5 text-xs font-medium leading-5 text-[#52525B]">
              Tap a topic to compare common online advice with peer-reviewed research.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {auditClips.slice(0, 4).map((clip) => (
              <Link
                key={`${clip.slug}-${clip.video.videoId}`}
                href={`/health/${clip.slug}#viral-audit`}
                className="group relative block overflow-hidden rounded-xl border-2 border-[#18181B] bg-[#081121] shadow-[3px_3px_0px_#18181B] transition hover:-translate-y-0.5"
              >
                <div className="relative aspect-video w-full overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={clip.video.thumbnailUrl}
                    alt={clip.video.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover opacity-90 transition duration-300 group-hover:scale-105 group-hover:opacity-100"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                  <span
                    aria-hidden
                    className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#121212]/80 text-xs text-white shadow-md transition group-hover:scale-110 group-hover:bg-[#E11D48]"
                  >
                    ▶
                  </span>
                  <span className="absolute left-2 top-2 rounded-xs bg-[#121212]/85 px-1.5 py-0.5 text-[9.5px] font-black uppercase tracking-[0.08em] text-white">
                    {clip.deskLabel}
                  </span>
                  <span className="absolute bottom-1.5 left-2 right-2 line-clamp-1 text-[10.5px] font-bold text-white">
                    {clip.video.title}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Below-the-Fold Editorial Dictionary: Quick Symptom Chips + Full 9-Dossier Visual Grid */}
      <div className="mx-auto max-w-7xl space-y-10 px-4 pt-8 sm:px-8">
        {/* Quick Symptom & Goal Chips + Complete 9-Dossier Nano Banana Magazine Grid */}
        <section id="all-evidence-dossiers" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-[#18181B] pb-4">
            <div>
              <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#2563EB]">
                BODY &amp; MIND EVIDENCE GUIDES
              </div>
              <h2 className="mt-1 font-serif-display text-2xl font-black text-[#121212] sm:text-3xl">
                {activeSubMeta
                  ? `${activeSubMeta.icon} ${activeSubMeta.label} — Evidence Guides`
                  : activePin
                    ? `${activePin.label} — Evidence Guides`
                    : query.trim()
                      ? `Results for "${query.trim()}"`
                      : "All Body, Symptom, Confidence & Leadership Guides"}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {HEALTH_SECTIONS.map((sec) => {
                const active = sectionId === sec.id && subTopic === "all";
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => {
                      setPage(1);
                      setSubTopic("all");
                      if (active) {
                        setSectionId("all");
                        setWing("all");
                      } else {
                        setSectionId(sec.id);
                        setWing(sec.wing);
                      }
                    }}
                    className={`rounded-full border-[1.5px] border-[#18181B] px-2.5 py-1 text-[10.5px] font-extrabold transition ${
                      active
                        ? "bg-[#121212] text-white"
                        : "bg-white text-[#121212] hover:bg-[#F3F2EC]"
                    }`}
                  >
                    <span aria-hidden className="mr-1">
                      {sec.icon}
                    </span>
                    {sec.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 16 Sub-Topic Topic Filters (Hair, Teeth, Skin, Gut, Heart, Confidence, etc.) */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border-[1.5px] border-[#18181B] bg-white p-3">
            <span className="mr-1 text-[10.5px] font-black uppercase tracking-[0.16em] text-[#2563EB]">
              Browse by Topic:
            </span>
            <button
              type="button"
              onClick={() => {
                setSubTopic("all");
                setSectionId("all");
                setWing("all");
                setPage(1);
              }}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition ${
                subTopic === "all" && sectionId === "all" && wing === "all"
                  ? "border-[#18181B] bg-[#121212] text-white"
                  : "border-[#D4D4D8] bg-[#FCFCFA] text-[#121212] hover:border-[#18181B]"
              }`}
            >
              All ({entries.length})
            </button>
            {HEALTH_SUBTOPICS.map((st) => {
              const count = subTopicCounts[st.id] ?? 0;
              const active = subTopic === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setPage(1);
                    if (active) {
                      setSubTopic("all");
                    } else {
                      setSubTopic(st.id);
                      setSectionId("all");
                      setWing("all");
                    }
                  }}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                    active
                      ? "border-[#18181B] bg-[#2563EB] text-white"
                      : "border-[#D4D4D8] bg-[#FCFCFA] text-[#121212] hover:border-[#18181B] hover:bg-[#F3F2EC]"
                  }`}
                >
                  <span aria-hidden className="mr-1">
                    {st.icon}
                  </span>
                  {st.label}
                  {count > 0 ? <span className="ml-1 opacity-75">({count})</span> : null}
                </button>
              );
            })}
          </div>

          {/* Quick Symptom & Goal Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10.5px] font-black uppercase tracking-[0.16em] text-[#52525B]">
              Quick Triage:
            </span>
            {QUICK_SYMPTOM_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  setQuery(chip.query);
                  setWing("all");
                  setSectionId("all");
                  setSubTopic("all");
                  setPage(1);
                }}
                className="rounded-full border-[1.5px] border-[#18181B] bg-white px-3 py-1 text-[11px] font-bold text-[#121212] transition hover:bg-[#121212] hover:text-white"
              >
                {chip.label}
              </button>
            ))}
          </div>

          {hits.length === 0 ? (
            <div className="rounded-xl border-2 border-[#18181B] bg-white p-8 text-center shadow-[4px_4px_0px_#18181B]">
              <p className="font-serif-display text-xl font-black text-[#121212]">
                No matching dossiers for &ldquo;{query.trim()}&rdquo;
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-4 rounded-full border-2 border-[#18181B] bg-[#121212] px-5 py-2 text-xs font-extrabold uppercase text-white hover:bg-[#E11D48]"
              >
                Reset &amp; Show All {entries.length} Dossiers
              </button>
            </div>
          ) : (
            <>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {pagedHits.map(({ entry, matchedTerms }) => {
                const sec = sectionMetaFor(entry.sectionId);
                const coverSrc = entry.heroImageUrl ?? entry.visualGallery[0]?.url;
                const coverAlt = entry.heroImageAlt ?? entry.visualGallery[0]?.alt ?? entry.title;
                const sc = computeTruthScorecard(entry.viralAudit.claims);
                const moreLikely = entry.likelihoodMatrix.bands[0];
                const urgent = entry.likelihoodMatrix.bands[2];

                return (
                  <article
                    key={entry.slug}
                    className="group flex flex-col overflow-hidden rounded-xl border-2 border-[#18181B] bg-white shadow-[4px_4px_0px_#18181B] transition hover:-translate-y-0.5"
                  >
                    <Link
                      href={`/health/${entry.slug}`}
                      className="relative block aspect-[16/9] w-full overflow-hidden border-b-2 border-[#18181B] bg-[#081121]"
                    >
                      {coverSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={coverSrc}
                          alt={coverAlt}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                        />
                      ) : null}
                      <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#18181B] bg-white/95 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.1em] text-[#121212] shadow-xs">
                          <span aria-hidden>{sec.icon}</span>
                          {sec.shortLabel}
                        </span>
                      </div>
                      <span className="absolute bottom-2.5 right-2.5 rounded-full border-[1.5px] border-[#18181B] bg-[#121212]/90 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                        {entry.heroScaleBadge || `${entry.readMinutes} min read`}
                      </span>
                    </Link>

                    <div className="flex flex-1 flex-col p-4 sm:p-5">
                      <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold text-[#52525B]">
                        <span className="uppercase tracking-[0.12em] text-[#2563EB]">
                          {entry.wing === "body" ? "Body & Clinical" : "Mind & Leadership"}
                        </span>
                        <span className="tnum shrink-0">{entry.readMinutes} min read</span>
                      </div>

                      <h3 className="mt-1.5 font-serif-display text-lg font-black leading-snug text-[#121212] group-hover:text-[#E11D48]">
                        <Link href={`/health/${entry.slug}`}>
                          {entry.consumerHeadline || entry.title}
                        </Link>
                      </h3>

                      <p className="mt-2 line-clamp-2 text-xs leading-5 text-[#3F3F46]">
                        {entry.subtitle}
                      </p>

                      {/* Likelihood Snapshot */}
                      <div className="mt-3 space-y-1.5 rounded-lg border-[1.5px] border-[#E4E4E7] bg-[#FCFCFA] p-2.5 text-[11px]">
                        <div className="flex items-start gap-1.5">
                          <span className="mt-0.5 shrink-0 font-black text-[#10B981]">●</span>
                          <span className="line-clamp-1 text-[#27272A]">
                            <strong className="text-[#121212]">More likely:</strong>{" "}
                            {moreLikely.label.replace(/^More Likely\s*·\s*/i, "")}
                          </span>
                        </div>
                        <div className="flex items-start gap-1.5">
                          <span className="mt-0.5 shrink-0 font-black text-[#E11D48]">▲</span>
                          <span className="line-clamp-1 text-[#52525B]">
                            <strong className="text-[#BE123C]">Red flag:</strong>{" "}
                            {urgent.triggersAndClues[0]}
                          </span>
                        </div>
                      </div>

                      {/* Stamped Concept 5 Truth Scorecard Pills */}
                      <div className="mt-3 flex flex-wrap gap-1.5 text-[10.5px]">
                        <span className="tnum rounded-full border-[1.5px] border-[#18181B] bg-[#10B981] px-2.5 py-0.5 font-black text-[#052E16]">
                          {sc.supported} SUPPORTED
                        </span>
                        {sc.overhyped > 0 ? (
                          <span className="tnum rounded-full border-[1.5px] border-[#18181B] bg-[#F59E0B] px-2.5 py-0.5 font-black text-[#121212]">
                            {sc.overhyped} OVERHYPED
                          </span>
                        ) : null}
                        {sc.mythsAndUnproven > 0 ? (
                          <span className="tnum rounded-full border-[1.5px] border-[#18181B] bg-[#E11D48] px-2.5 py-0.5 font-black text-white">
                            {sc.mythsAndUnproven} MYTHS
                          </span>
                        ) : null}
                        {matchedTerms.length > 0 ? (
                          <span className="rounded-full border border-[#2563EB] bg-[#EFF6FF] px-2 py-0.5 font-bold text-[#1D4ED8]">
                            Match: {matchedTerms[0]}
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-auto flex items-center justify-between border-t border-[#E4E4E7] pt-3.5 text-xs">
                        <span className="text-[11px] font-semibold text-[#52525B]">
                          {entry.references.length} citations · {entry.visualGallery.length + 2}{" "}
                          visuals
                        </span>
                        <Link
                          href={`/health/${entry.slug}`}
                          className="font-black text-[#121212] underline decoration-[#E11D48] decoration-2 underline-offset-4 hover:text-[#E11D48]"
                        >
                          Open Dossier →
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            {totalPages > 1 ? (
              <nav
                aria-label="Health and Mind Atlas pagination"
                className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#18181B] bg-white px-4 py-3 shadow-[3px_3px_0px_#18181B]"
              >
                <span className="tnum text-xs font-bold text-[#52525B]">
                  Showing {(safePage - 1) * GUIDES_PER_PAGE + 1}–
                  {Math.min(safePage * GUIDES_PER_PAGE, hits.length)} of {hits.length} guides · Page{" "}
                  <strong className="text-[#121212]">{safePage}</strong> of {totalPages}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {safePage > 1 ? (
                    <Link
                      href={buildPageHref(safePage - 1)}
                      onClick={(e) => {
                        e.preventDefault();
                        setPage(safePage - 1);
                      }}
                      className="rounded-lg border-[1.5px] border-[#18181B] bg-[#FCFCFA] px-3 py-1.5 text-xs font-black text-[#121212] hover:bg-[#121212] hover:text-white"
                    >
                      ← Prev
                    </Link>
                  ) : null}
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                    <Link
                      key={p}
                      href={buildPageHref(p)}
                      onClick={(e) => {
                        e.preventDefault();
                        setPage(p);
                      }}
                      aria-current={p === safePage ? "page" : undefined}
                      className={`tnum rounded-lg border-[1.5px] border-[#18181B] px-3 py-1.5 text-xs font-black transition ${
                        p === safePage
                          ? "bg-[#121212] text-white"
                          : "bg-white text-[#121212] hover:bg-[#F3F2EC]"
                      }`}
                    >
                      {p}
                    </Link>
                  ))}
                  {safePage < totalPages ? (
                    <Link
                      href={buildPageHref(safePage + 1)}
                      onClick={(e) => {
                        e.preventDefault();
                        setPage(safePage + 1);
                      }}
                      className="rounded-lg border-[1.5px] border-[#18181B] bg-[#FCFCFA] px-3 py-1.5 text-xs font-black text-[#121212] hover:bg-[#121212] hover:text-white"
                    >
                      Next →
                    </Link>
                  ) : null}
                </div>
              </nav>
            ) : null}
            </>
          )}
        </section>
      </div>
    </>
  );
}
