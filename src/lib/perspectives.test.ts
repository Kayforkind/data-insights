import { test } from "node:test";
import assert from "node:assert/strict";
import {
  capCommentText,
  guessLanguage,
  summarizeCapture,
  visibleComments,
  perspectiveIsFresh,
  type CapturedComment,
  type WitnessVideo,
} from "./perspectives";

function video(overrides: Partial<WitnessVideo> = {}): WitnessVideo {
  return {
    videoId: "vid1",
    title: "Big launch explained",
    channel: "TechChannel",
    url: "https://www.youtube.com/watch?v=vid1",
    publishedAt: Date.now() - 3 * 24 * 60 * 60 * 1000,
    language: "en",
    matchReason: "matched on title: launch",
    studyState: "metadata-only",
    commentsFetched: 40,
    commentsKept: 22,
    ...overrides,
  };
}

function comment(overrides: Partial<CapturedComment> = {}): CapturedComment {
  return {
    id: "c1",
    videoId: "vid1",
    author: "reader",
    text: "Great breakdown, finally someone showed the numbers.",
    language: "en",
    likes: 12,
    publishedAt: Date.now() - 86_400_000,
    url: "https://www.youtube.com/watch?v=vid1&lc=c1",
    status: "approved",
    stanceOf: "supportive",
    ...overrides,
  };
}

test("capCommentText collapses whitespace and caps length", () => {
  assert.equal(capCommentText("  a   b\n\nc  "), "a b c");
  assert.equal(capCommentText("x".repeat(900)).length, 500);
});

test("guessLanguage detects scripts and romanized hints", () => {
  assert.equal(guessLanguage("یہ بہت اچھی خبر ہے"), "ur");
  assert.equal(guessLanguage("यह बहुत अच्छा है"), "hi");
  assert.equal(guessLanguage("这是重要的新闻"), "zh");
  assert.equal(guessLanguage("esto es muy importante para nosotros"), "es");
  assert.equal(guessLanguage("This is an interesting development"), "en");
  assert.equal(guessLanguage("12345 !!!"), "un");
});

test("summarizeCapture clusters by stance and computes shares", () => {
  const rec = summarizeCapture({
    storyId: "s1",
    captureMethod: "youtube-api",
    videos: [video()],
    comments: [
      comment({ id: "a", stanceOf: "supportive" }),
      comment({ id: "b", stanceOf: "supportive" }),
      comment({ id: "c", stanceOf: "skeptical", text: "Show me the benchmarks, this is marketing hype" }),
      comment({ id: "d", stanceOf: "off-topic", text: "First!!!" }),
    ],
    windowStart: Date.now() - 86_400_000,
    windowEnd: Date.now(),
  });
  assert.equal(rec.synthesis, "captured-only");
  const shares = Object.fromEntries(rec.clusters.map((c) => [c.stance, c.share]));
  assert.equal(shares["supportive"], 2 / 3);
  assert.equal(shares["skeptical"], 1 / 3);
  // off-topic comments are kept but not clustered
  assert.ok(rec.clusters.every((c) => c.stance !== "off-topic"));
  // sample ids prefer most-liked
  assert.deepEqual(rec.clusters[0].sampleCommentIds, ["a", "b"]);
});

test("summarizeCapture preserves LLM clusters and synthesis state from prior record", () => {
  const base = summarizeCapture({
    storyId: "s1",
    captureMethod: "youtube-api",
    videos: [video()],
    comments: [comment({ id: "a" })],
    windowStart: 0,
    windowEnd: 1,
  });
  const withClusters = {
    ...base,
    clusters: [{ stance: "supportive" as const, share: 1, languages: ["en"], summary: "ours", sampleCommentIds: ["a"] }],
    tensions: ["English centers price; Hindi centers availability"],
    synthesis: "clustered" as const,
    model: "freellmapi/auto",
  };
  const next = summarizeCapture({
    storyId: "s1",
    captureMethod: "youtube-api",
    videos: [video()],
    comments: [comment({ id: "a" })],
    windowStart: 0,
    windowEnd: 2,
    prior: withClusters,
  });
  assert.equal(next.synthesis, "clustered");
  assert.equal(next.clusters[0].summary, "ours");
  assert.equal(next.tensions.length, 1);
});

test("visibleComments hides removed only", () => {
  const rec = summarizeCapture({
    storyId: "s1",
    captureMethod: "yt-dlp",
    videos: [video()],
    comments: [
      comment({ id: "a", status: "approved" }),
      comment({ id: "b", status: "pending" }),
      comment({ id: "c", status: "removed" }),
    ],
    windowStart: 0,
    windowEnd: 1,
  });
  assert.deepEqual(visibleComments(rec).map((c) => c.id), ["a", "b"]);
});

test("perspectiveIsFresh enforces the 3-day window", () => {
  const rec = summarizeCapture({
    storyId: "s1",
    captureMethod: "youtube-api",
    videos: [],
    comments: [],
    windowStart: 0,
    windowEnd: 1,
  });
  assert.equal(perspectiveIsFresh(rec, Date.now()), true);
  assert.equal(perspectiveIsFresh(rec, Date.now() + 4 * 86_400_000), false);
});
