import type { ContentBasis, NewsCategory, SourceId } from "./types";
import { SOURCES } from "./types";

/**
 * Founder relevance: the ranking spine.
 *
 * The feed used to be ordered by arrival time across every source, so the top
 * of the page mixed an OpenAI acquisition with a how-to for force-quitting an
 * app — and the how-to often won, because it was newer. Recency is not
 * relevance, and volume is not value. This module scores a story on what a
 * technical founder would actually want at 7am, and returns the reasons so the
 * ordering is auditable rather than a vibe.
 *
 * Deterministic and synchronous by design: same inputs, same order, testable
 * without a network.
 */

export type SourceTier = 0 | 1 | 2;

/**
 * Which sources carry weight by default. Tier A is primary or business-critical
 * reporting; tier B is solid general technology press; tier C is where the
 * consumer how-tos come from, which is not a judgement of its journalism —
 * only of how often its output matters to a builder's morning.
 */
const SOURCE_TIER: Record<SourceId, SourceTier> = {
  // Primary / business-critical
  hackernews: 0,
  github: 0,
  techcrunch: 0,
  thehackernews: 0,
  "arxiv-ai": 0,
  "arxiv-robotics": 0,
  "ieee-spectrum": 0,
  endpoints: 0,
  "stat-news": 0,
  "canary-media": 0,
  "carbon-brief": 0,
  spacenews: 0,
  "gen-biotech": 0,
  "openai-news": 0,
  "deepmind-blog": 0,
  "huggingface-blog": 0,
  "simon-willison": 0,
  "cloudflare-blog": 0,
  "github-blog": 0,
  lobsters: 0,
  "cisa-kev": 0,
  "krebs-security": 0,
  bleepingcomputer: 0,
  arstechnica: 0,
  "mit-tech-review": 0,
  "ftc-press": 0,
  "npr-politics": 0,
  thehill: 0,
  politico: 0,
  "bbc-world": 0,
  digg: 0,
  "rest-of-world": 0,
  sifted: 0,
  "nikkei-asia": 0,
  "dw-world": 0,
  france24: 0,
  aljazeera: 0,
  scmp: 0,
  "cna-asia": 0,
  "nature-news": 0,
  quanta: 0,
  "phys-org": 0,
  "federal-register": 0,
  "sec-press": 0,
  "fed-press": 0,
  "fda-press": 0,
  "nist-news": 0,
  "nsf-news": 0,
  "energy-gov": 0,
  "gao-reports": 0,
  "uk-gov": 0,
  "ecb-press": 0,
  "eu-parliament": 0,
  "un-news": 0,
  "worldbank-news": 0,
  "cnbc-finance": 0,
  marketwatch: 0,
  coindesk: 0,
  "investing-comm": 0,
  oilprice: 0,
  "eia-energy": 0,
  "pew-research": 0,
  ourworldindata: 0,
  "census-gov": 0,
  "bls-latest": 0,
  "fred-blog": 0,
  "canada-ircc": 0,
  "prb-pop": 0,
  "hn-jobs": 0,
  "sba-fedreg": 0,
  "religion-news": 0,
  "pew-religion": 0,
  "vatican-news": 0,
  "conv-religion": 0,
  "nasa-universe": 0,
  "nasa-breaking": 0,
  "universe-today": 0,
  earthsky: 0,
  "sciencedaily-sp": 0,
  "sciencedaily-top": 0,
  "smithsonian-sci": 0,
  "ftc-scams": 0,
  "doj-press": 0,
  "dark-reading": 0,
  malwarebytes: 0,
  "cpsc-recalls": 0,
  "insurance-jrnl": 0,
  "artemis-ins": 0,
  "supplychain-dive": 0,
  "mfg-dive": 0,
  "retail-dive": 0,
  "healthcare-dive": 0,
  housingwire: 0,
  "abc-au": 0,
  "rba-au": 0,
  "disrupt-africa": 0,
  "african-biz": 0,
  latamlist: 0,
  mercopress: 0,
  "thehindu-tech": 0,
  inc42: 0,
  "rbi-press": 0,
  "cern-courier": 0,
  "eso-space": 0,
  "ec-press": 0,
  statescoop: 0,
  routefifty: 0,
  // General technology, markets & applied innovation press
  verge: 1,
  defiant: 1,
  producthunt: 1,
  youtube: 1,
  "fast-company": 1,
  "seeking-alpha": 1,
  cointelegraph: 1,
  decrypt: 1,
  entrepreneur: 1,
  "psyche-aeon": 1,
  // Consumer-facing
  engadget: 2,
  reddit: 2,
  instagram: 2,
};

