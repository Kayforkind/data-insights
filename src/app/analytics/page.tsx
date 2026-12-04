import Link from "next/link";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { MoneyFlowsAndAnalyticsView } from "@/components/analytics/MoneyFlowsAndAnalyticsView";
import { readIdeas } from "@/lib/ideaStore";
import { extractMoneyFlowSignals, fetchLiveMacroMoneyPulse } from "@/lib/moneyFlows";
import { absUrl } from "@/lib/siteUrl";
import { readArchiveStories } from "@/lib/storyArchive";
import {
  buildDomainAccelerationHeatmap,
  buildStorylineTrends,
  buildStoryScatterPoints,
  extractQuantitativeFacts,
  summarizeCorpusAnalytics,
} from "@/lib/storyTrendAnalytics";
import { readTrendBoard } from "@/lib/trendPulseStore";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Data Analytics & Money Flows Hub — Markets, Crypto, Commodities & Signals | Navigators Insights",
  description:
    "Visual data analytics across stocks, crypto TVL, commodities, US Treasury yields, FX rates, capital inflows/outflows, desk acceleration heatmaps, and story-driven signal matrices.",
  alternates: { canonical: "/analytics" },
  openGraph: {
    type: "website",
    url: "/analytics",
    siteName: "Navigators Insights",
    title: "Data Analytics & Money Flows Hub — Navigators Insights",
    description:
      "Track live global money flows, Treasury yields, FX rates, on-chain TVL, desk acceleration heatmaps, and story-level quantitative analytics in one place.",
  },
};

function analyticsClock(): number {
  return Date.now();
}

export default async function AnalyticsPage() {
  const [stories, board, ideas, macroPulse] = await Promise.all([
    readArchiveStories(),
    readTrendBoard("global"),
    readIdeas(),
    fetchLiveMacroMoneyPulse(),
  ]);

  const now = analyticsClock();
  const moneyFlows = extractMoneyFlowSignals(stories, now, 30);
  const heatmap = buildDomainAccelerationHeatmap(stories, now);
  const storylines = buildStorylineTrends(stories, board, ideas, now, 12);
  const scatterPoints = buildStoryScatterPoints(stories, ideas, now, 26);
  const facts = extractQuantitativeFacts(stories, 12);
  const summary = summarizeCorpusAnalytics(stories, ideas, now);

  const pageLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: "Data Analytics & Money Flows Hub — Navigators Insights",
      url: absUrl("/analytics"),
      description:
        "Multi-angle visual analytics tracking capital money flows, macro benchmarks, on-chain liquidity, cross-desk velocity heatmaps, and story-level quantitative trends.",
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
        { "@type": "ListItem", position: 2, name: "Data Analytics & Money Flows", item: absUrl("/analytics") },
      ],
    },
  ];

  return (
    <main className="min-h-full bg-background">
      <JsonLd data={pageLd} />
      <SiteNav />

      <header className="ink-gradient border-b border-gold/30 text-white">
        <div className="mx-auto max-w-7xl px-5 pb-11 pt-10 sm:px-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-soft">
                Data Analytics &amp; Financial Hub · Multi-Angle Visual Intelligence
              </div>
              <h1 className="mt-2 font-serif-display text-4xl font-semibold tracking-tight sm:text-5xl">
                Data Analytics, Money Flows &amp; Signal Velocity
              </h1>
              <p className="mt-3 text-sm leading-6 text-white/80 sm:text-base">
                See where capital, policy, talent, and breakthroughs are moving at a glance. Every
                chart below is grounded directly in our archived stories and live official
                benchmarks across equities, crypto, commodities, government agencies, demographics,
                and global research.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/creators"
                className="gold-gradient rounded-sm px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-navy-deep transition hover:-translate-y-0.5"
              >
                Open Creator Studio →
              </Link>
              <Link
                href="/trends"
                className="rounded-sm border border-white/25 bg-white/5 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:border-gold hover:text-gold-soft"
              >
                Live Trends Desk
              </Link>
              <Link
                href="/ideas"
                className="rounded-sm border border-white/25 bg-white/5 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:border-gold hover:text-gold-soft"
              >
                Idea Blueprints
              </Link>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <MoneyFlowsAndAnalyticsView
          moneyFlows={moneyFlows}
          macroPulse={macroPulse}
          heatmap={heatmap}
          storylines={storylines}
          scatterPoints={scatterPoints}
          facts={facts}
          summary={summary}
        />
      </div>
    </main>
  );
}
