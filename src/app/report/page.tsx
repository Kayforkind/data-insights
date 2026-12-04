import type { Metadata } from "next";
import { loadDailyReport } from "@/lib/report-server";
import { ReadingProgress } from "@/components/report/ReadingProgress";
import { BriefingHero } from "@/components/report/BriefingHero";
import { ReportCharts } from "@/components/report/ReportCharts";
import { FocusTopics } from "@/components/report/FocusTopics";
import { ImpactSections } from "@/components/report/ImpactSections";
import { ScoutBrief } from "@/components/report/ScoutBrief";
import { WireMovers } from "@/components/trends/WireMovers";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { JsonLd } from "@/components/JsonLd";
import { buildBreadcrumbLd, buildPageMetadata, DEFAULT_OG_IMAGE } from "@/lib/seoMeta";
import { absUrl } from "@/lib/siteUrl";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * The Scout Report is the product, so it gets its own title, description and
 * canonical instead of inheriting the home page's — three rooms all claiming
 * to be the front page is how a crawler decides none of them is.
 */
export const metadata: Metadata = buildPageMetadata({
  title: "Today's Scout Report — Daily Signal Brief | Navigators Insights",
  description:
    "Today's decision brief: high-conviction signals moving the next 90 days, cross-source clusters, quantitative data, and the noise we filtered out.",
  path: "/report",
  type: "article",
});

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

  const reportLd = [
    {
      "@context": "https://schema.org",
      "@type": "NewsArticle",
      headline: `Today's Scout Report — ${report.date}`,
      description:
        "Daily decision brief synthesizing high-conviction global, financial, policy, safety, and scientific signals moving the next 90 days.",
      datePublished: new Date(report.generatedAt).toISOString(),
      dateModified: new Date(report.generatedAt).toISOString(),
      url: absUrl("/report"),
      mainEntityOfPage: { "@type": "WebPage", "@id": absUrl("/report") },
      image: [absUrl(DEFAULT_OG_IMAGE)],
      publisher: {
        "@type": "Organization",
        name: "Navigators Insights",
        url: absUrl("/"),
      },
    },
    buildBreadcrumbLd([
      { name: "Home", path: "/" },
      { name: "Today's Report", path: "/report" },
    ]),
  ];

  return (
    <main className="min-h-full">
      <JsonLd data={reportLd} />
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
      {/* The report answers its own three questions immediately below the hero */}
      <ScoutBrief report={report} />
      <ReportCharts report={report} />
      <FocusTopics report={report} />
      <ImpactSections report={report} />
      {/* The Wire — top movers across the trend boards (Trends plan §12).
          Renders an honest "no movement" state pre-first-cycle. */}
      <WireMovers />
    </main>
  );
}
