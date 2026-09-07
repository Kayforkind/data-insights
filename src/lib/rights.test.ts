import { test } from "node:test";
import assert from "node:assert/strict";
import {
  decodeEntities,
  capExcerpt,
  contentBasisFor,
  assertNoFullText,
  MAX_EXCERPT_CHARS,
} from "./rights";
import type { DailyReport } from "./types";

test("decodeEntities handles numeric, hex, and named entities", () => {
  assert.equal(decodeEntities("&#8216;quoted&#8217;"), "‘quoted’");
  assert.equal(decodeEntities("&#x27;", ), "'");
  assert.equal(decodeEntities("&hellip;"), "…");
  assert.equal(decodeEntities("A &amp; B"), "A & B");
});

test("decodeEntities unwinds double-encoded feeds in two passes", () => {
  assert.equal(decodeEntities("&amp;#8216;"), "‘");
  assert.equal(decodeEntities("&amp;amp;"), "&");
});

test("decodeEntities leaves unknown entities intact", () => {
  assert.equal(decodeEntities("&frobnicate;"), "&frobnicate;");
  assert.equal(decodeEntities("plain text"), "plain text");
});

test("capExcerpt drops teasers under 40 chars", () => {
  assert.equal(capExcerpt("Too short"), undefined);
});

test("capExcerpt keeps teasers within the cap untouched", () => {
  const text = "x".repeat(MAX_EXCERPT_CHARS);
  assert.equal(capExcerpt(text), text);
});

test("capExcerpt truncates long teasers to the cap at a word boundary", () => {
  const text = Array.from({ length: 80 }, (_, i) => `word${i}`).join(" ");
  const out = capExcerpt(text);
  assert.ok(out);
  assert.ok(out.length <= MAX_EXCERPT_CHARS + 1); // + ellipsis
  assert.ok(out.endsWith("…"));
  assert.ok(!out.endsWith("word…".slice(0, 1))); // no dangling mid-word cut
});

test("contentBasisFor classifies sources correctly", () => {
  // ArXiv abstracts are license-restricted → title-only even with text.
  assert.equal(contentBasisFor("arxiv-ai", "an abstract", "feed"), "title-only");
  assert.equal(contentBasisFor("techcrunch", "an excerpt", "feed"), "rss-excerpt");
  assert.equal(contentBasisFor("github", "desc", "api"), "api-metadata");
  assert.equal(contentBasisFor("hackernews", undefined, "title"), "title-only");
  assert.equal(contentBasisFor("verge", undefined, "feed"), "title-only");
});

test("assertNoFullText enforces the excerpt cap", () => {
  const long = "y".repeat(MAX_EXCERPT_CHARS + 10);
  const bad = { events: [{ id: "s1", excerpt: long }] } as unknown as DailyReport;
  assert.throws(() => assertNoFullText(bad));

  const good = { events: [{ id: "s1", excerpt: "z".repeat(MAX_EXCERPT_CHARS) }] } as unknown as DailyReport;
  assert.doesNotThrow(() => assertNoFullText(good));
});
