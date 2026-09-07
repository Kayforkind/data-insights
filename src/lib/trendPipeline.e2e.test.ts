import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { memoryKvDocStore, setDocStore } from "./storage";
import { runCycleWith } from "./trendPulse";
import { readTrendBoard, readTrendHistory, trendPerspectiveId, type TrendItem } from "./trendPulseStore";
import { trendsForStory, trendMatchScore, weeklyTrendEntries } from "./trendCrossLinks";
import { retrospectiveForEdition } from "./trendRetrospective";
import { moversFromBoard } from "@/components/trends/WireMovers";
import type { ReportEvent } from "./types";
import type { PerspectiveRecord } from "./perspectives";
import type { TrendCandidate } from "./trendPulseCollect";
import type { TrendGeo } from "./trendGeos";

/**
 * End-to-end smoke test (plan §14): one full Wire cycle — collect →
 * synthesize → persist → deltas → bridge → cross-links → retrospective —
 * against an in-memory store with deterministic fixtures. No network.
 */

const DAY = 86_400_000;

function candidate(title: string, weight: number, source = "hackernews"): TrendCandidate {
  return {
    key: title.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80),
    title,
    weight,
    bySource: { [source]: weight },
    sources: [source],
    firstSeen: Date.now() - DAY,
  };
}

function geo(id: string): TrendGeo {
  return {
    id, label: id, flag: "🏳", googleGeo: "", newsHl: "en", newsGl: id,
    newsCeid: `${id}:en`, wikiLang: "en", langName: "English",
  };
}

function story(id: string, title: string, entities: string[] = []): ReportEvent {
  return {
    id, source: "hackernews", title, url: `https://example.com/${id}`,
    publishedAt: Date.now() - 3_600_000, score: 42,
    who: "", what: "", when: "", where: "", why: "", how: "",
    summary: title, contentBasis: "full", impacts: [], signals: [],
    ideasWorthExploring: [], whatToWatch: [], topics: [], categories: [],
    enrichment: {
      summary: title, keyPoints: [], significance: "", entities,
      sentiment: "neutral", impactScore: 70, confidence: "medium",
      whatToWatch: [], model: "fixture", generatedAt: Date.now(),
    },
  } as unknown as ReportEvent;
}

function trendRecord(id: string, nComments: number): PerspectiveRecord {
  const comments = Array.from({ length: nComments }, (_, i) => ({
    id: `c${i}`, videoId: "v1", author: `a${i}`,
    text: `Substantive fixture comment number ${i} about the trend, long enough to qualify`,
    language: i % 2 === 0 ? "en" : "ur", likes: 100 - i, publishedAt: 0, url: "u",
    status: "approved" as const, stanceOf: "supportive" as const,
  }));
  const clustered = comments.filter((c) => c.status === "approved");
  return {
    storyId: id, version: 1, createdAt: Date.now(), updatedAt: Date.now(),
    windowStart: 0, windowEnd: 0, captureMethod: "yt-dlp",
    videos: [{ videoId: "v1", title: "t", channel: "c", url: "u", publishedAt: 0, matchReason: "m", studyState: "studied", commentsFetched: nComments + 2, commentsKept: nComments }],
    comments,
    clusters: [{ stance: "supportive", share: 1, languages: ["en", "ur"], summary: "Fixture cluster.", sampleCommentIds: comments.slice(0, 3).map((c) => c.id) }],
    tensions: [], synthesis: "clustered",
    sentimentMix: { positive: 1, negative: 0, mixed: 0 },
  } as unknown as PerspectiveRecord;
}

/** Deterministic synthesis: rank candidates by weight, honest machine summaries. */
function fixtureSynthesize(
  candidates: TrendCandidate[],
  _stories: ReportEvent[],
  _geo: TrendGeo,
): Promise<{ items: TrendItem[]; model: string | null }> {
  const ranked = [...candidates].sort((a, b) => b.weight - a.weight).slice(0, 12);
  const items: TrendItem[] = ranked.map((c, i) => ({
    key: c.key,
    rank: i + 1,
    title: c.title,
    category: "Other",
    summary: `Fixture summary for ${c.title}.`,
    momentum: i === 0 ? "breaking" : "rising",
    mentions: { hackernews: c.bySource.hackernews },
    storyIds: [],
  }));
  return Promise.resolve({ items, model: "fixture-model" });
}

const GEOS = [geo("global"), geo("IN")];
const FIXTURE_STORIES = [
  story("s-1", "OpenAI launches Astra, its most capable model yet", ["OpenAI"]),
  story("s-2", "Cisco warns of Nexus 9000 flaw exploitation", ["Cisco"]),
];

