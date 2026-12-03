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

const SYSTEM = `You are the trends editor for Navigators Insights, a technology-and-world briefing site for technical founders and builders.
${HOUSE_VOICE}
You receive candidate topics with per-source mention weights (Google Trends, Google News, Wikipedia pageviews, Hacker News, Reddit, YouTube, Product Hunt / GitHub / Steam hot lists, and the site's own archive).
Pick and rank the items most worth a busy builder's attention RIGHT NOW, and explain each in exactly two sentences, in a factual briefing voice: open on the concrete fact, no throat-clearing.
Prioritize technology, AI, software, startups, cybersecurity, science, energy, hardware, and major market or policy shifts. Cap pure Wikipedia-only general-interest entries to at most 2 of 12 items, and NEVER pick celebrity obituaries, actor filmographies, sports fixtures, or entertainment trivia.
Each source is a different kind of attention (developer community, mass search, encyclopedia interest, builder launches). The board must reflect that mix: never draw more than 8 of 12 items from a single source, and when a source's top items are newsworthy, include them.
Hard rules:
- Only use the provided candidates. Never invent a topic, number, or event.
- A candidate may carry a context line (a launch tagline or platform blurb). Treat it as source-provided description, not as our summary — use it to understand the item, then write the summary in your own words.
- category must be exactly one of: ${NEWS_CATEGORIES.map((c) => c.id).join(" | ")}.
- momentum must be exactly one of: breaking, surging, rising.
- whyNow: one sentence grounding why it is trending today, based only on the evidence given.
- summary: exactly two sentences, no more.
- Write all summaries and whyNow lines in English, even when the source title is in another language; keep the topic's own name untranslated.`;

interface LlmItem {
  title?: string;
  category?: string;
  summary?: string;
  momentum?: string;
  whyNow?: string;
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
  const whyNow = raw.whyNow?.trim().slice(0, 240) || undefined;
  // Post-synthesis hygiene: bare Wikipedia names ("Michael Caine") only reveal
  // they are celebrity obituaries/filmographies once the model explains them.
  if (isOffTopicTrend(candidate.title, `${summary} ${whyNow ?? ""} ${candidate.hint ?? ""}`)) {
    return null;
  }
  return {
    key,
    rank: 0,
    title: candidate.title,
    category,
    summary,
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

function candidateBlock(candidates: TrendCandidate[]): string {
  // Fair-share window: each collector contributes its strongest signals
  // (weight-ordered within the source) round-robin style until 60 slots are
  // filled. Raw weight alone can't order the window — wikipedia pageviews
  // (~100k) dwarf HN points (~300) dwarf hot-list rank (≤30) — so both a
  // pure weight sort and a sort-then-cut starve whole surfaces.
  const bySource = new Map<string, TrendCandidate[]>();
  for (const c of candidates) {
    for (const s of c.sources) {
      const list = bySource.get(s);
      if (list) list.push(c);
      else bySource.set(s, [c]);
    }
  }
  for (const list of bySource.values()) list.sort((a, b) => b.weight - a.weight);
  const picked: TrendCandidate[] = [];
  const seen = new Set<string>();
  let exhausted = false;
  while (picked.length < 60 && !exhausted) {
    exhausted = true;
    for (const list of bySource.values()) {
      const next = list.shift();
      if (!next) continue;
      exhausted = false;
      if (seen.has(next.key)) continue;
      seen.add(next.key);
      picked.push(next);
      if (picked.length >= 60) break;
    }
  }
  const bySourceMax = new Map<string, number>();
  for (const [src, list] of bySource.entries()) {
    bySourceMax.set(src, Math.max(1, list[0]?.weight ?? 1));
  }
  const normalizedCandidateScore = (c: TrendCandidate): number => {
    let best = 0;
    for (const [src, raw] of Object.entries(c.bySource)) {
      const cap = bySourceMax.get(src) ?? Math.max(1, raw);
      const norm = (Math.log10(Math.max(1, raw) + 1) / Math.log10(cap + 1)) * 100;
      if (norm > best) best = norm;
    }
    return best + Math.max(0, c.sources.length - 1) * 35;
  };
  return [...picked]
    .sort((a, b) => normalizedCandidateScore(b) - normalizedCandidateScore(a))
    .map(
      (c, i) =>
        `${i + 1}. ${c.title} — sources: ${c.sources.join(", ")}; score ${Math.round(normalizedCandidateScore(c))}/100 (raw weight ${c.weight})${c.hint ? `; context: "${c.hint}"` : ""}`,
    )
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

  const edition = geo
    ? `Edition: ${geo.label} (${geo.id}). Regional sources reflect ${geo.langName}-language attention; global sources (Hacker News, Reddit, YouTube) are shared across editions. Prefer items with genuine regional signal when they are strong enough.`
    : "";
  const user = `${edition}\n\nCandidate topics (combined mention weights across sources):\n\n${candidateBlock(candidates)}\n\nReturn JSON: { "items": [ { "title": <exact candidate title>, "category", "summary" (2 sentences), "momentum", "whyNow" } ] } — at most 12 items, best first.`;

  const res = await chatJSON<{ items?: LlmItem[] }>(SYSTEM, user, {
    temperature: 0.3,
    maxTokens: 1600,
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
  [/\b(cyber|hack|breach|ransom|malware|phish|vulnerab|zero-day)\b/i, "Cybersecurity"],
  [/\b(bitcoin|crypto|ethereum|blockchain|token)\b/i, "Web3 & Crypto"],
  [/\b(game|gaming|playstation|xbox|nintendo|steam)\b/i, "Gaming"],
  [/\b(rocket|nasa|spacex|orbit|satellite|mars|moon)\b/i, "Space"],
  [/\b(startup|funding|launch|seed series|ipo)\b/i, "Startups & Products"],
  [/\b(iphone|android|samsung|apple|google|gadget|laptop|gpu)\b/i, "Consumer Tech"],
  [/\b(climate|carbon|energy|solar|emission)\b/i, "Climate & Energy"],
  [/\b(election|senate|congress|president|minister|vote)\b/i, "Politics"],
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
    const item: TrendItem = {
      key: c.key,
      rank: i + 1,
      title: c.title,
      category: categoryForKeyword(c.title),
      summary: `Mentioned across ${c.sources.join(", ")} with a combined weight of ${c.weight.toLocaleString()}. Ranked by raw collection counts while the synthesis model is unavailable.`,
      momentum: i < 3 ? "surging" : "rising",
      mentions: mentionsFor(c),
      storyIds: [],
    };
    item.storyIds = relatedArchiveStories(item, stories);
    return item;
  });
}
