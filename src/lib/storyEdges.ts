import type { ReportEvent } from "./types";

/**
 * Typed story edges (plan note 04 — vault: NavigatorsInsights).
 *
 * Upgrades the untyped `related.ts` score into *typed* connections: a sequel,
 * a contradiction, shared supply chain — each edge carries a reason or it
 * doesn't ship. Pure and testable; the LLM confirm pass and admin corrections
 * layer on top in a later phase.
 *
 * Edge types (plan note 04 §2):
 * - continuation    same event thread, later development
 * - contradiction   claims conflict
 * - context         older background that explains the new story
 * - consequence     A likely causes B (heuristic placeholder: flagged, not asserted)
 * - corroboration   independent sources, same claim
 * - supply-chain    entity overlap across different categories
 * - theme-sibling   same theme, different slice
 * - idea-echo       same idea sparked from both
 */

export type StoryEdgeType =
  | "continuation"
  | "contradiction"
  | "context"
  | "consequence"
  | "corroboration"
  | "supply-chain"
  | "theme-sibling"
  | "idea-echo";

export interface StoryEdge {
  from: string;
  to: string;
  type: StoryEdgeType;
  /** One-line reason printed in the UI — required, never empty. */
  reason: string;
  /** Heuristic confidence: strong heuristics → 0.8, weak → 0.5. */
  confidence: number;
  /** Who vouched for the edge beyond the heuristic, when known. */
  verified?: "llm" | "admin";
}

const DAY = 24 * 60 * 60 * 1000;

function entities(story: ReportEvent): string[] {
  const fromEnrichment = story.enrichment?.entities ?? [];
  const fromTitle = story.title.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2);
  return [...new Set([...fromEnrichment.map((e) => e.toLowerCase()), ...fromTitle])];
}

function sharedEntities(a: ReportEvent, b: ReportEvent): string[] {
  const setB = new Set(entities(b));
  return entities(a).filter((e) => setB.has(e));
}

function categories(a: ReportEvent): string[] {
  return (a.categories ?? []).map(String);
}

function sharedCategories(a: ReportEvent, b: ReportEvent): string[] {
  const setB = new Set(categories(b));
  return categories(a).filter((c) => setB.has(c));
}

function sharedTopics(a: ReportEvent, b: ReportEvent): string[] {
  const setB = new Set(a.topics.map(String));
  return b.topics.map(String).filter((t) => setB.has(t));
}

function isOlderContext(a: ReportEvent, b: ReportEvent): boolean {
  // `a` is context for `b` when it is meaningfully older.
  const ageDays = (b.publishedAt - a.publishedAt) / DAY;
  return ageDays >= 14;
}

/**
 * Corroboration short-circuit: the dedup layer (lib/dedup.ts) already proved
 * these titles describe the same story and recorded the syndicating sources in
 * `alsoOn`. Consume that verdict directly instead of re-deriving corroboration
 * from entity overlap — it is strictly better evidence.
 */
function syndicatedSources(a: ReportEvent, b: ReportEvent): string[] {
  const aOn = new Set(a.alsoOn ?? []);
  const bOn = new Set(b.alsoOn ?? []);
  const sources = new Set<string>();
  if (bOn.has(a.source)) sources.add(a.source);
  if (aOn.has(b.source)) sources.add(b.source);
  for (const s of aOn) if (bOn.has(s)) sources.add(s);
  return [...sources];
}

