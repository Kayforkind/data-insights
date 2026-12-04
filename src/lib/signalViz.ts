import { categoryColor } from "./categories";
import type { NewsCategory, ReportEvent, SourceId, Topic } from "./types";
import type { TrendBoard, TrendItem, TrendMentions } from "./trendPulseStore";
import type { TrendEntry } from "./trends";

/**
 * The trend desk's chart arithmetic (pure).
 *
 * The /trends page is built from instruments — channel mixes, rank flows,
 * sparklines, the ledger — and every number in them comes from here, so the
 * drawings can be reasoned about and tested without rendering anything. The
 * board's own arithmetic (which stories lead, and the facts they carry) lives
 * in `storyBoard`, which reads the mixes from this module.
 *
 * The organising idea: **trends are not just news**. Each story arrives on a
 * channel family — the trade press, product launches, developer attention,
 * social platforms, or research — and a topic that is rising on four of five
 * families is a different animal from one carried by a single outlet. The
 * families below are the honest partition of the 20 ingested sources; no
 * story is counted twice, and nothing is invented.
 */

export type SignalFamily = "news" | "products" | "code" | "social" | "research";

export interface FamilyMeta {
  id: SignalFamily;
  label: string;
  /** What this family actually watches — shown in the legend. */
  blurb: string;
  /** Fixed brand-free colour, legible on every theme. */
  color: string;
  sources: SourceId[];
}

/** The five channels, in the order they appear in every chart and legend. */
export const FAMILIES: FamilyMeta[] = [
  {
    id: "news",
    label: "News desks",
    blurb: "Trade, security, regulatory & general press",
    color: "#394f7d",
    sources: [
      "techcrunch", "verge", "engadget", "ieee-spectrum", "thehackernews",
      "spacenews", "endpoints", "stat-news", "gen-biotech", "canary-media",
      "carbon-brief", "defiant", "openai-news", "cisa-kev", "krebs-security",
      "bleepingcomputer", "arstechnica", "ftc-press", "npr-politics",
      "thehill", "politico", "bbc-world", "digg",
      "rest-of-world", "sifted", "nikkei-asia", "dw-world", "france24",
      "aljazeera", "scmp", "cna-asia", "fast-company",
      "federal-register", "sec-press", "fed-press", "fda-press",
      "energy-gov", "gao-reports", "uk-gov", "ecb-press", "eu-parliament",
      "un-news", "worldbank-news", "cnbc-finance", "marketwatch",
      "seeking-alpha", "coindesk", "cointelegraph", "decrypt",
      "investing-comm", "oilprice", "eia-energy", "bls-latest",
      "canada-ircc", "sba-fedreg", "entrepreneur", "psyche-aeon",
      "religion-news", "vatican-news", "ftc-scams", "doj-press",
      "dark-reading", "malwarebytes", "cpsc-recalls", "insurance-jrnl",
      "artemis-ins", "supplychain-dive", "mfg-dive", "retail-dive",
      "healthcare-dive", "housingwire",
      "abc-au", "rba-au", "disrupt-africa", "african-biz",
      "latamlist", "mercopress", "thehindu-tech", "inc42",
      "rbi-press", "ec-press", "statescoop", "routefifty",
    ],
  },
  {
    id: "products",
    label: "Products",
    blurb: "Launches, job openings and maker releases",
    color: "#16a34a",
    sources: ["producthunt", "hn-jobs"],
  },
  {
    id: "code",
    label: "Developer attention",
    blurb: "What builders and engineering teams ship",
    color: "#6e40c9",
    sources: ["hackernews", "github", "cloudflare-blog", "github-blog", "lobsters", "simon-willison"],
  },
  {
    id: "social",
    label: "Social platforms",
    blurb: "Reddit, YouTube, Instagram",
    color: "#e1306c",
    sources: ["reddit", "youtube", "instagram"],
  },
  {
    id: "research",
    label: "Research",
    blurb: "Preprints, frontier labs & engineering journals",
    color: "#0891b2",
    sources: [
      "arxiv-ai", "arxiv-robotics", "deepmind-blog", "huggingface-blog",
      "mit-tech-review", "nature-news", "quanta", "phys-org",
      "nist-news", "nsf-news", "pew-research", "ourworldindata",
      "census-gov", "fred-blog", "prb-pop", "pew-religion", "conv-religion",
      "nasa-universe", "nasa-breaking", "universe-today", "earthsky",
      "sciencedaily-sp", "sciencedaily-top", "smithsonian-sci",
      "cern-courier", "eso-space",
    ],
  },
];

const FAMILY_OF: Map<SourceId, SignalFamily> = new Map(
  FAMILIES.flatMap((family) => family.sources.map((source) => [source, family.id] as const)),
);

