import { test } from "node:test";
import assert from "node:assert/strict";
import { applyDeltas, nextRunAt, trendKey, trendPerspectiveId, type TrendBoard, type TrendItem } from "./trendPulseStore";
import {
  categoryForKeyword,
  deterministicBoard,
  mentionsFor,
  relatedArchiveStories,
  validateLlmItem,
} from "./trendPulseSynth";
import {
  isWikiNoise,
  isDisallowedTrend,
  mergeCandidates,
  parseGoogleTrend,
  parseGoogleTrendsRss,
  parseGoogleNewsRss,
  parseHnRow,
  parseTraffic,
  parseWikipediaRow,
  collectArchiveCandidates,
  parseNewsnowItem,
  parseNewsnowBody,
  type TrendCandidate,
} from "./trendPulseCollect";
import { isEditionOverdue, orderDueGeos } from "./trendPulse";
import type { ReportEvent } from "./types";

// ---------------------------------------------------------------------------
// trendKey
// ---------------------------------------------------------------------------

test("trendKey: normalizes case, punctuation, whitespace", () => {
  assert.equal(trendKey("OpenAI Announces GPT-5!"), "openai announces gpt 5");
  assert.equal(trendKey("  Multiple   Spaces  "), "multiple spaces");
  assert.equal(trendKey("Em—dash and “quotes”"), "em dash and quotes");
});

// ---------------------------------------------------------------------------
// Store deltas
// ---------------------------------------------------------------------------

function trendItem(key: string, rank: number): TrendItem {
  return {
    key,
    rank,
    title: key,
    category: "AI",
    summary: "Two sentences. Here they are.",
    momentum: "rising",
    mentions: {},
    storyIds: [],
  };
}

function board(items: TrendItem[], boardNumber: number, generatedAt: number): TrendBoard {
  return {
    generatedAt,
    nextRunAt: generatedAt + 4 * 3_600_000,
    durationMs: 100,
    model: "test",
    sources: ["wikipedia"],
    degraded: false,
    boardNumber,
    geo: "global",
    items,
  };
}

test("applyDeltas: first board has no deltas", () => {
  const items = applyDeltas([trendItem("a", 1), trendItem("b", 2)], null, [], 4);
  assert.equal(items[0].prevRank, undefined);
  assert.equal(items[0].daysOn, undefined);
});

test("applyDeltas: prevRank and daysOn computed from real history", () => {
  const prev = board([trendItem("a", 2), trendItem("gone", 5)], 9, 1);
  const history = [
    board([trendItem("a", 1)], 8, 0),
    board([trendItem("a", 3)], 7, 0),
  ];
  const items = applyDeltas([trendItem("a", 1), trendItem("b", 2)], prev, history, 4);
  const a = items.find((i) => i.key === "a")!;
  assert.equal(a.prevRank, 2); // was rank 2 on prev board
  assert.equal(a.daysOn, 0.5); // 3 consecutive boards × 4h = 12h = 0.5d
  const b = items.find((i) => i.key === "b")!;
  assert.equal(b.prevRank, undefined); // new entry
});

test("applyDeltas: streak breaks when item drops off", () => {
  const history = [board([trendItem("a", 1)], 7, 0)];
  const prev = board([trendItem("x", 1)], 8, 1); // a is absent → streak reset
  const items = applyDeltas([trendItem("a", 1)], prev, history, 4);
  assert.equal(items[0].daysOn, undefined);
});

test("nextRunAt: cadence math", () => {
  assert.equal(nextRunAt(4, 1_000_000), 1_000_000 + 4 * 3_600_000);
});

// ---------------------------------------------------------------------------
// Collectors (pure parsers)
// ---------------------------------------------------------------------------

test("parseTraffic: K/M/B and comma forms", () => {
  assert.equal(parseTraffic("200K+"), 200_000);
  assert.equal(parseTraffic("1M+"), 1_000_000);
  assert.equal(parseTraffic("1.5B+"), 1_500_000_000);
  assert.equal(parseTraffic("50,000+"), 50_000);
  assert.equal(parseTraffic("n/a"), undefined);
});

test("parseGoogleTrend: nested title and approxTraffic", () => {
  const parsed = parseGoogleTrend({ title: { query: "Solar flare" }, approxTraffic: "500K+" });
  assert.equal(parsed?.title, "Solar flare");
  assert.equal(parsed?.traffic, 500_000);
  assert.equal(parseGoogleTrend({ title: "" }), null);
});

