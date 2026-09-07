import { readDoc, writeDoc } from "./storage";
import type { StoryEdge, StoryEdgeType } from "./storyEdges";

/**
 * Typed-edge review store (plan note 04: heuristic → LLM → admin-correction
 * flywheel).
 *
 * Heuristic edges (storyEdges.ts) are computed on the fly and never persisted.
 * What IS persisted here is the review layer on top:
 *
 * - `confirmations` — edges an LLM pass (or the admin) has vouched for, keyed
 *   `${from}→${to}` with the type it was confirmed AS.
 * - `corrections`  — retypes (theme-sibling → continuation) and dismissals
 *   (type null) made by the admin. Corrections always win over heuristics and
 *   confirmations when edges are re-derived.
 *
 * The store is small (bounded), append-tolerant, and follows the house
 * conventions: atomic writes, serialized queue, doc via the storage adapter.
 */

const EDGES_DOC = "storyEdges.json";
const MAX_ENTRIES = 4_000;

export interface EdgeReview {
  from: string;
  to: string;
  /** The type confirmed/corrected; null = dismissed as not a real edge. */
  type: StoryEdgeType | null;
  /** Who vouched: the LLM confirm pass or the admin. */
  verifiedBy: "llm" | "admin";
  /** LLM or admin one-line justification; required for llm confirms. */
  note?: string;
  at: number;
}

export interface EdgeReviewStore {
  reviews: Record<string, EdgeReview>;
  updatedAt: number;
}

export function edgeKey(from: string, to: string): string {
  return `${from}→${to}`;
}

let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function readAll(): Promise<EdgeReviewStore> {
  const parsed = await readDoc<EdgeReviewStore>(EDGES_DOC);
  if (parsed && typeof parsed === "object" && parsed.reviews) return parsed;
  return { reviews: {}, updatedAt: 0 };
}

async function writeAll(store: EdgeReviewStore): Promise<void> {
  await writeDoc(EDGES_DOC, store);
}

export async function recordEdgeReview(review: Omit<EdgeReview, "at">): Promise<EdgeReviewStore> {
  return enqueue(async () => {
    const store = await readAll();
    const key = edgeKey(review.from, review.to);
    // Admin verdicts are final; an LLM review never overwrites one.
    const existing = store.reviews[key];
    if (existing?.verifiedBy === "admin" && review.verifiedBy === "llm") {
      return store;
    }
    store.reviews[key] = { ...review, at: Date.now() };
    store.updatedAt = Date.now();
    // Cap: drop oldest beyond the bound.
    const entries = Object.entries(store.reviews);
    if (entries.length > MAX_ENTRIES) {
      entries.sort((a, b) => a[1].at - b[1].at);
      for (const [k] of entries.slice(0, entries.length - MAX_ENTRIES)) delete store.reviews[k];
    }
    await writeAll(store);
    return store;
  });
}

/**
 * Apply reviews to a list of computed edges for one story: confirmed edges
 * get `verified` set (and upgraded confidence), corrected edges are retyped
 * with the admin reason, dismissed edges are removed, and admin-created edges
 * (no heuristic counterpart) are appended.
 */
export function applyEdgeReviews(edges: StoryEdge[], reviews: EdgeReview[]): StoryEdge[] {
  const out = edges.map((e) => ({ ...e }));
  const byKey = new Map(out.map((e) => [edgeKey(e.from, e.to), e]));
  const extras: StoryEdge[] = [];

  for (const r of reviews) {
    const key = edgeKey(r.from, r.to);
    const found = byKey.get(key);
    if (r.type === null) {
      if (found) {
        out.splice(out.indexOf(found), 1);
        byKey.delete(key);
      }
      continue;
    }
    if (found) {
      found.type = r.type;
      found.verified = r.verifiedBy;
      found.confidence = r.verifiedBy === "admin" ? 1 : Math.min(0.95, found.confidence + 0.15);
      if (r.note) found.reason = r.note;
    } else {
      // Admin-created edge: keep, with the printed reason required by the house rule.
      extras.push({
        from: r.from,
        to: r.to,
        type: r.type,
        reason: r.note?.slice(0, 160) || `added by ${r.verifiedBy} review`,
        confidence: r.verifiedBy === "admin" ? 1 : 0.9,
        verified: r.verifiedBy,
      });
    }
  }

  return [...out, ...extras].sort(
    (a, b) => b.confidence - a.confidence || (a.type < b.type ? -1 : 1),
  );
}

export async function reviewsForStory(storyId: string): Promise<EdgeReview[]> {
  const store = await readAll();
  return Object.values(store.reviews).filter(
    (r) => r.from === storyId || r.to === storyId,
  );
}

export async function readEdgeReviews(): Promise<EdgeReview[]> {
  const store = await readAll();
  return Object.values(store.reviews).sort((a, b) => b.at - a.at);
}

export async function edgeReviewStats(): Promise<{ total: number; llm: number; admin: number; dismissed: number }> {
  const reviews = await readEdgeReviews();
  return {
    total: reviews.length,
    llm: reviews.filter((r) => r.verifiedBy === "llm").length,
    admin: reviews.filter((r) => r.verifiedBy === "admin").length,
    dismissed: reviews.filter((r) => r.type === null).length,
  };
}
