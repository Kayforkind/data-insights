import { test } from "node:test";
import assert from "node:assert/strict";
import { detectRevision, mergeSocialPulse } from "./storyArchive";
import { applyReaction, REACTION_TYPES } from "./reactions";
import { buildThemeClusters } from "./themeSynthesis";
import type { ReportEvent } from "./types";

function story(overrides: Partial<ReportEvent>): ReportEvent {
  return {
    id: "s",
    source: "verge",
    title: "Company acquires rival",
    url: "u",
    publishedAt: 1_000,
    who: "",
    what: "",
    when: "",
    where: "",
    why: "",
    how: "",
    summary: "",
    contentBasis: "title-only",
    impacts: [],
    signals: [],
    ideasWorthExploring: [],
    whatToWatch: [],
    topics: [],
    categories: [],
    ...overrides,
  } as ReportEvent;
}

test("detectRevision: a headline rewrite is a correction", () => {
  const existing = story({});
  const incoming = story({ title: "Company acquires rival for $4B" });
  const rev = detectRevision(existing, incoming);
  assert.ok(rev);
  assert.equal(rev.previousTitle, "Company acquires rival");
  assert.equal(rev.newTitle, "Company acquires rival for $4B");
});

test("detectRevision: cosmetic differences (punctuation/case) are not corrections", () => {
  const existing = story({ title: "Company Acquires Rival!" });
  const incoming = story({ title: "company acquires rival" });
  assert.equal(detectRevision(existing, incoming), null);
});

test("mergeSocialPulse keeps existing comments when ingest sends a stub", () => {
  const stub = { platform: "reddit" as const, score: 99, reactions: [] };
  const filled = {
    platform: "reddit" as const,
    score: 12,
    reactions: [{ author: "ada", text: "this is the real tension people are voicing" }],
  };
  const merged = mergeSocialPulse(stub, filled);
  assert.equal(merged?.score, 99);
  assert.equal(merged?.reactions[0]?.author, "ada");
  assert.equal(mergeSocialPulse(undefined, filled)?.reactions.length, 1);
});

test("reaction math floors at zero and applies the delta", () => {
  const counts = { like: 2, insight: 0, spark: 1 };
  assert.deepEqual(applyReaction(counts, "like", true), { like: 3, insight: 0, spark: 1 });
  assert.deepEqual(applyReaction(counts, "insight", true), { like: 2, insight: 1, spark: 1 });
  assert.deepEqual(applyReaction(counts, "spark", false), { like: 2, insight: 0, spark: 0 });
  assert.deepEqual(applyReaction(counts, "insight", false), { like: 2, insight: 0, spark: 1 });
  assert.ok(REACTION_TYPES.includes("insight"));
});

test("buildThemeClusters groups recent stories by primary section, min size 2", () => {
  const now = Date.now();
  const s = (id: string, categories: string[], ageHours: number) =>
    story({ id, categories: categories as never, publishedAt: now - ageHours * 3_600_000 });
  const clusters = buildThemeClusters(
    [s("1", ["Gaming"], 2), s("2", ["Gaming"], 5), s("3", ["Space"], 3), s("4", ["Space"], 200)],
    now,
  );
  const gaming = clusters.find((c) => c.topic === "Gaming")!;
  assert.equal(gaming.stories.length, 2);
  // "Space" has only 1 story inside the 72h window — not a cluster.
  assert.equal(clusters.find((c) => c.topic === "Space"), undefined);
  // Bigger clusters come first.
  assert.equal(clusters[0].topic, "Gaming");
});
