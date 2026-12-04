import { NEWS_CATEGORIES } from "./categories";
import { isOffTopicTrend } from "./trendHygiene";
import { chatJSON, HOUSE_VOICE } from "./enrich";
import { trendKey, type TrendItem, type TrendMomentum } from "./trendPulseStore";
import type { TrendCandidate } from "./trendPulseCollect";
import type { TrendGeo } from "./trendGeos";
import type { ReportEvent } from "./types";

/**
 * TrendPulse synthesis (Obsidian: Trends/00 plan §4).
 *
 * One batched FreeLLMAPI call per cycle over the collected candidates. The
 * model only ever sees collector rows — it can rank, categorize, and explain,
 * but every item must trace to real evidence, so a hallucinated trend cannot
 * pass the key gate. When the whole provider chain fails, a deterministic
 * board is assembled from the raw counts and labeled as such.
 */

const CATEGORY_IDS = new Set<string>(NEWS_CATEGORIES.map((c) => c.id));
const MOMENTUM = new Set<string>(["breaking", "surging", "rising"]);

const SYSTEM = `You are the trends editor for Navigators Insights, a technology, policy, and world-affairs intelligence briefing site for founders, operators, and engaged global readers.
${HOUSE_VOICE}
You receive the current UTC date and candidate topics with per-source mention weights (Google Trends, localized Google News, Wikipedia pageviews, Hacker News, Reddit, YouTube, Product Hunt / GitHub / Steam hot lists, and the site's own archive).
Pick and rank the items most worth a busy reader's attention RIGHT NOW.
Prioritize technology, AI, software, startups, cybersecurity, cybercrime/fraud/user safety, insurance & real-world industries, science & cosmic discoveries (stars, galaxies, NASA), world religions & cultural events, stocks/markets, crypto, commodities & money flows, jobs & business opportunities, demographics & immigration, empirical data analytics, AND major Politics, Elections, Legislation, Geopolitics, Trade/Tariffs, Central Banks & Macroeconomics. Cap pure Wikipedia-only general-interest entries to at most 2 of 12 items, and NEVER pick celebrity obituaries, actor filmographies, sports fixtures, or entertainment trivia.
Each source is a different kind of attention (regional news, mass search, developer community, encyclopedia interest, builder launches). The board must reflect that mix: never draw more than 7 of 12 items from a single source, and on regional macro-region editions prioritize genuine regional political, economic, and tech shifts over generic global chatter.
Hard rules:
- Only use the provided candidates. Never invent a topic, number, or event.
- A candidate may carry a context line (a launch tagline or platform blurb). Treat it as source-provided description, not as our summary — use it to understand the item, then write in your own words.
- category must be exactly one of: ${NEWS_CATEGORIES.map((c) => c.id).join(" | ")}.
- momentum must be exactly one of: breaking, surging, rising.
- summary: strictly TWO crisp sentences, no more (front-page lead).
- analysis: 3-4 substantive sentences for the deep-read dossier explaining what drove the signal, which industries/governments/operators are affected, and why this shift could succeed, escalate, or move markets over the next 90 days.
- whyNow: one sentence grounding why it is trending today, based only on the evidence given.
- Write all summaries, analysis, and whyNow lines in English, even when the source title is in another language; keep the topic's own name untranslated.`;

interface LlmItem {
  title?: string;
  category?: string;
  summary?: string;
  analysis?: string;
  evidenceNotes?: unknown;
  momentum?: string;
  whyNow?: string;
}

const SOURCE_LABELS: Record<string, string> = {
  google: "Google Search Trends",
  gnews: "Regional Google News",
  wikipedia: "Wikipedia Pageviews",
  hackernews: "Hacker News",
  reddit: "Reddit Pulse",
  youtube: "YouTube Trends",
  newsnow: "Product Hunt / GitHub / Steam",
  archive: "Navigators Story Archive",
};

function buildEvidenceNotes(
  candidate: TrendCandidate,
  llmNotes?: unknown,
): string[] {
  const notes: string[] = [];
  const breakdown = Object.entries(candidate.bySource)
    .filter(([, w]) => w > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([src, w]) => `${SOURCE_LABELS[src] ?? src} (${Math.round(w).toLocaleString("en-US")})`);
  if (breakdown.length > 0) {
    notes.push(
      `Observed across ${breakdown.length} signal surface${breakdown.length === 1 ? "" : "s"}: ${breakdown.join(", ")}.`,
    );
  }
  if (candidate.hint) {
    notes.push(`Upstream context captured: "${candidate.hint}".`);
  }
  if (Array.isArray(llmNotes)) {
    for (const rawNote of llmNotes) {
      if (typeof rawNote !== "string") continue;
      const cleaned = rawNote.trim().slice(0, 220);
      if (cleaned.length >= 12 && !notes.includes(cleaned)) {
        notes.push(cleaned);
      }
      if (notes.length >= 4) break;
    }
  }
  return notes.slice(0, 4);
}

