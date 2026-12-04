"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PostedDate } from "@/components/PostedDate";
import { StoryDrivenAnalytics } from "@/components/trends/StoryDrivenAnalytics";
import type {
  LiveMacroMoneyPulse,
  MoneyFlowDirection,
  MoneyFlowsAnalysis,
  MoneyFlowSector,
} from "@/lib/moneyFlows";
import type {
  CorpusAnalyticsSummary,
  DomainHeatmapRow,
  QuantitativeFact,
  StorylineTrend,
  StoryScatterPoint,
} from "@/lib/storyTrendAnalytics";

function formatUsdCompact(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

export function MoneyFlowsAndAnalyticsView({
  moneyFlows,
  macroPulse,
  heatmap,
  storylines,
  scatterPoints,
  facts,
  summary,
}: {
  moneyFlows: MoneyFlowsAnalysis;
  macroPulse: LiveMacroMoneyPulse;
  heatmap: readonly DomainHeatmapRow[];
  storylines: readonly StorylineTrend[];
  scatterPoints: readonly StoryScatterPoint[];
  facts: readonly QuantitativeFact[];
  summary: CorpusAnalyticsSummary;
}) {
  const [selectedSector, setSelectedSector] = useState<"All" | MoneyFlowSector>("All");
  const [selectedDirection, setSelectedDirection] = useState<"all" | MoneyFlowDirection>("all");

  const filteredFlows = useMemo(
    () =>
      moneyFlows.events.filter((e) => {
        if (selectedSector !== "All" && e.sector !== selectedSector) return false;
        if (selectedDirection !== "all" && e.direction !== selectedDirection) return false;
        return true;
      }),
    [moneyFlows.events, selectedSector, selectedDirection],
  );

  const maxChainTvl = Math.max(1, ...macroPulse.topChainsTvl.map((c) => c.tvlUsd));
  const maxSectorTotal = Math.max(1, ...moneyFlows.sectors.map((s) => s.totalCount));

  return (
    <div className="space-y-12">
      {/* Section 01 — Live Macro, Treasury Rates, FX & On-Chain Capital Liquidity */}
      <section aria-label="Live Macro and On-Chain Liquidity" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-3">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
              01 · Live Global Macro, Treasury, Currency &amp; Crypto Liquidity
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink sm:text-3xl">
              Where Global Money &amp; Liquidity Sit Right Now
            </h2>
          </div>
          <span className="text-[11px] text-muted">
            Public official benchmarks: US Treasury Fiscal Data · ECB FX · DeFiLlama · CoinGecko
          </span>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {/* US Treasury Yields */}
          <div className="paper-card p-5">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.16em] text-gold">
              <span>US Treasury Rates</span>
              <span className="tnum text-muted">{macroPulse.treasuryDate || "Official"}</span>
            </div>
            {macroPulse.treasuryRates.length > 0 ? (
              <ul className="mt-3 space-y-2.5">
                {macroPulse.treasuryRates.map((r) => (
                  <li key={r.security} className="space-y-1">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="truncate pr-2 text-ink-soft">{r.security}</span>
                      <span className="font-semibold text-ink tnum">{r.ratePct.toFixed(2)}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-teal-600 to-gold"
                        style={{ width: `${Math.min(100, Math.max(8, r.ratePct * 14))}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-muted">Treasury benchmarks refresh automatically.</p>
            )}
          </div>

          {/* Major FX Rates vs USD */}
          <div className="paper-card p-5">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.16em] text-gold">
              <span>Global FX Flows (Per 1 USD)</span>
              <span className="tnum text-muted">{macroPulse.fxDate || "ECB"}</span>
            </div>
            {macroPulse.fxRates.length > 0 ? (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {macroPulse.fxRates.map((fx) => (
                  <div
                    key={fx.currency}
                    className="rounded-sm border border-rule bg-surface-2/60 p-2.5 text-center"
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                      USD/{fx.currency}
                    </div>
                    <div className="mt-0.5 font-serif-display text-base font-bold text-ink tnum">
                      {fx.ratePerUsd >= 10 ? fx.ratePerUsd.toFixed(2) : fx.ratePerUsd.toFixed(3)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-muted">FX rates refresh automatically.</p>
            )}
          </div>

          {/* On-Chain DeFi Capital Concentration (TVL) + Trending Crypto */}
          <div className="paper-card p-5">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.16em] text-gold">
              <span>On-Chain Capital (TVL)</span>
              <span className="text-muted">DeFiLlama</span>
            </div>
            {macroPulse.topChainsTvl.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {macroPulse.topChainsTvl.slice(0, 6).map((c) => (
                  <li key={c.name} className="space-y-1">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium text-ink">{c.name}</span>
                      <span className="font-semibold text-gold-ink tnum">
                        {formatUsdCompact(c.tvlUsd)}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                      <div
                        className="h-full rounded-full bg-indigo"
                        style={{
                          width: `${Math.max(4, Math.round((c.tvlUsd / maxChainTvl) * 100))}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-muted">On-chain TVL refreshes automatically.</p>
            )}
            {macroPulse.trendingCrypto.length > 0 ? (
              <div className="mt-3.5 border-t border-rule pt-2.5">
                <div className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                  Trending Crypto Attention
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {macroPulse.trendingCrypto.map((coin) => (
                    <span
                      key={coin.symbol}
                      className="rounded-full border border-rule bg-surface-2 px-2 py-0.5 text-[10.5px] font-semibold text-ink tnum"
                    >
                      {coin.symbol}
                      {coin.priceChange24hPct != null ? (
                        <span
                          className={
                            coin.priceChange24hPct >= 0
                              ? "ml-1 text-emerald-700 dark:text-emerald-300"
                              : "ml-1 text-rose-600 dark:text-rose-300"
                          }
                        >
                          {coin.priceChange24hPct >= 0 ? "+" : ""}
                          {coin.priceChange24hPct.toFixed(1)}%
                        </span>
                      ) : null}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Section 02 — Sector Money Flows Balance Chart & Interactive Ledger */}
      <section aria-label="Sector Money Flows" className="paper-card p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-rule pb-3">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
              02 · Money Flows &amp; Capital Rotation Across Sectors
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink sm:text-3xl">
              Inflows, Repricings &amp; Outflows Extracted From Assessed Stories
            </h2>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-semibold tnum">
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-emerald-700 dark:text-emerald-300">
              ● {moneyFlows.totalInflows} Inflows / Funding
            </span>
            <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-amber-700 dark:text-amber-300">
              ● {moneyFlows.totalRepricings} Macro Repricings
            </span>
            <span className="rounded-full bg-rose-500/15 px-2.5 py-1 text-rose-700 dark:text-rose-300">
              ● {moneyFlows.totalOutflows} Outflows / Tariffs / Cuts
            </span>
          </div>
        </div>

        {/* Visual Stacked Sector Flow Bars */}
        <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {moneyFlows.sectors.map((sec) => {
            const active = selectedSector === sec.sector;
            const total = Math.max(1, sec.totalCount);
            const inPct = (sec.inflowCount / total) * 100;
            const repPct = (sec.repricingCount / total) * 100;
            const outPct = (sec.outflowCount / total) * 100;
            return (
              <button
                key={sec.sector}
                type="button"
                onClick={() => setSelectedSector(active ? "All" : sec.sector)}
                className={`rounded-sm border p-4 text-left transition ${
                  active
                    ? "border-gold bg-gold/10 ring-1 ring-gold"
                    : "border-rule bg-surface-2/40 hover:border-gold/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif-display text-base font-semibold text-ink">
                    {sec.sector}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold tnum ${
                      sec.netScore > 10
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : sec.netScore < -10
                          ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                          : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    {sec.netScore >= 0 ? `+${sec.netScore}` : sec.netScore} net
                  </span>
                </div>

                {/* Stacked Bar scaled relative to busiest sector */}
                <div className="mt-3 h-3 w-full overflow-hidden rounded-sm bg-surface-3">
                  <div
                    className="flex h-full overflow-hidden rounded-sm"
                    style={{ width: `${Math.max(8, (sec.totalCount / maxSectorTotal) * 100)}%` }}
                  >
                    <span className="h-full bg-emerald-500" style={{ width: `${inPct}%` }} />
                    <span className="h-full bg-amber-500" style={{ width: `${repPct}%` }} />
                    <span className="h-full bg-rose-500" style={{ width: `${outPct}%` }} />
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between text-[10.5px] text-muted tnum">
                  <span>{sec.inflowCount} in · {sec.repricingCount} shift · {sec.outflowCount} out</span>
                  <span>{sec.totalCount} signals</span>
                </div>
                {sec.topAmountBadges.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {sec.topAmountBadges.map((b, i) => (
                      <span
                        key={i}
                        className="rounded-sm border border-rule bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-gold-ink tnum"
                      >
                        {b}
                      </span>
                    ))}
                  </div>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Direction Filters + Clickable Flow Ledger */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-4">
          <div className="flex flex-wrap gap-1.5">
            {(["all", "inflow", "repricing", "outflow"] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => setSelectedDirection(dir)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] transition ${
                  selectedDirection === dir
                    ? "bg-navy text-white"
                    : "border border-rule bg-surface text-muted hover:text-ink"
                }`}
              >
                {dir === "all" ? "All Flows" : dir}
              </button>
            ))}
          </div>
          {selectedSector !== "All" ? (
            <button
              type="button"
              onClick={() => setSelectedSector("All")}
              className="text-xs font-semibold text-gold-ink hover:underline"
            >
              Clear sector filter ({selectedSector}) ×
            </button>
          ) : null}
        </div>

        <div className="mt-3 grid gap-2.5 md:grid-cols-2">
          {filteredFlows.slice(0, 12).map((ev) => (
            <Link
              key={ev.id}
              href={ev.storyHref}
              className="flex items-start justify-between gap-3 rounded-sm border border-rule bg-surface-2/40 p-3 transition hover:border-gold hover:bg-surface"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em]">
                  <span
                    className={
                      ev.direction === "inflow"
                        ? "text-emerald-700 dark:text-emerald-300"
                        : ev.direction === "outflow"
                          ? "text-rose-600 dark:text-rose-300"
                          : "text-amber-700 dark:text-amber-300"
                    }
                  >
                    {ev.direction === "inflow"
                      ? "▲ Inflow"
                      : ev.direction === "outflow"
                        ? "▼ Outflow / Risk"
                        : "◆ Repricing"}
                  </span>
                  <span className="text-muted">· {ev.sector}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-[13px] font-semibold leading-snug text-ink">
                  {ev.title}
                </p>
                <p className="mt-1 text-[10.5px] text-muted">
                  {ev.sourceLabel} · <PostedDate at={ev.publishedAt} />
                </p>
              </div>
              {ev.amountBadge ? (
                <span className="shrink-0 rounded-sm border border-gold/45 bg-gold/10 px-2 py-1 text-[11px] font-bold text-gold-ink tnum">
                  {ev.amountBadge}
                </span>
              ) : null}
            </Link>
          ))}
        </div>
      </section>

      {/* Section 03 — Cross-Desk Signal Acceleration Heatmap & Risk/Opportunity Split */}
      {heatmap.length > 0 ? (
        <section aria-label="Cross-Desk Acceleration Heatmap" className="paper-card p-5 sm:p-6">
          <div className="border-b border-rule pb-3">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
              03 · Cross-Desk Acceleration Heatmap &amp; Sentiment Balance
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink sm:text-3xl">
              Which Desks Are Heating Up Right Now (6h · 24h · 3d · 7d)
            </h2>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead className="bg-surface-2 text-[10px] uppercase tracking-[0.14em] text-muted">
                <tr>
                  <th className="border-b border-rule px-3 py-2.5">Desk</th>
                  <th className="border-b border-rule px-3 py-2.5 text-right">6h</th>
                  <th className="border-b border-rule px-3 py-2.5 text-right">24h</th>
                  <th className="border-b border-rule px-3 py-2.5 text-right">3d</th>
                  <th className="border-b border-rule px-3 py-2.5 text-right">7d</th>
                  <th className="border-b border-rule px-3 py-2.5 text-right">Velocity</th>
                  <th className="border-b border-rule px-3 py-2.5">Opportunity vs. Risk Split</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {heatmap.slice(0, 14).map((row) => {
                  const totalSent = Math.max(1, row.positive + row.neutral + row.negative);
                  const posPct = (row.positive / totalSent) * 100;
                  const neuPct = (row.neutral / totalSent) * 100;
                  const negPct = (row.negative / totalSent) * 100;
                  const heatClass =
                    row.acceleration >= 2
                      ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-bold"
                      : row.acceleration >= 1.2
                        ? "bg-gold/20 text-gold-ink font-semibold"
                        : "bg-surface-2 text-muted";
                  return (
                    <tr key={row.desk} className="hover:bg-surface-2/40">
                      <td className="px-3 py-2.5 font-semibold text-ink">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ background: row.color }}
                          />
                          {row.desk}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right tnum text-ink-soft">{row.count6h}</td>
                      <td className="px-3 py-2.5 text-right tnum font-semibold text-ink">
                        {row.count24h}
                      </td>
                      <td className="px-3 py-2.5 text-right tnum text-ink-soft">{row.count3d}</td>
                      <td className="px-3 py-2.5 text-right tnum text-muted">{row.count7d}</td>
                      <td className="px-3 py-2.5 text-right tnum">
                        <span className={`rounded-sm px-2 py-0.5 text-[11px] ${heatClass}`}>
                          {row.acceleration.toFixed(1)}×
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex h-2.5 w-36 overflow-hidden rounded-sm bg-surface-3">
                          <span className="h-full bg-emerald-500" style={{ width: `${posPct}%` }} />
                          <span className="h-full bg-slate-400/60" style={{ width: `${neuPct}%` }} />
                          <span className="h-full bg-rose-500" style={{ width: `${negPct}%` }} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Section 04 — Storyline Trends, Interactive 2D Scatter & Hard-Data Wall */}
      <section aria-label="Story-Driven Analytics">
        <div className="mb-5 border-b border-rule pb-3">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
            04 · Story-Driven Signal Explorer &amp; Hard-Data Wall
          </div>
          <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink sm:text-3xl">
            Drill Into Individual Storylines, Signal Clusters &amp; Numbers
          </h2>
        </div>
        <StoryDrivenAnalytics
          storylines={storylines}
          scatterPoints={scatterPoints}
          facts={facts}
          summary={summary}
        />
      </section>
    </div>
  );
}
