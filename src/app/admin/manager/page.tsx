import type { Metadata } from "next";
import Link from "next/link";
import { isAdminSession } from "@/lib/adminAuth";
import { AdminGate } from "@/components/admin/AdminGate";
import { DailyDigestPanel } from "@/components/admin/DailyDigestPanel";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { buildDailyDigest } from "@/lib/dailyDigest";
import { EDGE_TRAFFIC_BASELINE, summarizeSiteAnalytics } from "@/lib/siteAnalytics";
import { readSubscribers } from "@/lib/subscribers";
import { readAllLaunchesAdmin } from "@/lib/productLaunches";
import { readContactMessages } from "@/lib/contactMessages";
import { archiveStats, readArchiveStories } from "@/lib/storyArchive";
import { ideaStats, readAllIdeas } from "@/lib/ideaStore";
import { ideaConvictionScore } from "@/lib/ideaQuality";
import { computeSourceRoi } from "@/lib/adminProcessAudit";
import { readTrendBoard } from "@/lib/trendPulseStore";
import { readReactions } from "@/lib/reactions";
import { readStoryViewTotals } from "@/lib/storyViews";
import { readAllComments, visibleComments } from "@/lib/comments";
import { readAdSenseConfig } from "@/lib/adsense";
import { readIndexLedger } from "@/lib/instantIndex";
import { runWatchdog } from "@/lib/opsWatchdog";
import { sourceHealthSummary } from "@/lib/sourceHealth";
import { primaryCategory } from "@/lib/categories";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Site Manager & Executive Insights — Navigators Insights",
  description:
    "Private site manager console for live traffic, 60-second gate conversion, AdSense monetization, audience growth, content engagement, and pipeline health.",
  robots: { index: false, follow: false },
};

const PRO_TIER_TARGET_SUBSCRIBERS = 500;

function nowMs(): number {
  return Date.now();
}

function formatUtcStamp(ms: number | null): string {
  if (!ms || !Number.isFinite(ms)) return "—";
  return `${new Date(ms).toISOString().replace("T", " ").slice(0, 16)} UTC`;
}

