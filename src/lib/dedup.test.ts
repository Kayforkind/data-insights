import { test } from "node:test";
import assert from "node:assert/strict";
import {
  titleKey,
  areDuplicateTitles,
  clusterStories,
  findCanonicalDuplicate,
  otherSourcesInCluster,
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

// ---- render-time clustering ----

const clusterable = (id: string, title: string, source: SourceId, publishedAt: number) => ({
  id,
  title,
  source,
  publishedAt,
});

test("clusterStories folds the same event into one card and names the sources", () => {
  const t = 1_760_000_000_000;
  const clusters = clusterStories([
    clusterable("a", "Waymo opens its Las Vegas robotaxi service to the public", "techcrunch", t),
    clusterable("b", "Waymo opens Las Vegas robotaxi service to the public", "verge", t + 3_600_000),
    clusterable("c", "Nvidia ships a new inference chip", "verge", t + 7_200_000),
  ]);
  assert.equal(clusters.length, 2);
  assert.equal(clusters[0].primary.id, "a");
  assert.equal(clusters[0].duplicates.length, 1);
  assert.deepEqual(otherSourcesInCluster(clusters[0]), ["verge"]);
});

test("clusterStories does not merge the same words months apart", () => {
  const t = 1_760_000_000_000;
  const clusters = clusterStories([
    clusterable("a", "Waymo opens its Las Vegas robotaxi service to the public", "techcrunch", t),
    clusterable("b", "Waymo opens Las Vegas robotaxi service to the public", "verge", t + 120 * 86_400_000),
  ]);
  assert.equal(clusters.length, 2, "a rewrite is hours apart, not months");
});

test("clusterStories is linear enough for a whole archive", () => {
  // The naive scan-by-cluster version took 18.5 seconds on the live 2,000-story
  // archive, which exceeded the Worker's CPU budget and blanked the homepage.
  // This bound is deliberately loose (a ~5x margin over the indexed version)
  // so it fails on a real regression rather than on a slow CI box.
  const t = Date.now();
  const places = ["Texas", "Ohio", "Arizona", "Nevada", "Georgia", "Iowa", "Kansas", "Utah"];
  const stories = Array.from({ length: 3_000 }, (_, i) => ({
    id: `s${i}`,
    title: `Grid operator ${i} in ${places[i % places.length]} signs a record interconnection agreement`,
    source: (["techcrunch", "verge", "engadget", "hackernews"] as SourceId[])[i % 4],
    publishedAt: t - i * 60_000,
  }));
  const started = Date.now();
  const clusters = clusterStories(stories);
  const elapsed = Date.now() - started;
  assert.equal(clusters.length, 3_000);
  assert.ok(elapsed < 3_000, `clustering took ${elapsed}ms`);
});