test("parseWikipediaRow: underscores become spaces", () => {
  const parsed = parseWikipediaRow({ article: "Sunset_Boulevard", views: 123_456 });
  assert.equal(parsed?.title, "Sunset Boulevard");
  assert.equal(parsed?.views, 123_456);
  assert.equal(parseWikipediaRow({ article: "", views: 5 }), null);
});

test("parseHnRow: points and url", () => {
  const parsed = parseHnRow({ title: "Show HN: My thing", points: 250, url: "https://example.com" });
  assert.equal(parsed?.points, 250);
  assert.equal(parseHnRow({ title: "" }), null);
});

test("isWikiNoise filters service pages and lists", () => {
  assert.equal(isWikiNoise("Main Page"), true);
  assert.equal(isWikiNoise("List of sovereign states"), true);
  assert.equal(isWikiNoise("Special:Search"), true);
  assert.equal(isWikiNoise("Kremlin"), false);
});

test("isWikiNoise: localized service namespaces (ur, ja, de)", () => {
  assert.equal(isWikiNoise("خاص:تلاش"), true); // ur Special:Search
  assert.equal(isWikiNoise("زمرہ:خانہ معلومات"), true); // ur Category:
  assert.equal(isWikiNoise("特別:検索"), true); // ja Special:Search
  assert.equal(isWikiNoise("Spezial:Suche"), true); // de
  assert.equal(isWikiNoise("صفحۂ اول"), true); // ur Main Page
  assert.equal(isWikiNoise("پاکستان"), false);
});

test("isDisallowedTrend: content bar across languages", () => {
  assert.equal(isDisallowedTrend("سکس شوٹر (فلم)"), true);
  assert.equal(isDisallowedTrend("سیکسی (ناول)"), true);
  assert.equal(isDisallowedTrend("New XXX leak"), true);
  assert.equal(isDisallowedTrend("Athens history"), false);
  assert.equal(isDisallowedTrend("Pakistan economy"), false);
});

test("mergeCandidates: dedupes by key, accumulates per-source weights", () => {
  const rows: (TrendCandidate | null)[] = [
    {
      key: "solar flare", title: "Solar flare", weight: 100, bySource: { wikipedia: 100 },
      sources: ["wikipedia"], firstSeen: 5,
    },
    {
      key: "solar flare", title: "Solar flare", weight: 300, bySource: { reddit: 300 },
      sources: ["reddit"], firstSeen: 2, url: "https://reddit.com/x",
    },
    null,
  ];
  const merged = mergeCandidates(rows);
  assert.equal(merged.length, 1);
  const c = merged[0];
  assert.equal(c.weight, 400);
  assert.equal(c.bySource.wikipedia, 100);
  assert.equal(c.bySource.reddit, 300);
  assert.deepEqual(c.sources.sort(), ["reddit", "wikipedia"]);
  assert.equal(c.firstSeen, 2); // earliest
  assert.equal(c.url, "https://reddit.com/x");
});

test("collectArchiveCandidates: only recent stories, recency-decayed", () => {
  const now = Date.now();
  const stories = [
    { id: "s1", title: "New chip announced", publishedAt: now - 3_600_000, excerpt: "", enrichment: { impactScore: 80 } },
    { id: "s2", title: "Old story", publishedAt: now - 72 * 3_600_000, excerpt: "", enrichment: { impactScore: 90 } },
  ] as unknown as ReportEvent[];
  const cands = collectArchiveCandidates(stories, now);
  assert.equal(cands.length, 1);
  assert.equal(cands[0].key, "new chip announced");
  assert.equal(cands[0].sources[0], "archive");
});

// ---------------------------------------------------------------------------
// Synthesis (pure validation + fallback)
// ---------------------------------------------------------------------------

const CAND: TrendCandidate = {
  key: "solar flare",
  title: "Solar flare",
  weight: 500,
  bySource: { wikipedia: 300, hackernews: 200 },
  sources: ["wikipedia", "hackernews"],
  firstSeen: Date.now(),
};

const POOL = new Map([[CAND.key, CAND]]);

test("mentionsFor: per-source counts stay separate", () => {
  const m = mentionsFor(CAND);
  assert.equal(m.wikipedia, 300);
  assert.equal(m.hackernews, 200);
  assert.equal(m.reddit, undefined);
});

