import Link from "next/link";
import {
  PIPELINE_STAGES,
  SOURCE_IMPROVEMENT_PLAN,
  TREND_WIRE_COLLECTORS,
  type SourceAuditStatus,
  type SourceAuditSummary,
} from "@/lib/adminProcessAudit";

const STATUS_BADGE: Record<SourceAuditStatus, { label: string; cls: string }> = {
  healthy: { label: "Healthy", cls: "bg-emerald-500/15 text-emerald-400" },
  degraded: { label: "Throttled", cls: "bg-amber-500/15 text-amber-300" },
  failing: { label: "Failing on Edge", cls: "bg-red-500/15 text-red-400" },
  untried: { label: "Warming up", cls: "bg-white/10 text-muted" },
};

const PRIORITY_BADGE: Record<string, string> = {
  P0: "bg-red-500/15 text-red-300 border-red-500/35",
  P1: "bg-gold/15 text-gold border-gold/40",
  P2: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
  P3: "bg-sky-500/15 text-sky-300 border-sky-500/35",
  P4: "bg-white/10 text-ink-soft border-rule",
};

/**
 * End-to-End Editorial Architecture, Source Health Registry, Idea Engine Flow,
 * and Prioritized Improvement Roadmap rendered inside `/admin#process-flow`.
 */