beforeEach(() => {
  setDocStore(memoryKvDocStore());
});

test("e2e: cycle #1 persists boards with honest provenance", async () => {
  const result = await runCycleWith({
    geos: GEOS,
    immediate: true,
    bridgeBudget: 0,
    readStories: async () => FIXTURE_STORIES,
    collectGlobal: async () => ({
      candidates: [
        candidate("OpenAI launches Astra its most capable model yet", 300),
        candidate("Cisco Nexus 9000 flaw exploitation surges", 200),
      ],
      sources: ["hackernews", "archive"],
    }),
    collectRegional: async (g) => ({
      candidates: g.id === "IN" ? [candidate("Indian rail portal outage", 90, "gnews")] : [],
      sources: g.id === "IN" ? ["gnews"] : [],
    }),
    synthesize: fixtureSynthesize,
  });

  assert.equal(result.ok, true);
  assert.equal(result.boards.length, 2);
  assert.ok(result.boards.every((b) => b.ok));
  assert.equal(result.boards[0].model, "fixture-model");

  const board = await readTrendBoard("global");
  assert.ok(board);
  assert.equal(board.boardNumber, 1);
  assert.equal(board.items.length, 2);
  assert.equal(board.items[0].rank, 1);
  // First board: no deltas yet.
  assert.equal(board.items[0].prevRank, undefined);
  assert.equal(board.sources.includes("archive"), true);
  // Next run is cadence in the future.
  assert.ok(board.nextRunAt > Date.now());
});

test("e2e: cycle #2 computes real deltas and history; bridge writes readable records", async () => {
  // Cycle 1.
  await runCycleWith({
    geos: GEOS, immediate: true, bridgeBudget: 0,
    readStories: async () => FIXTURE_STORIES,
    collectGlobal: async () => ({
      candidates: [
        candidate("OpenAI launches Astra its most capable model yet", 300),
        candidate("Cisco Nexus 9000 flaw exploitation surges", 200),
      ],
      sources: ["hackernews"],
    }),
    collectRegional: async () => ({ candidates: [], sources: [] }),
    synthesize: fixtureSynthesize,
  });

  // Cycle 2: Cisco surges (weight swap), plus a new entrant. The bridge
  // "captures" the top item by writing a fixture record through the same
  // id scheme the real bridge uses.
  const bridgeSeen: string[] = [];
  const result = await runCycleWith({
    geos: GEOS, immediate: true,
    bridgeBudget: 1,
    bridgePass: async (g, limit) => {
      const board = await readTrendBoard(g);
      assert.ok(board, `board ${g} must exist for the bridge`);
      const item = board.items.slice(0, limit)[0];
      bridgeSeen.push(`${g}:${item.key}`);
      // Write through the perspectives store's real doc name + id scheme.
      const storage = await import("./storage");
      const store = JSON.parse((await storage.docStore().read("perspectives.json")) ?? "{}");
      store[trendPerspectiveId(item.key, g)] = trendRecord(trendPerspectiveId(item.key, g), 8);
      await storage.docStore().write("perspectives.json", JSON.stringify(store));
      return { total: 1, captured: 1, synthesized: 1, notes: [`${item.title}: fixture capture`] };
    },
    readStories: async () => FIXTURE_STORIES,
    collectGlobal: async () => ({
      candidates: [
        candidate("Cisco Nexus 9000 flaw exploitation surges", 320),
        candidate("OpenAI launches Astra its most capable model yet", 280),
        candidate("New entrant breakthrough battery chemistry", 100),
      ],
      sources: ["hackernews"],
    }),
    collectRegional: async () => ({ candidates: [], sources: [] }),
    synthesize: fixtureSynthesize,
  });

  assert.equal(result.perspectives?.attempted, 1);
  assert.equal(bridgeSeen.length, 1);

  const board2 = await readTrendBoard("global");
  assert.ok(board2);
  assert.equal(board2.boardNumber, 2);

  // Deltas: Cisco was #2, now #1 — a real climb from stored history.
  const cisco = board2.items.find((i) => i.key.includes("cisco"));
  assert.ok(cisco);
  assert.equal(cisco.prevRank, 2);
  assert.equal(cisco.rank, 1);
  // OpenAI was #1, now #2 — a real fall.
  const openai = board2.items.find((i) => i.key.includes("openai"));
  assert.ok(openai);
  assert.equal(openai.prevRank, 1);
  // New entrant: no prevRank.
  const fresh = board2.items.find((i) => i.key.includes("battery"));
  assert.ok(fresh);
  assert.equal(fresh.prevRank, undefined);

  // History holds exactly one snapshot (cycle 1's board).
  const history = await readTrendHistory("global");
  assert.equal(history.length, 1);

  // The bridge record is readable through the same id the board derives.
  const storage = await import("./storage");
  const store = JSON.parse((await storage.docStore().read("perspectives.json")) ?? "{}");
  const id = trendPerspectiveId(cisco.key, "global");
  assert.ok(store[id], "bridge record exists under the derived id");
  assert.equal(store[id].synthesis, "clustered");
});

