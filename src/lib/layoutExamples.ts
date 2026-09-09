import { readArchiveStories } from "@/lib/storyArchive";
import { loadDailyReport } from "@/lib/report-server";
import { portalCard, type PortalCardData } from "@/lib/rights";
import { NEWS_CATEGORIES, primaryCategory, topNews } from "@/lib/categories";
import { categoryColor } from "@/lib/categories";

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
  const cards = allStories.map(portalCard);
  const top = topNews(cards, 14);
  const lead = top[0] ?? cards[0];
  const secondary = top.slice(1, 4);
  const latest = cards.slice(0, 30);
  const photoCount = cards.slice(0, 90).filter((c) => c.imageUrl).length;

  const sections = NEWS_CATEGORIES.filter((c) => c.id !== "Top News")
    .map((c) => ({
      id: c.id,
      label: c.label,
      color: c.color,
      stories: cards
        .filter((card) => primaryCategory(card.categories) === c.id)
        .slice(0, 5),
    }))
    .filter((s) => s.stories.length > 0);

  return {
    lead,
    secondary,
    top,
    latest,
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

export { categoryColor, primaryCategory };
export type { PortalCardData } from "@/lib/rights";