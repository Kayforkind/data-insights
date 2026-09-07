import { test } from "node:test";
import assert from "node:assert/strict";
import { selectIncoming, shouldIngestEvent, uniqueSourceIds } from "./incremental";
import { stableStoryId } from "./storyArchive";
import type { RawEvent } from "./types";

test("shouldIngestEvent: unknown URL is new", () => {
  assert.equal(
    shouldIngestEvent({ title: "Hello world", url: "https://example.com/a" }),
    true,
  );
});

test("shouldIngestEvent: rejects empty title or url", () => {
  assert.equal(shouldIngestEvent({ title: "", url: "https://example.com/a" }), false);
  assert.equal(shouldIngestEvent({ title: "Hello", url: "" }), false);
});

test("shouldIngestEvent: identical headline is skipped", () => {
  assert.equal(
    shouldIngestEvent(
      { title: "Hello world", url: "https://example.com/a" },
      { title: "Hello world" },
    ),
    false,
  );
});

test("shouldIngestEvent: punctuation-only title tweak is skipped", () => {
  assert.equal(
    shouldIngestEvent(
      { title: "Hello world!", url: "https://example.com/a" },
      { title: "Hello world" },
    ),
    false,
  );
});

test("shouldIngestEvent: rewritten headline is ingested", () => {
  assert.equal(
    shouldIngestEvent(
      { title: "Hello world, updated", url: "https://example.com/a" },
      { title: "Hello world" },
    ),
    true,
  );
});

test("shouldIngestEvent: first image on a previously imageless story is ingested", () => {
  assert.equal(
    shouldIngestEvent(
      { title: "Hello world", url: "https://example.com/a", imageUrl: "https://cdn.example/x.jpg" },
      { title: "Hello world" },
    ),
    true,
  );
  assert.equal(
    shouldIngestEvent(
      { title: "Hello world", url: "https://example.com/a", imageUrl: "https://cdn.example/x.jpg" },
      { title: "Hello world", imageUrl: "https://cdn.example/old.jpg" },
    ),
    false,
  );
});

test("selectIncoming keeps one row per stable id and drops known stories", () => {
  const url = "https://www.theverge.com/news/one";
  const id = stableStoryId("verge", url);
  const known = new Map([[id, { title: "Same story" }]]);
  const events: RawEvent[] = [
    {
      source: "verge",
      title: "Same story",
      url,
      publishedAt: 1,
      contentBasis: "title-only",
      tags: [],
    },
    {
      source: "verge",
      title: "Brand new",
      url: "https://www.theverge.com/news/two",
      publishedAt: 2,
      contentBasis: "title-only",
      tags: [],
    },
    {
      source: "verge",
      title: "Brand new",
      url: "https://www.theverge.com/news/two?utm_source=rss",
      publishedAt: 3,
      contentBasis: "title-only",
      tags: [],
    },
  ];
  const incoming = selectIncoming(events, known);
  assert.equal(incoming.length, 1);
  assert.equal(incoming[0].title, "Brand new");
});

test("uniqueSourceIds preserves first-seen order", () => {
  assert.deepEqual(
    uniqueSourceIds([
      { source: "verge" },
      { source: "engadget" },
      { source: "verge" },
    ]),
    ["verge", "engadget"],
  );
});
