// The story-first board: eligibility, the documented weight, the
// anti-repetition cap, and — most importantly — the provenance of every fact
// printed on a card.
import { test } from "node:test";
import assert from "node:assert/strict";
import { boardStories } from "./storyBoard";
import type { ReportEvent } from "./types";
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

function board(items: TrendItem[]): TrendBoard {
  return {
    generatedAt: Date.now(),
    nextRunAt: Date.now() + 1_000,
    durationMs: 10,
    model: "test",
    sources: ["archive"],
    degraded: false,
    boardNumber: 5,
    geo: "global",
    items,
  };
}

test("boardStories: a story with no measurable topic today is not boarded", () => {
  const now = Date.now();
  const quiet = story({ id: "quiet", title: "Unmeasurable", topics: ["EdTech"] });
  const loud = story({ id: "loud", title: "Measurable", topics: ["Artificial Intelligence"] });
  const rows = boardStories([quiet, loud], [entry()], null, { now });
  assert.deepEqual(
    rows.map((row) => row.story.id),
    ["loud"],
  );
});

test("boardStories: nothing older than the 24h window is boarded", () => {
  const now = Date.now();
  const old = story({
    id: "old",
    title: "Yesterday",
    topics: ["Artificial Intelligence"],
    publishedAt: now - WINDOW_HOURS * 3_600_000 - 1,
  });
  assert.equal(boardStories([old], [entry()], null, { now }).length, 0);
});

const WINDOW_HOURS = 24;

test("boardStories: one headline is boarded once, however it is syndicated", () => {
  const now = Date.now();
  const first = story({ id: "a", title: "OpenAI ships a thing", topics: ["Artificial Intelligence"] });
  const again = story({
    id: "b",
    title: "OpenAI ships a thing",
    source: "verge",
    topics: ["Artificial Intelligence"],
  });
  const rows = boardStories([first, again], [entry()], null, { now });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].story.id, "a");
});

test("boardStories: equal momentum, more corroboration wins", () => {
  const now = Date.now();
  // Timestamps are pinned: the last tie-break is "newest first", so leaving
  // them to Date.now() would make this test depend on the millisecond. The
  // carriers are older than the story they carry, as they would be in life.
  const older = now - 2 * 3_600_000;
  // Two topics at the same momentum, one carried by five families and one by
  // a single news desk.
  const solo = story({
    id: "solo",
    title: "Quiet desk story",
    source: "verge",
    topics: ["Open Source"],
    publishedAt: now - 60_000,
  });
  const corroborated = story({
    id: "wide",
    title: "Everyone's story",
    source: "hackernews",
    topics: ["Artificial Intelligence"],
    publishedAt: now - 60_000,
  });
  const carrier = (id: string, source: ReportEvent["source"]) =>
    story({
      id,
      title: `carrier ${id}`,
      source,
      topics: ["Artificial Intelligence"],
      publishedAt: older,
    });

  const rows = boardStories(
    [
      solo,
      corroborated,
      carrier("c1", "producthunt"),
      carrier("c2", "github"),
      carrier("c3", "reddit"),
      carrier("c4", "arxiv-ai"),
      carrier("c5", "techcrunch"),
    ],
    [entry({ topic: "Open Source" }), entry({ topic: "Artificial Intelligence" })],
    null,
    { now },
  );

  const order = rows.map((row) => row.story.id);
  assert.ok(
    order.indexOf("wide") < order.indexOf("solo"),
    `five channels should outrank one at equal momentum, got ${order.join(",")}`,
  );
  const wide = rows.find((row) => row.story.id === "wide")!;
  assert.equal(wide.corroboration, 5);
});

test("boardStories: holding rank 1 on the live wire board breaks a near-tie", () => {
  const now = Date.now();
  const onBoard = story({
    id: "boarded",
    title: "DeepSeek releases a model",
    topics: ["Artificial Intelligence"],
  });
  const slightlyBusier = story({
    id: "busier",
    title: "A quiet topic story",
    topics: ["Open Source"],
  });
  const rows = boardStories(
    [onBoard, slightlyBusier],
    // 2.2 vs 2.0 — close enough that the wire bonus decides it.
    [
      entry({ topic: "Artificial Intelligence", momentum: 2 }),
      entry({ topic: "Open Source", momentum: 2.2, recent: 5 }),
    ],
    board([
      trendItem({ key: "deepseek releases a model", rank: 1, prevRank: 4 }),
      trendItem({ key: "unrelated item", rank: 2 }),
      trendItem({ key: "other item", rank: 3 }),
    ]),
    { now },
  );
  assert.equal(rows[0].story.id, "boarded");
  assert.equal(rows[0].weight > rows[1].weight, true);
  assert.deepEqual(rows[0].wire, {
    rank: 1,
    delta: 3,
    momentum: "rising",
    whyNow: undefined,
    href: `/trends/${encodeURIComponent("deepseek releases a model")}?geo=global`,
  });
});

