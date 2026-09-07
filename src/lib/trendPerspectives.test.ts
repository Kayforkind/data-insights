import { test } from "node:test";
import assert from "node:assert/strict";
import {
  trendAsStory,
  pickDueItems,
  trendPerspectiveState,
  TRENDS_PERSPECTIVES_PER_PASS,
} from "./trendPerspectives";
import { trendPerspectiveId, trendPerspectiveIdParts, type TrendItem } from "./trendPulseStore";

function item(overrides: Partial<TrendItem> = {}): TrendItem {
  return {
    key: "some-trend",
    rank: 1,
    title: "Some Trend",
    category: "AI",
    summary: "It is trending.",
    momentum: "surging",
    mentions: { hackernews: 12, wikipedia: 3 },
    storyIds: [],
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Identity
// ---------------------------------------------------------------------------

test("trendPerspectiveId: stable, edition-scoped, round-trips", () => {
  const id = trendPerspectiveId("some-trend", "PK");
  assert.equal(id, "trend--pk--some-trend");
  assert.deepEqual(trendPerspectiveIdParts(id), { geo: "pk", key: "some-trend" });
  assert.equal(trendPerspectiveIdParts("story-abc"), null);
  // Keys with hyphens (trendKey output) survive the split.
  const hyphen = trendPerspectiveId("open-ai-launch", "global");
  assert.equal(trendPerspectiveIdParts(hyphen)?.key, "open-ai-launch");
});

// ---------------------------------------------------------------------------
// The adapter
// ---------------------------------------------------------------------------

test("trendAsStory: story-shaped, deterministic id, honest fields", () => {
  const story = trendAsStory(item({ key: "big-chip-launch", rank: 2, title: "Big Chip Launch" }), "IN");
  assert.equal(story.id, "trend--in--big-chip-launch"); // id derives from the stable key, not the display title
  assert.equal(story.title, "Big Chip Launch");
  assert.equal(story.contentBasis, "title-only"); // honest: headline + counts, not an article
  assert.equal(story.enrichment?.entities[0], "Big Chip Launch");
  assert.ok(story.enrichment && story.enrichment.impactScore >= 50, "rank #2 stays high-impact");
  assert.equal(story.url, `/search?q=${encodeURIComponent("Big Chip Launch")}`);
});

test("trendAsStory: links to our coverage when the board has storyIds", () => {
  const story = trendAsStory(item({ storyIds: ["abc-123"] }));
  assert.equal(story.url, "/story/abc-123");
});

test("trendAsStory: whyNow flows into whatToWatch and significance", () => {
  const story = trendAsStory(item({ whyNow: "Launch event scheduled tomorrow" }));
  assert.equal(story.why, "Launch event scheduled tomorrow");
  assert.deepEqual(story.enrichment?.whatToWatch, ["Launch event scheduled tomorrow"]);
});

// ---------------------------------------------------------------------------
// Eligibility picker (pure)
// ---------------------------------------------------------------------------

test("pickDueItems: top-N by rank, skips fresh records and content-bar titles", () => {
  const items = [
    item({ key: "fresh-one", rank: 1, title: "Fresh One" }),
    item({ key: "blocked x", rank: 2, title: "porn thing" }),
    item({ key: "due-one", rank: 3, title: "Due One" }),
    item({ key: "due-two", rank: 4, title: "Due Two" }),
    item({ key: "beyond-cap", rank: 11, title: "Beyond Cap" }),
  ];
  const picked = pickDueItems(items, 2, (key) => key === "fresh-one");
  assert.deepEqual(picked.map((i) => i.key), ["due-one", "due-two"]);
});

test("pickDueItems: never exceeds the board-visible top 10", () => {
  const items = Array.from({ length: 14 }, (_, i) => item({ key: `k${i}`, rank: i + 1, title: `Trend ${i}` }));
  const picked = pickDueItems(items, 5, () => false);
  assert.equal(picked.length, 5);
  assert.ok(picked.every((i) => i.rank <= 10));
});

test("pickDueItems: zero limit is safe", () => {
  assert.deepEqual(pickDueItems([item()], 0, () => false), []);
});

test("TRENDS_PERSPECTIVES_PER_PASS: env-tunable, sane default", () => {
  assert.ok(Number.isFinite(TRENDS_PERSPECTIVES_PER_PASS) && TRENDS_PERSPECTIVES_PER_PASS >= 0);
});

// ---------------------------------------------------------------------------
// Board-facing state
// ---------------------------------------------------------------------------

test("trendPerspectiveState: honest states", () => {
  assert.equal(trendPerspectiveState(null), "none");
  assert.equal(
    trendPerspectiveState({
      storyId: "trend--global--x",
      version: 1,
      createdAt: 0,
      updatedAt: 0,
      windowStart: 0,
      windowEnd: 0,
      captureMethod: "youtube-api",
      videos: [],
      comments: [],
      clusters: [],
      tensions: [],
      synthesis: "none",
      sentimentMix: { positive: 0, negative: 0, mixed: 0 },
    }),
    "none",
  );
});