/** Pure validation for one LLM-returned item against the candidate pool. */
export function validateLlmItem(
  raw: LlmItem,
  candidates: Map<string, TrendCandidate>,
): TrendItem | null {
  const title = raw.title?.trim() ?? "";
  const key = trendKey(title);
  const candidate = candidates.get(key);
  if (!candidate) return null; // not in evidence → reject
  const category = CATEGORY_IDS.has(raw.category ?? "") ? (raw.category as string) : "Other";
  const momentum = MOMENTUM.has(raw.momentum ?? "") ? (raw.momentum as TrendMomentum) : "rising";
  const sentences = (raw.summary ?? "").split(/(?<=[.!?])\s+/).filter((s) => s.trim());
  const summary = sentences.slice(0, 2).join(" ").trim();
  if (!summary) return null;
  const whyNow = raw.whyNow?.trim().slice(0, 260) || undefined;
  const analysis = raw.analysis?.trim().slice(0, 950) || undefined;
  const evidenceNotes = buildEvidenceNotes(candidate, raw.evidenceNotes);
  // Post-synthesis hygiene: bare Wikipedia names ("Michael Caine") only reveal
  // they are celebrity obituaries/filmographies once the model explains them.
  if (isOffTopicTrend(candidate.title, `${summary} ${analysis ?? ""} ${whyNow ?? ""} ${candidate.hint ?? ""}`)) {
    return null;
  }
  return {
    key,
    rank: 0,
    title: candidate.title,
    category,
    summary,
    ...(analysis ? { analysis } : {}),
    ...(evidenceNotes.length > 0 ? { evidenceNotes } : {}),
    momentum,
    mentions: mentionsFor(candidate),
    whyNow,
    storyIds: [],
  };
}

/** Mentions snapshot for a candidate — real per-source counts, never combined. */export function mentionsFor(c: TrendCandidate): TrendItem["mentions"] {
  const m: TrendItem["mentions"] = {};
  const map: Record<string, keyof TrendItem["mentions"]> = {
    google: "google", wikipedia: "wikipedia", gnews: "gnews", hackernews: "hackernews",
    reddit: "reddit", youtube: "youtube", archive: "archive", newsnow: "newsnow",
  };
  for (const [src, field] of Object.entries(map)) {
    const w = c.bySource[src];
    if (w) m[field] = Math.round(w);
  }
  return m;
}

/** Link a board item to our own archive stories whose tokens overlap enough. */
export function relatedArchiveStories(item: TrendItem, stories: ReportEvent[]): string[] {
  const stop = new Set(["the", "and", "for", "with", "from", "that", "this", "into", "over", "after", "says", "new", "how", "why", "what"]);
  const tokens = item.title.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 4 && !stop.has(t));
  if (tokens.length === 0) return [];
  const out: { id: string; hits: number }[] = [];
  for (const s of stories) {
    const hay = `${s.title} ${(s.excerpt ?? "").slice(0, 200)}`.toLowerCase();
    let hits = 0;
    for (const t of tokens) if (hay.includes(t)) hits++;
    if (hits >= Math.max(2, Math.ceil(tokens.length / 3))) out.push({ id: s.id, hits });
  }
  return out.sort((a, b) => b.hits - a.hits).slice(0, 3).map((r) => r.id);
}

const REGIONAL_COLLECTORS = new Set(["google", "gnews", "wikipedia"]);

