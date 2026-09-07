import { test } from "node:test";
import assert from "node:assert/strict";
import { stableStoryId } from "./storyArchive";

test("stableStoryId is deterministic for the same URL", () => {
  assert.equal(
    stableStoryId("verge", "https://www.theverge.com/news/example-post"),
    stableStoryId("verge", "https://www.theverge.com/news/example-post"),
  );
});

test("stableStoryId ignores tracking params, hashes, and trailing slashes", () => {
  const bare = stableStoryId("techcrunch", "https://techcrunch.com/2026/01/01/story");
  assert.equal(bare, stableStoryId("techcrunch", "https://techcrunch.com/2026/01/01/story/?utm_source=rss&utm_medium=feed"));
  assert.equal(bare, stableStoryId("techcrunch", "https://techcrunch.com/2026/01/01/story#section"));
  assert.equal(bare, stableStoryId("techcrunch", "https://techcrunch.com/2026/01/01/story/?fbclid=abc123"));
});

test("stableStoryId differs across URLs and sources", () => {
  const a = stableStoryId("verge", "https://www.theverge.com/news/one");
  const b = stableStoryId("verge", "https://www.theverge.com/news/two");
  const c = stableStoryId("engadget", "https://www.theverge.com/news/one");
  assert.notEqual(a, b);
  assert.notEqual(a, c);
});

test("stableStoryId is filesystem-safe", () => {
  const id = stableStoryId("hackernews", "https://news.ycombinator.com/item?id=1");
  assert.match(id, /^[a-z0-9-]+$/);
});