test("validateLlmItem: rejects items not in evidence (hallucination gate)", () => {
  assert.equal(validateLlmItem({ title: "Totally made up thing" }, POOL), null);
});

test("validateLlmItem: accepts grounded item, clamps summary to 2 sentences", () => {
  const item = validateLlmItem(
    {
      title: "Solar flare",
      category: "Research",
      summary: "One sentence here. Two sentence here. Three sentence here.",
      momentum: "surging",
      whyNow: "Biggest flare of the cycle.",
    },
    POOL,
  );
  assert.ok(item);
  assert.equal(item.category, "Research");
  assert.equal(item.momentum, "surging");
  assert.equal(item.summary.split(/(?<=[.!?])\s+/).length, 2);
  assert.deepEqual(item.mentions, { wikipedia: 300, hackernews: 200 });
});

test("validateLlmItem: unknown category/momentum fall back safely", () => {
  const item = validateLlmItem(
    { title: "Solar flare", category: "Vibes", summary: "A sentence. Another.", momentum: "extreme" },
    POOL,
  );
  assert.ok(item);
  assert.equal(item.category, "Other");
  assert.equal(item.momentum, "rising");
});

test("relatedArchiveStories: token overlap with floor", () => {
  const stories = [
    { id: "hit", title: "Solar flare knocks out radio", excerpt: "biggest flare of the cycle" },
    { id: "miss", title: "Unrelated baking news", excerpt: "sourdough starter tips" },
  ] as unknown as ReportEvent[];
  const tItem = trendItem("solar flare", 1);
  tItem.title = "Solar flare";
  const ids = relatedArchiveStories(tItem, stories);
  assert.deepEqual(ids, ["hit"]);
});

test("categoryForKeyword: keyword map", () => {
  assert.equal(categoryForKeyword("OpenAI ships new model"), "AI");
  assert.equal(categoryForKeyword("Major ransomware breach"), "Cybersecurity");
  assert.equal(categoryForKeyword("Local bakery wins award"), "Other");
});

test("deterministicBoard: ranks by weight, honest machine summaries", () => {
  const items = deterministicBoard([CAND], []);
  assert.equal(items.length, 1);
  assert.equal(items[0].rank, 1);
  assert.equal(items[0].key, "solar flare");
  assert.ok(items[0].summary.includes("wikipedia"));
  assert.ok(items[0].summary.includes("500"));
});

// ---------------------------------------------------------------------------
// CJK key stability (the newsnow adoption's prerequisite fix)
// ---------------------------------------------------------------------------

test("trendKey: CJK titles survive intact and are stable", () => {
  assert.equal(trendKey("衰老的大脑会混淆扭曲记忆"), "衰老的大脑会混淆扭曲记忆");
  assert.equal(trendKey("男子欠债想轻生学胖东来还清105万"), "男子欠债想轻生学胖东来还清105万");
  // Mixed CJK + ASCII keeps both.
  assert.equal(trendKey("OpenAI 发布 GPT-5"), "openai 发布 gpt 5");
  // Stable across calls (dedup identity).
  assert.equal(trendKey("热搜话题标题"), trendKey("热搜话题标题"));
});

test("trendKey: emoji/symbol-only titles get a stable digest key", () => {
  const k1 = trendKey("🔥🔥🔥");
  const k2 = trendKey("❗️❗️");
  assert.match(k1, /^x[0-9a-z]+$/);
  assert.match(k2, /^x[0-9a-z]+$/);
  assert.notEqual(k1, k2);
  assert.equal(trendKey("🔥🔥🔥"), k1);
});

test("trendPerspectiveId: CJK keys fall back to a stable valid slug", () => {
  const id = trendPerspectiveId("衰老的大脑会混淆扭曲记忆", "PK");
  assert.match(id, /^trend--pk--x[0-9a-z]+$/); // perspectives store rule: [a-z0-9-]
  assert.equal(trendPerspectiveId("衰老的大脑会混淆扭曲记忆", "PK"), id);
  // ASCII keys unchanged.
  assert.equal(trendPerspectiveId("toxic 2026 film", "global"), "trend--global--toxic-2026-film");
});

// ---------------------------------------------------------------------------
// NewsNow collector (adopted from TrendRadar's data layer)
// ---------------------------------------------------------------------------