export function familyMeta(id: SignalFamily): FamilyMeta {
  return FAMILIES.find((family) => family.id === id) ?? FAMILIES[0];
}

/** Which family a feed belongs to (unknown sources fall to the news desk). */
export function sourceFamily(id: SourceId): SignalFamily {
  return FAMILY_OF.get(id) ?? "news";
}

// ---------------------------------------------------------------------------
// Mixes — "where is this coming from?"
// ---------------------------------------------------------------------------

export interface MixSegment {
  id: SignalFamily;
  label: string;
  color: string;
  count: number;
  /** 0–1 share of the row's total. */
  share: number;
}

export interface MixRow {
  /** What the row describes (a topic, a desk, "all stories"). */
  label: string;
  total: number;
  segments: MixSegment[];
  /** The family carrying most of it — the one-line read of the row. */
  leader: SignalFamily | null;
}

/** Build one 100%-stacked row from per-family counts. */
export function mixRow(label: string, counts: Partial<Record<SignalFamily, number>>): MixRow {
  const total = FAMILIES.reduce((sum, family) => sum + (counts[family.id] ?? 0), 0);
  const segments = FAMILIES.map((family) => {
    const count = counts[family.id] ?? 0;
    return {
      id: family.id,
      label: family.label,
      color: family.color,
      count,
      share: total > 0 ? count / total : 0,
    };
  });
  const leader = segments.reduce<MixSegment | null>(
    (best, segment) => (segment.count > 0 && (!best || segment.count > best.count) ? segment : best),
    null,
  );
  return { label, total, segments, leader: leader?.id ?? null };
}

/** Count stories per family. */
export function familyCounts(
  stories: readonly ReportEvent[],
): Partial<Record<SignalFamily, number>> {
  const counts: Partial<Record<SignalFamily, number>> = {};
  for (const story of stories) {
    const family = sourceFamily(story.source);
    counts[family] = (counts[family] ?? 0) + 1;
  }
  return counts;
}

export interface TopicMix extends MixRow {
  topic: string;
  /** Momentum from computeTrends — the row order is by this. */
  momentum: number;
  recent: number;
  color?: string;
}

/**
 * One mix row per topic: which families are actually carrying it in the
 * window. Rows with no stories are dropped, so a chart never shows an empty
 * bar pretending to be a trend.
 */
export function topicMixes(
  stories: readonly ReportEvent[],
  entries: readonly TrendEntry[],
  windowMs = 24 * 3_600_000,
  now = Date.now(),
): TopicMix[] {
  return entries
    .map((entry) => {
      const matching = stories.filter(
        (story) =>
          story.topics.includes(entry.topic as Topic) && now - story.publishedAt < windowMs,
      );
      return {
        ...mixRow(entry.topic, familyCounts(matching)),
        topic: entry.topic,
        momentum: entry.momentum,
        recent: entry.recent,
        color: entry.color,
      };
    })
    .filter((row) => row.total > 0);
}

// ---------------------------------------------------------------------------
// Wire-board mention channels
// ---------------------------------------------------------------------------

export interface MentionChannel {
  id: string;
  label: string;
  color: string;
  count: number;
}

/**
 * The evidence channels of one wire item, in a fixed order. `newsnow` is the
 * product/games hot-list collector, `hackernews` developer attention, and so
 * on — the same "not just news" idea, one level deeper.
 */
export const MENTION_CHANNELS: { id: keyof TrendMentions; label: string; color: string }[] = [
  { id: "gnews", label: "News", color: "#394f7d" },
  { id: "newsnow", label: "Products", color: "#16a34a" },
  { id: "hackernews", label: "Developers", color: "#6e40c9" },
  { id: "reddit", label: "Reddit", color: "#e1306c" },
  { id: "youtube", label: "YouTube", color: "#e11d48" },
  { id: "google", label: "Search", color: "#4285f4" },
  { id: "wikipedia", label: "Wikipedia", color: "#64748b" },
  { id: "archive", label: "Our desk", color: "#b88b3d" },
];

/** Channels that reported this item, biggest first. Empty when the board is degraded. */
export function itemChannels(item: TrendItem): MentionChannel[] {
  const channels = MENTION_CHANNELS.map((channel) => ({
    ...channel,
    count: item.mentions?.[channel.id] ?? 0,
  })).filter((channel) => channel.count > 0);
  return channels.sort((a, b) => b.count - a.count);
}

/** How many independent channels corroborate an item. */
export function channelCount(item: TrendItem): number {
  return itemChannels(item).length;
}

// ---------------------------------------------------------------------------
// Rank flow — risers and fallers
// ---------------------------------------------------------------------------

export interface Movement {
  risers: { item: TrendItem; places: number }[];
  fallers: { item: TrendItem; places: number }[];
  fresh: TrendItem[];
  steady: TrendItem[];
}

