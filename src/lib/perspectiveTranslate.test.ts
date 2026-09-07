import { test } from "node:test";
import assert from "node:assert/strict";
import { needsTranslation } from "./perspectiveTranslate";
import { summarizeCapture, type CapturedComment, type WitnessVideo } from "./perspectives";

function video(): WitnessVideo {
  return {
    videoId: "v1",
    title: "t",
    channel: "c",
    url: "u",
    publishedAt: 0,
    language: "en",
    matchReason: "m",
    studyState: "metadata-only",
    commentsFetched: 1,
    commentsKept: 1,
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

test("needsTranslation selects non-English approved samples lacking translations", () => {
  const rec = summarizeCapture({
    storyId: "s1",
    captureMethod: "youtube-api",
    videos: [video()],
    comments: [
      comment({ id: "en", language: "en" }),
      comment({ id: "ur", language: "ur" }),
      comment({ id: "hi-done", language: "hi", translated: "already done" }),
      comment({ id: "un", language: "un" }),
      comment({ id: "removed-ur", language: "ur", status: "removed" }),
    ],
    windowStart: 0,
    windowEnd: 1,
  });
  assert.deepEqual(needsTranslation(rec), ["ur"]);
});
