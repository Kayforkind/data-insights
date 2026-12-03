import { categoryColor, primaryCategory } from "./categories";
import { isRealAssessment } from "./enrich";
import { FAMILIES, familyCounts, sourceFamily, type SignalFamily } from "./signalViz";
import { trendMatchScore } from "./trendCrossLinks";
import type { TrendBoard, TrendItem } from "./trendPulseStore";
import type { SourceId } from "./types";
import { SOURCES } from "./types";
import type { ReportEvent } from "./types";
import type { TrendEntry } from "./trends";

/**
 * The day's stories, as stories — with their own facts attached (pure).
 *
 * The trends desk used to open with instruments about topics: a quadrant, a
 * ring, a leaderboard of topic names. Those answered "what is accelerating?"
 * but never answered "what actually happened?", which is the only question a
 * reader arrives with. This module turns the same archive read into a board of
 * real stories, each carrying:
 *
 *   1. the facts we hold about it — our own assessment (summary, key points,
 *      why it matters), labelled with the model that wrote it and how
 *      confident the engine is, or our classification when no assessment
 *      exists yet;
 *   2. why it is rising — its fastest-moving topic's measured momentum, which
 *      is never invented and never compared across topics;
 *   3. how corroborated it is — how many of the five channel families carry
 *      that topic, and which other sources are running the same story.
 *
 * Selection is a *weight*, not a filter, and the weight is one documented
 * formula: momentum, reinforced by channel corroboration, with a small bonus
 * for holding a place on the live wire board. A topic cap keeps the board from
 * spending its whole lead on one running story, because "why is this repeated"
 * is the failure mode of a story-first layout.
 */

const WINDOW_MS = 24 * 3_600_000;

/** Each extra channel family carrying a topic is worth 12% of its momentum. */
const CORROBORATION_BONUS = 0.12;

/** The live board's top rank is worth 0.3 of a momentum point; the last, none. */
const WIRE_BONUS = 0.3;

export type FactOrigin = "assessment" | "classification" | "feed";

export interface StoryFact {
  /** The fact itself, in our own words. */
  text: string;
  /**
   * Where the line came from. Printed on the card: we never let our
   * classification pass as an assessment, or a feed teaser pass as ours.
   */
  origin: FactOrigin;
}

export interface StoryChannel {
  id: SignalFamily;
  label: string;
  color: string;
  /** Stories on this topic from that family, in the window. */
  count: number;
}

export interface StoryTopicRead {
  name: string;
  color: string;
  /** Stories on the topic in the last 24h. */
  recent: number;
  /** The topic's own six-day average day. */
  baseline: number;
  /** recent / baseline. */
  momentum: number;
}

export interface BoardStory {
  story: ReportEvent;
  /** The section it is filed under (primary first), with its house colour. */
  section: { label: string; color: string };
  /** The fastest-moving of its topics — null when none is measurable today. */
  topic: StoryTopicRead | null;
  /** What happened. */
  what: StoryFact;
  /** Why it matters — only from a real assessment; null when we have none. */
  why: StoryFact | null;
  /** Concrete facts: our assessment's key points, else the publisher's teaser. */
  facts: StoryFact[];
  /** Provenance of the assessment, so the card can label it honestly. */
  assessment: { model: string; confidence: string; impactScore: number } | null;
  /** How much we actually have to go on — printed as "what we know". */
  basis: ReportEvent["contentBasis"];
  /** The five channel families carrying the topic, busiest first. */
  channels: StoryChannel[];
  /** How many families corroborate the topic (0–5). */
  corroboration: number;
  /** Other sources running the same story (cross-source dedup at ingest). */
  alsoOn: { id: SourceId; label: string }[];
  /** Its place on the live wire board, when the board carries it. */
  wire: {
    rank: number;
    /** Places climbed since the previous board; null when it is new. */
    delta: number | null;
    momentum: string;
    whyNow?: string;
    href: string;
  } | null;
  /** Selection weight — momentum, corroboration, wire place. Not printed. */
  weight: number;
}

export interface BoardStoryOptions {
  /** How many stories to return, lead included. */
  limit?: number;
  /** Most stories from one topic — the anti-repetition rule. */
  perTopic?: number;
  now?: number;
}

