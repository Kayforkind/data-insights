import { test } from "node:test";
import assert from "node:assert/strict";
import { imageQueries, openverseUsable } from "./storyImageResolve";
import type { ReportEvent } from "./types";

function story(overrides: Partial<ReportEvent> = {}): ReportEvent {
  return {
    id: "test-1",
    source: "hackernews",
    title: "Anthropic releases new Claude model with extended thinking",
    url: "https://example.com/story",
    publishedAt: Date.now(),
    who: "Anthropic",
    what: "model release",
    when: "today",
    where: "San Francisco",
    why: "advances AI",
    how: "new model",
    summary: "A new Claude model shipped.",
    contentBasis: "title-only",
    impacts: [],
    signals: [],
    ideasWorthExploring: [],
    whatToWatch: [],
    topics: [],
    categories: ["AI"],
    ...overrides,
  };
}

test("imageQueries: entities lead, then a cleaned title query", () => {
  const s = story();
  s.enrichment = { entities: ["Anthropic", "Claude"] } as ReportEvent["enrichment"];
  const q = imageQueries(s);
  assert.equal(q[0], "Anthropic");
  assert.ok(q.length <= 3);
  // Stopwords and short words are stripped from the title query.
  const titleQ = q.at(-1)!;
  assert.ok(!/\b(the|new|with)\b/i.test(titleQ));
});

test("imageQueries: falls back to title alone when no enrichment", () => {
  const q = imageQueries(story());
  assert.ok(q.length >= 1);
  assert.ok(q[0].length >= 6);
});

test("imageQueries: skips generic 'who' placeholders", () => {
  const s = story({ who: "Industry participant" });
  const q = imageQueries(s);
  assert.ok(!q.includes("Industry participant"));
});

test("openverseUsable: only attributable CC licenses pass", () => {
  assert.equal(openverseUsable({ url: "https://x/img.jpg", license: "by-sa", width: 640 }), true);
  assert.equal(openverseUsable({ url: "https://x/img.jpg", license: "cc0" }), true);
  assert.equal(openverseUsable({ url: "https://x/img.jpg", license: "by-nc" }), false);
  assert.equal(openverseUsable({ url: "https://x/img.jpg", license: "by", width: 120 }), false);
  assert.equal(openverseUsable({ license: "by" }), false);
  assert.equal(openverseUsable({ url: "https://x/img.jpg" }), false);
});
