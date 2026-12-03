import type { Metadata } from "next";
import { loadDailyReport } from "@/lib/report-server";
import { ReadingProgress } from "@/components/report/ReadingProgress";
import { DossierFolder } from "@/components/atrium/DossierFolder";
import { BriefingHero } from "@/components/report/BriefingHero";
import { ReportCharts } from "@/components/report/ReportCharts";
import { TopThemes } from "@/components/report/TopThemes";
import { FocusTopics } from "@/components/report/FocusTopics";
import { ImpactSections } from "@/components/report/ImpactSections";
import { ScoutBrief } from "@/components/report/ScoutBrief";
import { WireMovers } from "@/components/trends/WireMovers";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * The Scout Report is the product, so it gets its own title, description and
 * canonical instead of inheriting the home page's — three rooms all claiming
 * to be the front page is how a crawler decides none of them is.
 */
export const metadata: Metadata = {
  title: "The Scout Report — what is moving for builders today",
  description:
    "Today's brief: the signals that matter within 90 days, the cross-source clusters behind them, and the noise we deliberately skipped.",
  alternates: { canonical: "/report" },
  openGraph: {
    type: "article",
    title: "The Scout Report",
    description:
      "The signals that matter within 90 days, the clusters behind them, and what we skipped.",
    url: "/report",
  },
};

export default async function ReportPage() {
  const report = await loadDailyReport();

  if (report.totalEvents === 0) {
    return (
      <main className="min-h-full">
        <SiteNav />
        <div className="mx-auto max-w-2xl px-6 py-24 text-center">
          <h1 className="font-serif-display text-3xl font-semibold text-navy">
            No signals available
          </h1>
          <p className="mt-3 text-sm text-muted">
            All configured public sources were unavailable at generation time.
            This is usually transient — try again in a moment.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-full">
      <ReadingProgress />
      <SiteNav />
      <BriefingHero report={report} />
      <div className="no-print border-b border-rule bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <span className="text-xs text-muted">A live decision brief assembled from public signals.</span>
          <div className="flex gap-2">
            <a href="/weekly/print" target="_blank" className="border border-rule px-3 py-2 text-xs font-medium text-indigo hover:border-gold">Print / PDF ↗</a>
            <a href="/weekly" className="bg-navy px-3 py-2 text-xs font-medium text-white hover:bg-indigo">Weekly review →</a>
          </div>
        </div>
      </div>
      {/* The dossier cover — the one indulgence: the spread opens from a
          manila folder whose flap lifts once, on the room clock. */}
      <section aria-label="Today's dossier" className="section-wash border-b border-rule">
        <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
          <DossierFolder
            eyebrow="The dossier cover"
            title="The day's briefing"
            briefing={{
              date: new Date(report.generatedAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              }).toUpperCase(),
              preparedAt: new Date(report.generatedAt).toLocaleString("en-US", {
                hour: "2-digit",
                minute: "2-digit",
              }),
              executiveSummary:
                report.executiveSummary.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ") ||
                report.executiveSummary,
              keyQuestions: report.keyQuestions,
              topThemes: report.topThemes,
              storyCount: report.totalEvents,
              sourceCount: report.sourcesUsed.length,
            }}
          />
        </div>
      </section>
      {/* The report answers its own three questions before it shows anything
          else — an unanswered question list was the old version of this page. */}
      <ScoutBrief report={report} />
      <ReportCharts report={report} />
      <TopThemes report={report} />
      <FocusTopics report={report} />
      <ImpactSections report={report} />
      {/* The Wire — top movers across the trend boards (Trends plan §12).
          Renders an honest "no movement" state pre-first-cycle. */}
      <WireMovers />
    </main>
  );
}