function formatAgo(ms: number | null, now: number): string {
  if (!ms || !Number.isFinite(ms)) return "never";
  const mins = Math.max(0, Math.round((now - ms) / 60_000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

export default async function AdminManagerPage() {
  if (!(await isAdminSession())) {
    return (
      <AdminGate
        nextPath="/admin/manager"
        title="Site Manager Desk"
        message="Sign in with your admin token to inspect live site traffic, gate conversions, AdSense status, audience leads, and top content insights."
      />
    );
  }

  const now = nowMs();
  const DAY_MS = 24 * 60 * 60 * 1000;
  const WEEK_MS = 7 * DAY_MS;

  const [
    analytics,
    subscribers,
    launches,
    contacts,
    allStories,
    storyArchiveStats,
    allIdeas,
    ideaArchiveStats,
    globalBoard,
    reactions,
    storyViewTotals,
    allComments,
    adSense,
    indexLedger,
    watchdog,
  ] = await Promise.all([
    summarizeSiteAnalytics(now),
    readSubscribers(),
    readAllLaunchesAdmin(),
    readContactMessages(),
    readArchiveStories(),
    archiveStats(),
    readAllIdeas(),
    ideaStats(),
    readTrendBoard("global"),
    readReactions(),
    readStoryViewTotals(),
    readAllComments(),
    readAdSenseConfig(),
    readIndexLedger(),
    runWatchdog(now),
  ]);

  const sourceHealth = sourceHealthSummary();
  const rankedIdeas = [...allIdeas].sort((a, b) => {
    const diff = ideaConvictionScore(b) - ideaConvictionScore(a);
    return diff !== 0 ? diff : b.generatedAt - a.generatedAt;
  });
  const ideaPage = { ideas: rankedIdeas.slice(0, 6), total: rankedIdeas.length };
  const sourceRoi = computeSourceRoi(allStories, allIdeas, reactions, storyViewTotals)
    .filter((r) => r.archivedStories > 0 || r.corroborations > 0)
    .slice(0, 12);

  // Audience & lead metrics
  const sortedSubs = [...subscribers].sort((a, b) => b.addedAt - a.addedAt);
  const optedIn = subscribers.filter((s) => s.marketingConsent !== false).length;
  const optInPct = subscribers.length > 0 ? Math.round((optedIn / subscribers.length) * 100) : 0;
  const fromToolsHome = subscribers.filter((s) => s.source.startsWith("navigatorslab-")).length;
  const fromGate = subscribers.filter((s) => s.source === "gate").length;
  const fromOther = subscribers.length - fromToolsHome - fromGate;
  const proReadinessPct = Math.min(
    100,
    Math.round((subscribers.length / PRO_TIER_TARGET_SUBSCRIBERS) * 100),
  );

  const deskTagCounts = new Map<string, number>();
  for (const s of subscribers) {
    for (const tag of s.tags ?? []) {
      deskTagCounts.set(tag, (deskTagCounts.get(tag) ?? 0) + 1);
    }
  }
  const topDeskTags = [...deskTagCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);

  // Content & community engagement metrics
  const stories24h = allStories.filter((s) => now - s.publishedAt <= DAY_MS).length;
  const stories7d = allStories.filter((s) => now - s.publishedAt <= WEEK_MS);
  const enrichedCount = allStories.filter((s) => s.enrichment && s.enrichment.model !== "deterministic").length;

  let totalReactions = 0;
  const reactionTotals = new Map<string, number>();
  for (const [id, c] of Object.entries(reactions)) {
    const sum = (c.like ?? 0) + (c.insight ?? 0) + (c.spark ?? 0);
    totalReactions += sum;
    if (sum > 0) reactionTotals.set(id, sum);
  }

  const publicComments = visibleComments(allComments);
  const pendingComments = allComments.filter((c) => c.status === "pending").length;
  const agentRepliesTotal = publicComments.reduce((n, c) => n + c.agentReplies.length, 0);
  const commentCountsByStory = new Map<string, number>();
  for (const c of publicComments) {
    commentCountsByStory.set(c.storyId, (commentCountsByStory.get(c.storyId) ?? 0) + 1);
  }

  const topStories = [...(stories7d.length > 0 ? stories7d : allStories)]
    .map((story) => {
      const reactCount = reactionTotals.get(story.id) ?? 0;
      const viewCount = storyViewTotals[story.id] ?? 0;
      const commCount = commentCountsByStory.get(story.id) ?? 0;
      const impact = story.enrichment?.impactScore ?? 50;
      return {
        story,
        reactCount,
        viewCount,
        commCount,
        impact,
        rankScore: reactCount * 25 + viewCount * 2 + commCount * 40 + impact,
      };
    })
    .sort((a, b) => b.rankScore - a.rankScore)
    .slice(0, 5);

  const topIdeas = ideaPage.ideas.slice(0, 5);
  const aiBriefsInTop = topIdeas.filter((i) => i.model !== "deterministic").length;
  const topConviction = topIdeas[0] ? ideaConvictionScore(topIdeas[0]) : 0;
  const totalLaunchVotes = launches.reduce((sum, l) => sum + (l.votes || 0), 0);
  const globalTrends = (globalBoard?.items ?? []).slice(0, 5);
  const dailyDigest = buildDailyDigest({
    stories: allStories,
    ideas: rankedIdeas,
    globalBoard,
    now,
  });

  const maxEdgeInsightsViews = EDGE_TRAFFIC_BASELINE.insightsRooms[0]?.views7d ?? 1;
  const maxEdgeMainViews = EDGE_TRAFFIC_BASELINE.mainSite7d[0]?.views7d ?? 1;
  const maxDailySeriesViews = Math.max(1, ...analytics.dailySeries.map((d) => d.views));

  return (
    <main className="min-h-full bg-background" data-testid="manager-insights-page">
      <SiteNav />

      <header className="border-b border-rule bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-4 px-5 py-9 sm:px-8">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-gold">
              Site Manager · Executive Insights
            </div>
            <h1 className="mt-1.5 font-serif-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              NavigatorsLab Manager Desk
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted">
              Live first-party traffic, 60-second subscription funnel, Google AdSense readiness,
              subscriber growth, top-performing stories &amp; startup ideas, and pipeline health in
              one view.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/kits"
              className="rounded-sm border border-gold/55 bg-gold/15 px-3.5 py-2 text-xs font-semibold text-gold transition hover:bg-gold/25"
            >
              Execution Kits Lab (v3)
            </Link>
            <Link
              href="/admin"
              className="rounded-sm border border-rule px-3.5 py-2 text-xs font-medium text-ink-soft transition hover:border-gold hover:text-gold"
            >
              Operator Hub (/admin)
            </Link>
            <Link
              href="/admin#process-flow"
              className="rounded-sm border border-gold/45 bg-gold/10 px-3.5 py-2 text-xs font-medium text-gold transition hover:bg-gold/20"
            >
              Process Flow &amp; Sources
            </Link>
            <Link
              href="/admin/trends"
              className="rounded-sm border border-rule px-3.5 py-2 text-xs font-medium text-ink-soft transition hover:border-gold hover:text-gold"
            >
              Trends Admin
            </Link>
            <a
              href="/ads.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-sm border border-rule px-3.5 py-2 text-xs font-medium text-ink-soft transition hover:border-gold hover:text-gold"
            >
              /ads.txt ↗
            </a>
            <a
              href="/api/admin/subscribers?format=csv"
              className="gold-gradient rounded-sm px-4 py-2 text-xs font-semibold text-navy-deep transition hover:brightness-105"
            >
              Export Leads CSV ({subscribers.length})
            </a>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 sm:px-8">
        {/* Executive 6-KPI Strip */}
        <section aria-label="Executive KPIs" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="paper-card p-5">
            <div className="flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold">
              <span>Live Traffic (KV)</span>
              <span className="tnum text-muted">{analytics.todayDate}</span>
            </div>
            <div className="tnum mt-2 flex items-baseline gap-2.5">
              <span className="font-serif-display text-3xl font-semibold text-ink">
                {analytics.today.views.toLocaleString()}
              </span>
              <span className="text-xs text-muted">views today · {analytics.last7d.uniqueVisitors.toLocaleString()} 7d unique</span>
            </div>
            <p className="mt-2 text-xs text-muted">
              Cloudflare edge baseline:{" "}
              <strong className="text-ink-soft">
                {EDGE_TRAFFIC_BASELINE.insights24hTotal.toLocaleString()}
              </strong>{" "}
              real browser hits / 24h (#1 <code className="text-[11px]">/trends</code>).
            </p>
          </div>

          <div className="paper-card p-5">
            <div className="flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold">
              <span>Registered Audience</span>
              <Link href="/admin/subscribers" className="text-[11px] normal-case tracking-normal underline decoration-gold/50">
                Inspect →
              </Link>
            </div>
            <div className="tnum mt-2 flex items-baseline gap-2.5">
              <span className="font-serif-display text-3xl font-semibold text-ink">
                {subscribers.length.toLocaleString()}
              </span>
              <span className="text-xs text-emerald-400">{optInPct}% marketing opt-in</span>
            </div>
            <p className="tnum mt-2 text-xs text-muted">
              {fromToolsHome} tools/home · {fromGate} 60s gate · {fromOther} footer
            </p>
          </div>

          <div className="paper-card p-5">
            <div className="flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold">
              <span>Monetization &amp; Pro Gate</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  adSense.enabled && adSense.clientId
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-amber-500/15 text-amber-300"
                }`}
              >
                {adSense.enabled && adSense.clientId ? "AdSense Active" : "AdSense Idle"}
              </span>
            </div>
            <div className="mt-2 font-mono text-sm font-semibold text-ink">
              {adSense.clientId || "Not configured"}
              <span className="ml-2 font-sans text-xs font-normal text-muted">
                · Auto Ads {adSense.autoAds ? "ON" : "OFF"}
              </span>
            </div>
            <div className="mt-3">
              <div className="flex items-center justify-between text-[11px] text-muted">
                <span>$25/mo Pro milestone</span>
                <span className="tnum text-ink-soft">
                  {subscribers.length} / {PRO_TIER_TARGET_SUBSCRIBERS} leads ({proReadinessPct}%)
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                <div
                  className="h-full rounded-full bg-gold transition-all"
                  style={{ width: `${Math.max(2, proReadinessPct)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="paper-card p-5">
            <div className="flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold">
              <span>Editorial &amp; Idea Engine</span>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                0 Roll-Off Vault
              </span>
            </div>
            <div className="tnum mt-2 flex items-baseline gap-2.5">
              <span className="font-serif-display text-3xl font-semibold text-ink">
                {storyArchiveStats.totalCount.toLocaleString()}
              </span>
              <span className="text-xs text-muted">
                stories ({storyArchiveStats.hotCount.toLocaleString()} hot · {storyArchiveStats.vaultCount.toLocaleString()} vaulted / {storyArchiveStats.vaultShardCount} shards · {stories24h} in 24h)
              </span>
            </div>
            <p className="tnum mt-2 text-xs text-muted">
              <strong className="text-ink-soft">{ideaArchiveStats.totalCount.toLocaleString()}</strong> startup
              ideas ({ideaArchiveStats.vaultCount.toLocaleString()} vaulted) · {enrichedCount} AI-assessed · Top conviction <strong className="text-gold">{topConviction}/99</strong> ({aiBriefsInTop}/5 AI)
            </p>
          </div>

          <div className="paper-card p-5">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold">
              Community &amp; Launches
            </div>
            <div className="tnum mt-2 flex items-baseline gap-2.5">
              <span className="font-serif-display text-3xl font-semibold text-ink">
                {launches.length.toLocaleString()}
              </span>
              <span className="text-xs text-muted">
                launches ({totalLaunchVotes.toLocaleString()} upvotes)
              </span>
            </div>
            <p className="tnum mt-2 text-xs text-muted">
              {totalReactions.toLocaleString()} reactions · {publicComments.length} comments (
              {agentRepliesTotal} AI replies
              {pendingComments > 0 ? `, ${pendingComments} pending` : ""}) · {contacts.length} inbox
              notes
            </p>
          </div>

          <div className="paper-card p-5">
            <div className="flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold">
              <span>Ops &amp; Instant Indexing</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  watchdog.ok
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-red-500/15 text-red-400"
                }`}
              >
                {watchdog.ok ? "Nominal" : `${watchdog.alerts.length} Alert${watchdog.alerts.length === 1 ? "" : "s"}`}
              </span>
            </div>
            <div className="tnum mt-2 flex items-baseline gap-2.5">
              <span className="font-serif-display text-3xl font-semibold text-ink">
                {indexLedger.trackedUrls.toLocaleString()}
              </span>
              <span className="text-xs text-muted">
                URLs indexed ({indexLedger.totalSubmitted.toLocaleString()} total pushes)
              </span>
            </div>
            <p className="tnum mt-2 text-xs text-muted">
              Heartbeat {formatAgo(watchdog.heartbeat?.at ?? null, now)} · Sources{" "}
              {sourceHealth.ok} ok / {sourceHealth.failing} failing
            </p>
          </div>
        </section>

        {/* Section 1: Live First-Party Telemetry + Cloudflare 7-Day Verified Benchmark */}
        <section className="grid gap-6 lg:grid-cols-2">
          {/* Live First-Party Telemetry */}
          <div className="paper-card p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-3">
              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
                  Live First-Party Telemetry · STORE_KV
                </div>
                <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
                  Real-Time Rooms, Geo &amp; 60s Gate Funnel
                </h2>
              </div>
              <span className="tnum text-[11px] text-muted">
                {analytics.updatedAt ? `Updated ${formatAgo(analytics.updatedAt, now)}` : "Listening live"}
              </span>
            </div>

            {/* 60-Second Registration Gate Funnel */}
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-sm border border-rule bg-surface-2/60 p-3">
                <div className="text-[10px] uppercase tracking-wider text-muted">7d Views</div>
                <div className="tnum mt-1 font-serif-display text-xl font-semibold text-ink">
                  {analytics.last7d.views.toLocaleString()}
                </div>
              </div>
              <div className="rounded-sm border border-rule bg-surface-2/60 p-3">
                <div className="text-[10px] uppercase tracking-wider text-muted">60s Gate Locks</div>
                <div className="tnum mt-1 font-serif-display text-xl font-semibold text-ink">
                  {analytics.last7d.gateFunnel.required.toLocaleString()}
                </div>
              </div>
              <div className="rounded-sm border border-rule bg-surface-2/60 p-3">
                <div className="text-[10px] uppercase tracking-wider text-muted">Voluntary Opens</div>
                <div className="tnum mt-1 font-serif-display text-xl font-semibold text-ink">
                  {analytics.last7d.gateFunnel.voluntary.toLocaleString()}
                </div>
              </div>
              <div className="rounded-sm border border-rule bg-surface-2/60 p-3">
                <div className="text-[10px] uppercase tracking-wider text-muted">Gate Conv.</div>
                <div className="tnum mt-1 font-serif-display text-xl font-semibold text-gold">
                  {analytics.last7d.gateFunnel.converted} ({analytics.last7d.gateFunnel.conversionPct}%)
                </div>
              </div>
            </div>

            {/* 7-day bar mini-series */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-[11px] text-muted">
                <span>7-Day Human Pageviews (UTC)</span>
                <span className="tnum">
                  Desktop {analytics.last7d.deviceSplit.desktopPct}% · Mobile{" "}
                  {analytics.last7d.deviceSplit.mobilePct}%
                </span>
              </div>
              <div className="mt-2 grid grid-cols-7 gap-2">
                {analytics.dailySeries.map((day) => {
                  const pctHeight = Math.max(8, Math.round((day.views / maxDailySeriesViews) * 100));
                  return (
                    <div key={day.date} className="flex flex-col items-center gap-1">
                      <div className="flex h-16 w-full items-end rounded-sm bg-surface-2/70 p-1">
                        <div
                          className="w-full rounded-xs bg-gold/80 transition-all"
                          style={{ height: `${day.views > 0 ? pctHeight : 4}%` }}
                          title={`${day.date}: ${day.views} views, ${day.uniqueVisitors} unique, ${day.conversions} signups`}
                        />
                      </div>
                      <span className="tnum text-[10px] text-muted">{day.date.slice(5)}</span>
                      <span className="tnum text-[10px] font-medium text-ink-soft">{day.views}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live Room Leaderboard + Countries / Referrers */}
            {analytics.last7d.topRooms.length === 0 ? (
              <div className="mt-5 rounded-sm border border-dashed border-rule bg-surface-2/40 p-4 text-xs leading-5 text-muted">
                First-party telemetry is armed and listening (<code className="text-ink-soft">POST /api/telemetry</code>).
                Non-admin real browser visits populate this panel automatically within seconds (bots and
                your own signed-in admin sessions are intentionally excluded).
              </div>
            ) : (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
                    Top Rooms (7d Live)
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-xs">
                    {analytics.last7d.topRooms.slice(0, 8).map((row) => (
                      <li key={row.room} className="flex items-center justify-between gap-2">
                        <code className="truncate text-ink">{row.room}</code>
                        <span className="tnum shrink-0 text-ink-soft">
                          {row.views.toLocaleString()} ({row.pct}%)
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-4">
                  <div>
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
                      Top Countries (CF-IPCountry)
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {analytics.last7d.topCountries.length === 0 ? (
                        <span className="text-xs text-muted">Awaiting edge geo headers</span>
                      ) : (
                        analytics.last7d.topCountries.slice(0, 6).map((c) => (
                          <span
                            key={c.country}
                            className="tnum rounded-full border border-rule bg-surface-2 px-2.5 py-0.5 text-[11px] text-ink-soft"
                          >
                            {c.country} · {c.views} ({c.pct}%)
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                  <div>
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
                      Top Referrers (7d)
                    </h3>
                    <ul className="mt-2 space-y-1 text-xs">
                      {analytics.last7d.topReferrers.slice(0, 5).map((r) => (
                        <li key={r.host} className="flex items-center justify-between gap-2">
                          <span className="truncate text-ink-soft">{r.host}</span>
                          <span className="tnum shrink-0 text-muted">
                            {r.views} ({r.pct}%)
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Verified Cloudflare Edge 7-Day Traffic Benchmark */}
          <div className="paper-card p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-3">
              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
                  Cloudflare Edge Audit · {EDGE_TRAFFIC_BASELINE.capturedAt}
                </div>
                <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
                  Verified 7-Day Real Browser Demand
                </h2>
              </div>
              <span className="text-[11px] text-muted">Bots &amp; QA excluded</span>
            </div>

            <div className="mt-4 space-y-2.5">
              {EDGE_TRAFFIC_BASELINE.insightsRooms.slice(0, 8).map((row) => {
                const widthPct = Math.max(6, Math.round((row.views7d / maxEdgeInsightsViews) * 100));
                return (
                  <div key={row.path}>
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-mono font-medium text-ink">{row.path}</span>
                      <span className="tnum text-ink-soft">
                        <strong>{row.views7d.toLocaleString()}</strong> 7d
                        {row.views24h ? ` · ${row.views24h.toLocaleString()} 24h` : ""}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                      <div
                        className="h-full rounded-full bg-gold/80"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 border-t border-rule pt-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
                navigatorslab.com (7-Day Real Browsers)
              </h3>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {EDGE_TRAFFIC_BASELINE.mainSite7d.map((row) => {
                  const widthPct = Math.max(8, Math.round((row.views7d / maxEdgeMainViews) * 100));
                  return (
                    <div key={row.path} className="rounded-sm border border-rule bg-surface-2/40 px-3 py-2">
                      <div className="flex items-baseline justify-between gap-2 text-[11.5px]">
                        <span className="truncate font-mono text-ink-soft">{row.path.replace("navigatorslab.com", "")}</span>
                        <span className="tnum shrink-0 font-semibold text-ink">{row.views7d}</span>
                      </div>
                      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-surface">
                        <div className="h-full rounded-full bg-emerald-400/75" style={{ width: `${widthPct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-[11px] text-muted">
                Source: {EDGE_TRAFFIC_BASELINE.source}. Strategy: keep <code className="text-ink-soft">/trends</code> +{" "}
                <code className="text-ink-soft">/ideas</code> ad-supported behind the 60s email gate until{" "}
                <strong className="text-ink-soft">500–1,000</strong> leads, then layer an optional $25/mo Pro tier.
              </p>
            </div>
          </div>
        </section>

        {/* Section 2: Top Engaged Stories, Top Conviction Startup Ideas & Global Wire Shifts */}
        <section className="grid gap-6 lg:grid-cols-3">
          {/* Top Engaged Stories */}
          <div className="paper-card p-6">
            <div className="flex items-baseline justify-between gap-2 border-b border-rule pb-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
                  Editorial Pulse
                </div>
                <h2 className="mt-1 font-serif-display text-xl font-semibold text-ink">
                  Top Signals (Last 7d)
                </h2>
              </div>
              <Link href="/report" className="text-xs text-gold underline decoration-gold/40">
                Daily →
              </Link>
            </div>
            <ul className="mt-4 divide-y divide-rule">
              {topStories.map(({ story, reactCount, commCount, impact }) => (
                <li key={story.id} className="py-3 first:pt-0 last:pb-0">
                  <Link
                    href={`/story/${story.id}`}
                    className="block text-sm font-medium leading-snug text-ink transition hover:text-gold"
                  >
                    {story.title}
                  </Link>
                  <div className="tnum mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                    <span className="rounded-sm bg-surface-2 px-1.5 py-0.5 text-ink-soft">
                      {primaryCategory(story.categories)}
                    </span>
                    <span>Impact {impact}</span>
                    {reactCount > 0 ? <span>· {reactCount} reactions</span> : null}
                    {commCount > 0 ? <span>· {commCount} comments</span> : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Top Conviction Ideas */}
          <div className="paper-card p-6">
            <div className="flex items-baseline justify-between gap-2 border-b border-rule pb-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
                  Venture Pipeline
                </div>
                <h2 className="mt-1 font-serif-display text-xl font-semibold text-ink">
                  Top Conviction Ideas
                </h2>
              </div>
              <Link href="/ideas" className="text-xs text-gold underline decoration-gold/40">
                All {ideaArchiveStats.totalCount.toLocaleString()} →
              </Link>
            </div>
            <ul className="mt-4 divide-y divide-rule">
              {topIdeas.map((idea) => (
                <li key={idea.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/story/${idea.storyId}`}
                      className="text-sm font-medium leading-snug text-ink transition hover:text-gold"
                    >
                      {idea.title}
                    </Link>
                    <span className="tnum shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-400">
                      {ideaConvictionScore(idea)}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-muted">
                    {idea.audience || idea.problem}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          {/* Global Wire Top Shifts */}
          <div className="paper-card p-6">
            <div className="flex items-baseline justify-between gap-2 border-b border-rule pb-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
                  Global Wire (#1 Traffic Driver)
                </div>
                <h2 className="mt-1 font-serif-display text-xl font-semibold text-ink">
                  Top Live Trends
                </h2>
              </div>
              <Link href="/trends" className="text-xs text-gold underline decoration-gold/40">
                Board →
              </Link>
            </div>
            {globalTrends.length === 0 ? (
              <p className="mt-4 text-xs text-muted">Global trend board is warming up.</p>
            ) : (
              <ul className="mt-4 divide-y divide-rule">
                {globalTrends.map((t) => (
                  <li key={t.key} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/trends/${encodeURIComponent(t.key)}?geo=global`}
                        className="text-sm font-medium leading-snug text-ink transition hover:text-gold"
                      >
                        <span className="tnum mr-1.5 text-gold">#{t.rank}</span>
                        {t.title}
                      </Link>
                      <span className="shrink-0 rounded-sm bg-surface-2 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-ink-soft">
                        {t.momentum}
                      </span>
                    </div>
                    <div className="tnum mt-1 text-[11px] text-muted">
                      {t.category}
                      {t.daysOn ? ` · ${t.daysOn}d on board` : ""}
                      {t.storyIds.length > 0 ? ` · ${t.storyIds.length} linked stories` : ""}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Section 2B: Daily Executive Digest & Founder Distribution Pack */}
        <DailyDigestPanel digest={dailyDigest} />

        {/* Section 3: Audience Leads & Desk Preferences + Founder Launches & Contact Inbox */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="paper-card p-6">
            <div className="flex items-baseline justify-between gap-2 border-b border-rule pb-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
                  Audience Intelligence
                </div>
                <h2 className="mt-1 font-serif-display text-xl font-semibold text-ink">
                  Recent Leads &amp; Desk Interests
                </h2>
              </div>
              <Link href="/admin/subscribers" className="text-xs text-gold underline decoration-gold/40">
                Full Table ({subscribers.length}) →
              </Link>
            </div>

            {topDeskTags.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {topDeskTags.map(([tag, count]) => (
                  <span
                    key={tag}
                    className="tnum rounded-full border border-rule bg-surface-2 px-2.5 py-1 text-[11px] text-ink-soft"
                  >
                    {tag} <strong className="text-gold">{count}</strong>
                  </span>
                ))}
              </div>
            ) : null}

            {sortedSubs.length === 0 ? (
              <p className="mt-4 text-xs text-muted">
                No captured leads yet. Signups from the 60-second gate, footer, and{" "}
                <code className="text-ink-soft">navigatorslab.com</code> will stream here automatically.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-rule text-xs">
                {sortedSubs.slice(0, 5).map((s) => (
                  <li key={s.email} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-ink">
                        {s.name ?? "Reader"} · <span className="text-ink-soft">{s.email}</span>
                      </div>
                      <div className="truncate text-[11px] text-muted">
                        {s.location ?? s.detectedGeo ?? "Unknown location"} · {s.source}
                      </div>
                    </div>
                    <span className="tnum shrink-0 text-[11px] text-muted">
                      {formatAgo(s.addedAt, now)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="paper-card p-6">
            <div className="flex items-baseline justify-between gap-2 border-b border-rule pb-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
                  Founders &amp; Inbound
                </div>
                <h2 className="mt-1 font-serif-display text-xl font-semibold text-ink">
                  Latest Launches &amp; Contact Notes
                </h2>
              </div>
              <Link href="/launch" className="text-xs text-gold underline decoration-gold/40">
                Public /launch →
              </Link>
            </div>

            {launches.length === 0 ? (
              <p className="mt-4 text-xs text-muted">No product launches submitted yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-rule text-xs">
                {launches.slice(0, 4).map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <a
                        href={l.productUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-ink underline decoration-gold/40 hover:text-gold"
                      >
                        {l.productName} ↗
                      </a>
                      <div className="truncate text-[11px] text-muted">
                        {l.founderName} · <span className="font-mono text-gold">{l.founderEmail}</span>
                      </div>
                    </div>
                    <span className="tnum shrink-0 rounded-sm bg-surface-2 px-2 py-0.5 font-semibold text-ink">
                      ▲ {l.votes}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 border-t border-rule pt-3 text-xs text-muted">
              Contact inbox: <strong className="text-ink">{contacts.length}</strong> message
              {contacts.length === 1 ? "" : "s"}
              {contacts[0] ? (
                <span>
                  {" "}
                  · latest from <strong className="text-ink-soft">{contacts[0].name}</strong> (
                  {contacts[0].topic})
                </span>
              ) : null}{" "}
              ·{" "}
              <Link href="/admin/subscribers" className="text-gold underline decoration-gold/40">
                Open inbox →
              </Link>
            </div>
          </div>
        </section>

        {/* Section 3B: Source ROI & Venture Conviction Attribution (P4) */}
        <section className="paper-card p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-3">
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
                Source ROI &amp; Conviction Attribution (P4)
              </div>
              <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
                Which Feeds Drive High-Impact Signals &amp; Venture Ideas
              </h2>
            </div>
            <Link
              href="/admin#process-flow"
              className="text-xs text-gold underline decoration-gold/40"
            >
              Inspect all configured sources →
            </Link>
          </div>
          <div className="mt-4 overflow-x-auto rounded-md border border-rule bg-surface">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-rule bg-surface-2 text-[10.5px] uppercase tracking-[0.16em] text-muted">
                  <th className="px-4 py-2.5 font-medium">Source</th>
                  <th className="px-4 py-2.5 font-medium">Archived</th>
                  <th className="px-4 py-2.5 font-medium">Corroborated</th>
                  <th className="px-4 py-2.5 font-medium">Impact 80+</th>
                  <th className="px-4 py-2.5 font-medium">Ideas Sparked</th>
                  <th className="px-4 py-2.5 font-medium">Conviction 85+</th>
                  <th className="px-4 py-2.5 font-medium">Reactions</th>
                  <th className="px-4 py-2.5 font-medium">ROI Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {sourceRoi.map((row) => (
                  <tr key={row.id} className="hover:bg-surface-2/50">
                    <td className="px-4 py-2.5 font-medium text-ink">
                      <span
                        aria-hidden
                        className="mr-2 inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: row.accent }}
                      />
                      {row.label}
                    </td>
                    <td className="tnum px-4 py-2.5 text-ink-soft">{row.archivedStories}</td>
                    <td className="tnum px-4 py-2.5 text-muted">{row.corroborations}</td>
                    <td className="tnum px-4 py-2.5 font-semibold text-ink">{row.highImpactStories}</td>
                    <td className="tnum px-4 py-2.5 text-ink-soft">{row.ideasSparked}</td>
                    <td className="tnum px-4 py-2.5 font-semibold text-emerald-400">
                      {row.highConvictionIdeas}
                    </td>
                    <td className="tnum px-4 py-2.5 text-ink-soft">{row.readerReactions}</td>
                    <td className="tnum px-4 py-2.5 font-semibold text-gold">{row.roiScore}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 4: Watchdog Status & Cross-Property Manager Links */}
        <section className="paper-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
                Operations &amp; Fleet Links
              </div>
              <h2 className="mt-1 font-serif-display text-xl font-semibold text-ink">
                Pipeline Watchdog &amp; NavigatorsLab Properties
              </h2>
            </div>
            <span className="tnum text-xs text-muted">
              Last tick: {formatUtcStamp(watchdog.heartbeat?.at ?? null)}
              {watchdog.heartbeat?.durationMs
                ? ` (${(watchdog.heartbeat.durationMs / 1000).toFixed(1)}s)`
                : ""}
            </span>
          </div>

          {watchdog.alerts.length === 0 ? (
            <div className="mt-4 rounded-sm border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
              0 active watchdog alerts — scheduler cron, 8 World Macro-Region trend boards, and LLM providers
              are operating normally.
            </div>
          ) : (
            <ul className="mt-4 space-y-2">
              {watchdog.alerts.map((alert) => (
                <li
                  key={alert.code}
                  className="rounded-sm border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-200"
                >
                  <strong className="uppercase tracking-wider">[{alert.code}]</strong> {alert.message}
                  <div className="mt-1 font-mono text-[11px] text-red-300/80">{alert.observed}</div>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-5 flex flex-wrap gap-2 text-xs">
            <Link href="/admin" className="rounded-sm border border-rule bg-surface-2 px-3 py-1.5 text-ink-soft hover:border-gold hover:text-gold">
              AdSense &amp; IndexNow Controls (/admin)
            </Link>
            <Link href="/admin#process-flow" className="rounded-sm border border-gold/40 bg-gold/10 px-3 py-1.5 text-gold hover:bg-gold/20">
              Process Flow &amp; Source Audit
            </Link>
            <Link href="/admin/subscribers" className="rounded-sm border border-rule bg-surface-2 px-3 py-1.5 text-ink-soft hover:border-gold hover:text-gold">
              Subscribers &amp; Inbox
            </Link>
            <Link href="/admin/trends" className="rounded-sm border border-rule bg-surface-2 px-3 py-1.5 text-ink-soft hover:border-gold hover:text-gold">
              Trends Admin
            </Link>
            <Link href="/admin/perspectives" className="rounded-sm border border-rule bg-surface-2 px-3 py-1.5 text-ink-soft hover:border-gold hover:text-gold">
              Perspectives Moderation
            </Link>
            <Link href="/admin/story-images" className="rounded-sm border border-rule bg-surface-2 px-3 py-1.5 text-ink-soft hover:border-gold hover:text-gold">
              Story Image Curation
            </Link>
            <Link href="/command-center" className="rounded-sm border border-rule bg-surface-2 px-3 py-1.5 text-ink-soft hover:border-gold hover:text-gold">
              Command Center
            </Link>
            <a
              href="https://navigatorslab.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-sm border border-rule bg-surface-2 px-3 py-1.5 text-ink-soft hover:border-gold hover:text-gold"
            >
              navigatorslab.com ↗
            </a>
            <a
              href="https://navigatorslab.com/tools/"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-sm border border-rule bg-surface-2 px-3 py-1.5 text-ink-soft hover:border-gold hover:text-gold"
            >
              24 Local Tools ↗
            </a>
            <a
              href="https://navigatorslab.com/pdf-studio/"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-sm border border-rule bg-surface-2 px-3 py-1.5 text-ink-soft hover:border-gold hover:text-gold"
            >
              PDF Studio ↗
            </a>
          </div>
        </section>
      </div>
    </main>
  );
}
