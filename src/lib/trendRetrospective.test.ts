import { test } from "node:test";
import assert from "node:assert/strict";
import { retrospectiveForEdition, retrospectivesFromHistory, movementLabel } from "./trendRetrospective";
import { moversFromBoard } from "../components/trends/WireMovers";
import type { TrendBoard, TrendItem } from "./trendPulseStore";

function item(key: string, rank: number, extra: Partial<TrendItem> = {}): TrendItem {
  return {
    key, rank, title: key.replace(/-/g, " "), category: "Other",
    summary: "s", momentum: "rising", mentions: {}, storyIds: [],
    ...extra,
  };
}

function board(geo: string, items: TrendItem[], ageHoursAgo = 4): TrendBoard {
  return {
    generatedAt: Date.now() - ageHoursAgo * 3_600_000,
    nextRunAt: Date.now(), durationMs: 1000, model: "fixture", sources: ["hackernews"],
    degraded: false, boardNumber: 1, geo, items,
  };
}

test("retrospective: climber / faller / persistent classification", () => {
  // Window of 3 boards (oldest → newest ranks):
  // battery: 8 → 5 → 2  (net +6 → climber)
  // chip:    1 → 1 → 1  (persistent)
  // drug:    2 → 6 → 9  (net -7 → faller)
  // vapor:   4 → 4 → 4  (persistent)
  const b1 = board("global", [item("chip", 1), item("drug", 2), item("vapor", 4), item("battery", 8)], 12);
  const b2 = board("global", [item("chip", 1), item("vapor", 4), item("drug", 6), item("battery", 5)], 8);
  const b3 = board("global", [item("chip", 1), item("battery", 2), item("vapor", 4), item("drug", 9)], 4);

  const retro = retrospectiveForEdition("global", [b3, b2, b1]); // newest first
  const byKey = new Map(retro.entries.map((e) => [e.key, e]));

  assert.equal(byKey.get("battery")?.movement, "climber");
  assert.equal(byKey.get("battery")?.bestRank, 2);
  assert.equal(byKey.get("chip")?.movement, "persistent");
  assert.equal(byKey.get("chip")?.boardsOn, 3);
  assert.equal(byKey.get("drug")?.movement, "faller");
  assert.equal(byKey.get("vapor")?.movement, "persistent");
});

test("retrospective: single-appearance item is 'new', oscillating detected", () => {
  const b1 = board("global", [item("anchor", 1), item("flash", 9)], 8);
  const b2 = board("global", [item("anchor", 1)], 4); // flash gone
  const retro = retrospectiveForEdition("global", [b2, b1]);
  const byKey = new Map(retro.entries.map((e) => [e.key, e]));
  assert.equal(byKey.get("flash")?.movement, "new");
  assert.equal(byKey.get("anchor")?.movement, "persistent");

  // Oscillating: wide rank spread, no net movement.
  const c1 = board("global", [item("yoyo", 1)], 12);
  const c2 = board("global", [item("yoyo", 9)], 8);
  const c3 = board("global", [item("yoyo", 2)], 4);
  const retro2 = retrospectiveForEdition("global", [c3, c2, c1]);
  assert.equal(retro2.entries[0].movement, "oscillating");
});

test("retrospective: narrative names the top climber and holder", () => {
  const b1 = board("global", [item("chip", 1), item("battery", 8)], 8);
  const b2 = board("global", [item("battery", 1), item("chip", 2)], 4);
  const retro = retrospectiveForEdition("global", [b2, b1]);
  assert.match(retro.narrative, /battery climbed hardest/);
  assert.match(retro.narrative, /held on the board/);
  assert.match(retro.narrative, /Across 2 boards this week/);
});

test("retrospective: empty history prints the honest empty state", () => {
  const retro = retrospectiveForEdition("global", []);
  assert.equal(retro.entries.length, 0);
  assert.match(retro.narrative, /No boards were compiled/);
});

test("retrospectivesFromHistory: global sorts first, editions with no entries drop", () => {
  const g = board("global", [item("a", 1)], 4);
  const empt = { geo: "IN", boards: [] as TrendBoard[] };
  const out = retrospectivesFromHistory([
    { geo: "IN", boards: [] },
    { geo: "global", boards: [g] },
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0].geo, "global");
  void empt;
});

test("movementLabel: every movement has a label", () => {
  for (const m of ["climber", "faller", "persistent", "oscillating", "new"] as const) {
    assert.ok(movementLabel(m).length > 0);
  }
});

// ---------------------------------------------------------------------------
// moversFromBoard (the daily report section)
// ---------------------------------------------------------------------------

test("movers: climbers, fallers, and steady-state from real prevRank", () => {
  const b = board("global", [
    item("up-and-in", 1, { prevRank: 4 }),
    item("slipper", 5, { prevRank: 2 }),
    item("steady", 2, { prevRank: 2 }),
    item("rookie", 3), // new entry, rank ≤ 5 → climber
    item("lownew", 9), // new entry, rank > 5 → nowhere
  ]);

  const m = moversFromBoard(b);
  assert.ok(m.climbers.some((c) => c.key === "up-and-in"));
  assert.ok(m.climbers.some((c) => c.key === "rookie"));
  assert.ok(m.fallers.some((f) => f.key === "slipper"));
  assert.ok(m.persistent.some((p) => p.key === "steady"));
  assert.ok(![...m.climbers, ...m.fallers, ...m.persistent].some((x) => x.key === "lownew"));
});

test("movers: no movement anywhere → all columns empty (honest state)", () => {
  const b = board("global", [item("a", 1, { prevRank: 1 }), item("b", 2, { prevRank: 2 })]);
  const m = moversFromBoard(b);
  assert.equal(m.climbers.length, 0);
  assert.equal(m.fallers.length, 0);
  // rank ≤ 3 with no change → persistent
  assert.equal(m.persistent.length, 2);
});

test("movers: content-bar titles never reach the daily section", () => {
  const b = board("global", [
    { ...item("bad", 1, { prevRank: 3 }), title: "Best onlyfans leaks gallery 2026" },
    item("good", 2, { prevRank: 4 }),
  ]);
  const m = moversFromBoard(b);
  assert.ok(!m.climbers.some((c) => c.key === "bad"));
  assert.ok(m.climbers.some((c) => c.key === "good"));
});