/** A title key for de-duplication: lowercase, letters and digits only. */
function titleKey(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * The topic carrying a story: the fastest-moving of its topics that has any
 * volume today. A story can be filed under several topics and the reader is
 * owed the one that actually explains why it is on the board.
 */
function leadingTopic(story: ReportEvent, byTopic: ReadonlyMap<string, TrendEntry>): TrendEntry | null {
  let best: TrendEntry | null = null;
  for (const name of story.topics) {
    const entry = byTopic.get(name);
    if (!entry || entry.recent <= 0) continue;
    if (
      !best ||
      entry.momentum > best.momentum ||
      (entry.momentum === best.momentum && entry.recent > best.recent)
    ) {
      best = entry;
    }
  }
  return best;
}

/**
 * The facts we hold about a story, each line carrying its own provenance.
 *
 * The gate is `isRealAssessment`: the deterministic fallback is stored with a
 * current schema version, so it looks like an assessment to every caller that
 * only checks for one — but its "significance" is the classified `why`
 * placeholder and its "key points" are templated prompts. Printing those as
 * findings would be the most embarrassing thing this desk could do, so they
 * are treated as no assessment at all, and the card falls back to what is
 * genuinely ours (topic, section, impact) plus what is genuinely theirs (the
 * publisher's teaser), each labelled.
 */
function factsFor(story: ReportEvent): {
  what: StoryFact;
  why: StoryFact | null;
  facts: StoryFact[];
  assessment: BoardStory["assessment"];
} {
  const enrichment = story.enrichment;
  const real = isRealAssessment(enrichment) ? enrichment : null;

  if (real) {
    const keyPoints = real.keyPoints.filter((point) => point.trim().length > 0);
    return {
      what: { text: real.summary, origin: "assessment" },
      why: real.significance ? { text: real.significance, origin: "assessment" } : null,
      facts: keyPoints.map((text) => ({ text, origin: "assessment" as const })),
      assessment: {
        model: real.model,
        confidence: real.confidence,
        impactScore: real.impactScore,
      },
    };
  }

  // No real assessment yet. We hold the headline, our own classification, and
  // whatever the publisher put in their feed — never more than that, and the
  // card says which of the three it is showing.
  return {
    what: story.excerpt
      ? { text: story.excerpt, origin: "feed" }
      : { text: story.what || story.summary || story.title, origin: "classification" },
    why: null,
    facts: [],
    assessment: null,
  };
}

/** Which families carry a topic in the window, busiest first. */
function channelsForTopic(
  stories: readonly ReportEvent[],
  topic: string,
  now: number,
): StoryChannel[] {
  const counts = familyCounts(
    stories.filter((s) => s.topics.includes(topic as ReportEvent["topics"][number]) && now - s.publishedAt < WINDOW_MS),
  );
  return FAMILIES.map((family) => ({
    id: family.id,
    label: family.label,
    color: family.color,
    count: counts[family.id] ?? 0,
  }))
    .filter((channel) => channel.count > 0)
    .sort((a, b) => b.count - a.count);
}

const WIRE_STOP = new Set([
  "the", "and", "for", "are", "was", "were", "been", "with", "from", "that",
  "this", "how", "what", "why", "who", "after", "before", "over", "into",
  "about", "amid", "says", "said", "reports", "report", "will", "its", "his",
  "her", "their", "have", "has", "had", "not", "but", "all", "can", "may",
  "new", "out", "off", "own", "same", "than", "too", "very", "just", "also",
]);

function wireKeyTokenCount(key: string): number {
  return key
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !/^\d{4}$/.test(t) && !WIRE_STOP.has(t)).length;
}

