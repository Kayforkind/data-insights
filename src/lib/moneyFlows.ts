import { categoryColor, primaryCategory } from "./categories";
import { readDoc, writeDoc } from "./storage";
import { storyPath } from "./storySlug";
import { SOURCES, type NewsCategory, type ReportEvent } from "./types";

/**
 * Money Flows & Live Macro Liquidity Engine.
 *
 * Combines:
 *  1. Pure story-extracted capital flows across Stocks & Macro, Crypto & On-Chain,
 *     Gold/Oil/Commodities, AI & Tech CapEx, Venture & M&A, and Gov Grants & Tariffs.
 *  2. Cached zero-key live benchmarks from US Treasury Fiscal Data, Frankfurter ECB FX,
 *     DeFiLlama chain TVL, and CoinGecko trending radar (30-min KV TTL, offline-safe).
 */

export type MoneyFlowDirection = "inflow" | "outflow" | "repricing";

export type MoneyFlowSector =
  | "Stocks & Macro"
  | "Crypto & On-Chain"
  | "Gold, Oil & Commodities"
  | "AI & Tech CapEx"
  | "Venture & M&A"
  | "Gov Grants & Tariffs";

export const MONEY_FLOW_SECTORS: readonly MoneyFlowSector[] = [
  "Stocks & Macro",
  "Crypto & On-Chain",
  "Gold, Oil & Commodities",
  "AI & Tech CapEx",
  "Venture & M&A",
  "Gov Grants & Tariffs",
];

export interface MoneyFlowEvent {
  id: string;
  storyId: string;
  title: string;
  storyHref: string;
  sourceLabel: string;
  desk: NewsCategory;
  color: string;
  sector: MoneyFlowSector;
  direction: MoneyFlowDirection;
  amountBadge?: string;
  publishedAt: number;
  summary: string;
}

export interface SectorMoneyFlowSummary {
  sector: MoneyFlowSector;
  inflowCount: number;
  outflowCount: number;
  repricingCount: number;
  totalCount: number;
  /** -100 (heavy outflow/stress) to +100 (heavy inflow/allocation). */
  netScore: number;
  topAmountBadges: string[];
}

export interface MoneyFlowsAnalysis {
  sectors: SectorMoneyFlowSummary[];
  events: MoneyFlowEvent[];
  totalInflows: number;
  totalOutflows: number;
  totalRepricings: number;
}

export interface TreasuryRateRow {
  security: string;
  ratePct: number;
  recordDate: string;
}

export interface FxRateRow {
  currency: string;
  ratePerUsd: number;
}

export interface ChainTvlRow {
  name: string;
  symbol: string;
  tvlUsd: number;
}

export interface TrendingCoinRow {
  name: string;
  symbol: string;
  marketCapRank: number | null;
  priceChange24hPct: number | null;
}

export interface LiveMacroMoneyPulse {
  fetchedAt: number;
  treasuryDate?: string;
  treasuryRates: TreasuryRateRow[];
  fxDate?: string;
  fxRates: FxRateRow[];
  topChainsTvl: ChainTvlRow[];
  trendingCrypto: TrendingCoinRow[];
}

const AMOUNT_RE =
  /(?:[\$\u20ac\u00a3]\s?\d[\d.,]*\s?(?:[BMKT]\b|billion|million|trillion|thousand)?|[+-]?\d+(?:\.\d+)?%\s*(?:surge|jump|drop|fall|gain|rally|yield|rate|inflow|outflow|tariff|cut|hike|up|down)?|\b\d+\s?bps\b)/i;

const CAPITAL_TRIGGER_RE =
  /\b(inflow|outflow|raise[ds]?|funding|series [a-e]\b|acqui(?:re|res|red|sition)|merger|ipo\b|etf\b|tariff|grant|subsidy|contract|capex|data center|billion|million|trillion|treasury|yield|rate cut|rate hike|federal reserve|ecb\b|bullion|gold price|crude oil|brent|wti|copper|lithium|bitcoin|ethereum|stablecoin|tvl\b|earnings|dividend|buyback|fine[ds]?\b|penalty|liquidation|selloff|rally|sba\b|procurement)\b/i;

const INFLOW_RE =
  /\b(inflow|raise[ds]?|funding|series [a-e]\b|grant|award|subsidy|acqui(?:re|res|red|sition)|invest(?:s|ed|ing|ment)|capex|buyback|rally|surge|beats?|record high|rate cut|expands?|launches? fund|approves? etf|set-aside)\b/i;

const OUTFLOW_RE =
  /\b(outflow|tariff|fine[ds]?\b|penalty|sanction|layoff|cuts? jobs|liquidation|selloff|drop|plunge|tumbles?|slump|deficit|bankrupt|default|ban(?:s|ned)?\b|freeze|clawback|rate hike)\b/i;