export function sourceTier(id: SourceId): SourceTier {
  return SOURCE_TIER[id] ?? 1;
}

export const TIER_LABEL: Record<SourceTier, string> = { 0: "A", 1: "B", 2: "C" };

const TIER_WEIGHT: Record<SourceTier, number> = { 0: 18, 1: 6, 2: -8 };

/**
 * What a founder's morning is made of: money, rules, risk, infrastructure, and
 * new capability. Matched against the headline and the teaser we hold.
 */
const FOUNDER_SIGNALS: { re: RegExp; weight: number; label: string }[] = [
  { re: /\b(raise[ds]?|seed|series [a-e]\b|funding round|valuation|acqui(?:re|res|red|sition)|merger|ipo\b|buyout|stake in)\b/i, weight: 16, label: "capital" },
  // A money figure in the headline is itself capital news: "$183B", "$6.4B",
  // "$40M round". Word-boundary matching on verbs alone missed "acquires".
  { re: /[\$\u20ac\u00a3]\s?\d[\d.,]*\s?(?:[bmk]\b|billion|million|trillion)/i, weight: 8, label: "capital" },
  { re: /\b(regulat|antitrust|compliance|ftc|doj|eu commission|dma\b|d(?:igital )?s(?:ervices )?a\b|fine[ds]?\b|lawsuit|ruling|court|policy|bill\b|tariff|ban(?:s|ned)?\b|supreme court|executive order|senate|congress|parliament|sanctions?|ceasefire|election|central bank|interest rate|geopolit|white house|legislation|trade war|treaty)\b/i, weight: 14, label: "policy exposure" },
  { re: /\b(breach|vulnerab|exploit|ransomware|zero-day|0day|cve-\d|supply chain attack|backdoor|phishing|credential|rce\b|patch tuesday|security patch)\b/i, weight: 15, label: "security risk" },
  { re: /\b(api\b|sdk\b|database|compiler|kernel|kubernetes|runtime|latency|infrastructure|data ?center|self-host|open[- ]source|open[- ]weight|deploy|devops|postgres|sqlite|wasm)\b/i, weight: 11, label: "infrastructure" },
  { re: /\b(model|llm|transformer|inference|fine[- ]tun|benchmark|context window|agent(?:ic|s)?\b|reasoning)\b/i, weight: 9, label: "AI capability" },
  { re: /\b(chip|semiconductor|gpu|tpu|wafer|foundry|nm\b|nvidia|amd\b|arm\b|risc-v|fab\b)\b/i, weight: 11, label: "silicon" },
  { re: /\b(robot|autonomous|humanoid|drone|lidar|actuator|battery|solar|grid|fusion|nuclear)\b/i, weight: 8, label: "deep tech" },
  { re: /\b(quantum|photonics|nanotech|materials? science|superconduct|breakthrough|prototype|patent|manufacturing|supply chain|aerospace|desalinat|neurotech|agritech|ieee|peer[- ]review)\b/i, weight: 10, label: "innovation" },
  { re: /\b(european union|\beu\b|asean|indo-pacific|middle east|latin america|africa|sovereign|trade corridor|semiconductor export)\b/i, weight: 8, label: "global macro" },
  { re: /\b(s&p 500|nasdaq|treasury yield|bond yield|etf inflow|etf outflow|rate cut|rate hike|fed funds|ecb\b|sec\b|money flow|liquidity|capital flow|earnings beat|wall street|bitcoin etf|stablecoin|tvl\b)\b/i, weight: 11, label: "markets & money flows" },
  { re: /\b(crude oil|brent|wti|gold price|bullion|copper|lithium|natural gas|lng\b|uranium|opec|commodit|critical mineral)\b/i, weight: 9, label: "commodities" },
  { re: /\b(immigra|migration|visa\b|visas|h-1b|citizenship|ircc|population|fertility|birth rate|demographic|census|urbanization)\b/i, weight: 10, label: "demographics & migration" },
  { re: /\b(is hiring|job opening|labor market|payroll|unemployment|employment situation|jolts|workforce|wage growth|talent shortage)\b/i, weight: 9, label: "jobs & labor" },
  { re: /\b(small business|sba\b|grant opportunity|federal contract|procurement|rfp\b|set-aside|business opportunity|federal register|subsidy)\b/i, weight: 11, label: "business opportunity" },
  { re: /\b(our world in data|pew research|fred\b|economic indicator|empirical|dataset|survey finds|gao report|audit report|year-over-year|percentile|median)\b/i, weight: 10, label: "data analytics" },
  { re: /\b(motivation|resilience|mental model|high-agency|decision-making|leadership|burnout)\b/i, weight: 7, label: "motivation" },
  { re: /\b(cybercrime|scam|scammer|fraud|wire fraud|identity theft|impersonat|voice clon|elder fraud|product recall|cpsc|consumer safety|user safety|sextortion)\b/i, weight: 13, label: "cybercrime & fraud" },
  { re: /\b(insurance|reinsurance|insurtech|underwriting|catastrophe bond|actuar|policyholder|claims fraud|premium hike)\b/i, weight: 10, label: "insurance & risk" },
  { re: /\b(galaxy|galaxies|exoplanet|supernova|james webb|jwst|hubble|black hole|astrophys|archaeolog|fossil|newly discovered)\b/i, weight: 9, label: "cosmos & discovery" },
  { re: /\b(religion|religious|interfaith|ramadan|hajj|easter|diwali|hanukkah|pilgrimage|vatican|congregation|faith-based)\b/i, weight: 8, label: "religion & community events" },
  { re: /\b(supply chain|freight|warehous|cold chain|factory|manufacturing|retailer|hospital system|prior authorization|mortgage|homebuilder)\b/i, weight: 9, label: "real-world industries" },
  { re: /\b(clinical trial|fda\b|biotech|crispr|genom|drug|therapeutic|diagnostic)\b/i, weight: 10, label: "bio" },
  { re: /\b(hi(?:re|ring|res)|layoff|headcount|talent|compensation|remote work)\b/i, weight: 6, label: "talent" },
  { re: /\b(price|pricing|per[- ]seat|subscription|enterprise tier|free tier|rate limit)\b/i, weight: 7, label: "pricing" },
];

