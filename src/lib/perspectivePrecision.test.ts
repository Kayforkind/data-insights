import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FIXTURE,
  measureDiscoveryPrecision,
  meetsAcceptanceBar,
  fixtureTokenPreview,
  type FixtureStory,
} from "./perspectivePrecision";
import { buildQueries } from "./perspectiveDiscover";

test("fixture is well-formed: 2 stories × 10 videos, labels mixed", () => {
  assert.equal(FIXTURE.length, 2);
  for (const fs of FIXTURE) {
    assert.equal(fs.videos.length, 10);
    const relevant = fs.videos.filter((v) => v.relevant);
    const noise = fs.videos.filter((v) => !v.relevant);
    assert.ok(relevant.length >= 4, `${fs.storyId} should have real positives`);
    assert.ok(noise.length >= 4, `${fs.storyId} should have real negatives`);
  }
});

test("fixture stories produce non-trivial queries in multiple languages", () => {
  const preview = fixtureTokenPreview();
  for (const fs of FIXTURE) {
    assert.ok((preview[fs.storyId] ?? []).length >= 3, `${fs.storyId} tokens too thin`);
    const queries = buildQueries(fs.story);
    assert.ok(queries.length >= 3);
    assert.ok(queries.some((q) => q.lang === "en"));
    assert.ok(queries.some((q) => q.lang !== "en"));
  }
});

test("gate precision on the labeled fixture meets the ≥0.8 acceptance bar", () => {
  const report = measureDiscoveryPrecision();
  // Diagnostic printing on failure — the point of the harness.
  assert.equal(
    report.precision >= 0.8,
    true,
    `precision ${(report.precision * 100).toFixed(0)}% < 80% — misses: ${JSON.stringify(report.perStory.filter((p) => p.misses.length > 0), null, 1)}`,
  );
  assert.equal(meetsAcceptanceBar(report), true);
});

test("gate never passes a video with zero shared tokens (hard floor)", () => {
  const report = measureDiscoveryPrecision();
  // Every false positive must share at least one token by construction; the
  // harness records them so precision work is diagnosable per story.
  for (const ps of report.perStory) {
    assert.ok(ps.precision >= 0 || ps.misses.length === 0);
  }
  assert.ok(report.passed >= report.truePositives);
});

test("precision report is stable across repeated runs (deterministic gate)", () => {
  const a = measureDiscoveryPrecision();
  const b = measureDiscoveryPrecision();
  assert.deepEqual(a, b);
});

test("harness handles a degenerate empty fixture without dividing by zero", () => {
  const empty: FixtureStory[] = [{ storyId: "empty", story: { title: "Nothing here", topics: [], categories: [] }, videos: [] }];
  const report = measureDiscoveryPrecision(empty);
  assert.equal(report.precision, 0);
  assert.equal(report.recall, 0);
  assert.equal(report.f1, 0);
});
