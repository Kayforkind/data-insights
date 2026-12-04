import { categoryColor, primaryCategory } from "./categories";
import { ideaPath } from "./ideaSlug";
import { isConsumerFluff } from "./relevance";
import { distillStoryBrief } from "./storyBrief";
import { storyPath } from "./storySlug";
import type { StoryViewCounts } from "./storyViews";
import type { TrendBoard } from "./trendPulseStore";
import { SOURCES, type GeneratedIdea, type NewsCategory, type ReportEvent } from "./types";

/**
 * Content Creators Studio Engine (pure & deterministic).
 *
 * Turns our assessed stories, live trend boards, view velocity, and sparked
 * venture blueprints into ready-to-produce creator angles across YouTube Shorts,
 * 16:9 deep-dive videos, X / LinkedIn threads, and data-driven newsletters —
 * scored transparently on Trend Velocity, Hook Strength, Audience Value-Add,
 * and Evergreen Shelf-Life.
 */

export type CreatorFormat =
  | "9:16 Viral Short (45–60s)"
  | "16:9 Deep-Dive Video (8–12m)"
  | "X / LinkedIn Carousel & Thread"
  | "Data-Driven Newsletter Essay";

export type CreatorNiche =
  | "Money, Crypto & Markets"
  | "AI & Tech"
  | "Jobs & Business"
  | "World, Gov & Demographics"
  | "Science & Mindset";

export interface CreatorHook {
  style: "Data & Stakes" | "Contrarian / Curiosity" | "Direct Viewer Payoff";
  text: string;
}

export interface CreatorBeat {
  step: string;
  timing: string;
  direction: string;
}

export interface CreatorBrief {
  id: string;
  storyId: string;
  storyTitle: string;
  storyHref: string;
  sourceLabel: string;
  desk: NewsCategory;
  niche: CreatorNiche;
  color: string;
  publishedAt: number;
  recommendedFormat: CreatorFormat;
  creatorScore: number;
  trendScore: number;
  hookStrength: number;
  valueAddScore: number;
  evergreenScore: number;
  corroborationCount: number;
  viewTotal: number;
  matchedTrendTitle?: string;
  headlineAngle: string;
  valueProposition: string;
  visualCue: string;
  hardNumberBadge?: string;
  hooks: CreatorHook[];
  outlineBeats: CreatorBeat[];
  linkedIdeaTitle?: string;
  linkedIdeaHref?: string;
}

const HARD_NUMBER_RE =
  /(?:[\$\u20ac\u00a3]\s?\d[\d.,]*\s?(?:[BMKT]\b|billion|million|trillion|thousand)?|\b\d+(?:\.\d+)?%|\b\d{1,3}(?:,\d{3})+\s*(?:jobs?|workers?|visas?|people|users?|gpus?|mw|gw|barrels?|homes?)\b|\b\d+(?:\.\d+)?x\b)/i;

const EVERGREEN_DESKS = new Set<NewsCategory>([
  "Data & Analytics",
  "Demographics & Migration",
  "Jobs & Careers",
  "Business Opportunities",
  "Motivation & Mindset",
  "Research",
  "Climate & Energy",
  "Biotech & Health",
]);