function classifySector(story: ReportEvent, hay: string): MoneyFlowSector {
  const desk = primaryCategory(story.categories);
  if (
    desk === "Web3 & Crypto" ||
    /\b(bitcoin|ethereum|crypto|stablecoin|defi|tvl|solana|blockchain|token|coindesk|cointelegraph)\b/i.test(hay)
  ) {
    return "Crypto & On-Chain";
  }
  if (
    desk === "Commodities & Trade" ||
    /\b(crude oil|brent|wti|gold|silver|bullion|copper|lithium|natural gas|lng|uranium|opec|commodit|wheat|eia)\b/i.test(hay)
  ) {
    return "Gold, Oil & Commodities";
  }
  if (
    /\b(tariff|grant|subsidy|federal register|sba\b|gao\b|procurement|rfp|set-aside|department of energy|nsf\b|congress|senate|treasury bill|eu commission|fine[ds]?)\b/i.test(hay)
  ) {
    return "Gov Grants & Tariffs";
  }
  if (
    /\b(raise[ds]?|seed round|series [a-e]\b|valuation|acqui(?:re|res|red|sition)|merger|ipo\b|buyout|venture|unicorn)\b/i.test(hay)
  ) {
    return "Venture & M&A";
  }
  if (
    desk === "AI" ||
    desk === "Software & Dev" ||
    /\b(gpu|nvidia|semiconductor|data center|capex|cloud spend|foundry|tsmc|chip)\b/i.test(hay)
  ) {
    return "AI & Tech CapEx";
  }
  return "Stocks & Macro";
}

function classifyDirection(hay: string): MoneyFlowDirection {
  const hasIn = INFLOW_RE.test(hay);
  const hasOut = OUTFLOW_RE.test(hay);
  if (hasIn && !hasOut) return "inflow";
  if (hasOut && !hasIn) return "outflow";
  if (hasIn && hasOut) {
    return /\b(tariff|fine|layoff|outflow|selloff|liquidation)\b/i.test(hay)
      ? "outflow"
      : "repricing";
  }
  return "repricing";
}

export function extractMoneyFlowSignals(
  stories: readonly ReportEvent[],
  now = Date.now(),
  limit = 28,
): MoneyFlowsAnalysis {
  const events: MoneyFlowEvent[] = [];
  const seen = new Set<string>();
  const windowMs = 14 * 86_400_000;

  for (const story of stories) {
    if (!story.title) continue;
    if (now - story.publishedAt > windowMs && events.length >= limit) continue;
    const hay = `${story.title} ${story.excerpt ?? ""} ${story.enrichment?.summary ?? ""}`;
    const amountMatch = hay.match(AMOUNT_RE);
    const hasTrigger = CAPITAL_TRIGGER_RE.test(hay);
    const desk = primaryCategory(story.categories);
    const isMarketDesk =
      desk === "Stocks & Markets" ||
      desk === "Commodities & Trade" ||
      desk === "Web3 & Crypto" ||
      desk === "Business & Finance" ||
      desk === "Business Opportunities";

    if (!hasTrigger && !isMarketDesk) continue;
    if (!amountMatch && !hasTrigger) continue;

    const key = story.title.toLowerCase().trim();
    if (seen.has(key)) continue;
    seen.add(key);

    const sector = classifySector(story, hay);
    const direction = classifyDirection(hay);
    events.push({
      id: `flow-${story.id}`,
      storyId: story.id,
      title: story.title,
      storyHref: storyPath(story),
      sourceLabel: SOURCES[story.source]?.label ?? story.source,
      desk,
      color: categoryColor(desk),
      sector,
      direction,
      amountBadge: amountMatch ? amountMatch[0].trim() : undefined,
      publishedAt: story.publishedAt,
      summary: story.enrichment?.summary ?? story.excerpt ?? story.summary,
    });
  }

  // Prefer recent stories with explicit dollar/percent badges
  events.sort((a, b) => {
    const scoreA = (a.amountBadge ? 25 : 0) + Math.max(0, 48 - (now - a.publishedAt) / 3_600_000);
    const scoreB = (b.amountBadge ? 25 : 0) + Math.max(0, 48 - (now - b.publishedAt) / 3_600_000);
    return scoreB - scoreA || b.publishedAt - a.publishedAt;
  });

  const sliced = events.slice(0, limit);
  const sectors: SectorMoneyFlowSummary[] = MONEY_FLOW_SECTORS.map((sector) => {
    const matching = events.filter((e) => e.sector === sector);
    const inflowCount = matching.filter((e) => e.direction === "inflow").length;
    const outflowCount = matching.filter((e) => e.direction === "outflow").length;
    const repricingCount = matching.filter((e) => e.direction === "repricing").length;
    const totalCount = matching.length;
    const netScore =
      totalCount > 0 ? Math.round(((inflowCount - outflowCount) / totalCount) * 100) : 0;
    const topAmountBadges = matching
      .map((e) => e.amountBadge)
      .filter((b): b is string => Boolean(b))
      .slice(0, 3);
    return {
      sector,
      inflowCount,
      outflowCount,
      repricingCount,
      totalCount,
      netScore,
      topAmountBadges,
    };
  });

  return {
    sectors,
    events: sliced,
    totalInflows: events.filter((e) => e.direction === "inflow").length,
    totalOutflows: events.filter((e) => e.direction === "outflow").length,
    totalRepricings: events.filter((e) => e.direction === "repricing").length,
  };
}

