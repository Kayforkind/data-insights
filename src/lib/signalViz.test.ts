import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FAMILIES,
  channelCount,
  dailySeries,
  familyCounts,
  itemChannels,
  ledgerScale,
  mixRow,
  trackMark,
  rankMovement,
  rankTimeline,
  sameTrendTopic,
  sourceFamily,
  tapeRows,
  topicMixes,
} from "./signalViz";
import type { ReportEvent, SourceId } from "./types";
import type { TrendBoard, TrendItem } from "./trendPulseStore";
import type { TrendEntry } from "./trends";

const DAY = 86_400_000;

function story(overrides: Partial<ReportEvent> = {}): ReportEvent {
  return {
    id: "s1",
    source: "techcrunch",
    title: "A story",
    url: "https://example.com",
    publishedAt: Date.now(),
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
    categories: ["Other"],
    ...overrides,
  };
}

function trendItem(overrides: Partial<TrendItem> = {}): TrendItem {
  return {
    key: "k",
    rank: 1,
    title: "Item",
    category: "AI",
    summary: "",
    momentum: "rising",
    mentions: {},
    storyIds: [],
    ...overrides,
  };
}

function entry(overrides: Partial<TrendEntry> = {}): TrendEntry {
  return {
    topic: "Artificial Intelligence",
    kind: "topic",
    recent: 4,
    baseline: 2,
    momentum: 2,
    topStories: [],
    ...overrides,
  };
}

test("sourceFamily: every ingested feed maps to exactly one family", () => {
  const seen = new Map<SourceId, string[]>();
  for (const family of FAMILIES) {
    for (const source of family.sources) {
      seen.set(source, [...(seen.get(source) ?? []), family.id]);
    }
  }
  // No feed may be claimed by two families — that would double-count a story.
  for (const [source, families] of seen) {
    assert.equal(families.length, 1, `${source} is in ${families.join(" and ")}`);
  }
  // The partition covers the whole source union.
  assert.equal(sourceFamily("producthunt"), "products");
  assert.equal(sourceFamily("github"), "code");
  assert.equal(sourceFamily("reddit"), "social");
  assert.equal(sourceFamily("instagram"), "social");
  assert.equal(sourceFamily("arxiv-ai"), "research");
  assert.equal(sourceFamily("verge"), "news");
});

test("mixRow: shares are of the row total and the leader is the biggest channel", () => {
  const row = mixRow("AI", { news: 3, code: 1, social: 0 });
  assert.equal(row.total, 4);
  assert.equal(row.leader, "news");
  assert.equal(Math.round(row.segments.reduce((sum, s) => sum + s.share, 0) * 100), 100);
  assert.equal(row.segments.find((s) => s.id === "code")?.share, 0.25);
  // An empty row has no leader rather than a fake one.
  assert.equal(mixRow("nothing", {}).leader, null);
});

test("familyCounts + topicMixes: only stories inside the window, only non-empty rows", () => {
  const now = 1_000 * DAY;
  const stories = [
    story({ id: "a", source: "producthunt", topics: ["Artificial Intelligence"], publishedAt: now - 1 * 3600_000 }),
    story({ id: "b", source: "hackernews", topics: ["Artificial Intelligence"], publishedAt: now - 2 * 3600_000 }),
    story({ id: "c", source: "techcrunch", topics: ["Artificial Intelligence"], publishedAt: now - 8 * DAY }),
    story({ id: "d", source: "arxiv-ai", topics: ["Robotics"], publishedAt: now - 3600_000 }),
  ];
  const counts = familyCounts(stories);
  assert.deepEqual(counts, { products: 1, code: 1, news: 1, research: 1 });

  const mixes = topicMixes(stories, [entry(), entry({ topic: "Quantum Computing", recent: 0 })], 24 * 3_600_000, now);
  assert.equal(mixes.length, 1, "a topic with no stories in the window draws no row");
  assert.equal(mixes[0].topic, "Artificial Intelligence");
  assert.equal(mixes[0].total, 2, "the 8-day-old story is outside the window");
  assert.equal(mixes[0].momentum, 2);
});

test("itemChannels: reports only channels that actually answered, biggest first", () => {
  const item = trendItem({ mentions: { gnews: 12, reddit: 40, hackernews: 3, youtube: 0 } });
  assert.deepEqual(itemChannels(item).map((c) => c.id), ["reddit", "gnews", "hackernews"]);
  assert.equal(channelCount(item), 3);
  // A degraded board has no evidence at all — that must read as zero, not one.
  assert.equal(channelCount(trendItem({ mentions: {} })), 0);
});