export function AdminProcessFlow({ audit }: { audit: SourceAuditSummary }) {
  return (
    <section
      id="process-flow"
      data-testid="admin-process-flow"
      className="mt-10 space-y-8 scroll-mt-24"
    >
      {/* Header Banner */}
      <div className="paper-card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule pb-5">
          <div className="max-w-3xl">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.24em] text-gold">
              Architecture &amp; Editorial Method · End-to-End Flow
            </div>
            <h2 className="mt-1.5 font-serif-display text-2xl font-semibold text-ink sm:text-3xl">
              How Stories, Insights &amp; Startup Ideas Are Produced
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Complete six-stage operating blueprint from{" "}
              <strong className="text-ink-soft">{audit.totalConfigured} Story Archive sources</strong>{" "}
              and <strong className="text-ink-soft">{TREND_WIRE_COLLECTORS.length} TrendPulse Wire collectors</strong>{" "}
              through rights-safe AI assessment, problem-first Venture Idea synthesis, instant
              indexing, and audience monetization.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <Link
              href="/methodology"
              className="rounded-sm border border-rule px-3 py-1.5 text-ink-soft transition hover:border-gold hover:text-gold"
            >
              Public /methodology ↗
            </Link>
            <Link
              href="/sources"
              className="rounded-sm border border-rule px-3 py-1.5 text-ink-soft transition hover:border-gold hover:text-gold"
            >
              Public /sources ↗
            </Link>
            <Link
              href="/admin/manager"
              className="rounded-sm border border-gold/45 bg-gold/10 px-3 py-1.5 font-medium text-gold transition hover:bg-gold/20"
            >
              Manager KPIs →
            </Link>
          </div>
        </div>

        {/* Visual Flow Ribbon (01 → 02 → 03 → 04 → 05 → 06) */}
        <div className="mt-5 flex flex-wrap items-center gap-2 text-[11px]">
          {PIPELINE_STAGES.map((stage, idx) => (
            <div key={stage.step} className="inline-flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-sm border border-gold/35 bg-surface-2 px-2.5 py-1 font-medium text-ink">
                <span className="tnum font-mono text-gold">{stage.step}</span>
                <span>{stage.title.split(" & ")[0].split(",")[0]}</span>
              </span>
              {idx < PIPELINE_STAGES.length - 1 ? (
                <span aria-hidden className="text-gold/70">
                  →
                </span>
              ) : null}
            </div>
          ))}
        </div>

        {/* 6-Stage Detailed Process Cards */}
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          {PIPELINE_STAGES.map((stage) => (
            <article
              key={stage.step}
              className="flex flex-col rounded-md border border-rule bg-surface-2/40 p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="tnum inline-flex h-7 w-7 items-center justify-center rounded-sm border border-gold/55 bg-gold/10 font-mono text-xs font-semibold text-gold">
                    {stage.step}
                  </span>
                  <h3 className="font-serif-display text-lg font-semibold text-ink">
                    {stage.title}
                  </h3>
                </div>
                <span className="rounded-full border border-rule bg-surface px-2.5 py-0.5 text-[10.5px] text-muted">
                  {stage.cadence}
                </span>
              </div>

              <p className="mt-3 text-[13px] leading-6 text-ink-soft">{stage.summary}</p>

              <ul className="mt-3 space-y-1.5 text-xs leading-5 text-muted">
                {stage.rulesAndGates.map((rule) => (
                  <li key={rule} className="flex gap-2">
                    <span className="mt-0.5 shrink-0 text-gold">◆</span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule/80 pt-3 text-[11px]">
                <div className="flex flex-wrap gap-1">
                  {stage.modules.map((mod) => (
                    <code
                      key={mod}
                      className="rounded-xs bg-surface px-1.5 py-0.5 font-mono text-[10.5px] text-ink-soft"
                    >
                      {mod}
                    </code>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5 text-[10.5px] text-gold">
                  {stage.outputs.map((out) => (
                    <span key={out}>↳ {out}</span>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* Live 20-Source Empirical Health Audit + 8 TrendPulse Collectors */}
      <div className="paper-card p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.24em] text-gold">
              Live Source Registry · STORE_KV Telemetry
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
              {audit.totalConfigured} Story Archive Sources + {TREND_WIRE_COLLECTORS.length} Wire
              Collectors
            </h2>
            <p className="mt-1 text-xs text-muted">
              Measured directly from the last{" "}
              <strong className="text-ink-soft">{audit.runsAnalyzed}</strong> retained ingestion runs
              {audit.windowSpanHours !== null ? (
                <>
                  {" "}
                  (<strong className="text-ink-soft">{audit.windowSpanHours.toFixed(1)}h</strong> window ·{" "}
                  <code className="text-[11px]">raw/ingestion-runs.json</code>)
                </>
              ) : (
                <>
                  {" "}
                  (<code className="text-[11px]">raw/ingestion-runs.json</code>)
                </>
              )}{" "}
              — failing &amp; throttled sources are surfaced first.
            </p>
          </div>
          <div className="tnum flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-medium text-emerald-400">
              {audit.healthyCount} Healthy
            </span>
            <span className="rounded-full bg-amber-500/15 px-3 py-1 font-medium text-amber-300">
              {audit.degradedCount} Throttled
            </span>
            <span className="rounded-full bg-red-500/15 px-3 py-1 font-medium text-red-400">
              {audit.failingCount} Failing
            </span>
            {audit.untriedCount > 0 ? (
              <span className="rounded-full bg-white/10 px-3 py-1 font-medium text-muted">
                {audit.untriedCount} Untried
              </span>
            ) : null}
          </div>
        </div>

        <div className="mt-5 overflow-x-auto rounded-md border border-rule bg-surface">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-rule bg-surface-2 text-[10.5px] uppercase tracking-[0.16em] text-muted">
                <th className="px-4 py-3 font-medium">Source</th>
                <th className="px-4 py-3 font-medium">Access &amp; Type</th>
                <th className="px-4 py-3 font-medium">Cadence</th>
                <th className="px-4 py-3 font-medium">Live Uptime</th>
                <th className="px-4 py-3 font-medium">Stored / Window Fetch</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Latest Error / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {audit.rows.map((row) => {
                const badge = STATUS_BADGE[row.status];
                return (
                  <tr key={row.id} className="hover:bg-surface-2/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden
                          className="inline-block h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: row.accent }}
                        />
                        <Link
                          href={`/sources/${row.id}`}
                          className="font-semibold text-ink hover:text-gold"
                        >
                          {row.label}
                        </Link>
                      </div>
                      <div className="mt-0.5 font-mono text-[10.5px] text-muted">{row.id}</div>
                    </td>
                    <td className="px-4 py-3 text-ink-soft">
                      <div>{row.method}</div>
                      <div className="text-[10.5px] text-muted">
                        {row.type} · quality: {row.quality}
                      </div>
                    </td>
                    <td className="px-4 py-3 capitalize text-muted">{row.cadence}</td>
                    <td className="tnum px-4 py-3 text-ink-soft">
                      {row.successPct !== null ? (
                        <div>
                          <strong className="text-ink">{row.successPct}%</strong>{" "}
                          <span className="text-muted">
                            ({row.okRuns}/{row.runsChecked})
                          </span>
                          {row.notModifiedRuns > 0 ? (
                            <div className="text-[10.5px] text-muted">
                              {row.notModifiedRuns} HTTP 304 cached
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td className="tnum px-4 py-3">
                      <div className="font-semibold text-ink">
                        {row.archivedCount.toLocaleString()}{" "}
                        <span className="font-normal text-muted">stored</span>
                      </div>
                      <div className="text-[10.5px] text-muted">
                        {row.itemsFetched > 0 ? (
                          <span className="text-emerald-400/90">
                            +{row.itemsFetched.toLocaleString()} fetched
                          </span>
                        ) : (row.id === "instagram" || row.id === "reddit") &&
                          row.notModifiedRuns > 0 &&
                          row.archivedCount === 0 ? (
                          <span>Edge skip (keyless)</span>
                        ) : row.notModifiedRuns > 0 ? (
                          <span>Up to date (HTTP 304)</span>
                        ) : (
                          <span>0 fetched</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="max-w-[260px] px-4 py-3 text-[11px] text-muted">
                      {row.lastError ? (
                        <span className="font-mono text-red-300/90">{row.lastError}</span>
                      ) : (
                        <span>Nominal</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* 8 TrendPulse Wire Collectors */}
        <div className="mt-6">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">
            8 TrendPulse Wire Collectors (Powering 11 Global &amp; Regional Editions at /trends)
          </h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TREND_WIRE_COLLECTORS.map((col) => (
              <div
                key={col.id}
                className="rounded-sm border border-rule bg-surface-2/40 p-3.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-ink">{col.label}</strong>
                  <span className="rounded-xs bg-surface px-1.5 py-0.5 text-[10px] text-gold">
                    {col.scope}
                  </span>
                </div>
                <div className="mt-1 font-mono text-[10.5px] text-muted">{col.access}</div>
                <p className="mt-1.5 text-[11.5px] leading-5 text-ink-soft">{col.role}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Prioritized Source & Pipeline Improvement Plan (P0 - P4) */}
      <div className="paper-card p-6 sm:p-8">
        <div className="border-b border-rule pb-4">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.24em] text-gold">
            Prioritized Source &amp; Pipeline Roadmap
          </div>
          <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
            5-Phase Source Improvement Plan &amp; Operational Next Steps
          </h2>
          <p className="mt-1 text-xs text-muted">
            Actionable upgrades prioritized by reliability recovery, primary-source latency, and
            downstream startup-idea conviction value.
          </p>
        </div>

        <div className="mt-5 space-y-4">
          {SOURCE_IMPROVEMENT_PLAN.map((item) => (
            <article
              key={item.priority}
              className="rounded-md border border-rule bg-surface-2/40 p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`rounded-sm border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                      PRIORITY_BADGE[item.priority] ?? PRIORITY_BADGE.P4
                    }`}
                  >
                    {item.priority}
                  </span>
                  <h3 className="font-serif-display text-lg font-semibold text-ink">{item.title}</h3>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                    item.status === "shipped"
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "bg-amber-500/15 text-amber-300"
                  }`}
                >
                  {item.status === "shipped" ? "✓ Shipped" : "In Progress"}
                </span>
              </div>
              <div className="mt-3 grid gap-3 text-xs leading-5 md:grid-cols-3">
                <div className="rounded-sm border border-rule/70 bg-surface/60 p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                    Observed Gap
                  </div>
                  <p className="mt-1 text-ink-soft">{item.problem}</p>
                </div>
                <div className="rounded-sm border border-rule/70 bg-surface/60 p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold">
                    Recommended Fix
                  </div>
                  <p className="mt-1 text-ink-soft">{item.fix}</p>
                </div>
                <div className="rounded-sm border border-rule/70 bg-surface/60 p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-400">
                    Expected Impact
                  </div>
                  <p className="mt-1 text-ink-soft">{item.impact}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
