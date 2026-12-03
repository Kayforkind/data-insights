import type { Metadata } from "next";
import { ControlRoom } from "@/components/command/ControlRoom";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { loadDailyReport } from "@/lib/report-server";
import { buildWeeklyReport } from "@/lib/weekly";
import { buildAnalystBriefWithOptionalLLM } from "@/lib/analyst";
import { sourceHealthBoard } from "@/lib/sourceHealth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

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
  const report = await loadDailyReport();
  const analyst = await buildAnalystBriefWithOptionalLLM(report, buildWeeklyReport(report));

  const sourceHealth = sourceHealthBoard();

  return (
    <ControlRoom
      initialReport={report}
      initialAnalyst={analyst}
      sourceHealth={sourceHealth}
      nav={<SiteNav />}
    />
  );
}
