import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { fileDocStore, memoryKvDocStore, setDocStore } from "./storage";
import {
  archiveCount,
  archiveStats,
  mergeStoriesIntoArchive,
  readAllSearchableStories,
  readArchiveStories,
  readStory,
  readVaultShard,
  updateStoryEnrichment,
} from "./storyArchive";
import { searchStories } from "./search";
import type { ReportEvent, StoryEnrichment } from "./types";

function makeStory(n: number, opts: { month?: string; title?: string } = {}): ReportEvent {
  const month = opts.month ?? "2026-12";
  const baseMs = Date.parse(`${month}-01T00:00:00.000Z`);
  const publishedAt = baseMs + n * 60_000;
  return {
    id: `hackernews-story${n}`,
    source: "hackernews",
    title: opts.title ?? `Zero-rolloff benchmark signal #${n} on distributed KV`,
    url: `https://example.com/story/${n}`,
    publishedAt,
    who: "Builders",
    what: `Signal #${n}`,
    when: "2026-12",
    where: "Global",
    why: `Captures unique milestone ${n} for infrastructure teams.`,
    how: "API release",
    summary: `Summary for permanent vault verification story ${n}.`,
    excerpt: `Teaser excerpt for item ${n}.`,
    contentBasis: "rss-excerpt",
    impacts: ["Technology"],
    signals: ["kv", "archive"],
    ideasWorthExploring: [],
    whatToWatch: [],
    topics: ["Artificial Intelligence", "Developer Tools"],
    categories: ["AI", "Software & Dev"],
  };
}

afterEach(() => {
  setDocStore(fileDocStore());
});

test("story vault spills overflow into multi-shards before trimming hot window and preserves O(1) lookup & search", async () => {
  setDocStore(memoryKvDocStore());

  // Ingest 8 stories into a hotLimit=3, maxPerShard=2 vault ->
  // Hot keeps newest 3 (6,7,8), overflow (1..5) splits across 3 sequential shards:
  // 2026-12-01 (2), 2026-12-02 (2), 2026-12-03 (1).
  const distinctTitles = [
    "Custom Quantum Lithography Breakthrough for Wafer Scaling",
    "CUDA Kernel Compiler Cuts Transformer Memory Bandwidth Overhead",
    "Autonomous Drone Mesh Achieves Sub-Millisecond Relay Routing",
    "RISC-V Server Silicon Ships Production PCIe Gen6 Fabric",
    "CRISPR Base Editing Trial Restores Retinal Protein Folding",
    "Post-Quantum TLS Handshakes Deploy Across Global Edge POPs",
    "Solid-State Battery Electrodes Double Cycle Life at Freezing Temps",
    "WebGPU Raymarching Engine Renders Volumetric Clouds in Browser",
  ];
  const batch = distinctTitles.map((title, idx) => makeStory(idx + 1, { title }));

  const added = await mergeStoriesIntoArchive(batch, { hotLimit: 3, maxPerShard: 2 });
  assert.equal(added, 8);

  const hot = await readArchiveStories();
  assert.equal(hot.length, 3);
  assert.deepEqual(
    hot.map((s) => s.id),
    ["hackernews-story8", "hackernews-story7", "hackernews-story6"],
  );

  const stats = await archiveStats();
  assert.equal(stats.hotCount, 3);
  assert.equal(stats.vaultCount, 5);
  assert.equal(stats.totalCount, 8);
  assert.equal(stats.vaultShardCount, 3);
  assert.equal(await archiveCount(), 8);

  // Older vaulted story #1 remains directly readable at /story/[id] forever.
  const vaultedStory = await readStory("hackernews-story1");
  assert.ok(vaultedStory);
  assert.equal(vaultedStory.title, "Custom Quantum Lithography Breakthrough for Wafer Scaling");

  // Re-ingesting a vaulted story does not duplicate it back into hot storage.
  const readded = await mergeStoriesIntoArchive(
    [makeStory(1, { title: "Custom Quantum Lithography Breakthrough for Wafer Scaling" })],
    { hotLimit: 3, maxPerShard: 2 },
  );
  assert.equal(readded, 0);
  assert.equal(await archiveCount(), 8);
  assert.equal((await readArchiveStories()).length, 3);

  // Shards contain the vaulted stories cleanly.
  const shard1 = await readVaultShard("2026-12-01");
  const shard2 = await readVaultShard("2026-12-02");
  const shard3 = await readVaultShard("2026-12-03");
  assert.equal(shard1.length + shard2.length + shard3.length, 5);

  // Updating enrichment on a vaulted story persists in its cold shard + search directory.
  const enrichment: StoryEnrichment = {
    summary: "Enriched vaulted breakthrough on wafer-scale superconducting couplers.",
    keyPoints: ["2x wafer density"],
    significance: "Accelerates cryogenics startup tooling over 90 days.",
    entities: ["CryoFab"],
    sentiment: "positive",
    impactScore: 91,
    confidence: "high",
    whatToWatch: ["Pilot fab yield"],
    model: "groq/test",
    generatedAt: Date.now(),
  };
  await updateStoryEnrichment("hackernews-story1", enrichment);
  const reloaded = await readStory("hackernews-story1");
  assert.equal(reloaded?.enrichment?.model, "groq/test");
  assert.deepEqual(reloaded?.enrichment?.entities, ["CryoFab"]);

  // Full-text search spans both hot + vaulted directory docs (including entities).
  const corpus = await readAllSearchableStories();
  assert.equal(corpus.length, 8);
  const hits = searchStories(corpus, "CryoFab lithography");
  assert.equal(hits.total, 1);
  assert.equal(hits.hits[0]?.story.id, "hackernews-story1");
});