function candidateBlock(candidates: TrendCandidate[], geo?: TrendGeo): string {
  const isRegionalEdition = Boolean(geo && geo.id !== "global");
  // Fair-share window: each collector contributes its strongest signals
  // (weight-ordered within the source) round-robin style until 60 slots are
  // filled. On regional macro-region editions, regional collectors (Google
  // Trends, Regional Google News, Wikipedia) receive double round-robin quota
  // and a 2.2x score boost so regional politics, macro, and tech signals lead
  // instead of cloning global Hacker News.
  const bySource = new Map<string, TrendCandidate[]>();
  for (const c of candidates) {
    for (const s of c.sources) {
      const list = bySource.get(s);
      if (list) list.push(c);
      else bySource.set(s, [c]);
    }
  }
  for (const list of bySource.values()) list.sort((a, b) => b.weight - a.weight);

  const bySourceMax = new Map<string, number>();
  for (const [src, list] of bySource.entries()) {
    bySourceMax.set(src, Math.max(1, list[0]?.weight ?? 1));
  }

  const picked: TrendCandidate[] = [];
  const seen = new Set<string>();
  const sourceOrder = [...bySource.keys()].sort((a, b) => {
    if (!isRegionalEdition) return 0;
    return Number(REGIONAL_COLLECTORS.has(b)) - Number(REGIONAL_COLLECTORS.has(a));
  });
  let exhausted = false;
  while (picked.length < 60 && !exhausted) {
    exhausted = true;
    for (const src of sourceOrder) {
      const list = bySource.get(src);
      if (!list || list.length === 0) continue;
      const quota = isRegionalEdition && REGIONAL_COLLECTORS.has(src) ? 2 : 1;
      for (let q = 0; q < quota && picked.length < 60; q++) {
        const next = list.shift();
        if (!next) break;
        exhausted = false;
        if (seen.has(next.key)) continue;
        seen.add(next.key);
        picked.push(next);
      }
    }
  }

  const normalizedCandidateScore = (c: TrendCandidate): number => {
    let best = 0;
    for (const [src, raw] of Object.entries(c.bySource)) {
      const cap = bySourceMax.get(src) ?? Math.max(1, raw);
      const base = (Math.log10(Math.max(1, raw) + 1) / Math.log10(cap + 1)) * 100;
      const weighted = isRegionalEdition && REGIONAL_COLLECTORS.has(src) ? base * 2.2 : base;
      if (weighted > best) best = weighted;
    }
    return best + Math.max(0, c.sources.length - 1) * 35;
  };
  return [...picked]
    .sort((a, b) => normalizedCandidateScore(b) - normalizedCandidateScore(a))
    .map((c, i) => {
      const regionalTag =
        isRegionalEdition && c.sources.some((s) => REGIONAL_COLLECTORS.has(s))
          ? " [REGIONAL]"
          : "";
      return `${i + 1}. ${c.title}${regionalTag} — sources: ${c.sources.join(", ")}; score ${Math.round(normalizedCandidateScore(c))} (raw weight ${c.weight})${c.hint ? `; context: "${c.hint}"` : ""}`;
    })
    .join("\n");
}

/**
 * Run the synthesis pass for one edition. Returns items (ranked here) plus
 * which model produced them; null model = deterministic fallback was used.
 */
export async function synthesizeBoard(
  incoming: TrendCandidate[],
  stories: ReportEvent[],
  geo?: TrendGeo,
): Promise<{ items: TrendItem[]; model: string | null }> {
  // Hygiene first, before the model sees anything. Google Trends and Wikipedia
  // pageviews answer "what did people search for", which on any given day
  // includes tennis fixtures, celebrity ages and Wikipedia housekeeping — the
  // audit found all three sitting in "what the world is moving on". Filtering
  // here rather than at render time also stops the collector's candidate window
  // from being spent on subjects no founder brief should carry.
  const candidates = incoming.filter((c) => !isOffTopicTrend(c.title, c.hint));
  const pool = new Map(candidates.map((c) => [c.key, c]));
  if (candidates.length === 0) return { items: [], model: null };

  const todayUtc = new Date().toISOString().slice(0, 10);
  const isRegional = Boolean(geo && geo.id !== "global");
  const edition = geo
    ? isRegional
      ? `Current UTC date: ${todayUtc}\nMacro-Region Edition: ${geo.label} (${geo.id}) — ${geo.regionSummary ?? geo.langName}. Regional collectors (Google Trends, localized Google News, Wikipedia) are marked [REGIONAL]. Select at least 8 of 12 items from [REGIONAL] political, economic, regulatory, energy, and tech signals specific to ${geo.label}; use at most 4 global-only Hacker News/NewsNow items unless they directly impact this region.`
      : `Current UTC date: ${todayUtc}\nEdition: ${geo.label} (${geo.id}) — ${geo.regionSummary ?? geo.langName}. Balance frontier tech, AI, cybersecurity, startups, and major global politics/macroeconomic catalysts.`
    : `Current UTC date: ${todayUtc}`;
  const user = `${edition}\n\nCandidate topics (combined mention weights across sources):\n\n${candidateBlock(candidates, geo)}\n\nReturn JSON: { "items": [ { "title": <exact candidate title>, "category", "summary" (exactly 2 sentences), "analysis" (3-4 substantive sentences on what drove this, who is impacted, and why it could succeed or reshape the next 90 days), "momentum", "whyNow" } ] } — at most 12 items, best first.`;

  const res = await chatJSON<{ items?: LlmItem[] }>(SYSTEM, user, {
    temperature: 0.3,
    maxTokens: 2400,
    validate: (parsed) => Array.isArray(parsed.items) && parsed.items.length > 0,
  });

  if (res?.data.items?.length) {
    const seen = new Set<string>();
    const items: TrendItem[] = [];
    for (const raw of res.data.items) {
      const item = validateLlmItem(raw, pool);
      if (!item || seen.has(item.key)) continue;
      seen.add(item.key);
      item.storyIds = relatedArchiveStories(item, stories);
      items.push(item);
      if (items.length >= 12) break;
    }
    if (items.length >= 3) {
      items.forEach((it, i) => (it.rank = i + 1));
      return { items, model: res?.model ?? null };
    }
  }
  return { items: deterministicBoard(candidates, stories), model: null };
}

