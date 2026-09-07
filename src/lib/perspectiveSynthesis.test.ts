import { test } from "node:test";
import assert from "node:assert/strict";
import { sampleComments, SAMPLE_SIZE } from "./perspectiveSynthesis";
import { summarizeCapture, type CapturedComment, type WitnessVideo } from "./perspectives";

function video(): WitnessVideo {
  return {
    videoId: "v1",
    title: "Launch explained",
    channel: "Ch",
    url: "https://youtube.com/watch?v=v1",
    publishedAt: 0,
    language: "en",
    matchReason: "matched on title: launch",
    studyState: "metadata-only",
    commentsFetched: 30,
    commentsKept: 30,
  };
}

function comment(overrides: Partial<CapturedComment>): CapturedComment {
  return {
    id: "c",
    videoId: "v1",
    author: "a",
    text: "text",
    language: "en",
    likes: 0,
    publishedAt: 0,
    url: "u",
    status: "approved",
    ...overrides,
  };
}

function recordWith(comments: CapturedComment[]) {
  return summarizeCapture({
    storyId: "s1",
    captureMethod: "youtube-api",
    videos: [video()],
    comments,
    windowStart: 0,
    windowEnd: 1,
  });
}

test("sampleComments takes top-liked approved only", () => {
  const rec = recordWith([
    comment({ id: "top", likes: 100 }),
    comment({ id: "mid", likes: 50, status: "pending" }), // excluded
    comment({ id: "low", likes: 1 }),
  ]);
  const sample = sampleComments(rec, 2);
  assert.deepEqual(sample.map((c) => c.id), ["top", "low"]);
});

test("sampleComments guarantees non-English representation", () => {
  const comments = Array.from({ length: 30 }, (_, i) =>
    comment({ id: `en${i}`, likes: 100 - i, language: "en", text: `english opinion number ${i}` }),
  );
  comments.push(comment({ id: "ur1", likes: 2, language: "ur", text: "یہ بہت اچھی تجزیہ ہے" }));
  const rec = recordWith(comments);
  const sample = sampleComments(rec, SAMPLE_SIZE);
  assert.equal(sample.length, SAMPLE_SIZE + 1); // 25 + the Urdu guarantee
  assert.ok(sample.some((c) => c.id === "ur1"));
});
