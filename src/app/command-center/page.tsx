"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SiteNav } from "@/components/SiteNav";
import { SOURCES, TOPICS } from "@/lib/types";
import type { DailyReport, SourceId, Topic } from "@/lib/types";
import type { AnalystBrief } from "@/lib/analyst";

/**
 * The Control Room (visual plan Phase 6).
 *
 * Status board in brass frames: source health as informative lamps
 * (lamp state = real data presence in today's report, never decorative),
 * dials for counts, and the room's big brass switch to re-poll the
 * pipeline. Every state change runs on the 200ms control clock.
 */

function Lamp({ state, label }: { state: "green" | "amber" | "red" | "off"; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5" title={label}>
      <span className={`status-lamp status-lamp-${state}`} aria-hidden />
      <span className="text-[10px] uppercase tracking-[0.1em] text-muted">{label}</span>
    </span>
  );
}

export default function CommandCenterPage() {
  const [report, setReport] = useState<DailyReport | null>(null);
  const [analyst, setAnalyst] = useState<AnalystBrief | null>(null);
  const [query, setQuery] = useState("");
  const [source, setSource] = useState<SourceId | "all">("all");
  const [topic, setTopic] = useState<Topic | "all">("all");
  const [polling, setPolling] = useState(false);
  const [lastPoll, setLastPoll] = useState<Date | null>(null);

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

  useEffect(() => {
    poll();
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

  // Status board: lamp state = real data presence per source in today's report.
  const sourceLamps = useMemo(() => {
    if (!report) return [];
    return Object.values(SOURCES).map((s) => {
      const count = report.events.filter((e) => e.source === s.id).length;
      const state: "green" | "amber" | "red" = count > 2 ? "green" : count > 0 ? "amber" : "red";
      return { id: s.id, label: s.label, count, state };
    });
  }, [report]);

  const topicLamps = useMemo(() => {
    if (!report) return [];
    return TOPICS.map((t) => {
      const count = report.events.filter((e) => e.topics.includes(t)).length;
      const state: "green" | "amber" | "red" = count > 2 ? "green" : count > 0 ? "amber" : "red";
      return { topic: t, count, state };
    });
  }, [report]);

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <header className="hero-grid text-white">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
          <div className="text-[11px] uppercase tracking-[0.26em] text-gold-soft">The Control Room</div>
          <h1 className="mt-3 font-serif-display text-4xl font-semibold tracking-tight sm:text-5xl">
            Command center
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70">
            The status board. Every lamp reflects real pipeline state — source health, topic
            coverage, evidence volume. The brass switch re-polls the desks.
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
                <span className="text-[10px] uppercase tracking-[0.12em] text-muted tnum">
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
                    <span className="tnum text-xs text-ink-soft">{lamp.count}</span>
                  </div>
                ))}
              </div>
              <div className="mt-5 border-t border-rule pt-4">
                <div className="museum-label mb-2">Topic coverage</div>
                <div className="flex flex-wrap gap-2">
                  {topicLamps.map((tl) => (
                    <span
                      key={tl.topic}
                      className="inline-flex items-center gap-1.5 rounded-sm border border-rule px-2 py-1"
                      title={`${tl.topic}: ${tl.count} signals today`}
                    >
                      <span className={`status-lamp status-lamp-${tl.state}`} aria-hidden />
                      <span className="text-[11px] text-ink-soft">{tl.topic}</span>
                      <span className="tnum text-[10px] text-muted">{tl.count}</span>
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
                    <span className="text-xs text-muted">{new Date(event.publishedAt).toLocaleDateString()}</span>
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
