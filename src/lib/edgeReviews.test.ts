import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyEdgeReviews,
  edgeKey,
  recordEdgeReview,
  readEdgeReviews,
  reviewsForStory,
  edgeReviewStats,
  type EdgeReview,
} from "./edgeReviews";
import { classifyEdge, type StoryEdge } from "./storyEdges";
import type { ReportEvent } from "./types";

const DAY = 86_400_000;

function story(overrides: Partial<ReportEvent> & { id: string; title: string; publishedAt: number }): ReportEvent {
  return {
    source: "reuters",
    url: `https://example.com/${overrides.id}`,
    who: "x", what: "y", when: "now", where: "world", why: "z", how: "w",
    summary: "A test story.",
    contentBasis: "title-only",
    impacts: [],
    signals: [],
    ideasWorthExploring: [],
    whatToWatch: [],
    topics: ["Artificial Intelligence"],
    categories: ["Consumer Tech"],
    ...overrides,
  } as ReportEvent;
}

function edge(overrides: Partial<StoryEdge> & { from: string; to: string }): StoryEdge {
  return {
    type: "theme-sibling",
    reason: "shared topics: ai, chips",
    confidence: 0.5,
    ...overrides,
  };
}

test("applyEdgeReviews: llm confirm sets verified and bumps confidence", () => {
  const base = edge({ from: "a", to: "b" });
  const out = applyEdgeReviews([base], [
    { from: "a", to: "b", type: "theme-sibling", verifiedBy: "llm", note: "same theme confirmed", at: 1 },
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0].verified, "llm");
  assert.equal(out[0].type, "theme-sibling");
  assert.ok(out[0].confidence > base.confidence);
  assert.equal(out[0].reason, "same theme confirmed");
});

test("applyEdgeReviews: admin retype overrides type with full confidence", () => {
  const out = applyEdgeReviews([edge({ from: "a", to: "b", type: "theme-sibling" })], [
    { from: "a", to: "b", type: "continuation", verifiedBy: "admin", note: "clearly a follow-up", at: 1 },
  ]);
  assert.equal(out[0].type, "continuation");
  assert.equal(out[0].verified, "admin");
  assert.equal(out[0].confidence, 1);
  assert.equal(out[0].reason, "clearly a follow-up");
});

test("applyEdgeReviews: dismissal removes the edge entirely", () => {
  const out = applyEdgeReviews([edge({ from: "a", to: "b" }), edge({ from: "a", to: "c" })], [
    { from: "a", to: "b", type: null, verifiedBy: "admin", at: 1 },
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0].to, "c");
});

test("applyEdgeReviews: admin-created edge is appended with a printed reason", () => {
  const out = applyEdgeReviews([], [
    { from: "a", to: "c", type: "consequence", verifiedBy: "admin", note: " outage followed the breach", at: 1 },
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0].type, "consequence");
  assert.equal(out[0].confidence, 1);
  assert.match(out[0].reason, /outage followed/);
});

test("applyEdgeReviews: dismissal also removes admin-created edges on re-apply", () => {
  const first = applyEdgeReviews([], [
    { from: "a", to: "c", type: "consequence", verifiedBy: "admin", at: 1 },
  ]);
  const second = applyEdgeReviews(first, [
    { from: "a", to: "c", type: null, verifiedBy: "admin", at: 2 },
  ]);
  assert.equal(second.length, 0);
});

test("recordEdgeReview: admin verdicts are never overwritten by the LLM pass", async () => {
  await recordEdgeReview({ from: "s1", to: "s2", type: "context", verifiedBy: "admin" });
  await recordEdgeReview({ from: "s1", to: "s2", type: "supply-chain", verifiedBy: "llm" });
  const reviews = await reviewsForStory("s1");
  assert.equal(reviews.length, 1);
  assert.equal(reviews[0].type, "context");
  assert.equal(reviews[0].verifiedBy, "admin");
});

test("recordEdgeReview + readEdgeReviews round-trip through the store", async () => {
  await recordEdgeReview({ from: "s3", to: "s4", type: null, verifiedBy: "llm", note: "no real link" });
  const all = await readEdgeReviews();
  const hit = all.find((r) => r.from === "s3" && r.to === "s4");
  assert.ok(hit);
  assert.equal(hit!.type, null);
  const stats = await edgeReviewStats();
  assert.ok(stats.total >= 1 && stats.dismissed >= 1);
});

test("edgeKey is stable and directional", () => {
  assert.equal(edgeKey("a", "b"), "a→b");
  assert.notEqual(edgeKey("a", "b"), edgeKey("b", "a"));
});

test("heuristic classifier still feeds reviews: corroboration short-circuit available", () => {
  const a = story({ id: "a", title: "Chip rules tighten", publishedAt: 10 * DAY, alsoOn: ["verge"] as ReportEvent["alsoOn"] });
  const b = story({ id: "b", title: "Semiconductor curbs expand", publishedAt: 12 * DAY, source: "verge" as ReportEvent["source"] });
  const e = classifyEdge(a, b);
  assert.ok(e);
  assert.equal(e!.type, "corroboration");
});