function clampScore(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

export function creatorNicheForDesk(desk: NewsCategory): CreatorNiche {
  switch (desk) {
    case "Stocks & Markets":
    case "Commodities & Trade":
    case "Web3 & Crypto":
    case "Business & Finance":
      return "Money, Crypto & Markets";
    case "AI":
    case "Software & Dev":
    case "Cybersecurity":
    case "Fraud & User Safety":
    case "Robotics & Makers":
    case "Consumer Tech":
    case "Gaming":
      return "AI & Tech";
    case "Jobs & Careers":
    case "Business Opportunities":
    case "Insurance & Industries":
    case "Startups & Products":
      return "Jobs & Business";
    case "Politics":
    case "US Domestic":
    case "State Domestic":
    case "International":
    case "Demographics & Migration":
    case "Data & Analytics":
    case "Religion & Culture":
      return "World, Gov & Demographics";
    case "Research":
    case "Cosmos & Discoveries":
    case "Biotech & Health":
    case "Climate & Energy":
    case "Space":
    case "Motivation & Mindset":
    default:
      return "Science & Mindset";
  }
}

function chooseFormat(
  story: ReportEvent,
  niche: CreatorNiche,
  hasHardNumber: boolean,
  hasDeepBrief: boolean,
  trendScore: number,
): CreatorFormat {
  const isBreakingShort =
    trendScore >= 76 && (hasHardNumber || (story.alsoOn?.length ?? 0) >= 1);
  if (niche === "Money, Crypto & Markets" && hasHardNumber) {
    return trendScore >= 72 ? "9:16 Viral Short (45–60s)" : "X / LinkedIn Carousel & Thread";
  }
  if (niche === "Jobs & Business") {
    return hasDeepBrief ? "X / LinkedIn Carousel & Thread" : "9:16 Viral Short (45–60s)";
  }
  if (
    story.categories?.includes("Data & Analytics") ||
    story.categories?.includes("Demographics & Migration") ||
    story.categories?.includes("Research")
  ) {
    return hasDeepBrief ? "16:9 Deep-Dive Video (8–12m)" : "Data-Driven Newsletter Essay";
  }
  if (isBreakingShort) return "9:16 Viral Short (45–60s)";
  if (hasDeepBrief && (story.enrichment?.keyPoints?.length ?? 0) >= 3) {
    return "16:9 Deep-Dive Video (8–12m)";
  }
  return "Data-Driven Newsletter Essay";
}

function pickHardNumber(story: ReportEvent): string | undefined {
  const pool = [
    story.title,
    story.excerpt ?? "",
    story.enrichment?.summary ?? "",
    ...(story.enrichment?.keyPoints ?? []),
  ].join(" ");
  const m = pool.match(HARD_NUMBER_RE);
  return m ? m[0].trim() : undefined;
}

function buildHeadlineAngle(
  story: ReportEvent,
  desk: NewsCategory,
  hardNumber: string | undefined,
  format: CreatorFormat,
): string {
  const cleanTitle = story.title.replace(/\s+/g, " ").trim();
  if (format === "9:16 Viral Short (45–60s)") {
    return hardNumber
      ? `The ${hardNumber} Shift Nobody Is Explaining: ${cleanTitle}`
      : `Why ${cleanTitle} Matters More Than The Headline`;
  }
  if (format === "16:9 Deep-Dive Video (8–12m)") {
    return `${cleanTitle} — Full ${desk} Breakdown & 90-Day Impact`;
  }
  if (format === "X / LinkedIn Carousel & Thread") {
    return `Breakdown: ${cleanTitle} (3 Second-Order Moves to Make Now)`;
  }
  return `Data Note: What ${cleanTitle} Signals About ${desk}`;
}

function buildVisualCue(
  desk: NewsCategory,
  niche: CreatorNiche,
  hardNumber: string | undefined,
  corroborationCount: number,
): string {
  if (hardNumber) {
    return `Lead with a full-screen typographic stat card highlighting "${hardNumber}" next to the ${desk} velocity bar, then cut to the 3-step impact split.`;
  }
  if (niche === "Money, Crypto & Markets") {
    return `Open with a clean Inflow vs. Outflow capital bar chart and the originating ${desk} headline highlighted with a yellow marker underline.`;
  }
  if (corroborationCount >= 2) {
    return `Show a split-screen source convergence card (${corroborationCount} independent outlets reporting the same shift) followed by a 2-column Risk vs. Opportunity graphic.`;
  }
  return `Use a simple 3-card causal sequence on screen: (1) Trigger event, (2) Who gets squeezed, (3) Concrete action for viewers.`;
}

export function buildCreatorBriefs(opts: {
  stories: readonly ReportEvent[];
  board: TrendBoard | null;
  views?: Readonly<Record<string, StoryViewCounts>>;
  ideas?: readonly GeneratedIdea[];
  now?: number;
  limit?: number;
}): CreatorBrief[] {
  const now = opts.now ?? Date.now();
  const limit = opts.limit ?? 36;
  const viewsMap = opts.views ?? {};

  // Index live TrendBoard items by storyId and title tokens for fast matching.
  const trendByStoryId = new Map<string, { title: string; rank: number; momentum: string }>();
  const boardTokenEntries: { title: string; rank: number; momentum: string; tokens: string[] }[] = [];
  for (const item of opts.board?.items ?? []) {
    for (const sid of item.storyIds ?? []) {
      if (!trendByStoryId.has(sid)) {
        trendByStoryId.set(sid, { title: item.title, rank: item.rank, momentum: item.momentum });
      }
    }
    const tokens = item.title
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 4);
    if (tokens.length > 0) {
      boardTokenEntries.push({
        title: item.title,
        rank: item.rank,
        momentum: item.momentum,
        tokens,
      });
    }
  }

  // Index sparked ideas by storyId so creators can cross-reference actionable business angles.
  const ideaByStoryId = new Map<string, GeneratedIdea>();
  for (const idea of opts.ideas ?? []) {
    if (!ideaByStoryId.has(idea.storyId)) {
      ideaByStoryId.set(idea.storyId, idea);
    }
  }

  const briefs: CreatorBrief[] = [];
  const seenTitles = new Set<string>();

  for (const story of opts.stories) {
    if (!story.title || story.title.trim().length < 14) continue;
    if (isConsumerFluff(story.title, story.excerpt)) continue;
    const normTitle = story.title.toLowerCase().trim();
    if (seenTitles.has(normTitle)) continue;
    seenTitles.add(normTitle);

    const desk = primaryCategory(story.categories);
    const niche = creatorNicheForDesk(desk);
    const color = categoryColor(desk);
    const sourceLabel = SOURCES[story.source]?.label ?? story.source;
    const brief = distillStoryBrief(story);
    const hardNumber = pickHardNumber(story);
    const corroborationCount = 1 + (story.alsoOn?.length ?? 0);
    const viewTotal = viewsMap[story.id]?.total ?? 0;
    const linkedIdea = ideaByStoryId.get(story.id);

    // Match against live TrendBoard
    let matchedTrend = trendByStoryId.get(story.id);
    if (!matchedTrend && boardTokenEntries.length > 0) {
      const hay = `${story.title} ${(story.enrichment?.entities ?? []).join(" ")}`.toLowerCase();
      for (const entry of boardTokenEntries) {
        const hits = entry.tokens.filter((t) => hay.includes(t)).length;
        if (hits >= Math.min(2, entry.tokens.length)) {
          matchedTrend = { title: entry.title, rank: entry.rank, momentum: entry.momentum };
          break;
        }
      }
    }

    // 1) Trend Score (0-100): recency + TrendBoard rank + multi-source corroboration + views
    const ageHours = Math.max(0, (now - story.publishedAt) / 3_600_000);
    const recencyPts = ageHours <= 6 ? 38 : ageHours <= 24 ? 30 : ageHours <= 72 ? 20 : 10;
    const boardPts = matchedTrend
      ? matchedTrend.momentum === "breaking"
        ? 34
        : matchedTrend.momentum === "surging"
          ? 28
          : 22
      : 0;
    const corrobPts = Math.min(20, (corroborationCount - 1) * 10 + (story.score ? Math.min(10, Math.log10(story.score + 1) * 4) : 0));
    const viewPts = viewTotal > 0 ? Math.min(14, Math.log10(viewTotal + 1) * 7) : 0;
    const impactBase = story.enrichment?.impactScore ?? 55;
    const trendScore = clampScore(recencyPts + boardPts + corrobPts + viewPts + impactBase * 0.18);

    // 2) Hook Strength (0-100): hard figures + named entities + stakes + urgency
    const entitiesCount = story.enrichment?.entities?.length ?? 0;
    const hookPts =
      42 +
      (hardNumber ? 22 : 0) +
      Math.min(16, entitiesCount * 5) +
      (/\b(ban|tariff|surge|cut|record|first|breakthrough|warning|crash|rally|hiring|visa|billion|million)\b/i.test(story.title) ? 14 : 4) +
      (corroborationCount >= 2 ? 6 : 0);
    const hookStrength = clampScore(hookPts);

    // 3) Audience Value-Add Score (0-100): assessment depth + actionable steps + sparked idea
    const hasRichEnrichment =
      Boolean(story.enrichment) && story.enrichment!.model !== "deterministic";
    const valuePts =
      38 +
      (hasRichEnrichment ? 22 : 8) +
      Math.min(15, (story.enrichment?.keyPoints?.length ?? 0) * 4) +
      Math.min(12, brief.actionChecklist.length * 4) +
      (linkedIdea ? 13 : 0);
    const valueAddScore = clampScore(valuePts);

    // 4) Evergreen Shelf-Life (0-100)
    const evergreenPts =
      46 +
      (EVERGREEN_DESKS.has(desk) ? 22 : 6) +
      (linkedIdea ? 14 : 0) +
      (hardNumber ? 10 : 0) +
      (hasRichEnrichment ? 8 : 0);
    const evergreenScore = clampScore(evergreenPts);

    const creatorScore = clampScore(
      trendScore * 0.35 +
        hookStrength * 0.25 +
        valueAddScore * 0.25 +
        evergreenScore * 0.15,
    );

    const recommendedFormat = chooseFormat(
      story,
      niche,
      Boolean(hardNumber),
      hasRichEnrichment,
      trendScore,
    );

    const headlineAngle = buildHeadlineAngle(story, desk, hardNumber, recommendedFormat);
    const conciseSummary = brief.storySummary || story.excerpt || story.title;
    const valueProposition = linkedIdea
      ? `Gives viewers both the real shift behind "${story.title}" and a concrete business angle (${linkedIdea.title}) they can act on.`
      : `Translates ${sourceLabel}'s reporting into a clear 90-day risk/opportunity checklist viewers can save and apply immediately.`;

    const hooks: CreatorHook[] = [
      {
        style: "Data & Stakes",
        text: hardNumber
          ? `${hardNumber} just moved in ${desk} — here is what ${story.title} actually changes for anyone building, investing, or working in this space.`
          : `${corroborationCount > 1 ? `${corroborationCount} outlets just flagged the same shift` : `A major signal just landed from ${sourceLabel}`}: ${story.title}.`,
      },
      {
        style: "Contrarian / Curiosity",
        text: `Everyone is reading the headline "${story.title}" — almost nobody is talking about the second-order risk: ${brief.riskSummary}`,
      },
      {
        style: "Direct Viewer Payoff",
        text: `If you want to stay ahead of ${desk} over the next 90 days, do this first: ${brief.builderMove}`,
      },
    ];

    const outlineBeats: CreatorBeat[] = [
      {
        step: "01 · Pattern-Interrupt Hook",
        timing: recommendedFormat.startsWith("9:16") ? "0:00–0:05" : "Intro",
        direction: hooks[0]!.text,
      },
      {
        step: "02 · The Real Signal & Evidence",
        timing: recommendedFormat.startsWith("9:16") ? "0:05–0:22" : "Section 1",
        direction: `${conciseSummary}${brief.whatWeLookedAt[0] ? ` Evidence to cite: ${brief.whatWeLookedAt[0]}` : ""}`,
      },
      {
        step: "03 · Hidden Risk vs. Opportunity",
        timing: recommendedFormat.startsWith("9:16") ? "0:22–0:42" : "Section 2",
        direction: `Risk: ${brief.riskSummary} Upside: ${brief.opportunitySummary}`,
      },
      {
        step: "04 · Actionable Payoff & Comment Prompt",
        timing: recommendedFormat.startsWith("9:16") ? "0:42–0:58" : "Closing",
        direction: `Give viewers one concrete move: ${brief.builderMove}${linkedIdea ? ` Bonus opportunity to mention: ${linkedIdea.title}.` : ""}`,
      },
    ];

    briefs.push({
      id: `creator-${story.id}`,
      storyId: story.id,
      storyTitle: story.title,
      storyHref: storyPath(story),
      sourceLabel,
      desk,
      niche,
      color,
      publishedAt: story.publishedAt,
      recommendedFormat,
      creatorScore,
      trendScore,
      hookStrength,
      valueAddScore,
      evergreenScore,
      corroborationCount,
      viewTotal,
      matchedTrendTitle: matchedTrend?.title,
      headlineAngle,
      valueProposition,
      visualCue: buildVisualCue(desk, niche, hardNumber, corroborationCount),
      hardNumberBadge: hardNumber,
      hooks,
      outlineBeats,
      linkedIdeaTitle: linkedIdea?.title,
      linkedIdeaHref: linkedIdea ? ideaPath(linkedIdea) : undefined,
    });
  }

  // Sort by composite creatorScore, breaking ties with trendScore then recency,
  // while keeping niche diversity in the top results so one desk cannot flood the top 10.
  briefs.sort(
    (a, b) =>
      b.creatorScore - a.creatorScore ||
      b.trendScore - a.trendScore ||
      b.publishedAt - a.publishedAt,
  );

  const balanced: CreatorBrief[] = [];
  const nicheCounts = new Map<CreatorNiche, number>();
  const deferred: CreatorBrief[] = [];
  const topCapPerNiche = Math.max(4, Math.ceil(limit / 4));

  for (const item of briefs) {
    const count = nicheCounts.get(item.niche) ?? 0;
    if (count < topCapPerNiche && balanced.length < limit) {
      balanced.push(item);
      nicheCounts.set(item.niche, count + 1);
    } else {
      deferred.push(item);
    }
  }
  while (balanced.length < limit && deferred.length > 0) {
    balanced.push(deferred.shift()!);
  }

  return balanced;
}