test("rankMovement: risers, fallers, new and steady are split honestly", () => {
  const movement = rankMovement([
    trendItem({ key: "a", rank: 1, prevRank: 5 }),
    trendItem({ key: "b", rank: 4, prevRank: 2 }),
    trendItem({ key: "c", rank: 3 }),
    trendItem({ key: "d", rank: 2, prevRank: 2 }),
  ]);
  assert.deepEqual(movement.risers.map((r) => [r.item.key, r.places]), [["a", 4]]);
  assert.deepEqual(movement.fallers.map((f) => [f.item.key, f.places]), [["b", 2]]);
  assert.deepEqual(movement.fresh.map((i) => i.key), ["c"]);
  assert.deepEqual(movement.steady.map((i) => i.key), ["d"]);
});

test("dailySeries: buckets by real age, oldest first, honouring the filter", () => {
  const now = 10 * DAY;
  const stories = [
    story({ id: "today", publishedAt: now - 3600_000, source: "reddit" }),
    story({ id: "yesterday", publishedAt: now - 1.2 * DAY, source: "reddit" }),
    story({ id: "old", publishedAt: now - 9 * DAY, source: "reddit" }),
    story({ id: "other", publishedAt: now - 3600_000, source: "verge" }),
  ];
  assert.deepEqual(dailySeries(stories, 3, () => true, now), [0, 1, 2]);
  assert.deepEqual(dailySeries(stories, 3, (s) => s.source === "reddit", now), [0, 1, 1]);
});

function trendEntry(overrides: Partial<TrendEntry> = {}): TrendEntry {
  return {
    topic: "AI",
    kind: "topic",
    recent: 4,
    baseline: 1,
    momentum: 4,
    topStories: [],
    ...overrides,
  };
}

test("tapeRows: fastest first, one row per topic, and each row carries its own history", () => {
  const now = 10 * DAY;
  const rows = tapeRows(
    [
      trendEntry({ topic: "Hardware & Chips", momentum: 1.2, recent: 2 }),
      trendEntry({ topic: "Robotics", momentum: 7.5, recent: 9 }),
      // A topic with nothing in the window has no quote to show.
      trendEntry({ topic: "Space Tech", momentum: 40, recent: 0 }),
    ],
    [
      story({ id: "a", publishedAt: now, topics: ["Hardware & Chips"] }),
      story({ id: "b", publishedAt: now - DAY, topics: ["Hardware & Chips"] }),
      story({ id: "c", publishedAt: now, topics: ["Robotics"] }),
    ],
    { days: 3, now },
  );
  assert.deepEqual(rows.map((row) => row.label), ["Robotics", "Hardware & Chips"]);
  assert.deepEqual(rows[1].series, [0, 1, 1]);
  assert.deepEqual(rows[0].series, [0, 0, 1]);
  assert.equal(rows[1].momentum, 1.2);
});

test("tapeRows: honours the limit and never repeats a topic", () => {
  const now = 10 * DAY;
  const entries = Array.from({ length: 20 }, (_, index) =>
    trendEntry({ topic: `T${index}`, momentum: index + 1, recent: index + 1 }),
  );
  const rows = tapeRows(entries, [], { limit: 6, now });
  assert.equal(rows.length, 6);
  assert.deepEqual(rows.map((row) => row.label), ["T19", "T18", "T17", "T16", "T15", "T14"]);
});

test("ledgerScale: one ruler covering the bars, on readable ticks", () => {
  const scale = ledgerScale([
    trendEntry({ recent: 37, baseline: 12.5 }),
    trendEntry({ recent: 4, baseline: 6 }),
  ]);
  assert.ok(scale.max >= 37, `max ${scale.max} must cover the tallest bar`);
  assert.ok(scale.ticks.length >= 5 && scale.ticks.length <= 7, "four to six divisions");
  assert.equal(scale.ticks[0], 0);
  assert.equal(scale.ticks[scale.ticks.length - 1], scale.max);
  for (let i = 1; i < scale.ticks.length; i++) {
    assert.ok(scale.ticks[i] > scale.ticks[i - 1], "ticks increase");
  }
  // A quiet day still gets a non-degenerate ruler rather than dividing by zero.
  const flat = ledgerScale([trendEntry({ recent: 0, baseline: 0 })]);
  assert.ok(flat.max > 0);
});

