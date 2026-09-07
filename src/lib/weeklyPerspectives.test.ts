import { test } from "node:test";
import assert from "node:assert/strict";
import { elevateQuotes, quoteProvenance } from "./weeklyPerspectives";
import type { PerspectiveRecord } from "./perspectives";

function record(overrides: Partial<PerspectiveRecord> = {}): PerspectiveRecord {
  return {
    storyId: "story-1",
    version: 1,
    createdAt: 0,
    updatedAt: 0,
    windowStart: 0,
    windowEnd: 0,
    captureMethod: "youtube-api",
    videos: [{ videoId: "v1", title: "t", channel: "c", url: "u", publishedAt: 0, matchReason: "matched on title: x", studyState: "excerpted", commentsFetched: 40, commentsKept: 12 }],
    comments: [],
    clusters: [],
    tensions: [],
    synthesis: "clustered",
    sentimentMix: { positive: 0.4, negative: 0.3, mixed: 0.3 },
    ...overrides,
  };
}

function comment(id: string, overrides: Partial<PerspectiveRecord["comments"][number]> = {}) {
  return {
    id,
    videoId: "v1",
    author: `author-${id}`,
    text: "A substantive comment that is long enough to qualify for the weekly section.",
    language: "en",
    likes: 10,
    publishedAt: 0,
    url: "u",
    status: "approved" as const,
    stanceOf: "supportive" as const,
    ...overrides,
  };
}

test("elevates only clustered records with approved sample comments", () => {
  const clustered = record({
    comments: [comment("c1"), comment("c2", { language: "hi", likes: 30 })],
    clusters: [
      { stance: "supportive", share: 0.6, languages: ["en"], summary: "Supportive on costs.", sampleCommentIds: ["c1"] },
      { stance: "skeptical", share: 0.4, languages: ["hi"], summary: "Skeptical of claims.", sampleCommentIds: ["c2"] },
    ],
  });
  const captureOnly = record({ storyId: "story-2", synthesis: "captured-only", comments: [comment("c3")], clusters: [] });
  const quotes = elevateQuotes(
    [{ id: "story-1", title: "Story One" }, { id: "story-2", title: "Story Two" }],
    [clustered, captureOnly],
  );
  assert.equal(quotes.length, 2);
  assert.ok(quotes.every((q) => q.storyId === "story-1"));
  assert.ok(quotes.every((q) => q.clusterSummary.length > 0));
});

test("ranks by likes and carries honesty metadata", () => {
  const rec = record({
    comments: [
      comment("low", { likes: 1 }),
      comment("high", { likes: 100, stanceOf: "critical" }),
    ],
    clusters: [
      { stance: "supportive", share: 0.5, languages: ["en"], summary: "S1", sampleCommentIds: ["low"] },
      { stance: "critical", share: 0.5, languages: ["en"], summary: "S2", sampleCommentIds: ["high"] },
    ],
  });
  const quotes = elevateQuotes([{ id: "story-1", title: "T" }], [rec]);
  assert.equal(quotes[0].commentId, "high");
  assert.equal(quotes[0].commentsKept, 12);
  assert.equal(quotes[0].commentsFetched, 40);
});

test("language diversity: no language fills every slot when others exist", () => {
  const en = Array.from({ length: 6 }, (_, i) => comment(`en${i}`, { likes: 50 - i }));
  const hi = comment("hi1", { language: "hi", likes: 49 });
  const rec = record({
    comments: [...en, hi],
    clusters: [
      { stance: "supportive", share: 0.7, languages: ["en"], summary: "S1", sampleCommentIds: en.map((c) => c.id) },
      { stance: "skeptical", share: 0.3, languages: ["hi"], summary: "S2", sampleCommentIds: ["hi1"] },
    ],
  });
  const quotes = elevateQuotes([{ id: "story-1", title: "T" }], [rec]);
  const enCount = quotes.filter((q) => q.language === "en").length;
  const hiCount = quotes.filter((q) => q.language === "hi").length;
  assert.ok(hiCount >= 1, "non-English quote must survive");
  assert.ok(enCount < 6, "English must not fill the whole cap when another language exists");
});

test("short and pending comments are never elevated", () => {
  const rec = record({
    comments: [
      comment("shorty", { text: "lol" }),
      comment("wait", { status: "pending" as const }),
      comment("gone", { status: "removed" as const }),
    ],
    clusters: [{ stance: "supportive", share: 1, languages: ["en"], summary: "S", sampleCommentIds: ["shorty", "wait", "gone"] }],
  });
  assert.equal(elevateQuotes([{ id: "story-1", title: "T" }], [rec]).length, 0);
});

test("provenance line summarizes the section honestly", () => {
  const rec = record({
    comments: [comment("c1"), comment("c2", { language: "hi" })],
    clusters: [
      { stance: "supportive", share: 0.5, languages: ["en"], summary: "S1", sampleCommentIds: ["c1"] },
      { stance: "skeptical", share: 0.5, languages: ["hi"], summary: "S2", sampleCommentIds: ["c2"] },
    ],
  });
  const quotes = elevateQuotes([{ id: "story-1", title: "T" }], [rec]);
  const line = quoteProvenance(quotes);
  assert.match(line, /2 quotes from 1 story/);
  assert.match(line, /12 of 40 comments read/);
  assert.match(line, /2 languages/);
  assert.equal(quoteProvenance([]), "");
});

test("cap is respected and empty input is safe", () => {
  const rec = record({
    comments: Array.from({ length: 12 }, (_, i) => comment(`c${i}`)),
    clusters: [{ stance: "supportive", share: 1, languages: ["en"], summary: "S", sampleCommentIds: Array.from({ length: 12 }, (_, i) => `c${i}`) }],
  });
  assert.equal(elevateQuotes([{ id: "story-1", title: "T" }], [rec]).length <= 6, true);
  assert.equal(elevateQuotes([], []).length, 0);
});