/** Split a board into what climbed, what slipped, what is new, what held. */
export function rankMovement(items: readonly TrendItem[]): Movement {
  const risers: Movement["risers"] = [];
  const fallers: Movement["fallers"] = [];
  const fresh: TrendItem[] = [];
  const steady: TrendItem[] = [];
  for (const item of items) {
    if (item.prevRank === undefined) {
      fresh.push(item);
      continue;
    }
    const places = item.prevRank - item.rank;
    if (places > 0) risers.push({ item, places });
    else if (places < 0) fallers.push({ item, places: Math.abs(places) });
    else steady.push(item);
  }
  risers.sort((a, b) => b.places - a.places);
  fallers.sort((a, b) => b.places - a.places);
  return { risers, fallers, fresh, steady };
}

// ---------------------------------------------------------------------------
// Series — sparklines and rank timelines
// ---------------------------------------------------------------------------

/** Daily story counts for the last `days` days, oldest first. */
export function dailySeries(
  stories: readonly ReportEvent[],
  days = 7,
  filter: (story: ReportEvent) => boolean = () => true,
  now = Date.now(),
): number[] {
  const series = new Array<number>(days).fill(0);
  for (const story of stories) {
    if (!filter(story)) continue;
    const ageDays = Math.floor((now - story.publishedAt) / 86_400_000);
    if (ageDays >= 0 && ageDays < days) series[days - 1 - ageDays] += 1;
  }
  return series;
}

export interface RankSeries {
  key: string;
  title: string;
  color: string;
  /** Rank per history entry (oldest first); null when off the board. */
  ranks: (number | null)[];
  bestRank: number;
  /** True when the item is on the current board. */
  live: boolean;
}

const TREND_KEY_STOP = new Set([
  "the", "and", "for", "with", "from", "that", "this", "into", "over", "after",
  "says", "said", "are", "was", "were", "has", "have", "had", "not", "but",
  "new", "how", "why", "what", "who", "its", "his", "her", "their", "about",
]);

function trendKeyTokens(key: string): Set<string> {
  return new Set(
    key
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length > 2 && !/^\d{4}$/.test(t) && !TREND_KEY_STOP.has(t)),
  );
}

/** True when two trend keys describe the same ongoing story despite minor headline drift. */
export function sameTrendTopic(aKey: string, bKey: string): boolean {
  if (aKey === bKey) return true;
  const a = trendKeyTokens(aKey);
  const b = trendKeyTokens(bKey);
  if (a.size < 2 || b.size < 2) return false;
  let shared = 0;
  for (const t of a) if (b.has(t)) shared++;
  return shared >= 2 && shared / Math.min(a.size, b.size) >= 0.5;
}

/**
 * Rank over time for the items on the current board, oldest board first.
 * Snapshots are sorted by their own timestamps rather than trusting the
 * caller's order, so a store that lists newest-first and one that lists
 * oldest-first both draw the same chart.
 * A null is an item that dropped off the board — drawn as a gap, never as a
 * line through zero, which would imply a rank the item never held.
 */
export function rankTimeline(
  history: readonly TrendBoard[],
  items: readonly TrendItem[],
  limit = 6,
): { series: RankSeries[]; boards: number } {
  const boards = [...history].sort((a, b) => a.generatedAt - b.generatedAt);
  const series = items.slice(0, limit).map((item) => {
    const ranks = boards.map((board) => {
      const exact = board.items.find((candidate) => candidate.key === item.key);
      if (exact) return exact.rank;
      const itemTokens = trendKeyTokens(item.key);
      if (itemTokens.size < 2) return null;
      let best: { rank: number; shared: number } | null = null;
      for (const candidate of board.items) {
        if (!sameTrendTopic(item.key, candidate.key)) continue;
        const candTokens = trendKeyTokens(candidate.key);
        let shared = 0;
        for (const t of itemTokens) if (candTokens.has(t)) shared++;
        if (!best || shared > best.shared || (shared === best.shared && candidate.rank < best.rank)) {
          best = { rank: candidate.rank, shared };
        }
      }
      return best ? best.rank : null;
    });
    const present = ranks.filter((rank): rank is number => rank !== null);
    return {
      key: item.key,
      title: item.title,
      color: categoryColor(item.category as NewsCategory),
      ranks,
      bestRank: present.length > 0 ? Math.min(...present) : item.rank,
      live: true,
    };
  });
  return { series, boards: boards.length };
}

/** Max of a series, floored at 1 so a flat-zero sparkline still has a scale. */
export function seriesMax(values: readonly number[]): number {
  return Math.max(1, ...values);
}

// ---------------------------------------------------------------------------
// The tape — the live band under the masthead
// ---------------------------------------------------------------------------