test("ledgerScale: the ruler hugs the bars instead of leaving half the track empty", () => {
  // 21 is the awkward case a fixed four-division axis answered with 40.
  const busy = ledgerScale([trendEntry({ recent: 21, baseline: 5 })]);
  assert.equal(busy.max, 25);
  for (const tick of busy.ticks) assert.ok(Number.isInteger(tick), `integer tick ${tick}`);

  const nine = ledgerScale([trendEntry({ recent: 9, baseline: 3 })]);
  assert.equal(nine.max, 10);
  assert.deepEqual(nine.ticks, [0, 2, 4, 6, 8, 10]);
});

test("ledgerScale: a usual day far above today's bars never squashes the chart", () => {
  // The real case that produced this rule: two broad sections run ~37 stories a
  // day while the busiest topic runs 9.
  const scale = ledgerScale([
    trendEntry({ recent: 9, baseline: 2.2 }),
    trendEntry({ recent: 21, baseline: 27 }),
    trendEntry({ recent: 10, baseline: 37.2 }),
  ]);
  assert.equal(scale.max, 25);
  const bar = trackMark(9, scale.max);
  assert.ok(bar.pct > 30, `the busiest topic's bar should be wide, got ${bar.pct}%`);
  assert.equal(bar.offScale, false);
});

test("trackMark: a mark past the ruler is pinned to its end and flagged", () => {
  assert.deepEqual(trackMark(5, 25), { pct: 20, offScale: false });
  assert.deepEqual(trackMark(37.2, 25), { pct: 100, offScale: true });
  assert.deepEqual(trackMark(0, 25), { pct: 0, offScale: false });
  // A degenerate ruler must not divide by zero.
  assert.deepEqual(trackMark(3, 0), { pct: 0, offScale: true });
});

test("rankTimeline: sorted oldest → newest whatever order the store lists, gaps stay gaps", () => {
  const boardAt = (rank: number | null, generatedAt: number): TrendBoard => ({
    generatedAt,
    nextRunAt: generatedAt,
    durationMs: 1,
    model: null,
    sources: [],
    degraded: false,
    boardNumber: 1,
    geo: "global",
    items: rank === null ? [] : [trendItem({ key: "k", rank })],
  });
  // Deliberately shuffled: three days ago the item was rank 2, two days ago
  // rank 1, and the newest board does not carry it at all.
  const now = 10 * DAY;
  const { series, boards } = rankTimeline(
    [boardAt(1, now - 2 * DAY), boardAt(null, now - 1 * DAY), boardAt(2, now - 3 * DAY)],
    [trendItem({ key: "k", rank: 2 })],
  );
  assert.equal(boards, 3);
  assert.deepEqual(series[0].ranks, [2, 1, null]);
  assert.equal(series[0].bestRank, 1);
});

test("sameTrendTopic & rankTimeline: links reworded multi-board headlines sharing core tokens", () => {
  assert.equal(
    sameTrendTopic("openai announces gpt 5 release", "openai gpt 5 release arrives"),
    true,
  );
  assert.equal(
    sameTrendTopic("openai announces gpt 5 release", "nvidia ships blackwell rack"),
    false,
  );

  const now = 10 * DAY;
  const boardWith = (items: TrendItem[], generatedAt: number): TrendBoard => ({
    generatedAt,
    nextRunAt: generatedAt,
    durationMs: 1,
    model: null,
    sources: [],
    degraded: false,
    boardNumber: 1,
    geo: "global",
    items,
  });

  const currentItem = trendItem({ key: "anthropic claude sonnet launch", title: "Anthropic Claude Sonnet launch", rank: 1 });
  const history = [
    boardWith([trendItem({ key: "anthropic ships claude sonnet model", rank: 4 })], now - 2 * DAY),
    boardWith([trendItem({ key: "anthropic claude sonnet release", rank: 2 })], now - DAY),
    boardWith([currentItem], now),
  ];

  const { series, boards } = rankTimeline(history, [currentItem]);
  assert.equal(boards, 3);
  assert.deepEqual(series[0].ranks, [4, 2, 1]);
  assert.equal(series[0].bestRank, 1);
});