test("e2e: cross-links, movers, and retrospective read the same stored boards", async () => {
  // Two cycles so history exists.
  for (const weights of [[300, 200], [200, 320]]) {
    await runCycleWith({
      geos: GEOS, immediate: true, bridgeBudget: 0,
      readStories: async () => FIXTURE_STORIES,
      collectGlobal: async () => ({
        candidates: [
          candidate("OpenAI launches Astra its most capable model yet", weights[0]),
          candidate("Cisco Nexus 9000 flaw exploitation surges", weights[1]),
        ],
        sources: ["hackernews"],
      }),
      collectRegional: async () => ({ candidates: [], sources: [] }),
      synthesize: fixtureSynthesize,
    });
  }

  // 1. Story cross-links: the OpenAI story matches the OpenAI trend via
  //    entity hit (high confidence) even though word sets differ slightly.
  const links = await trendsForStory(FIXTURE_STORIES[0], "global");
  assert.ok(links.length >= 1, "story should match at least one trend");
  const openaiLink = links.find((l) => l.key.includes("openai"));
  assert.ok(openaiLink);
  assert.equal(openaiLink.confidence, "high");
  assert.ok(openaiLink.matchedOn.length >= 1);

  // 2. Entity-aware matching beats token noise: an unrelated story matches nothing.
  const none = await trendsForStory(story("s-x", "Completely unrelated topic here"), "global");
  assert.equal(none.length, 0);

  // 3. Movers: Cisco climbed #2→#1 between the stored boards.
  const board = await readTrendBoard("global");
  assert.ok(board);
  const movers = moversFromBoard(board);
  const ciscoMover = [...movers.climbers, ...movers.persistent].find((m) => m.key.includes("cisco"));
  assert.ok(ciscoMover, "cisco should appear as a climber or holder");
  assert.ok(ciscoMover.prevRank == null || ciscoMover.prevRank > ciscoMover.rank || ciscoMover.prevRank === ciscoMover.rank);

  // 4. Retrospective: pure builder over the stored history.
  const history = await readTrendHistory("global");
  const retro = retrospectiveForEdition("global", [board, ...history]);
  assert.ok(retro.entries.length >= 2);
  const ciscoEntry = retro.entries.find((e) => e.key.includes("cisco"));
  assert.ok(ciscoEntry);
  assert.ok(ciscoEntry.boardsOn >= 1 && ciscoEntry.boardsOn <= 3);

  // 5. Weekly trend entries: write a fixture record for the board's top item,
  //    then confirm elevation finds it through the real id scheme.
  const top = board.items[0];
  const id = trendPerspectiveId(top.key, "global");
  const storage = await import("./storage");
  const store = JSON.parse((await storage.docStore().read("perspectives.json")) ?? "{}");
  store[id] = trendRecord(id, 9);
  await storage.docStore().write("perspectives.json", JSON.stringify(store));
  const elevated = await weeklyTrendEntries(["global"], 3);
  assert.ok(elevated.length >= 1, "fixture record should elevate");
  assert.ok(elevated.every((q) => q.edition === "global"));
});

test("trendMatchScore: entity hit alone is high-confidence evidence", () => {
  const score = trendMatchScore(
    "Microsoft's cloud chief on the agentic future",
    "nadella announces agent platform",
    ["Microsoft", "Satya Nadella"],
  );
  assert.equal(score.entityHits.length, 1); // "nadella"
  assert.ok(score.shared >= 1);
  // The link confidence rule: entityHits >= 1 → high.
  const highConfidence = score.entityHits.length >= 1 || score.shared >= 2;
  assert.ok(highConfidence);
});

test("trendMatchScore: no false entity hits when entities are absent from the trend", () => {
  const score = trendMatchScore("Fed cuts rates again", "openai launches astra", ["Federal Reserve"]);
  assert.equal(score.entityHits.length, 0);
  assert.equal(score.shared, 0);
});
