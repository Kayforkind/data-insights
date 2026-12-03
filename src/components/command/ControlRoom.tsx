"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SOURCES, TOPICS } from "@/lib/types";
import type { DailyReport, SourceId, Topic } from "@/lib/types";
import type { AnalystBrief } from "@/lib/analyst";
import type { SourceHealthBoard } from "@/lib/sourceHealth";

/**
 * The Control Room (visual plan Phase 6).
 *
 * Status board in brass frames: source health as informative lamps
 * (lamp state = real data presence in today's report, never decorative),
 * dials for counts, and the room's big brass switch to re-poll the
 * pipeline. Every state change runs on the 200ms control clock.
 *
 * The board now arrives already populated. It used to mount empty and fetch
 * `/api/report` + `/api/analyst` on the client, and since the first request for
 * a cold report walks the whole ingest pipeline, the room sat on "Loading
 * today's evidence…" long enough that readers reported it as broken. The
 * server renders the first frame; the brass switch is for refreshing it later.
 */

function Lamp({ state, label }: { state: "green" | "amber" | "red" | "off"; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5" title={label}>
      <span className={`status-lamp status-lamp-${state}`} aria-hidden />
      <span className="text-[10px] uppercase tracking-[0.1em] text-muted">{label}</span>
    </span>
  );
}

export interface ArchiveSourceStat {
  weekCount: number;
  lastPublishedAt: number | null;
}