export interface TapeRow {
  id: string;
  label: string;
  href: string;
  color: string;
  /** Recent / baseline. */
  momentum: number;
  /** Stories in the last 24h. */
  recent: number;
  /** Daily volume, oldest first — drawn as the row's sparkline. */
  series: number[];
}

/**
 * The rows of the ticker tape: the tracked topics, fastest first.
 *
 * A tape is read as a list of quotes, so the order IS the information — it is
 * momentum-descending, and a topic only appears once. Topics with too little
 * history to have a series are back-filled by volume (fastest first, then
 * busiest), so a quiet day still shows a tape rather than an empty band; the
 * caller is told which is which only by the numbers it prints.
 */
export function tapeRows(
  entries: readonly TrendEntry[],
  stories: readonly ReportEvent[],
  { limit = 14, days = 7, now = Date.now() }: { limit?: number; days?: number; now?: number } = {},
): TapeRow[] {
  const withSeries = entries.filter((entry) => entry.recent > 0);
  const ordered = [...withSeries].sort(
    (a, b) => b.momentum - a.momentum || b.recent - a.recent || a.topic.localeCompare(b.topic),
  );
  return ordered.slice(0, limit).map((entry) => ({
    id: entry.topic,
    label: entry.topic,
    href: `/topics/${entry.topic.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    color: entry.color ?? "#394f7d",
    momentum: entry.momentum,
    recent: entry.recent,
    series: dailySeries(
      stories,
      days,
      (story) => story.topics.includes(entry.topic as Topic),
      now,
    ),
  }));
}

// ---------------------------------------------------------------------------
// The momentum ledger
// ---------------------------------------------------------------------------

export interface LedgerScale {
  /** The value the widest bar is drawn against. */
  max: number;
  /** Axis ticks from 0 to max, for the row chart's ruler. */
  ticks: number[];
}

/**
 * One shared scale for the momentum ledger.
 *
 * Topics and sections are drawn in the same chart, so they must share one
 * ruler — two charts that "both go to 100%" cannot be compared by eye, which
 * is the only thing a row chart is for.
 *
 * The ruler is set by the bars it draws, i.e. by today's counts, because a
 * broad section's usual day can be several times the busiest topic's and would
 * otherwise squash every bar into a sliver. Baselines that run past the ruler
 * are marked as off-scale by `trackMark` rather than silently clipped or
 * allowed to dictate the axis.
 */
export function ledgerScale(entries: readonly TrendEntry[]): LedgerScale {
  const peak = Math.max(1, ...entries.map((entry) => entry.recent));

  // Candidate rulers are the human steps — 1, 2, 5, 10, 20, 25, 50 — laid out
  // over four, five or six divisions, and the one with the least headroom wins.
  // A fixed four divisions was the first attempt and it wasted half the track
  // whenever the busiest row was 21 stories and the ruler had to reach 40.
  const magnitude = 10 ** Math.floor(Math.log10(peak));
  const steps = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10].map((factor) => factor * magnitude);
  // Story counts are whole numbers, so a ruler of halves would be noise: above
  // two stories the steps are integers. A very quiet day still gets a ruler
  // that reaches 2, so the bars are not all pinned to the frame.
  const minimum = peak < 2 ? 2 : peak;
  const integerOnly = peak >= 2;
  const candidates: { step: number; divisions: number; max: number }[] = [];
  for (const step of steps) {
    if (integerOnly && !Number.isInteger(step)) continue;
    for (const divisions of [4, 5, 6]) {
      const max = step * divisions;
      if (max >= minimum - 1e-9) candidates.push({ step, divisions, max });
    }
  }
  // Prefer the tightest ruler; break ties towards whole-number ticks, then
  // towards fewer divisions so the axis stays quiet.
  candidates.sort(
    (a, b) =>
      a.max - b.max ||
      Number(Number.isInteger(b.step)) - Number(Number.isInteger(a.step)) ||
      a.divisions - b.divisions,
  );
  const best = candidates[0] ?? { step: magnitude, divisions: 4, max: magnitude * 4 };
  const ticks = Array.from({ length: best.divisions + 1 }, (_, index) =>
    Math.round(index * best.step * 1000) / 1000,
  );
  return { max: ticks[ticks.length - 1], ticks };
}

/**
 * Where a mark sits on a track, and whether it fits. A usual-day baseline that
 * exceeds the ruler is pinned to the end and flagged, so the drawing never
 * implies a distance it cannot show.
 */
export function trackMark(value: number, max: number): { pct: number; offScale: boolean } {
  if (!(max > 0)) return { pct: 0, offScale: value > 0 };
  return { pct: Math.max(0, Math.min(100, (value / max) * 100)), offScale: value > max };
}
