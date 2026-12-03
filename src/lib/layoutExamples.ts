import { readArchiveStories } from "@/lib/storyArchive";
import { loadDailyReport } from "@/lib/report-server";
import { portalCard, type PortalCardData } from "@/lib/rights";
import { NEWS_CATEGORIES, primaryCategory } from "@/lib/categories";
import { categoryColor } from "@/lib/categories";
import { buildFounderBoard, splitBoard } from "@/lib/founderBoard";

/**
 * Shared data for the homepage (FusionLayout) and layout examples (/layouts/*).
 *
 * Strictly partitions ranked stories with a shared `usedIds` tracker so no
 * story duplicates across StorySlider, The Lead, Secondary, The Brief,
 * Desk rooms, or the Picture Wall.
 */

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
  sections: {
    id: string;
    label: string;
    color: string;
    totalCount: number;
    stories: PortalCardData[];
  }[];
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
  const [report, allStories] = await Promise.all([loadDailyReport(), readArchiveStories()]);
  const raw = allStories.map(portalCard);

  // Clustered and relevance-ranked in one shared pass — see `founderBoard`,
  // which the river uses too, so the two surfaces cannot disagree about what
  // belongs on a founder's morning or which cards duplicate one another.
  const board = buildFounderBoard(raw, { now: report.generatedAt });
  const { hero: top, remainder } = splitBoard(board.ranked, 24);
  const ranked = board.ranked;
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

  // 1. StorySlider: up to 6 visual leads (covers the top-of-page brief; photo-backed first).
  const photoTop = top.filter((c) => Boolean(c.imageUrl));
  const sliderStories = takeUnused([...photoTop, ...top], 6);

  // 2. The Lead + 4 Secondary cards: strictly disjoint from StorySlider.
  const lead = takeUnused(ranked, 1)[0] ?? top[0] ?? raw[0];
  const secondary = takeUnused(ranked, 4);

  // Brief aside removed on Fusion homepage (top brief lives in StorySlider); kept empty for type compatibility.
  const briefItems: PortalCardData[] = [];

  // 4. Desk rooms: each desk draws strictly unused stories and reports its true totalCount.
  const sections = NEWS_CATEGORIES.filter((c) => c.id !== "Top News")
    .map((c) => {
      const allInDesk = ranked.filter((card) => primaryCategory(card.categories) === c.id);
      const stories = takeUnused(allInDesk, 5);
      return {
        id: c.id,
        label: c.label,
        color: c.color,
        totalCount: allInDesk.length,
        stories,
      };
    })
    .filter((s) => s.stories.length > 0);

  // 5. Picture Wall: up to 8 photo-backed stories that haven't appeared anywhere above.
  const wall = takeUnused(cardsWithImages(ranked), 8);

  const latest = ranked.slice(0, 30);
  const photoCount = cardsWithImages(ranked).slice(0, 90).length;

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
      stories: allStories.length,
      photos: photoCount,
      desks: NEWS_CATEGORIES.length,
      sources: report.sourcesUsed.length,
    },
  };
}

function cardsWithImages(cards: PortalCardData[]): PortalCardData[] {
  return cards.filter((card) => Boolean(card.imageUrl));
}

export { categoryColor, primaryCategory };
export type { PortalCardData } from "@/lib/rights";