/** The live board item a story relates to, strongest match first. */
function wireFor(story: ReportEvent, board: TrendBoard | null): BoardStory["wire"] {
  if (!board || board.items.length === 0) return null;
  const direct = board.items.find((item) => item.storyIds?.includes(story.id));
  if (direct) {
    return {
      rank: direct.rank,
      delta: direct.prevRank === undefined ? null : direct.prevRank - direct.rank,
      momentum: direct.momentum,
      whyNow: direct.whyNow,
      href: `/trends/${encodeURIComponent(direct.key)}?geo=${board.geo}`,
    };
  }
  const entities = story.enrichment?.entities ?? [];
  let best: { item: TrendItem; shared: number } | null = null;
  for (const item of board.items) {
    const score = trendMatchScore(story.title, item.key, entities);
    const meaningful = score.sample.filter((t) => !/^\d{4}$/.test(t));
    if (meaningful.length === 0) continue;
    const keyTokens = Math.max(1, wireKeyTokenCount(item.key));
    const ok =
      keyTokens <= 2
        ? meaningful.length >= 1 && meaningful.length / keyTokens >= 0.5
        : meaningful.length >= 2 && meaningful.length / keyTokens >= 0.25;
    if (!ok) continue;
    if (
      !best ||
      meaningful.length > best.shared ||
      (meaningful.length === best.shared && item.rank < best.item.rank)
    ) {
      best = { item, shared: meaningful.length };
    }
  }
  if (!best) return null;
  const { item } = best;
  return {
    rank: item.rank,
    delta: item.prevRank === undefined ? null : item.prevRank - item.rank,
    momentum: item.momentum,
    whyNow: item.whyNow,
    href: `/trends/${encodeURIComponent(item.key)}?geo=${board.geo}`,
  };
}

/**
 * The board: the day's stories, strongest first.
 *
 * Ordering is a weight, and the weight is printed nowhere — it exists so the
 * page can rank honestly without a chart. Ties fall back to the newsroom
 * order: the busier topic, then the better corroborated, then the newer.
 */
export function boardStories(
  stories: readonly ReportEvent[],
  entries: readonly TrendEntry[],
  board: TrendBoard | null,
  { limit = 9, perTopic = 2, now = Date.now() }: BoardStoryOptions = {},
): BoardStory[] {
  const byTopic = new Map(entries.map((entry) => [entry.topic, entry]));
  const boardSize = board?.items.length ?? 0;

  const rows: BoardStory[] = [];
  const seenTitles = new Set<string>();

  for (const story of stories) {
    if (now - story.publishedAt >= WINDOW_MS) continue;
    const key = titleKey(story.title);
    if (seenTitles.has(key)) continue;

    const entry = leadingTopic(story, byTopic);
    if (!entry) continue; // nothing measurable to say about why it is here

    const channels = channelsForTopic(stories, entry.topic, now);
    const corroboration = channels.length;
    const wire = wireFor(story, board);
    const weight =
      entry.momentum * (1 + CORROBORATION_BONUS * Math.max(0, corroboration - 1)) +
      (wire && boardSize > 1 ? WIRE_BONUS * (1 - (wire.rank - 1) / boardSize) : 0);

    const { what, why, facts, assessment } = factsFor(story);
    const section = primaryCategory(story.categories ?? []);

    rows.push({
      story,
      section: { label: section, color: categoryColor(section) },
      topic: {
        name: entry.topic,
        color: entry.color ?? categoryColor(section),
        recent: entry.recent,
        baseline: entry.baseline,
        momentum: entry.momentum,
      },
      what,
      why,
      facts,
      assessment,
      basis: story.contentBasis,
      channels,
      corroboration,
      alsoOn: (story.alsoOn ?? []).map((id) => ({ id, label: SOURCES[id]?.label ?? id })),
      wire,
      weight,
    });
    seenTitles.add(key);
  }

  rows.sort(
    (a, b) =>
      b.weight - a.weight ||
      (b.topic?.recent ?? 0) - (a.topic?.recent ?? 0) ||
      b.corroboration - a.corroboration ||
      b.story.publishedAt - a.story.publishedAt,
  );

  // The anti-repetition rule: at most `perTopic` stories per topic, so one
  // running story cannot fill the board and make it look like a loop. Also
  // prevent duplicate wire-rank badges across unrelated cards on the board.
  const used = new Map<string, number>();
  const usedWireRanks = new Set<number>();
  const picked: BoardStory[] = [];
  for (const row of rows) {
    if (picked.length >= limit) break;
    const topic = row.topic?.name ?? "";
    const count = used.get(topic) ?? 0;
    if (count >= perTopic) continue;
    used.set(topic, count + 1);
    if (row.wire && usedWireRanks.has(row.wire.rank)) {
      picked.push({ ...row, wire: null });
    } else {
      if (row.wire) usedWireRanks.add(row.wire.rank);
      picked.push(row);
    }
  }
  return picked;
}

/** The family a source belongs to, re-exported so the card can label a picture. */
export { sourceFamily };
