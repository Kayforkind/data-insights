import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { buildBreadcrumbLd, buildPageMetadata } from "@/lib/seoMeta";
import { listDailyReports } from "@/lib/storage";
import { archiveStats } from "@/lib/storyArchive";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "Daily Intelligence Archive & Past Briefs — Navigators Insights",
  description:
    "Browse every dated daily intelligence brief, archived story dossier, and cross-domain signal published on Navigators Insights with permanent URLs.",
  path: "/history",
});

function formatMonthHeading(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  if (!y || !m) return ym;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatDayLabel(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return date;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export default async function HistoryPage() {
  const [reports, stats] = await Promise.all([listDailyReports(), archiveStats()]);
  const grouped: { ym: string; label: string; dates: string[] }[] = [];
  const byMonth = new Map<string, string[]>();
  for (const file of reports) {
    const date = file.replace("daily-", "").replace(".json", "");
    const ym = date.slice(0, 7);
    const list = byMonth.get(ym) ?? [];
    list.push(date);
    byMonth.set(ym, list);
  }
  for (const [ym, dates] of byMonth) {
    grouped.push({ ym, label: formatMonthHeading(ym), dates });
  }

  return (
    <main className="min-h-screen bg-background">
      <JsonLd
        data={buildBreadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Signal Archive", path: "/history" },
        ])}
      />
      <SiteNav />
      <header className="hero-grid border-b border-white/10 text-white">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
          <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.28em] text-gold-soft"><span className="h-px w-9 bg-gold" />Archive / intelligence history</div>
          <div className="mt-6 max-w-3xl">
            <h1 className="font-serif-display text-5xl font-medium tracking-tight md:text-6xl">The signal archive.</h1>
            <p className="mt-5 max-w-2xl text-[15px] leading-7 text-white/65">A persistent record of generated daily reports — the longitudinal view of what changed, which themes accumulated, and when the evidence shifted.</p>
          </div>
          <div className="mt-8 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
            <ArchiveStat label="Reports saved" value={reports.length} />
            <ArchiveStat label="Total stories" value={stats.totalCount.toLocaleString("en-US")} />
            <ArchiveStat label="Vault shards" value={stats.vaultShardCount} />
            <ArchiveStat label="Cadence" value="Daily + 0 Roll-Off" />
          </div>
        </div>
      </header>
      <section>
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-[11px] uppercase tracking-[0.24em] text-gold">01 / Historical record</div>
              <h2 className="mt-2 font-serif-display text-3xl font-semibold text-ink">Daily intelligence</h2>
            </div>
            <Link href="/weekly" className="text-sm font-medium text-indigo underline decoration-gold underline-offset-4">Open weekly synthesis →</Link>
          </div>
          {grouped.length ? (
            <div className="space-y-10">
              {grouped.map((group) => (
                <div key={group.ym}>
                  <div className="mb-3 flex items-baseline justify-between border-b border-rule pb-2">
                    <h3 className="font-serif-display text-xl font-semibold text-ink">{group.label}</h3>
                    <span className="text-[11px] uppercase tracking-[0.14em] text-muted tnum">
                      {group.dates.length} {group.dates.length === 1 ? "edition" : "editions"}
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {group.dates.map((date) => (
                      <div key={date} className="paper-card paper-card-hover flex items-center justify-between gap-3 p-4">
                        <Link href={`/history/${date}`} className="group min-w-0 flex-1">
                          <div className="font-serif-display text-lg font-medium text-ink transition group-hover:text-indigo">
                            {formatDayLabel(date)}
                          </div>
                          <div className="mt-0.5 text-[11px] uppercase tracking-[0.12em] text-muted tnum">
                            {date} · <span className="text-indigo group-hover:underline">Read brief →</span>
                          </div>
                        </Link>
                        <a
                          href={`/api/history/${date}`}
                          className="shrink-0 rounded-sm border border-rule bg-surface px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-muted transition hover:border-gold hover:text-ink"
                          title={`Raw JSON for ${date}`}
                        >
                          JSON ↗
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="paper-card p-12 text-center">
              <div className="font-serif-display text-2xl text-ink">The archive is ready for its first entry.</div>
              <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">Opening the dashboard or daily report creates today&apos;s archive automatically.</p>
              <Link href="/report" className="mt-6 inline-flex bg-navy px-4 py-2.5 text-sm font-medium text-white">Generate today&apos;s report →</Link>
            </div>
          )}
          <div className="mt-14 border-t border-rule pt-12">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-[11px] uppercase tracking-[0.24em] text-gold">02 / Permanent Story Vault</div>
                <h2 className="mt-2 font-serif-display text-3xl font-semibold text-ink">
                  Zero-roll-off story archive
                </h2>
                <p className="mt-1.5 max-w-2xl text-sm text-muted">
                  The newest {stats.hotCount.toLocaleString("en-US")} stories stay in the fast live index while older stories spill automatically into permanent 1,500-story cold shards ({stats.vaultCount.toLocaleString("en-US")} vaulted · {stats.totalCount.toLocaleString("en-US")} total preserved).
                </p>
              </div>
              <Link href="/search" className="text-sm font-medium text-indigo underline decoration-gold underline-offset-4">
                Search all {stats.totalCount.toLocaleString("en-US")} stories →
              </Link>
            </div>

            {stats.shards.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {stats.shards.map((shard) => (
                  <Link
                    key={shard.shard}
                    href={`/history/vault/${shard.shard}`}
                    className="paper-card paper-card-hover block p-4"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-serif-display text-lg font-medium text-ink">
                        {formatMonthHeading(shard.month)} · #{shard.shard.slice(-2)}
                      </span>
                      <span className="text-[11px] uppercase tracking-[0.12em] text-muted tnum">
                        {shard.count.toLocaleString("en-US")} stories
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-muted tnum">
                      {new Date(shard.oldestAt).toISOString().slice(0, 10)} →{" "}
                      {new Date(shard.newestAt).toISOString().slice(0, 10)}
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="paper-card p-6 text-sm text-muted">
                All {stats.totalCount.toLocaleString("en-US")} stories currently fit inside the 2,000-story hot window. As soon as ingest crosses 2,000, older stories will auto-spill into monthly vault shards here with zero deletion.
              </div>
            )}
          </div>

          <Link href="/" className="mt-10 inline-flex text-sm text-indigo underline decoration-gold underline-offset-4">← Back to overview</Link>
        </div>
      </section>
    </main>
  );
}

function ArchiveStat({ label, value }: { label: string; value: string | number }) { return <div className="border border-white/15 bg-white/[0.04] p-3"><div className="text-[10px] uppercase tracking-[0.15em] text-white/45">{label}</div><div className="mt-1 font-serif-display text-2xl text-white tnum">{value}</div></div>; }