test("parseNewsnowItem: rank → weight, skips empty titles", () => {
  assert.deepEqual(parseNewsnowItem({ title: "Top story", url: "https://x.com/a" }, 1, "newsnow"), {
    title: "Top story", weight: 30, url: "https://x.com/a", hint: undefined,
  });
  // Product Hunt tagline rides along as the hint.
  assert.equal(parseNewsnowItem({ title: "Nex", extra: { hover: "Claude Cowork for GTM" } }, 1, "newsnow")?.hint, "Claude Cowork for GTM");
  assert.deepEqual(parseNewsnowItem({ title: "Number 10" }, 10, "newsnow"), {
    title: "Number 10", weight: 3, url: undefined, hint: undefined,
  });
  assert.equal(parseNewsnowItem({ title: "" }, 1, "newsnow"), null);
  assert.equal(parseNewsnowItem({ title: "x", url: "javascript:alert(1)" }, 1, "newsnow")?.url, undefined);
});

test("parseNewsnowBody: full response, rejects wrong shape and bad status", () => {
  const body = JSON.stringify({
    status: "cache",
    items: [{ title: "First", url: "https://a.com/1" }, { title: "Second" }, { url: "https://no-title.com" }],
  });
  const rows = parseNewsnowBody(body, "newsnow");
  assert.equal(rows.length, 2);
  assert.equal(rows[0].weight > rows[1].weight, true); // rank ordering preserved

  assert.deepEqual(parseNewsnowBody("not json", "newsnow"), []);
  assert.deepEqual(parseNewsnowBody(JSON.stringify({ status: "error" }), "newsnow"), []);
  assert.deepEqual(parseNewsnowBody(JSON.stringify({ status: "cache" }), "newsnow"), []);
});

// ---------------------------------------------------------------------------
// Cycle selection — the edition-starvation rule
//
// The production symptom: the watchdog reported `trends-stale` for the last
// editions of the list indefinitely, because every cycle iterated the full geo
// list from the top. A tick that only fits a few editions rebuilt the same
// fresh ones, so the tail was never reached. These tests pin the fix.
// ---------------------------------------------------------------------------

const NOW = Date.UTC(2026, 8, 15, 12, 0, 0);

/** A board that came due `staleHours` ago. */
const due = (staleHours: number) => ({
  generatedAt: NOW - staleHours * 3_600_000,
  nextRunAt: NOW - 3_600_000,
});

/** A board still inside its cadence. */
const fresh = (generatedAt: number) => ({
  generatedAt,
  nextRunAt: NOW + 3_600_000,
});

const GEOS = ["global", "US", "IN", "GB", "PK", "NG", "BR", "CA", "AU", "DE"].map((id) => ({ id }));
// The head editions are fresh; the tail is old — the real shape of the outage.
const BOARD_STATE = [
  fresh(NOW - 600_000),
  fresh(NOW - 600_000),
  fresh(NOW - 600_000),
  fresh(NOW - 600_000),
  fresh(NOW - 600_000),
  due(10), // NG
  due(9), // BR
  due(14), // CA — the stalest
  due(11), // AU
  due(3), // DE
];

test("orderDueGeos: a bounded cycle takes the stalest editions, not the first", () => {
  const picked = orderDueGeos(GEOS, BOARD_STATE, NOW, 2).map((g) => g.id);
  // CA waited 14h and AU 11h: they go first, even though they sit at the tail.
  assert.deepEqual(picked, ["CA", "AU"]);
});

test("orderDueGeos: successive bounded ticks sweep the whole list", () => {
  // The regression this guards: if the order reversed, or the slice went away,
  // these three passes would return the same editions over and over and the
  // stale ones would never be reached.
  const seen: string[] = [];
  let remaining = BOARD_STATE.map((b) => (b.nextRunAt <= NOW ? b : fresh(NOW)));
  for (let pass = 0; pass < 3; pass++) {
    const picked = orderDueGeos(GEOS, remaining, NOW, 2);
    seen.push(...picked.map((g) => g.id));
    // Rebuilt editions are no longer due, exactly as the cycle would leave them.
    remaining = GEOS.map((g, i) =>
      picked.some((p) => p.id === g.id) ? fresh(NOW) : remaining[i],
    );
  }
  assert.deepEqual(seen, ["CA", "AU", "NG", "BR", "DE"]);
  // Every stale edition is reached; the fresh head is never rebuilt.
  for (const id of ["CA", "AU", "NG", "BR", "DE"]) assert.ok(seen.includes(id), id);
  for (const id of ["global", "US", "IN", "GB", "PK"]) assert.ok(!seen.includes(id), id);
});