const PULSE_DOC = "macro-money-pulse.json";
const PULSE_TTL_MS = 30 * 60_000;

async function fetchJsonTimed<T>(url: string, timeoutMs = 3_500): Promise<T | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "NavigatorsInsights/1.0 (+https://insights.navigatorslab.com)",
        Accept: "application/json",
      },
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchLiveMacroMoneyPulse(): Promise<LiveMacroMoneyPulse> {
  const cached = await readDoc<LiveMacroMoneyPulse>(PULSE_DOC).catch(() => null);
  const now = Date.now();
  if (
    cached &&
    now - cached.fetchedAt < PULSE_TTL_MS &&
    (cached.treasuryRates.length > 0 || cached.fxRates.length > 0 || cached.topChainsTvl.length > 0)
  ) {
    return cached;
  }

  const [treasuryRaw, fxRaw, llamaRaw, geckoRaw] = await Promise.all([
    fetchJsonTimed<{
      data?: { record_date?: string; security_desc?: string; avg_interest_rate_amt?: string }[];
    }>(
      "https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/avg_interest_rates?sort=-record_date&page[size]=8",
    ),
    fetchJsonTimed<{ date?: string; rates?: Record<string, number> }>(
      "https://api.frankfurter.app/latest?from=USD&to=EUR,GBP,JPY,CAD,CHF,CNY,INR,AUD,SGD",
    ),
    fetchJsonTimed<{ name?: string; tokenSymbol?: string; tvl?: number }[]>(
      "https://api.llama.fi/v2/chains",
    ),
    fetchJsonTimed<{
      coins?: {
        item?: {
          name?: string;
          symbol?: string;
          market_cap_rank?: number | null;
          data?: { price_change_percentage_24h?: { usd?: number } };
        };
      }[];
    }>("https://api.coingecko.com/api/v3/search/trending"),
  ]);

  const treasuryRates: TreasuryRateRow[] = (treasuryRaw?.data ?? [])
    .filter((r) => r.security_desc && r.avg_interest_rate_amt)
    .map((r) => ({
      security: r.security_desc!,
      ratePct: Number.parseFloat(r.avg_interest_rate_amt!),
      recordDate: r.record_date ?? "",
    }))
    .filter((r) => Number.isFinite(r.ratePct))
    .slice(0, 6);

  const fxRates: FxRateRow[] = Object.entries(fxRaw?.rates ?? {})
    .filter(([, v]) => typeof v === "number" && Number.isFinite(v))
    .map(([currency, ratePerUsd]) => ({ currency, ratePerUsd }));

  const topChainsTvl: ChainTvlRow[] = (Array.isArray(llamaRaw) ? llamaRaw : [])
    .filter((c) => typeof c.tvl === "number" && c.tvl > 0 && c.name)
    .sort((a, b) => (b.tvl ?? 0) - (a.tvl ?? 0))
    .slice(0, 8)
    .map((c) => ({
      name: c.name!,
      symbol: c.tokenSymbol ?? c.name!.slice(0, 4).toUpperCase(),
      tvlUsd: c.tvl!,
    }));

  const trendingCrypto: TrendingCoinRow[] = (geckoRaw?.coins ?? [])
    .map((c) => c.item)
    .filter((it): it is NonNullable<typeof it> => Boolean(it?.name && it?.symbol))
    .slice(0, 6)
    .map((it) => ({
      name: it.name!,
      symbol: it.symbol!.toUpperCase(),
      marketCapRank: typeof it.market_cap_rank === "number" ? it.market_cap_rank : null,
      priceChange24hPct:
        typeof it.data?.price_change_percentage_24h?.usd === "number"
          ? it.data.price_change_percentage_24h.usd
          : null,
    }));

  const fresh: LiveMacroMoneyPulse = {
    fetchedAt: now,
    treasuryDate: treasuryRates[0]?.recordDate,
    treasuryRates: treasuryRates.length > 0 ? treasuryRates : (cached?.treasuryRates ?? []),
    fxDate: fxRaw?.date ?? cached?.fxDate,
    fxRates: fxRates.length > 0 ? fxRates : (cached?.fxRates ?? []),
    topChainsTvl: topChainsTvl.length > 0 ? topChainsTvl : (cached?.topChainsTvl ?? []),
    trendingCrypto: trendingCrypto.length > 0 ? trendingCrypto : (cached?.trendingCrypto ?? []),
  };

  if (
    fresh.treasuryRates.length > 0 ||
    fresh.fxRates.length > 0 ||
    fresh.topChainsTvl.length > 0
  ) {
    await writeDoc(PULSE_DOC, fresh, { compact: true }).catch(() => undefined);
  }
  return fresh;
}