test("boardStories: the topic cap stops one running story filling the board", () => {
  const now = Date.now();
  const sameTopic = Array.from({ length: 6 }, (_, i) =>
    story({ id: `t${i}`, title: `Same topic ${i}`, topics: ["Artificial Intelligence"] }),
  );
  const other = story({ id: "other", title: "Other topic", topics: ["Open Source"] });
  const rows = boardStories(
    [...sameTopic, other],
    [entry({ momentum: 5 }), entry({ topic: "Open Source", momentum: 1, recent: 3 })],
    null,
    { now, limit: 5, perTopic: 2 },
  );
  const ai = rows.filter((row) => row.topic?.name === "Artificial Intelligence");
  assert.equal(ai.length, 2);
  assert.equal(rows.length, 3);
});

test("boardStories: the fastest of a story's topics is the one reported", () => {
  const now = Date.now();
  const mixed = story({
    id: "mixed",
    title: "Robots that reason",
    topics: ["Robotics", "Artificial Intelligence"],
  });
  const rows = boardStories(
    [mixed],
    [
      entry({ topic: "Robotics", momentum: 1.2, recent: 3 }),
      entry({ topic: "Artificial Intelligence", momentum: 4.5, recent: 9 }),
    ],
    null,
    { now },
  );
  assert.equal(rows[0].topic?.name, "Artificial Intelligence");
  assert.equal(rows[0].topic?.momentum, 4.5);
});

test("boardStories: an assessment supplies the facts, labelled with its model", () => {
  const now = Date.now();
  const assessed = story({
    id: "assessed",
    title: "Assessed story",
    topics: ["Artificial Intelligence"],
    what: "unveil signal(s) detected from TechCrunch.",
    excerpt: "Publisher teaser text.",
    enrichment: {
      summary: "The company shipped a thing on Tuesday.",
      keyPoints: ["It ships in October", "Pricing starts at $99"],
      significance: "Buyers should re-plan their quarter.",
      entities: ["Acme"],
      sentiment: "positive",
      impactScore: 71,
      confidence: "high",
      whatToWatch: [],
      model: "groq/test-model",
      generatedAt: now,
    },
  });
  const [row] = boardStories([assessed], [entry()], null, { now });
  assert.equal(row.what.origin, "assessment");
  assert.equal(row.what.text, "The company shipped a thing on Tuesday.");
  assert.equal(row.why?.text, "Buyers should re-plan their quarter.");
  assert.deepEqual(
    row.facts.map((fact) => fact.origin),
    ["assessment", "assessment"],
  );
  assert.deepEqual(row.assessment, {
    model: "groq/test-model",
    confidence: "high",
    impactScore: 71,
  });
});

test("boardStories: without an assessment the publisher's teaser stays theirs", () => {
  const now = Date.now();
  const bare = story({
    id: "bare",
    title: "Bare story",
    topics: ["Artificial Intelligence"],
    what: "unveil signal(s) detected from TechCrunch.",
    excerpt: "Publisher teaser text.",
  });
  const [row] = boardStories([bare], [entry()], null, { now });
  assert.equal(row.what.origin, "feed");
  assert.equal(row.what.text, "Publisher teaser text.");
  assert.equal(row.why, null);
  assert.deepEqual(row.facts, [], "we invent no facts when we have none");
  assert.equal(row.assessment, null);
  assert.equal(row.basis, "title-only");
});

test("boardStories: the deterministic fallback is not an assessment", () => {
  const now = Date.now();
  const stub = story({
    id: "stub",
    title: "Stub story",
    topics: ["Artificial Intelligence"],
    excerpt: "Publisher teaser text.",
    // Exactly what enrich.ts stores when every provider fails: a summary that
    // is the teaser, key points that are templated prompts, and the classified
    // `why` placeholder as "significance".
    why: "unveil signal(s) detected from TechCrunch.",
    enrichment: {
      summary: "Publisher teaser text.",
      keyPoints: ["Could Stub story unlock a compliance or reporting burden?"],
      significance: "unveil signal(s) detected from TechCrunch.",
      entities: ["Acme"],
      sentiment: "neutral",
      impactScore: 50,
      confidence: "low",
      whatToWatch: [],
      model: "deterministic",
      generatedAt: now,
    },
  });
  const [row] = boardStories([stub], [entry()], null, { now });
  assert.equal(row.assessment, null);
  assert.equal(row.what.origin, "feed");
  assert.equal(row.why, null, "the placeholder `why` is never printed as a finding");
  assert.deepEqual(row.facts, [], "templated key points are not facts");
});