function relativeAge(publishedAt: number | null, refMs: number): string {
  if (!publishedAt || !refMs) return "no record";
  const diffMin = Math.max(0, Math.round((refMs - publishedAt) / 60_000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 48) return `${diffHours}h ago`;
  return `${Math.round(diffHours / 24)}d ago`;
}

export function ControlRoom({
  initialReport,
  initialAnalyst,
  sourceHealth,
  archiveSourceStats = {},
  archiveTopicWeekCounts = {},
  renderedAt,
  nav,
}: {
  initialReport: DailyReport | null;
  initialAnalyst: AnalystBrief | null;
  /**
   * The navigation, rendered by the server page that owns this room.
   *
   * A client component must not import a server component: the room used to
   * import `SiteNavServer` directly, which pulled the nav's room-resolution
   * (and, through it, Node-only modules) into the browser chunk and broke the
   * build. The page passes the finished node down instead.
   */
  nav: React.ReactNode;
  /**
   * Real fetch health, read on the server.
   *
   * The board used to infer "source health" from how many stories a source
   * happened to contribute today — which reads a quiet desk as a broken one
   * and says nothing about latency or last error. These are the actual
   * counters from the fetcher, and the plateau is stated: the store lives in
   * the instance, so a fresh instance shows no attempts rather than zeros
   * dressed up as a status.
   */
  sourceHealth: SourceHealthBoard;
  /** 7-day persisted archive counts & latest timestamps per source (KV-backed). */
  archiveSourceStats?: Record<string, ArchiveSourceStat>;
  /** 7-day persisted archive counts per topic (KV-backed). */
  archiveTopicWeekCounts?: Record<string, number>;
  /** Server render timestamp so relative ages hydrate deterministically. */
  renderedAt?: number;
}) {
  const [report, setReport] = useState<DailyReport | null>(initialReport);
  const health = sourceHealth;
  const [analyst, setAnalyst] = useState<AnalystBrief | null>(initialAnalyst);
  const [query, setQuery] = useState("");
  const [source, setSource] = useState<SourceId | "all">("all");
  const [topic, setTopic] = useState<Topic | "all">("all");
  const [polling, setPolling] = useState(false);
  const [lastPoll, setLastPoll] = useState<Date | null>(
    initialReport ? new Date(initialReport.generatedAt) : null,
  );

  async function poll() {
    setPolling(true);
    try {
      const [daily, ai] = await Promise.all([
        fetch("/api/report").then((r) => r.json()),
        fetch("/api/analyst").then((r) => r.json()),
      ]);
      setReport(daily);
      setAnalyst(ai);
      setLastPoll(new Date());
    } finally {
      // Spring-back on the control clock even if the fetch was instant.
      setTimeout(() => setPolling(false), 200);
    }
  }

  // No mount-time fetch: the server already sent the board. Only an explicit
  // re-poll (or a failed first render) reaches for the network.
  useEffect(() => {
    // Deferred by a tick so the effect itself does not set state synchronously
    // during commit; the server normally supplies the first frame anyway.
    if (!initialReport) void Promise.resolve().then(poll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const results = useMemo(() => {
    if (!report) return [];
    const q = query.toLowerCase().trim();
    return report.events.filter((event) => {
      const matchesSource = source === "all" || event.source === source;
      const matchesTopic = topic === "all" || event.topics.includes(topic);
      const haystack = `${event.title} ${event.summary} ${event.topics.join(" ")} ${event.impacts.join(" ")}`.toLowerCase();
      return matchesSource && matchesTopic && (!q || haystack.includes(q));
    });
  }, [report, query, source, topic]);

  // Status board: lamp state reflects today + persisted 7-day KV activity so
  // weekly/quiet feeds show amber/off rather than alarming red 0s.
  const sourceLamps = useMemo(() => {
    if (!report) return [];
    const order = { green: 0, amber: 1, off: 2 };
    return Object.values(SOURCES)
      .map((s) => {
        const count = report.events.filter((e) => e.source === s.id).length;
        const stat = archiveSourceStats[s.id];
        const weekCount = stat?.weekCount ?? count;
        const state: "green" | "amber" | "off" =
          count > 0 ? "green" : weekCount > 0 ? "amber" : "off";
        return {
          id: s.id,
          label: s.label,
          count,
          weekCount,
          lastPublishedAt: stat?.lastPublishedAt ?? null,
          state,
        };
      })
      .sort(
        (a, b) =>
          order[a.state] - order[b.state] ||
          b.count - a.count ||
          b.weekCount - a.weekCount,
      );
  }, [report, archiveSourceStats]);

  const archiveFreshness = useMemo(() => {
    return Object.values(SOURCES)
      .map((s) => {
        const stat = archiveSourceStats[s.id];
        return {
          id: s.id,
          label: s.label,
          accent: s.accent,
          weekCount: stat?.weekCount ?? 0,
          lastPublishedAt: stat?.lastPublishedAt ?? null,
        };
      })
      .filter((r) => r.weekCount > 0 || r.lastPublishedAt !== null)
      .sort((a, b) => (b.lastPublishedAt ?? 0) - (a.lastPublishedAt ?? 0));
  }, [archiveSourceStats]);

  const refTime = renderedAt ?? initialReport?.generatedAt ?? 0;

  const topicLamps = useMemo(() => {
    if (!report) return [];
    return TOPICS.map((t) => {
      const count = report.events.filter((e) => e.topics.includes(t)).length;
      const weekCount = archiveTopicWeekCounts[t] ?? count;
      const state: "green" | "amber" | "off" =
        count > 0 ? "green" : weekCount > 0 ? "amber" : "off";
      return { topic: t, count, weekCount, state };
    });
  }, [report, archiveTopicWeekCounts]);

  return (
    <main className="min-h-full bg-background">
      {nav}
      <header className="hero-grid text-white">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
          <div className="text-[11px] uppercase tracking-[0.26em] text-gold-soft">The Control Room</div>
          <h1 className="mt-3 font-serif-display text-4xl font-semibold tracking-tight sm:text-5xl">
            Command center
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70">
            The status board. Lamps report what that source contributed today, and the fetch
            health band underneath reports what the fetcher actually saw — latency, failures,
            last error. The brass switch re-polls the desks.
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        {/* ---- Status board ---- */}
        <section className="paper-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="museum-label">Status board · source & topic health</h2>
            <div className="flex items-center gap-3">
              {lastPoll && (
                <span suppressHydrationWarning className="text-[10px] uppercase tracking-[0.12em] text-muted tnum">
                  {lastPoll.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              )}
              <button
                type="button"
                onClick={poll}
                disabled={polling}
                aria-label="Re-poll the pipeline"
                className={`brass-switch-btn ${polling ? "brass-switch-btn-busy" : ""}`}
              >
                {polling ? "POLLING…" : "RE-POLL"}
              </button>
            </div>
          </div>

          {!report ? (
            <div className="mt-5 space-y-2">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-6 animate-pulse bg-surface-2" />
              ))}
              <p className="mt-2 text-[11px] text-muted">Reading the board…</p>
            </div>
          ) : (
            <>
              <div className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                {sourceLamps.map((lamp) => (
                  <div key={lamp.id} className="flex items-center justify-between gap-2 border-b border-rule/60 py-1.5">
                    <Lamp state={lamp.state} label={lamp.label} />
                    <span className="tnum text-xs text-ink-soft">
                      {lamp.count > 0 ? (
                        <>
                          {lamp.count}
                          <span className="ml-1.5 text-[10px] text-muted">· {lamp.weekCount}/7d</span>
                        </>
                      ) : lamp.weekCount > 0 ? (
                        <span className="text-[11px] text-muted">{lamp.weekCount}/7d</span>
                      ) : (
                        <span className="text-[10px] text-muted/70">quiet</span>
                      )}
                    </span>
                  </div>
                ))}
              </div>
              {/* ---- Real fetch health + persisted KV freshness ---- */}
              <div className="mt-5 border-t border-rule pt-4">
                {health.summary.attempts > 0 ? (
                  <>
                    <div className="museum-label mb-2">
                      Fetch health · {health.summary.ok} responding · {health.summary.failing} failing ·{" "}
                      {health.summary.untried} not yet tried
                    </div>
                    <ul className="mt-2 space-y-1">
                      {health.records
                        .filter((r) => r.attempts > 0)
                        .sort((a, b) => b.consecutiveFailures - a.consecutiveFailures)
                        .map((r) => (
                          <li
                            key={r.id}
                            className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-rule/50 py-1 text-[11.5px] text-ink-soft"
                          >
                            <span className="min-w-[130px] font-medium">{r.label}</span>
                            <span className="tnum text-muted">
                              {r.attempts} tries · {r.failures} failed
                            </span>
                            {r.avgLatencyMs != null ? (
                              <span className="tnum text-muted">~{r.avgLatencyMs}ms</span>
                            ) : null}
                            {r.lastSuccessAgeMs != null ? (
                              <span className="tnum text-muted">
                                last ok {Math.round(r.lastSuccessAgeMs / 60000)}m ago
                              </span>
                            ) : null}
                            {r.consecutiveFailures >= 2 ? (
                              <span className="text-ink">
                                {r.consecutiveFailures} in a row{r.lastError ? ` — ${r.lastError}` : ""}
                              </span>
                            ) : null}
                          </li>
                        ))}
                    </ul>
                  </>
                ) : archiveFreshness.length > 0 ? (
                  <>
                    <div className="museum-label mb-2">
                      Persisted archive freshness · {archiveFreshness.filter((r) => r.weekCount > 0).length} sources active in 7d
                    </div>
                    <div className="mt-2 grid gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
                      {archiveFreshness.slice(0, 12).map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between gap-2 border-b border-rule/50 py-1 text-[11.5px]"
                        >
                          <span className="truncate font-medium text-ink-soft">{r.label}</span>
                          <span className="shrink-0 tnum text-[11px] text-muted">
                            {r.weekCount}/7d · {relativeAge(r.lastPublishedAt, refTime)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <p className="mt-2.5 text-[11px] text-muted">
                      Worker-local fetch latency counters reset when an edge isolate recycles; freshness above is read directly from the persisted KV archive.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="museum-label mb-2">
                      Fetch health · {health.summary.ok} responding · {health.summary.failing} failing ·{" "}
                      {health.summary.untried} not yet tried
                    </div>
                    <p className="text-[12px] leading-5 text-muted">
                      No fetch attempts recorded on this instance yet. Hit RE-POLL above to run a live sweep.
                    </p>
                  </>
                )}
              </div>

              <div className="mt-5 border-t border-rule pt-4">
                <div className="museum-label mb-2">Topic coverage (today · 7d)</div>
                <div className="flex flex-wrap gap-2">
                  {topicLamps.map((tl) => (
                    <span
                      key={tl.topic}
                      className="inline-flex items-center gap-1.5 rounded-sm border border-rule px-2 py-1"
                      title={`${tl.topic}: ${tl.count} today, ${tl.weekCount} in 7 days`}
                    >
                      <span className={`status-lamp status-lamp-${tl.state}`} aria-hidden />
                      <span className="text-[11px] text-ink-soft">{tl.topic}</span>
                      <span className="tnum text-[10px] text-muted">
                        {tl.count > 0 ? tl.count : tl.weekCount > 0 ? `${tl.weekCount}/7d` : "0"}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            </>
          )}
        </section>

        {/* ---- Evidence desk ---- */}
        <div className="mb-8 mt-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.24em] text-gold">01 / Evidence desk</div>
            <h2 className="mt-2 font-serif-display text-3xl font-semibold text-ink">Search the live signal surface</h2>
          </div>
          <Link href="/report" className="text-sm font-medium text-indigo underline decoration-gold underline-offset-4">
            Read full daily report →
          </Link>
        </div>
        <div className="grid gap-8 lg:grid-cols-[1fr_330px]">
          <section>
            <div className="paper-card p-4">
              <div className="flex flex-col gap-3 md:flex-row">
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search signals, tools, companies, topics..." className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-ink outline-none placeholder:text-muted" />
                <select value={source} onChange={(e) => setSource(e.target.value as SourceId | "all")} className="w-full max-w-full border border-rule bg-background px-3 py-2 text-sm text-ink outline-none md:w-auto"><option value="all">All sources</option>{Object.values(SOURCES).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
                <select value={topic} onChange={(e) => setTopic(e.target.value as Topic | "all")} className="w-full max-w-full border border-rule bg-background px-3 py-2 text-sm text-ink outline-none md:w-auto"><option value="all">All topics</option>{TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}</select>
              </div>
            </div>
            <div className="mt-6 space-y-3">
              {results.map((event) => (
                <article key={event.id} className="paper-card paper-card-hover p-5">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[10px] uppercase tracking-[0.16em]" style={{ color: SOURCES[event.source].accent }}>{SOURCES[event.source].label}</span>
                    <span suppressHydrationWarning className="text-xs text-muted">{new Date(event.publishedAt).toLocaleDateString()}</span>
                  </div>
                  <h2 className="mt-2 font-serif-display text-xl font-semibold text-ink">{event.title}</h2>
                  <p className="mt-2 text-sm leading-6 text-ink-soft">{event.summary}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">{event.topics.map((t) => <span key={t} className="rounded-full bg-surface-2 px-2 py-1 text-[10px] text-ink-soft">{t}</span>)}</div>
                  <div className="mt-4 flex flex-wrap items-center gap-4">
                    <Link href={`/story/${event.id}`} className="inline-flex text-xs font-medium text-indigo underline decoration-gold underline-offset-4">Story details →</Link>
                    <a href={event.url} target="_blank" rel="noreferrer" className="inline-flex text-xs font-medium text-muted underline decoration-gold underline-offset-4">Open source ↗</a>
                  </div>
                </article>
              ))}
              {report && results.length === 0 && <div className="paper-card p-12 text-center"><div className="font-serif-display text-2xl text-ink">No signals found.</div><p className="mt-2 text-sm text-muted">Try a broader search or reset one of the filters.</p></div>}
              {!report && <div className="paper-card p-12 text-center text-sm text-muted">Loading today&apos;s evidence…</div>}
            </div>
          </section>
          <aside className="space-y-5">
            <div className="paper-card p-5">
              <div className="text-[10px] uppercase tracking-[0.2em] text-gold">Analyst recommendation</div>
              {analyst ? (
                <>
                  <h2 className="mt-3 font-serif-display text-2xl font-semibold text-ink">{analyst.headline}</h2>
                  <p className="mt-3 text-sm leading-6 text-ink-soft">{analyst.summary}</p>
                  <div className="mt-5 border-t border-rule pt-4">
                    <div className="text-[10px] uppercase tracking-[0.16em] text-muted">Posture</div>
                    <div className="mt-1 font-serif-display text-xl capitalize text-indigo">{analyst.posture}</div>
                  </div>
                </>
              ) : (
                <div className="mt-4 h-28 animate-pulse bg-surface-2" />
              )}
            </div>
            <div className="paper-card p-5">
              <div className="text-[10px] uppercase tracking-[0.2em] text-muted">Decision checks</div>
              <ol className="mt-4 space-y-3">
                {(analyst?.decisionChecks ?? []).map((check, i) => (
                  <li key={check} className="flex gap-3 text-sm leading-5 text-ink-soft"><span className="text-gold tnum">0{i + 1}</span>{check}</li>
                ))}
              </ol>
            </div>
            <Link href="/weekly" className="block ink-gradient p-5 text-white transition hover:-translate-y-0.5">
              <div className="text-[10px] uppercase tracking-[0.2em] text-gold-soft">Next layer</div>
              <div className="mt-2 font-serif-display text-xl">Open weekly intelligence →</div>
            </Link>
          </aside>
        </div>
      </div>
    </main>
  );
}
