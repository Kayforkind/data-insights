import { archiveCount, readArchiveStories } from "@/lib/storyArchive";
import { loadDailyReport } from "@/lib/report-server";
import { portalCard, type PortalCardData } from "@/lib/rights";
import { NEWS_CATEGORIES, primaryCategory, categoryColor } from "@/lib/categories";
import { buildFounderBoard, splitBoard } from "@/lib/founderBoard";
import { founderRelevance } from "@/lib/relevance";
import { readAllStoryViews } from "@/lib/storyViews";
import type { NewsCategory } from "@/lib/types";

/**
 * Shared data for the homepage (FusionLayout) and layout examples (/layouts/*).
 *
 * Ranks stories by true editorial conviction (`scoreBestOfBestStory`: AI
 * `impactScore`, assessment depth, cross-source corroboration, reader/community
 * signal, and 24h momentum — never saturated keyword ties falling back to
 * latest-arrival order) and strictly partitions cards across StorySlider,
 * The Lead, 6 Diverse Top Signals, 7-Pillar Domain Desks, and the Picture Wall.
 */

export interface DomainPillar {
  id: string;
  label: string;
  categories: readonly NewsCategory[];
}

export const HOMEPAGE_DOMAIN_PILLARS: readonly DomainPillar[] = [
  {
    id: "tech-ai",
    label: "AI, Software & Tech",
    categories: [
      "AI",
      "Software & Dev",
      "Startups & Products",
      "Robotics & Makers",
      "Consumer Tech",
      "Gaming",
    ],
  },
  {
    id: "markets-money",
    label: "Markets, Crypto & Money",
    categories: [
      "Stocks & Markets",
      "Business & Finance",
      "Web3 & Crypto",
      "Commodities & Trade",
      "Business Opportunities",
    ],
  },
  {
    id: "world-policy",
    label: "World, Politics & Gov",
    categories: [
      "Politics",
      "International",
      "State Domestic",
      "Demographics & Migration",
    ],
  },
  {
    id: "safety-industries",
    label: "Cyber, Safety & Industries",
    categories: [
      "Cybersecurity",
      "Fraud & User Safety",
      "Insurance & Industries",
    ],
  },
  {
    id: "science-cosmos",
    label: "Science, Cosmos & Health",
    categories: [
      "Cosmos & Discoveries",
      "Space",
      "Biotech & Health",
      "Climate & Energy",
      "Research",
    ],
  },
  {
    id: "data-work",
    label: "Data, Jobs & Mindset",
    categories: [
      "Data & Analytics",
      "Jobs & Careers",
      "Motivation & Mindset",
    ],
  },
  {
    id: "culture-faith",
    label: "Culture & World Religions",
    categories: ["Religion & Culture", "Other"],
  },
];

export function pillarForCategory(cat: NewsCategory): { id: string; label: string } {
  const hit = HOMEPAGE_DOMAIN_PILLARS.find((p) => p.categories.includes(cat));
  return hit
    ? { id: hit.id, label: hit.label }
    : { id: "culture-faith", label: "Culture & World Religions" };
}

/**
 * Unclamped editorial conviction rank key for "Best of the Best" homepage
 * placement. Combines relevance rubric, real AI dossier `impactScore`,
 * cross-source corroboration, community/reader demand, and 24h freshness so
 * high-impact corroborated reporting decisively outranks brand-new unassessed
 * chatter.
 */
export function scoreBestOfBestStory(
  card: PortalCardData,
  viewTotal = 0,
  now = Date.now(),
): number {
  const rel = founderRelevance(card, now).score;
  const impact = typeof card.impactScore === "number" ? card.impactScore : 56;
  const assessedBonus = card.hasAssessment ? 9 : 0;
  const corroboration = Math.min(24, (card.alsoOn?.length ?? 0) * 8);
  const engagement = Math.min(
    10,
    Math.log10(Math.max(0, viewTotal) + Math.max(0, card.score ?? 0) + 1) * 4,
  );
  const ageHours = Math.max(0, (now - card.publishedAt) / 3_600_000);
  const recency = 10 * Math.exp(-ageHours / 24);
  return rel * 0.42 + impact * 0.38 + assessedBonus + corroboration + engagement + recency;
}

/**
 * Select top stories from an already conviction-sorted pool while enforcing
 * cross-category diversity (`<= maxPerCategory` per primary desk on pass 1).
 */
export function selectDiverseBestStories(
  pool: readonly PortalCardData[],
  count: number,
  usedIds: Set<string>,
  maxPerCategory = 1,
): PortalCardData[] {
  const picked: PortalCardData[] = [];
  const catCounts = new Map<NewsCategory, number>();

  const runPass = (cap: number | null) => {
    for (const card of pool) {
      if (picked.length >= count) break;
      if (usedIds.has(card.id)) continue;
      const cat = primaryCategory(card.categories);
      if (cap !== null && (catCounts.get(cat) ?? 0) >= cap) continue;
      usedIds.add(card.id);
      picked.push(card);
      catCounts.set(cat, (catCounts.get(cat) ?? 0) + 1);
    }
  };

  runPass(maxPerCategory);
  if (picked.length < count) runPass(maxPerCategory + 1);
  if (picked.length < count) runPass(null);
  return picked;
}

export interface HomepageSectionData {
  id: string;
  label: string;
  color: string;
  pillarId: string;
  pillarLabel: string;
  heatScore: number;
  totalCount: number;
  stories: PortalCardData[];
}

