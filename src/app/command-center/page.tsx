import type { Metadata } from "next";
import { ControlRoom } from "@/components/command/ControlRoom";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { loadDailyReport } from "@/lib/report-server";
import { buildWeeklyReport } from "@/lib/weekly";
import { buildAnalystBriefWithOptionalLLM } from "@/lib/analyst";
import { sourceHealthBoard } from "@/lib/sourceHealth";
import { readArchiveStories } from "@/lib/storyArchive";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function nowMs(): number {
  return Date.now();
}

/**
 * An operations console, not a marketing page — so it is deliberately kept out
 * of search results while staying reachable for whoever needs it. Its status
 * lamps describe internal pipeline state, which is noise in an index.
 */
export const metadata: Metadata = {
  title: "Command Center — Navigators Insights",
  description:
    "Live pipeline status: source health, topic coverage, and the day's evidence desk.",
  alternates: { canonical: "/command-center" },
  robots: { index: false, follow: false },
};

export default async function CommandCenterPage() {
  // Loaded here, not in the browser: the cold path through the report runs the
  // whole synthesis pipeline, and waiting for it client-side is what left this
  // room sitting on a loading skeleton.
  const now = nowMs();
  const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
  const [report, allStories] = await Promise.all([loadDailyReport(), readArchiveStories()]);
  const weekEvents = allStories.filter((s) => now - s.publishedAt < WEEK_MS);
  const analyst = await buildAnalystBriefWithOptionalLLM(
    report,
    buildWeeklyReport(report, weekEvents),
  );

  const archiveSourceStats: Record<string, { weekCount: number; lastPublishedAt: number | null }> = {};
  for (const s of allStories) {
    const prev = archiveSourceStats[s.source] ?? { weekCount: 0, lastPublishedAt: null };
    const inWeek = now - s.publishedAt < WEEK_MS;
    archiveSourceStats[s.source] = {
      weekCount: prev.weekCount + (inWeek ? 1 : 0),
      lastPublishedAt:
        prev.lastPublishedAt === null ? s.publishedAt : Math.max(prev.lastPublishedAt, s.publishedAt),
    };
  }

  const archiveTopicWeekCounts: Record<string, number> = {};
  for (const s of weekEvents) {
    for (const t of s.topics) {
      archiveTopicWeekCounts[t] = (archiveTopicWeekCounts[t] ?? 0) + 1;
    }
  }

  const sourceHealth = sourceHealthBoard();

  return (
    <ControlRoom
      initialReport={report}
      initialAnalyst={analyst}
      sourceHealth={sourceHealth}
      archiveSourceStats={archiveSourceStats}
      archiveTopicWeekCounts={archiveTopicWeekCounts}
      renderedAt={now}
      nav={<SiteNav />}
    />
  );
}