/**
 * Fallback board: rank by combined weight, categorize by keyword map, and
 * write honest machine summaries. Labeled deterministic on the page.
 */
const CATEGORY_KEYWORDS: [RegExp, string][] = [
  [/\b(ai|gpt|llm|openai|anthropic|gemini|model|copilot)\b/i, "AI"],
  [/\b(cybercrime|scam|fraud|identity theft|product recall|cpsc|elder fraud|impersonat|user safety)\b/i, "Fraud & User Safety"],
  [/\b(galaxy|galaxies|exoplanet|supernova|james webb|jwst|hubble|black hole|astrophys|eclipse|meteor|archaeolog|fossil)\b/i, "Cosmos & Discoveries"],
  [/\b(religion|religious|interfaith|ramadan|hajj|easter|diwali|hanukkah|vatican|pope|pilgrimage|church|mosque|synagogue)\b/i, "Religion & Culture"],
  [/\b(insurance|reinsurance|insurtech|underwriting|supply chain|freight|factory|manufacturing|retailer|mortgage|housing)\b/i, "Insurance & Industries"],
  [/\b(cyber|hack|breach|ransom|malware|phish|vulnerab|zero-day)\b/i, "Cybersecurity"],
  [/\b(bitcoin|crypto|ethereum|blockchain|token|stablecoin|defi)\b/i, "Web3 & Crypto"],
  [/\b(crude oil|gold price|bullion|copper|lithium|natural gas|lng|uranium|opec|commodit)\b/i, "Commodities & Trade"],
  [/\b(s&p 500|nasdaq|dow jones|wall street|stock market|earnings|treasury yield|rate cut|rate hike|etf inflow|fed funds|sec )\b/i, "Stocks & Markets"],
  [/\b(immigra|migration|visa|h-1b|population|fertility|demographic|census|ircc)\b/i, "Demographics & Migration"],
  [/\b(job opening|labor market|payroll|unemployment|hiring|workforce|wage growth|jolts)\b/i, "Jobs & Careers"],
  [/\b(small business|sba |grant opportunity|federal contract|procurement|business opportunity)\b/i, "Business Opportunities"],
  [/\b(pew research|our world in data|fred |economic indicator|survey finds|data analytics|gao report)\b/i, "Data & Analytics"],
  [/\b(motivation|resilience|mindset|mental model|burnout|leadership)\b/i, "Motivation & Mindset"],
  [/\b(game|gaming|playstation|xbox|nintendo|steam)\b/i, "Gaming"],
  [/\b(rocket|nasa|spacex|orbit|satellite|mars|moon)\b/i, "Space"],
  [/\b(startup|funding|launch|seed series|ipo)\b/i, "Startups & Products"],
  [/\b(iphone|android|samsung|apple|google|gadget|laptop|gpu)\b/i, "Consumer Tech"],
  [/\b(climate|carbon|energy|solar|emission)\b/i, "Climate & Energy"],
  [/\b(election|senate|congress|president|minister|vote|parliament|white house|supreme court|tariff|sanction|ceasefire|diplomat|geopolit|legislation|executive order|treaty|central bank|trade war)\b/i, "Politics"],
];

export function categoryForKeyword(title: string): string {
  for (const [re, cat] of CATEGORY_KEYWORDS) if (re.test(title)) return cat;
  return "Other";
}

export function deterministicBoard(
  candidates: TrendCandidate[],
  stories: ReportEvent[],
): TrendItem[] {
  // Belt and braces: the fallback board is also reachable from paths that did
  // not pass through the pool filter above.
  const ranked = candidates
    .filter((c) => !isOffTopicTrend(c.title, c.hint))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 12);
  return ranked.map((c, i) => {
    const category = categoryForKeyword(c.title);
    const evidenceNotes = buildEvidenceNotes(c);
    const item: TrendItem = {
      key: c.key,
      rank: i + 1,
      title: c.title,
      category,
      summary: `Mentioned across ${c.sources.join(", ")} with a combined weight of ${c.weight.toLocaleString()}. Ranked by raw collection counts while the synthesis model is unavailable.`,
      analysis: `${c.title} surfaced under ${category} across ${c.sources.join(", ")} (combined weight ${c.weight.toLocaleString()}).${c.hint ? ` Context noted: ${c.hint}.` : ""} Follow linked coverage and next-cycle board movement to verify whether attention translates into sustained policy, product, or market action.`,
      evidenceNotes,
      momentum: i < 3 ? "surging" : "rising",
      mentions: mentionsFor(c),
      storyIds: [],
    };
    item.storyIds = relatedArchiveStories(item, stories);
    return item;
  });
}