test("boardStories: other sources running the story are named, not coded", () => {
  const now = Date.now();
  const syndicated = story({
    id: "syn",
    title: "Syndicated",
    topics: ["Artificial Intelligence"],
    alsoOn: ["verge", "hackernews"],
  });
  const [row] = boardStories([syndicated], [entry()], null, { now });
  assert.deepEqual(row.alsoOn, [
    { id: "verge", label: "The Verge" },
    { id: "hackernews", label: "Hacker News" },
  ]);
});

test("boardStories: an entry that is new to the board has no movement", () => {
  const now = Date.now();
  const fresh = story({ id: "fresh", title: "Fresh", topics: ["Artificial Intelligence"] });
  const [row] = boardStories(
    [fresh],
    [entry()],
    // No prevRank: the board has never carried this item before.
    board([trendItem({ key: "fresh", rank: 3 })]),
    { now },
  );
  // "New" is reported as no movement, never as a climb out of a rank it
  // never held.
  assert.equal(row.wire?.delta, null);
  assert.equal(row.wire?.rank, 3);
});

test("boardStories: the window is the last 24 hours exactly", () => {
  const now = Date.now();
  const inside = story({
    id: "inside",
    title: "Inside",
    topics: ["Artificial Intelligence"],
    publishedAt: now - DAY + 60_000,
  });
  const outside = story({
    id: "outside",
    title: "Outside",
    topics: ["Artificial Intelligence"],
    publishedAt: now - DAY - 60_000,
  });
  const ids = boardStories([inside, outside], [entry()], null, { now }).map((r) => r.story.id);
  assert.deepEqual(ids, ["inside"]);
});

test("boardStories: rejects single-word wire false matches, honors storyIds, and dedupes wire ranks", () => {
  const now = Date.now();
  // Unrelated stories that only share one broad token ("nvidia", "openai", "2026")
  // with long wire headlines must NOT inherit those wire ranks.
  const falseNvidia = story({
    id: "nv-unrelated",
    title: "Nvidia reports quarterly gaming GPU revenue growth",
    topics: ["Artificial Intelligence"],
  });
  const falseOpenAi = story({
    id: "oai-unrelated",
    title: "OpenAI hires new policy director in Washington",
    topics: ["Artificial Intelligence"],
  });
  const falseYear = story({
    id: "yr-unrelated",
    title: "2026 European robotics grant deadlines announced",
    topics: ["Robotics"],
  });
  // Explicit storyIds match wins even when wording differs, and only one card claims rank #2.
  const explicit = story({
    id: "explicit-1",
    title: "Autonomous warehouse fleets expand across Texas",
    topics: ["Robotics"],
    publishedAt: now - 10_000,
  });
  const duplicateClaim = story({
    id: "dup-2",
    title: "Grid battery storage megaproject breaks ground in Nevada",
    topics: ["Open Source"],
    publishedAt: now - 20_000,
  });
  const duplicateClaim2 = story({
    id: "dup-3",
    title: "Grid battery storage megaproject expansion phase announced",
    topics: ["Open Source"],
    publishedAt: now - 30_000,
  });

  const liveBoard = board([
    trendItem({ key: "nvidia opens sovereign ai lab in tokyo 2026", rank: 1 }),
    trendItem({ key: "texas logistics automation wave", rank: 2, storyIds: ["explicit-1"] }),
    trendItem({ key: "openai partners with nasa on orbital telemetry", rank: 3 }),
    trendItem({ key: "grid battery storage megaproject nevada", rank: 4 }),
  ]);

  const rows = boardStories(
    [falseNvidia, falseOpenAi, falseYear, explicit, duplicateClaim, duplicateClaim2],
    [
      entry({ topic: "Artificial Intelligence", momentum: 3 }),
      entry({ topic: "Robotics", momentum: 3.5 }),
      entry({ topic: "Open Source", momentum: 3.2 }),
    ],
    liveBoard,
    { now, limit: 10, perTopic: 3 },
  );

  const byId = new Map(rows.map((r) => [r.story.id, r]));
  assert.equal(byId.get("nv-unrelated")?.wire, null);
  assert.equal(byId.get("oai-unrelated")?.wire, null);
  assert.equal(byId.get("yr-unrelated")?.wire, null);
  assert.equal(byId.get("explicit-1")?.wire?.rank, 2);

  // Rank #4 can only be claimed once across picked cards.
  const rank4Claims = rows.filter((r) => r.wire?.rank === 4);
  assert.equal(rank4Claims.length, 1);
});
