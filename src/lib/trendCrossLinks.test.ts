import { test } from "node:test";
import assert from "node:assert/strict";
import { trendMatchScore, elevateTrendQuotes, trendQuoteProvenance } from "./trendCrossLinks";
import type { PerspectiveRecord } from "./perspectives";

// ---------------------------------------------------------------------------
// trendMatchScore
// ---------------------------------------------------------------------------

test("trendMatchScore: exact title overlap scores high", () => {
  const { shared, sample } = trendMatchScore(
    "OpenAI ships GPT-6 with realtime video reasoning",
    "openai ships gpt 6 realtime video",
  );
  assert.ok(shared >= 3, `expected >=3 shared tokens, got ${shared}`);
  assert.ok(sample.includes("openai"));
});

test("trendMatchScore: unrelated titles score zero", () => {
  const { shared } = trendMatchScore("Cricket final ends in a tie", "fed cuts rates again");
  assert.equal(shared, 0);
});

test("trendMatchScore: stopwords and short tokens never match", () => {
  // "new" and "the" are stopwords; "of" is <3 chars anyway.
  const { shared, sample } = trendMatchScore("The new phone of the year", "new the of");
  assert.equal(shared, 0);
  assert.deepEqual(sample, []);
});

// ---------------------------------------------------------------------------
// elevateTrendQuotes — the record-id gate
// ---------------------------------------------------------------------------

function record(overrides: Partial<PerspectiveRecord> = {}): PerspectiveRecord {
  return {
    storyId: "trend--global--some-trend",
    version: 1,
    createdAt: 0,
    updatedAt: Date.now(),
    windowStart: 0,
    windowEnd: 0,
    captureMethod: "yt-dlp",
    videos: [{ videoId: "v1", title: "t", channel: "c", url: "u", publishedAt: 0, matchReason: "m", studyState: "metadata-only", commentsFetched: 10, commentsKept: 8 }],
    comments: [
      { id: "c1", videoId: "v1", author: "alice", text: "This is a substantive comment about the trend worth quoting fully here", language: "en", likes: 40, publishedAt: 0, url: "u", status: "approved", stanceOf: "supportive" },
      { id: "c2", videoId: "v1", author: "bilaal", text: "یہ بہت اہم تبصارہ ہے جو رجحان کی حقیقی صورتحال دکھاتا ہے اور تفصیل سے بات کرتا ہے", language: "ur", likes: 12, publishedAt: 0, url: "u", status: "approved", stanceOf: "critical" },
      { id: "c3", videoId: "v1", author: "spam", text: "short", language: "en", likes: 900, publishedAt: 0, url: "u", status: "approved", stanceOf: "supportive" },
    ],
    clusters: [
      { stance: "supportive", share: 0.6, languages: ["en"], summary: "Most viewers are excited.", sampleCommentIds: ["c1", "c3"] },
      { stance: "critical", share: 0.4, languages: ["ur"], summary: "Urdu commentary is skeptical.", sampleCommentIds: ["c2"] },
    ],
    tensions: [],
    synthesis: "clustered",
    sentimentMix: { positive: 0.5, negative: 0.3, mixed: 0.2 },
  } as unknown as PerspectiveRecord;
}

test("elevateTrendQuotes: only trend-prefixed record ids qualify", () => {
  const trend = record();
  const story = { ...record(), storyId: "story-123" };
  const out = elevateTrendQuotes([story, trend], new Map(), 5);
  assert.equal(out.length, 2); // c1 + c2 (c3 too short)
  assert.ok(out.every((q) => q.recordId === "trend--global--some-trend"));
});

test("elevateTrendQuotes: short and unapproved comments never rise", () => {
  const rec = record();
  rec.comments[2].text = "x"; // make c3 substantive-proof via length
  const out = elevateTrendQuotes([rec], new Map(), 5);
  assert.ok(out.every((q) => q.commentId !== "c3"));
});

test("elevateTrendQuotes: captured-only records are refused", () => {
  const rec = record();
  rec.synthesis = "captured-only";
  rec.clusters = [];
  assert.equal(elevateTrendQuotes([rec], new Map(), 5).length, 0);
});

test("elevateTrendQuotes: rank label uses the board rank when known", () => {
  const out = elevateTrendQuotes([record()], new Map([["trend--global--some-trend", 2]]), 1);
  assert.equal(out.length, 1);
  assert.equal(out[0].title, "#2 on the GLOBAL Wire");
  assert.equal(out[0].boardRank, 2);
  assert.equal(out[0].edition, "global");
});

test("elevateTrendQuotes: language diversity — house rule (non-en ≤ cap/2, en < cap)", () => {
  const rec = record();
  // Five strong English comments in the supportive cluster.
  rec.comments = [1, 2, 3, 4, 5].map((i) => ({
    id: `e${i}`, videoId: "v1", author: `a${i}`, text: `Substantive english commentary number ${i} with plenty of words to pass the length bar`, language: "en", likes: 50 - i, publishedAt: 0, url: "u", status: "approved" as const, stanceOf: "supportive" as const,
  }));
  rec.clusters = [{ stance: "supportive", share: 1, languages: ["en"], summary: "s", sampleCommentIds: ["e1", "e2", "e3", "e4", "e5"] }];
  // cap 4 → non-en languages hold ≤ 2 slots when others exist; en holds < cap.
  const mixed = elevateTrendQuotes([rec, record()], new Map(), 4);
  const enCount = mixed.filter((q) => q.language === "en").length;
  assert.ok(enCount <= 3, `expected en < cap (4), got ${enCount}`);
  const urCount = mixed.filter((q) => q.language === "ur").length;
  assert.ok(urCount >= 1, "urdu commentary should survive a mixed pool");
});

test("trendQuoteProvenance: honest counts or empty string", () => {
  assert.equal(trendQuoteProvenance([]), "");
  const out = trendQuoteProvenance(elevateTrendQuotes([record()], new Map(), 5));
  assert.match(out, /2 quotes from 1 trend/);
  assert.match(out, /8 of 10 comments read/);
});
