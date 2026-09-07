import { test } from "node:test";
import assert from "node:assert/strict";
import {
  titleKey,
  areDuplicateTitles,
  findCanonicalDuplicate,
} from "./dedup";
import type { SourceId } from "./types";

test("titleKey strips punctuation, case, and stopwords", () => {
  const a = titleKey("The AI Act: What the EU's New Rules Mean!");
  const b = titleKey("ai act eu rules new mean");
  assert.equal(a, b);
});

test("exact same story with punctuation/case differences deduplicates", () => {
  assert.equal(
    areDuplicateTitles(
      "OpenAI launches GPT-5 for developers",
      "OpenAI Launches GPT-5 for Developers!",
    ),
    true,
  );
});

test("clearly distinct stories never match", () => {
  assert.equal(
    areDuplicateTitles(
      "Microsoft launches Copilot for enterprise",
      "Google unveils Gemini update with reasoning",
    ),
    false,
  );
});

test("short dissimilar titles are protected by the length-ratio guard", () => {
  assert.equal(
    areDuplicateTitles("Fed cuts rates sharply", "Fed cuts rates sharply amid growing recession fears and market turmoil"),
    false,
  );
});

test("high-overlap syndicated headlines match across wording", () => {
  assert.equal(
    areDuplicateTitles(
      "Anthropic releases new Claude models for scientific research labs",
      "Anthropic releases new Claude models for scientific research labs worldwide",
    ),
    true,
  );
});

function cand(id: string, title: string, source: SourceId, publishedAt: number) {
  return { id, title, source, publishedAt };
}

test("findCanonicalDuplicate picks the earliest-published story", () => {
  const existing = [
    cand("techcrunch-aaa", "Chip giant unveils 2nm process node", "techcrunch", 1_700_000_200_000),
    cand("verge-bbb", "Chip giant unveils 2nm process node", "verge", 1_700_000_100_000),
  ];
  const { canonical } = findCanonicalDuplicate(
    cand("engadget-ccc", "Chip giant unveils 2nm process node", "engadget", 1_700_000_300_000),
    existing,
  );
  assert.ok(canonical);
  assert.equal(canonical.id, "verge-bbb");
});

test("findCanonicalDuplicate returns null for unique stories", () => {
  const existing = [cand("techcrunch-aaa", "A completely different headline", "techcrunch", 1_700_000_000_000)];
  const { canonical } = findCanonicalDuplicate(
    cand("verge-bbb", "Unrelated story about ocean biology", "verge", 1_700_000_100_000),
    existing,
  );
  assert.equal(canonical, null);
});