test("orderDueGeos: an edition that was never generated is the most overdue", () => {
  const picked = orderDueGeos(GEOS, [null, ...BOARD_STATE.slice(1)], NOW, 1).map((g) => g.id);
  assert.deepEqual(picked, ["global"]);
});

test("orderDueGeos: nothing due means nothing to do", () => {
  const allFresh = GEOS.map(() => fresh(NOW));
  assert.deepEqual(orderDueGeos(GEOS, allFresh, NOW, 3), []);
});

test("orderDueGeos: an unlimited cycle still takes everything due", () => {
  const allStale = GEOS.map((_, i) => due(i + 1));
  assert.equal(orderDueGeos(GEOS, allStale, NOW).length, GEOS.length);
  assert.equal(orderDueGeos(GEOS, allStale, NOW, 4).length, 4);
  // Stalest first: the last geo has waited longest.
  assert.deepEqual(
    orderDueGeos(GEOS, allStale, NOW, 3).map((g) => g.id),
    ["DE", "AU", "CA"],
  );
});

test("isEditionOverdue: only a full missed interval drafts an ordinary tick", () => {
  const H = 3_600_000;
  // One cadence behind is a backlog the trends slot still owns: the sweep
  // takes longer than a cadence, so an edition being ~5h old on a 4h cadence
  // is normal operation, not an emergency.
  assert.equal(isEditionOverdue(3 * H, 4), false);
  assert.equal(isEditionOverdue(4 * H, 4), false);
  assert.equal(isEditionOverdue(5 * H, 4), true);
  // A never-generated edition is infinitely stale and must always qualify.
  assert.equal(isEditionOverdue(Number.POSITIVE_INFINITY, 4), true);
  // The threshold follows the configured cadence, not a hardcoded hour count.
  assert.equal(isEditionOverdue(9 * H, 8), true);
  assert.equal(isEditionOverdue(7 * H, 8), false);
});

test("validateLlmItem: post-synthesis off-topic hygiene rejects bare celebrity names explained as obituaries", () => {
  const actorCand: TrendCandidate = {
    key: "michael caine",
    title: "Michael Caine",
    weight: 420_000,
    bySource: { wikipedia: 420_000 },
    sources: ["wikipedia"],
    firstSeen: Date.now(),
  };
  const pool = new Map([[actorCand.key, actorCand]]);
  const rejected = validateLlmItem(
    {
      title: "Michael Caine",
      category: "Other",
      summary: "Veteran British actor Michael Caine died at 93, prompting global filmography tributes.",
      whyNow: "Obituary and television series retrospectives trended overnight.",
      momentum: "surging",
    },
    pool,
  );
  assert.equal(rejected, null);
});

test("parseGoogleTrendsRss: parses CDATA, entities, and ht:approx_traffic", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <rss xmlns:ht="https://trends.google.com/trending/rss">
    <channel>
      <title>Daily Search Trends</title>
      <item>
        <title><![CDATA[OpenAI &amp; Oracle [2026]]]></title>
        <ht:approx_traffic>200K+</ht:approx_traffic>
      </item>
      <item>
        <title>Quantum &apos;error&apos; correction</title>
        <ht:approx_traffic>50,000+</ht:approx_traffic>
      </item>
    </channel>
  </rss>`;
  const rows = parseGoogleTrendsRss(xml);
  assert.deepEqual(rows, [
    { title: "OpenAI & Oracle [2026]", traffic: 200_000 },
    { title: "Quantum 'error' correction", traffic: 50_000 },
  ]);
});

test("parseGoogleNewsRss: handles CDATA, brackets, entities, publisher suffix, and channel boilerplate", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <rss><channel>
    <title>Top stories - Google News</title>
    <item><title><![CDATA[Chips &amp; Photonics [Exclusive] - Reuters]]></title></item>
    <item><title>AI grid demand hits record - Financial Times</title></item>
    <item><title>Google News</title></item>
    <item><title>Top stories</title></item>
  </channel></rss>`;
  assert.deepEqual(parseGoogleNewsRss(xml), [
    "Chips & Photonics [Exclusive]",
    "AI grid demand hits record",
  ]);
});