export interface LayoutExampleData {
  sliderStories: PortalCardData[];
  lead: PortalCardData;
  secondary: PortalCardData[];
  briefItems: PortalCardData[];
  wall: PortalCardData[];
  top: PortalCardData[];
  latest: PortalCardData[];
  /** Ranked cards outside the hero slice — disjoint from `top` by id. */
  remainder: PortalCardData[];
  /** How many raw archive stories the board was folded down from. */
  clustered: number;
  sections: HomepageSectionData[];
  briefing: {
    date: string;
    preparedAt: string;
    executiveSummary: string;
    keyQuestions: string[];
    topThemes: { theme: string; count: number }[];
    storyCount: number;
    sourceCount: number;
    generatedAt: number;
  };
  totals: {
    stories: number;
    photos: number;
    desks: number;
    sources: number;
  };
}

export async function loadLayoutExampleData(): Promise<LayoutExampleData> {
  const [report, allStories, totalArchivedCount, allViews] = await Promise.all([
    loadDailyReport(),
    readArchiveStories(),
    archiveCount(),
    readAllStoryViews().catch(() => ({} as Record<string, { total: number }>)),
  ]);
  const raw = allStories.map(portalCard);

  // Cluster across the latest 1,200 stories (~24-36h across all live sources),
  // then rank by unclamped Best-of-the-Best editorial conviction.
  const now = report.generatedAt;
  const board = buildFounderBoard(raw, { window: 1200, now });
  const scoreMap = new Map<string, number>();
  for (const card of board.ranked) {
    scoreMap.set(card.id, scoreBestOfBestStory(card, allViews[card.id]?.total ?? 0, now));
  }
  const bestRanked = [...board.ranked].sort(
    (a, b) => (scoreMap.get(b.id) ?? 0) - (scoreMap.get(a.id) ?? 0) || b.publishedAt - a.publishedAt,
  );

  const { hero: top, remainder } = splitBoard(bestRanked, 24);
  const usedIds = new Set<string>();

  const takeUnused = (pool: readonly PortalCardData[], count: number): PortalCardData[] => {
    const picked: PortalCardData[] = [];
    for (const card of pool) {
      if (usedIds.has(card.id)) continue;
      usedIds.add(card.id);
      picked.push(card);
      if (picked.length >= count) break;
    }
    return picked;
  };

  // 1. StorySlider: top 6 photo-backed Best-of-the-Best leads across 6 distinct categories.
  const photoRanked = cardsWithImages(bestRanked);
  const sliderStories = selectDiverseBestStories(
    [...photoRanked.slice(0, 120), ...bestRanked],
    6,
    usedIds,
    1,
  );

  // 2. The Lead (#1 flagship assessed story) + 6 Diverse Cross-Category Top Signals.
  const leadCandidates = [
    ...photoRanked.filter((c) => c.hasAssessment),
    ...bestRanked.filter((c) => c.hasAssessment),
    ...bestRanked,
  ];
  const lead = selectDiverseBestStories(leadCandidates, 1, usedIds, 1)[0] ?? top[0] ?? raw[0];
  const secondary = selectDiverseBestStories(bestRanked, 6, usedIds, 1);

  // Brief aside removed on Fusion homepage (top brief lives in StorySlider); kept empty for type compatibility.
  const briefItems: PortalCardData[] = [];

  // 3. Domain-Grouped Desk Modules: each desk pulls its highest-conviction unseen stories
  //    and sorts dynamically by live Desk Heat so today's biggest categories lead.
  const dayCutoff = now - 24 * 3_600_000;
  const sections: HomepageSectionData[] = NEWS_CATEGORIES.filter((c) => c.id !== "Top News")
    .map((c) => {
      const allInDesk = bestRanked.filter((card) => (card.categories ?? []).includes(c.id));
      const stories = takeUnused(allInDesk, 4);
      const pillar = pillarForCategory(c.id);
      const topScore = stories[0] ? (scoreMap.get(stories[0].id) ?? 55) : 0;
      const count24h = allInDesk.filter((s) => s.publishedAt >= dayCutoff).length;
      const assessedBonus = stories[0]?.hasAssessment ? 5 : 0;
      const heatScore =
        c.id === "Other"
          ? -1
          : Math.round((topScore + Math.min(12, count24h * 1.5) + assessedBonus) * 10) / 10;
      return {
        id: c.id,
        label: c.label,
        color: c.color,
        pillarId: pillar.id,
        pillarLabel: pillar.label,
        heatScore,
        totalCount: allInDesk.length,
        stories,
      };
    })
    .filter((s) => s.stories.length > 0)
    .sort((a, b) => b.heatScore - a.heatScore || b.totalCount - a.totalCount);

  // 4. Picture Wall: up to 8 photo-backed stories that haven't appeared anywhere above.
  const wall = takeUnused(photoRanked, 8);

  const latest = bestRanked.slice(0, 30);
  const photoCount = photoRanked.slice(0, 90).length;

  return {
    sliderStories,
    lead,
    secondary,
    briefItems,
    wall,
    top,
    latest,
    remainder,
    clustered: board.clustered,
    sections,
    briefing: {
      date: new Date(report.generatedAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).toUpperCase(),
      preparedAt: new Date(report.generatedAt).toLocaleString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      executiveSummary: report.executiveSummary,
      keyQuestions: report.keyQuestions,
      topThemes: report.topThemes,
      storyCount: report.totalEvents,
      sourceCount: report.sourcesUsed.length,
      generatedAt: report.generatedAt,
    },
    totals: {
      stories: Math.max(totalArchivedCount, allStories.length),
      photos: photoCount,
      desks: NEWS_CATEGORIES.filter((c) => c.id !== "Top News").length,
      sources: report.sourcesUsed.length,
    },
  };
}

function cardsWithImages(cards: PortalCardData[]): PortalCardData[] {
  return cards.filter((card) => Boolean(card.imageUrl));
}

export { categoryColor, primaryCategory };
export type { PortalCardData } from "@/lib/rights";
