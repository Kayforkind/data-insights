import { readArchiveStories } from "@/lib/storyArchive";
import { loadDailyReport } from "@/lib/report-server";
import { portalCard, type PortalCardData } from "@/lib/rights";
import { NEWS_CATEGORIES, primaryCategory } from "@/lib/categories";
import { categoryColor } from "@/lib/categories";
import { buildFounderBoard, splitBoard } from "@/lib/founderBoard";

/**
 * Shared data for the four homepage layout examples (/layouts/*).
 *
 * One loader, four presentations: every example renders the SAME archive and
 * briefing, so the comparison is purely about layout. Nothing here is client
 * state — these are server components fed once.
 */

export interface LayoutExampleData {
  lead: PortalCardData;
  secondary: PortalCardData[];
  top: PortalCardData[];
  latest: PortalCardData[];
  /** Ranked cards the desk rooms may use — disjoint from `top` by id. */
  remainder: PortalCardData[];
  /** How many raw archive stories the board was folded down from. */
  clustered: number;
  sections: { id: string; label: string; color: string; stories: PortalCardData[] }[];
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
  const { hero: top, remainder } = splitBoard(board.ranked, 20);
  const ranked = board.ranked;
  const lead = top[0] ?? ranked[0] ?? raw[0];
  const secondary = top.slice(1, 4);
  const latest = ranked.slice(0, 30);
  const photoCount = cardsWithImages(ranked).slice(0, 90).length;

  // A desk room draws from the remainder, never from the hero — a story that
  // appears three times on one page is the thing this pass exists to stop.
  const sections = NEWS_CATEGORIES.filter((c) => c.id !== "Top News")
    .map((c) => ({
      id: c.id,
      label: c.label,
      color: c.color,
      stories: remainder
        .filter((card) => primaryCategory(card.categories) === c.id)
        .slice(0, 5),
    }))
    .filter((s) => s.stories.length > 0);

  return {
    lead,
    secondary,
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