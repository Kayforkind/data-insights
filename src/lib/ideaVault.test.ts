import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { fileDocStore, memoryKvDocStore, setDocStore } from "./storage";
import {
  ideaCount,
  ideaStats,
  readIdeas,
  readIdeasForStory,
  storyIdsWithIdeas,
  upsertIdeas,
} from "./ideaStore";
import type { GeneratedIdea } from "./types";

function makeIdea(n: number, storyId: string): GeneratedIdea {
  const baseMs = Date.parse("2026-12-01T00:00:00.000Z");
  return {
    id: `idea-vault-${n}`,
    storyId,
    storyTitle: `Story ${storyId}`,
    title: `Venture Concept ${n}`,
    problem: `Solves operational bottleneck ${n} faced by platform reliability engineers at mid-market SaaS teams.`,
    inspiration: `Triggered by benchmark release ${n} showing latency spikes under KV sharding.`,
    description: `Builds an automated telemetry router and compliance ledger (${n}) tailored to regulated engineering orgs.`,
    audience: "VP Engineering at 100-person SaaS firms",
    approach: "2-week CLI + SaaS connector at $199/mo",
    whyNow: "Edge worker KV workloads doubled this quarter.",
    categories: ["AI", "Software & Dev"],
    topics: ["Artificial Intelligence", "Developer Tools"],
    novelty: 78,
    feasibility: 84,
    marketSignal: 80,
    model: "groq/test",
    generatedAt: baseMs + n * 60_000,
  };
}

afterEach(() => {
  setDocStore(fileDocStore());
});

test("idea vault spills older ideas into permanent shards without losing story lookups or totals", async () => {
  setDocStore(memoryKvDocStore());

  const batch = Array.from({ length: 6 }, (_, i) => makeIdea(i + 1, `story-${i + 1}`));
  const added = await upsertIdeas(batch, { hotLimit: 2, maxPerShard: 3 });
  assert.equal(added, 6);

  const hot = await readIdeas();
  assert.equal(hot.length, 2);
  assert.deepEqual(
    hot.map((i) => i.id),
    ["idea-vault-6", "idea-vault-5"],
  );

  const stats = await ideaStats();
  assert.equal(stats.hotCount, 2);
  assert.equal(stats.vaultCount, 4);
  assert.equal(stats.totalCount, 6);
  assert.equal(stats.vaultShardCount, 2);
  assert.equal(await ideaCount(), 6);

  // Story lookup transparently retrieves ideas even after spilling to cold shards.
  const vaultedForStory1 = await readIdeasForStory("story-1");
  assert.equal(vaultedForStory1.length, 1);
  assert.equal(vaultedForStory1[0]?.id, "idea-vault-1");

  // Covered story ids includes both hot and vaulted story ids.
  const covered = await storyIdsWithIdeas();
  assert.equal(covered.size, 6);
  assert.ok(covered.has("story-1"));
  assert.ok(covered.has("story-6"));

  // Re-upserting an already vaulted idea does not inflate counts or duplicate into hot.
  const readded = await upsertIdeas([makeIdea(1, "story-1")], { hotLimit: 2, maxPerShard: 3 });
  assert.equal(readded, 0);
  assert.equal(await ideaCount(), 6);
});