/** Type the edge between two stories; null when no honest edge exists. */
export function classifyEdge(a: ReportEvent, b: ReportEvent): StoryEdge | null {
  // Corroboration short-circuit: dedup already proved the syndication.
  const syndicated = syndicatedSources(a, b);
  if (syndicated.length > 0) {
    return {
      from: a.id, to: b.id, type: "corroboration",
      reason: `same story syndicated: also on ${syndicated.slice(0, 2).join(", ")}`,
      confidence: 0.9,
    };
  }

  // theme-sibling: strongest structural signal.
  const sharedThemeTopics = sharedTopics(a, b);
  // Entity + category overlap analysis.
  const overlap = sharedEntities(a, b);
  const sameCategories = sharedCategories(a, b).length > 0;
  const daysApart = Math.abs(a.publishedAt - b.publishedAt) / DAY;

  // corroboration: same story picked up by different sources near-simultaneously.
  if (a.source !== b.source && daysApart <= 2 && overlap.length >= 2 && sameCategories) {
    return {
      from: a.id, to: b.id, type: "corroboration",
      reason: `independent sources within ${Math.max(1, Math.round(daysApart))}d: ${overlap.slice(0, 2).join(" + ")}`,
      confidence: 0.8,
    };
  }

  // continuation: same entities, same category, recent, and a "development" tone token.
  const DEV_RE = /\b(update|second|third|follow-up|followup|later|after|amid|phase|round|response|verdict|ruling|announced)\b/i;
  if (overlap.length >= 2 && sameCategories && daysApart <= 10 && DEV_RE.test(b.title)) {
    return {
      from: a.id, to: b.id, type: "continuation",
      reason: `same thread, later development (${overlap.slice(0, 2).join(" + ")})`,
      confidence: 0.8,
    };
  }

  // contradiction: same entities, opposite sentiment.
  const sa = a.enrichment?.sentiment;
  const sb = b.enrichment?.sentiment;
  if (overlap.length >= 1 && sameCategories && sa && sb && sa !== sb && sa !== "neutral" && sb !== "neutral") {
    return {
      from: a.id, to: b.id, type: "contradiction",
      reason: `opposite assessments (${sa} vs ${sb}) on ${overlap[0]}`,
      confidence: 0.5,
    };
  }

  // context: older story explaining the new one, entity-linked.
  if (overlap.length >= 2 && isOlderContext(a, b) && sameCategories) {
    return {
      from: a.id, to: b.id, type: "context",
      reason: `background from ${new Date(a.publishedAt).toISOString().slice(0, 10)}: ${overlap.slice(0, 2).join(" + ")}`,
      confidence: 0.7,
    };
  }

  // supply-chain: entity overlap across different categories.
  if (overlap.length >= 1 && !sameCategories && daysApart <= 60) {
    return {
      from: a.id, to: b.id, type: "supply-chain",
      reason: `shared entity across desks: ${overlap[0]}`,
      confidence: 0.5,
    };
  }

  // theme-sibling: shared topics but nothing stronger applied.
  if (sharedThemeTopics.length >= 2) {
    return {
      from: a.id, to: b.id, type: "theme-sibling",
      reason: `shared topics: ${sharedThemeTopics.slice(0, 2).join(", ")}`,
      confidence: 0.5,
    };
  }

  return null;
}

/**
 * Edges for one story against candidates, deterministic order, capped.
 * `from` is always the newer story; `to` the comparison target.
 */
export function edgesForStory(story: ReportEvent, candidates: ReportEvent[], cap = 8): StoryEdge[] {
  const out: StoryEdge[] = [];
  const seen = new Map<string, StoryEdge>();
  for (const other of candidates) {
    if (other.id === story.id) continue;
    // Normalize direction: newer story owns the edge.
    const [newer, older] = story.publishedAt >= other.publishedAt ? [story, other] : [other, story];
    const edge = classifyEdge(older, newer);
    if (!edge) continue;
    const normalized: StoryEdge = {
      from: story.id,
      to: other.id,
      type: edge.type,
      reason: edge.reason,
      confidence: edge.confidence,
    };
    // Keep the highest-confidence edge per (story, other).
    const prev = seen.get(other.id);
    if (!prev || prev.confidence < normalized.confidence) seen.set(other.id, normalized);
  }
  return [...seen.values()]
    .sort((x, y) => y.confidence - x.confidence || (x.type < y.type ? -1 : 1))
    .slice(0, cap);
}
