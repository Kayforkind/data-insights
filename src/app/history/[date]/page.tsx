import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { JsonLd } from "@/components/JsonLd";
import { readDailyReport } from "@/lib/storage";
import { absUrl } from "@/lib/siteUrl";
import { SOURCES } from "@/lib/types";

export const dynamic = "force-dynamic";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function formatEditionDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return date;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ date: string }>;
}): Promise<Metadata> {
  const { date } = await params;
  if (!DATE_RE.test(date)) {
    return { title: "Archive edition not found — Navigators Insights" };
  }
  return {
    title: `Daily Brief · ${date} — Navigators Insights`,
    description: `Archived daily intelligence brief for ${formatEditionDate(date)}.`,
    alternates: { canonical: `/history/${date}` },
  };
}

export default async function HistoryDatePage({
  params,
}: {
  params: Promise<{ date: string }>;
}) {
  const { date } = await params;
  if (!DATE_RE.test(date)) notFound();

  const report = await readDailyReport(date);
  if (!report) notFound();

  const sortedEvents = report.events
    .slice()
    .sort(
      (a, b) =>
        (b.enrichment?.impactScore ?? b.score ?? 0) -
          (a.enrichment?.impactScore ?? a.score ?? 0) ||
        b.publishedAt - a.publishedAt,
    );

  const activeTopics = report.byTopic
    .filter((t) => t.events.length > 0)
    .sort((a, b) => b.events.length - a.events.length);

  const briefUrl = absUrl(`/history/${date}`);
  const briefLd = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: `Daily Tech & Founder Intelligence Brief — ${formatEditionDate(date)}`,
      description: report.executiveSummary,
      datePublished: `${date}T12:00:00Z`,
      url: briefUrl,
      publisher: { "@type": "Organization", name: "Navigators Insights", url: absUrl("/") },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
        { "@type": "ListItem", position: 2, name: "Archive", item: absUrl("/history") },
        { "@type": "ListItem", position: 3, name: date, item: briefUrl },
      ],
    },
  ];

  return (
    <main className="min-h-screen bg-background">
      <JsonLd data={briefLd} />
      <SiteNav />
      <header className="hero-grid border-b border-white/10 text-white">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.26em] text-gold-soft">
              <span className="h-px w-8 bg-gold" />
              Archive edition · {date}
            </div>
            <div className="flex items-center gap-3 text-xs">
              <Link href="/history" className="text-white/75 underline decoration-gold/60 underline-offset-4 hover:text-white">
                ← All editions
              </Link>
              <a
                href={`/api/history/${date}`}
                className="rounded-sm border border-white/20 bg-white/[0.06] px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-gold-soft transition hover:border-gold hover:text-white"
              >
                Raw JSON ↗
              </a>
            </div>
          </div>

          <h1 className="mt-5 font-serif-display text-3xl font-medium tracking-tight sm:text-5xl">
            {formatEditionDate(date)}
          </h1>
          <p className="mt-4 max-w-3xl text-[15px] leading-7 text-white/75">
            {report.executiveSummary}
          </p>

          <div className="mt-7 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Signals" value={report.totalEvents} />
            <Stat label="Sources" value={report.sourcesUsed.length} />
            <Stat label="Topics" value={activeTopics.length} />
            <Stat label="Themes" value={report.topThemes.length} />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
          {/* Primary signal ledger */}
          <section>
            <div className="mb-5 flex items-baseline justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-[0.24em] text-gold">01 / Signals captured</div>
                <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink sm:text-3xl">
                  Recorded stories ({sortedEvents.length})
                </h2>
              </div>
            </div>

            {sortedEvents.length > 0 ? (
              <div className="space-y-3">
                {sortedEvents.map((event) => {
                  const src = SOURCES[event.source];
                  return (
                    <article key={event.id} className="paper-card paper-card-hover p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span
                          className="font-semibold uppercase tracking-[0.14em]"
                          style={{ color: src?.accent ?? "var(--gold)" }}
                        >
                          {src?.label ?? event.source}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {event.topics.slice(0, 3).map((t) => (
                            <span key={t} className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] text-ink-soft">
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                      <h3 className="mt-2 font-serif-display text-xl font-semibold leading-snug text-ink">
                        <Link href={`/story/${event.id}`} className="hover:text-indigo">
                          {event.title}
                        </Link>
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-ink-soft">
                        {event.enrichment?.summary ?? event.summary}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                        <Link href={`/story/${event.id}`} className="font-medium text-indigo underline decoration-gold underline-offset-4">
                          Open assessment →
                        </Link>
                        <a
                          href={event.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-muted underline decoration-rule underline-offset-4 hover:text-ink"
                        >
                          Original source ↗
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="paper-card p-8 text-center text-sm text-muted">
                No individual story cards were stored in this archived snapshot.
              </div>
            )}
          </section>

          {/* Sidebar: Themes, Key Questions, Topic Mix */}
          <aside className="space-y-5">
            {report.topThemes.length > 0 ? (
              <div className="paper-card p-5">
                <div className="text-[10px] uppercase tracking-[0.2em] text-gold">Recurring themes</div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {report.topThemes.slice(0, 10).map((t) => (
                    <span
                      key={t.theme}
                      className="inline-flex items-center gap-1.5 rounded-sm border border-rule bg-surface px-2.5 py-1 text-xs text-ink"
                    >
                      <span>{t.theme}</span>
                      <span className="text-[10px] text-muted tnum">{t.count}</span>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {report.keyQuestions.length > 0 ? (
              <div className="paper-card p-5">
                <div className="text-[10px] uppercase tracking-[0.2em] text-gold">Key questions that day</div>
                <ol className="mt-3 space-y-2.5">
                  {report.keyQuestions.map((q, i) => (
                    <li key={q} className="flex gap-2.5 text-sm leading-5 text-ink-soft">
                      <span className="shrink-0 whitespace-nowrap font-serif-display text-gold tnum">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span>{q}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}

            {activeTopics.length > 0 ? (
              <div className="paper-card p-5">
                <div className="text-[10px] uppercase tracking-[0.2em] text-muted">Topic breakdown</div>
                <ul className="mt-3 space-y-1.5 text-xs">
                  {activeTopics.slice(0, 8).map((t) => (
                    <li key={t.topic} className="flex items-center justify-between border-b border-rule/50 py-1">
                      <span className="text-ink-soft">{t.topic}</span>
                      <span className="font-medium text-ink tnum">{t.events.length}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </aside>
        </div>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="border border-white/15 bg-white/[0.04] p-3">
      <div className="text-[10px] uppercase tracking-[0.15em] text-white/45">{label}</div>
      <div className="mt-1 font-serif-display text-2xl text-white tnum">{value}</div>
    </div>
  );
}