/**
 * The noise the audit found on the front page: retail how-tos, device tips,
 * deal posts and buying advice. These are not bad stories; they are not
 * founder intelligence, and they should not outrank an acquisition.
 *
 * `strong` means one hit is decisive on its own. Everything else needs two, and
 * every pattern is written to avoid corporate vocabulary — an early draft
 * matched the word "deal" and demoted "OpenAI acquires io in a $6.4B all-stock
 * deal", which is the exact story this module exists to promote.
 */
const CONSUMER_FLUFF: { re: RegExp; label: string; strong?: boolean }[] = [
  { re: /^\s*how to\b/i, label: "how-to guide", strong: true },
  { re: /\bhow to\b/i, label: "how-to guide" },
  { re: /\b(here'?s how|you can now|a guide to|step[- ]by[- ]step|walkthrough)\b/i, label: "how-to guide" },
  { re: /\b(tips?|tricks?|hacks?)\b/i, label: "tips list" },
  { re: /\b(best|top)\s+\d+\b/i, label: "buying list", strong: true },
  // Retail promotions only. "a $6.4B all-stock deal" is capital, not commerce.
  { re: /\b(black friday|prime day|cyber monday|on sale|price drop|coupon|discount|% off|deal of the day)\b/i, label: "deal post", strong: true },
  { re: /^\s*(deals?|sales?)\b/i, label: "deal post", strong: true },
  { re: /\b(deals?|sales?)\s*:/i, label: "deal post" },
  { re: /\b(review|hands-on|unboxing|first look)\b/i, label: "review", strong: true },
  { re: /\b(should you (buy|upgrade)|worth (it|the upgrade))\b/i, label: "buying advice", strong: true },
  { re: /\b(force ?quit|media creation tool|screen recording|emoji|wallpaper|ringtones?|keyboard shortcut)\b/i, label: "device tip", strong: true },
  { re: /\b(apple music|spotify playlist|netflix|tiktok trend|instagram feature)\b/i, label: "consumer app" },
  { re: /\b(nba\b|nfl\b|mlb\b|nhl\b|premier league|champions league|la liga|world cup qualifier|shield ton|slam dunk|touchdown|quarterback|cricket match)\b/i, label: "sports score", strong: true },
];

export function consumerFluffReasons(title: string, excerpt?: string): string[] {
  const hay = `${title}\n${excerpt ?? ""}`;
  const out: string[] = [];
  for (const { re, label } of CONSUMER_FLUFF) {
    if (re.test(hay) && !out.includes(label)) out.push(label);
  }
  return out;
}

/** True when the story is consumer product advice rather than founder signal. */
export function isConsumerFluff(title: string, excerpt?: string): boolean {
  const hay = `${title}\n${excerpt ?? ""}`;
  for (const { re, label, strong } of CONSUMER_FLUFF) {
    if (!strong) continue;
    if (re.test(hay)) return true;
    void label;
  }
  return consumerFluffReasons(title, excerpt).length >= 2;
}

/** Signal classes that outrank a consumer-content penalty outright. */
const DECISIVE_SIGNALS = new Set(["capital", "policy exposure", "security risk", "infrastructure", "silicon", "innovation", "markets & money flows", "business opportunity", "data analytics", "cybercrime & fraud", "insurance & risk"]);

/** Which founder signals a block of text carries. */
export function founderSignalLabels(title: string, excerpt?: string | null): string[] {
  const hay = `${title}\n${excerpt ?? ""}`;
  const labels: string[] = [];
  for (const { re, label } of FOUNDER_SIGNALS) {
    if (re.test(hay) && !labels.includes(label)) labels.push(label);
  }
  return labels;
}

/**
 * True when a story carries news that outranks its framing. Exported because
 * the taxonomy needs the same answer: "How to protect against the OpenSSH RCE"
 * is a how-to by shape and a security story by substance, and both the ranker
 * and the desk assignment must agree on which of those wins.
 */
export function hasDecisiveFounderSignal(title: string, excerpt?: string | null): boolean {
  return founderSignalLabels(title, excerpt).some((label) => DECISIVE_SIGNALS.has(label));
}

export interface RelevanceInput {
  title: string;
  excerpt?: string | null;
  source: SourceId;
  publishedAt: number;
  score?: number | null;
  categories?: NewsCategory[];
  contentBasis?: ContentBasis;
  alsoOn?: SourceId[] | null;
}

export interface RelevanceResult {
  /** 0–100. Not a probability; a sort key with a paper trail. */
  score: number;
  reasons: string[];
  /** True when this should not appear on the founder-facing home at all. */
  suppressed: boolean;
}

const HOUR_MS = 3_600_000;

/**
 * Score one story. `now` is injectable so the tests do not drift with the
 * clock, and so a report can be ranked "as of" its generation time.
 */
export function founderRelevance(input: RelevanceInput, now = Date.now()): RelevanceResult {
  const reasons: string[] = [];
  let score = 45;

  const tier = sourceTier(input.source);
  score += TIER_WEIGHT[tier];
  reasons.push(`Tier ${TIER_LABEL[tier]} source (${SOURCES[input.source].label})`);

  const hay = `${input.title}\n${input.excerpt ?? ""}`;
  let signalBoost = 0;
  const labels: string[] = [];
  for (const { re, weight, label } of FOUNDER_SIGNALS) {
    if (re.test(hay)) {
      signalBoost += weight;
      if (!labels.includes(label)) labels.push(label);
    }
  }
  void hay;
  // Diminishing returns: a headline that matches five categories is not five
  // times as important as one that matches two.
  const cappedBoost = Math.min(34, signalBoost);
  score += cappedBoost;
  if (labels.length > 0) reasons.push(`founder signal: ${labels.join(", ")}`);

  const fluff = consumerFluffReasons(input.title, input.excerpt ?? undefined);
  if (fluff.length > 0) {
    const penalty = fluff.length >= 2 ? 34 : 20;
    score -= penalty;
    reasons.push(`consumer product content: ${fluff.join(", ")} (−${penalty})`);
  }

  // Cross-source corroboration: one event reported by three outlets is a fact
  // about the world; one outlet reporting it is a fact about that outlet.
  const corroboration = Math.min(18, 6 * (input.alsoOn?.length ?? 0));
  if (corroboration > 0) {
    score += corroboration;
    reasons.push(`corroborated by ${input.alsoOn!.length} other source(s)`);
  }

  // Engagement, log-scaled: GitHub stars and HN points are not comparable
  // units, but their logarithms live in the same range.
  if (typeof input.score === "number" && input.score > 0) {
    const engagement = Math.min(12, Math.round(Math.log10(input.score + 10) * 4));
    score += engagement;
    reasons.push(`engagement signal (+${engagement})`);
  }

  // Recency is a tiebreaker, never the argument: a full-decay swing of 10
  // points cannot lift fluff above a funding round.
  const hours = Math.max(0, (now - input.publishedAt) / HOUR_MS);
  const fresh = Math.round(10 * Math.exp(-hours / 30));
  score += fresh;
  if (fresh >= 6) reasons.push("published within the last day");

  // A headline-only story is real news but a thin basis for our own claims, so
  // it sits slightly below one we can actually assess.
  if (input.contentBasis === "title-only") {
    score -= 4;
    reasons.push("headline only (−4)");
  }

  // Two independent guards, because a wrong suppression is invisible: the
  // story simply is not there. Tier C consumer content leaves the home board,
  // unless the same headline also carries a decisive founder signal — real news
  // framed as a listicle still counts as news.
  const decisive = labels.some((label) => DECISIVE_SIGNALS.has(label));
  const suppressed = isConsumerFluff(input.title, input.excerpt ?? undefined) && tier === 2 && !decisive;
  return {
    score: Math.max(0, Math.min(100, Math.round(score))),
    reasons,
    suppressed,
  };
}

/**
 * Rank by relevance. Stable for equal scores (original order preserved), so a
 * caller can compose it with an existing sort without nondeterminism.
 */
export function rankByRelevance<T extends RelevanceInput>(
  items: readonly T[],
  now = Date.now(),
): { item: T; relevance: RelevanceResult }[] {
  return items
    .map((item, index) => ({ item, index, relevance: founderRelevance(item, now) }))
    .sort((a, b) => b.relevance.score - a.relevance.score || a.index - b.index)
    .map(({ item, relevance }) => ({ item, relevance }));
}

/**
 * The home-page rule: relevance order, fluff removed, and the strongest
 * stories promoted. `minScore` is a floor rather than a quota, so a slow news
 * day shows fewer cards instead of padding with tips.
 */
export function founderFeed<T extends RelevanceInput>(
  items: readonly T[],
  options: { limit?: number; minScore?: number; now?: number; suppressFluff?: boolean } = {},
): { item: T; relevance: RelevanceResult }[] {
  const { limit = Infinity, minScore = 0, now = Date.now(), suppressFluff = true } = options;
  return rankByRelevance(items, now)
    .filter(({ relevance }) => (!suppressFluff || !relevance.suppressed) && relevance.score >= minScore)
    .slice(0, limit === Infinity ? undefined : limit);
}
