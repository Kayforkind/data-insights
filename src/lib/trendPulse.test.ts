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
  parseHnRow,
  parseTraffic,
  parseWikipediaRow,
  collectArchiveCandidates,
  parseNewsnowItem,
  parseNewsnowBody,
  type TrendCandidate,
} from "./trendPulseCollect";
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
