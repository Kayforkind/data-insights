import { asRows, openCliEnabled, runOpenCli } from "./opencli";
import type { ReportEvent } from "./types";
import { trendKey } from "./trendPulseStore";
import type { TrendGeo } from "./trendGeos";

/**
 * TrendPulse collectors (Obsidian: Trends/00 plan §3).
 *
 * Every source is keyless and best-effort: a collector that fails returns []
 * and the board records which ones actually answered. We store only titles,
 * counts, and links — never full article text (the project's rights model).
 *
 * Pure parsing functions are exported for tests; network fetches never throw.
 */

export interface TrendCandidate {
  key: string;
  title: string;
  /** Combined mention weight across all collectors that surfaced it. */
  weight: number;
  /** Per-collector weights — the board's mention counts must stay honest. */
  bySource: Record<string, number>;
  /** Collector ids that surfaced this candidate (deduped across sources). */
  sources: string[];
  /** Earliest timestamp we saw it (ms) — used for "first seen" honesty. */
  firstSeen: number;
  url?: string;
  /**
   * Upstream one-line context (e.g. Product Hunt's tagline via newsnow's
   * extra.hover). Never shown as our words — it goes to the synthesis prompt
   * verbatim so bare product names are summarizable, and into the board's
   * evidence trail only.
   */
  hint?: string;
}

/**
 * Content bar (project convention: public surfaces stay family-safe).
 * Root-word blocklist across the languages we serve; applied at `mk` — the
 * single choke point every collector passes through — so no source can leak
 * adult content onto the board. Root matching (substring on the folded
 * lowercase title) catches inflections; it is deliberately conservative:
 * a false block costs one trend row, a leak costs the room.
 */
const TREND_BLOCKLIST = [
  // en
  "porn", "xxx", "nsfw", "onlyfans", "nudes", "escort service", "sex tape",
  "hentai", "erotic", "brothel", "strip club",
  // ur / ar / hi roots
  "سکس", "سیکسی", "فحش", "جنسی", "بازاری", "sexi", "سيكس", "جنس",
  // ja
  "av女優", "成人動画", "風俗", "アダルト",
  // de / pt / fr / es
  "porno", "sexvideo", "sexshop", "putaria", "acompanhante", "sexe", "sexxo",
];

export function isDisallowedTrend(title: string): boolean {
  const t = title.toLowerCase().replace(/\s+/g, " ");
  return TREND_BLOCKLIST.some((w) => t.includes(w));
}

function mk(title: string, weight: number, source: string, url?: string, hint?: string): TrendCandidate | null {
  const clean = title.replace(/\s+/g, " ").trim();
  if (clean.length < 3) return null;
  if (isDisallowedTrend(clean)) return null;
  const w = Number.isFinite(weight) && weight > 0 ? Math.round(weight) : 1;
  const h = hint?.replace(/\s+/g, " ").trim().slice(0, 140) || undefined;
  return {
    key: trendKey(clean),
    title: clean,
    weight: w,
    bySource: { [source]: w },
    sources: [source],
    firstSeen: Date.now(),
    url,
    hint: h,
  };
}

// ---------------------------------------------------------------------------
// Pure parsing helpers (tested)
// ---------------------------------------------------------------------------

/** Parse a Google Trends daily-trends list row (title may be nested). */
export function parseGoogleTrend(row: Record<string, unknown>): { title: string; traffic?: number } | null {
  let title = "";
  if (typeof row.title === "object" && row.title !== null) {
    title = String((row.title as Record<string, unknown>).query ?? "");
  } else if (typeof row.title === "string") {
    title = row.title;
  }
  const clean = title.trim();
  if (!clean) return null;
  const rawTraffic =
    typeof row.approxTraffic === "string" || typeof row.approxTraffic === "number"
      ? String(row.approxTraffic)
      : "";
  return { title: clean, traffic: parseTraffic(rawTraffic) };
}

/** "200K+", "1M+", "50,000+" → number; anything else undefined. */
export function parseTraffic(raw: string): number | undefined {
  const m = raw.replace(/[+,]/g, "").trim().match(/^([\d.]+)\s*([kmb])?$/i);
  if (!m) return undefined;
  const n = Number(m[1]);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  const suffix = (m[2] ?? "").toLowerCase();
  const mul = suffix === "k" ? 1_000 : suffix === "m" ? 1_000_000 : suffix === "b" ? 1_000_000_000 : 1;
  return Math.round(n * mul);
}

/** Wikipedia top-pageviews row → title + views (underscores → spaces). */
export function parseWikipediaRow(row: Record<string, unknown>): { title: string; views: number } | null {
  const raw = typeof row.article === "string" ? row.article : "";
  const views = Number(row.views);
  if (!raw || !Number.isFinite(views)) return null;
  return { title: raw.replace(/_/g, " ").trim(), views: Math.round(views) };
}

/** Hacker News Algolia story row → title + points. */
export function parseHnRow(row: Record<string, unknown>): { title: string; points: number; url?: string } | null {
  const title = typeof row.title === "string" ? row.title.trim() : "";
  if (!title) return null;
  const points = Number(row.points);
  const url = typeof row.url === "string" && row.url.startsWith("http") ? row.url : undefined;
  return { title, points: Number.isFinite(points) ? Math.round(points) : 0, url };
}

/**
 * Merge raw candidate rows into a deduped candidate pool: same key accumulates
 * weight and collector ids; different keys stay separate. Pure.
 */
export function mergeCandidates(rows: (TrendCandidate | null)[]): TrendCandidate[] {
  const byKey = new Map<string, TrendCandidate>();
  for (const row of rows) {
    if (!row) continue;
    const existing = byKey.get(row.key);
    if (!existing) {
      byKey.set(row.key, { ...row, bySource: { ...row.bySource } });
      continue;
    }
    existing.weight += row.weight;
    for (const [src, w] of Object.entries(row.bySource)) {
      existing.bySource[src] = (existing.bySource[src] ?? 0) + w;
    }
    for (const s of row.sources) {
      if (!existing.sources.includes(s)) existing.sources.push(s);
    }
    existing.firstSeen = Math.min(existing.firstSeen, row.firstSeen);
    existing.url ??= row.url;
  }
  return [...byKey.values()];
}

// ---------------------------------------------------------------------------
// Network collectors — never throw; failures return []
// ---------------------------------------------------------------------------

import https from "node:https";
import http from "node:http";
import { URL as NodeURL } from "node:url";

/**
 * Raw HTTPS GET: uses native Workers `fetch()` on Cloudflare Workers (where
 * `node:https` compatibility has edge/TLS quirks), and `node:https` locally
 * to bypass Next dev server's patched global fetch. Follows redirects;
 * returns { status, body }.
 */
export async function rawGet(
  url: string,
  timeoutMs = 12_000,
  depth = 0,
): Promise<{ status: number; body: string }> {
  const isWorkersRuntime =
    Symbol.for("__cloudflare-context__") in globalThis ||
    typeof (globalThis as { WebSocketPair?: unknown }).WebSocketPair !== "undefined";
  if (isWorkersRuntime) {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; NavigatorsInsights/1.0; +https://insights.navigatorslab.com)",
        Accept: "application/rss+xml, application/xml, application/json, text/xml, */*",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
    });
    return { status: res.status, body: await res.text() };
  }
  try {
    const target = new NodeURL(url);
    const transport = target.protocol === "http:" ? http : https;
    const { status, body }: { status: number; body: string } = await new Promise((resolve, reject) => {
      const req = transport.get(
        {
          hostname: target.hostname,
          path: `${target.pathname}${target.search}`,
          headers: {
            "User-Agent":
              "Mozilla/5.0 (compatible; NavigatorsInsights/1.0; +https://insights.navigatorslab.com)",
            Accept: "application/rss+xml, application/xml, application/json, text/xml, */*",
          },
          timeout: timeoutMs,
        },
        (res) => {
          const code = res.statusCode ?? 0;
          const loc = res.headers.location;
          if (code >= 300 && code < 400 && loc && depth < 3) {
            res.resume();
            rawGet(new NodeURL(loc, url).toString(), timeoutMs, depth + 1).then(resolve, reject);
            return;
          }
          res.setEncoding("utf8");
          let text = "";
          res.on("data", (c) => (text += c));
          res.on("end", () => resolve({ status: code, body: text }));
        },
      );
      req.on("timeout", () => req.destroy(new Error("socket timeout")));
      req.on("error", reject);
    });
    return { status, body };
  } catch (err) {
    // Network failures propagate; the collector records the real reason.
    throw err;
  }
}

/**
 * Tiny in-process TTL cache for collector responses (10 min). Smooths the
 * 10-edition cycle so N editions share one HTTP fetch of the same surface
 * where the data is shared, and keeps repeat manual runs cheap. Purposely
 * non-persistent: a restart just re-fetches.
 */
const collectorCache = new Map<string, { at: number; rows: TrendCandidate[] }>();
const COLLECTOR_TTL_MS = 10 * 60_000;

/** Most recent failure reason per collector — surfaced in board provenance. */
export const lastCollectorErrors = new Map<string, string>();
async function cachedCollect(key: string, fn: () => Promise<TrendCandidate[]>): Promise<TrendCandidate[]> {
  const hit = collectorCache.get(key);
  if (hit && Date.now() - hit.at < COLLECTOR_TTL_MS) return hit.rows;
  const rows = await fn();
  if (rows.length > 0) collectorCache.set(key, { at: Date.now(), rows });
  return rows;
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x27;/gi, "'");
}

/** Parse Google Trends RSS (`https://trends.google.com/trending/rss?geo=US`). */
export function parseGoogleTrendsRss(xml: string): { title: string; traffic?: number }[] {
  const out: { title: string; traffic?: number }[] = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    const block = m[1];
    const tm = block.match(/<title>(?:<!\[CDATA\[([\s\S]*?)\]\]>|([\s\S]*?))<\/title>/i);
    const rawTitle = decodeXmlEntities((tm?.[1] ?? tm?.[2] ?? "").trim());
    if (!rawTitle) continue;
    const trm = block.match(/<ht:approx_traffic>([\s\S]*?)<\/ht:approx_traffic>/i);
    const traffic = trm ? parseTraffic(trm[1].trim()) : undefined;
    out.push({ title: rawTitle, traffic });
  }
  return out;
}

async function collectGoogleTrendsForCode(geoParam: string): Promise<TrendCandidate[]> {
  try {
    const rss = await rawGet(
      `https://trends.google.com/trending/rss?geo=${encodeURIComponent(geoParam)}`,
    );
    if (rss.status === 200) {
      const parsed = parseGoogleTrendsRss(rss.body);
      if (parsed.length > 0) {
        return parsed
          .map((p) => mk(p.title, p.traffic ?? 1, "google"))
          .filter((c): c is TrendCandidate => c != null)
          .slice(0, 30);
      }
    }
  } catch {
    // fall through to legacy JSON endpoint
  }

  try {
    const got = await rawGet(
      `https://trends.google.com/trends/api/dailytrends?geo=${encodeURIComponent(geoParam)}&ns=15`,
    );
    if (got.status !== 200) {
      lastCollectorErrors.set("google", `HTTP ${got.status}`);
      return [];
    }
    const body = got.body;
    // The endpoint prefixes )]}' — strip before parse.
    const json = JSON.parse(body.replace(/^\)\]\}',?\s*/, "")) as {
      default?: {
        trendingSearchesDays?: {
          trendingSearches?: { title?: { query?: string }; approxTraffic?: string }[];
        }[];
      };
    };
    const days = json.default?.trendingSearchesDays ?? [];
    const out: TrendCandidate[] = [];
    for (const day of days) {
      for (const search of day.trendingSearches ?? []) {
        const parsed = parseGoogleTrend(search as Record<string, unknown>);
        if (parsed) {
          const c = mk(parsed.title, parsed.traffic ?? 1, "google");
          if (c) out.push(c);
        }
      }
    }
    return out.slice(0, 30);
  } catch (err) {
    lastCollectorErrors.set("google", err instanceof Error ? err.message : String(err));
    return [];
  }
}

/** Google Trends daily trends for one macro-region (pools primary + extraGoogleGeos in parallel). */
export async function collectGoogleTrends(geo: TrendGeo): Promise<TrendCandidate[]> {
  const primary = geo.googleGeo || "US";
  const codes = [...new Set([primary, ...(geo.extraGoogleGeos ?? [])].filter(Boolean))];
  const batches = await Promise.all(
    codes.map((code) => cachedCollect(`gtrends-code-${code}`, () => collectGoogleTrendsForCode(code))),
  );
  return mergeCandidates(batches.flat())
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 50);
}

/** Wikipedia most-viewed pages (last full UTC day) in the edition's language. */
export async function collectWikipedia(geo: TrendGeo): Promise<TrendCandidate[]> {
  try {
    // Wikimedia tops require a date; yesterday UTC is always complete.
    const d = new Date(Date.now() - 86_400_000);
    const iso = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${String(d.getUTCDate()).padStart(2, "0")}`;
    const res2 = await rawGet(
      `https://wikimedia.org/api/rest_v1/metrics/pageviews/top/${geo.wikiLang}.wikipedia/all-access/${iso}`,
    );
    if (res2.status !== 200) {
      lastCollectorErrors.set("wikipedia", `HTTP ${res2.status}`);
      return [];
    }
    const json = JSON.parse(res2.body) as {
      items?: { articles?: { article: string; views: number }[] }[];
    };
    const articles = json.items?.[0]?.articles ?? [];
    if (articles.length === 0) lastCollectorErrors.set("wikipedia", "200 OK but 0 rows parsed");
    return articles
      .slice(0, 60)
      .map((a) => parseWikipediaRow({ article: a.article, views: a.views }))
      .filter((p): p is NonNullable<typeof p> => p != null)
      .filter((p) => !isWikiNoise(p.title))
      .map((p) => mk(p.title, p.views, "wikipedia"))
      .filter((c): c is TrendCandidate => c != null)
      .slice(0, 30);
  } catch (err) {
    lastCollectorErrors.set("wikipedia", err instanceof Error ? err.message : String(err));
    return [];
  }
}

const WIKI_NOISE = new Set([
  "main page", "wikipedia", "xhamster", "pornhub",
  // "Main page" in the language editions we serve (ur, de, ja, pt, es, fr).
  "صفحۂ اول", "hauptseite", "メインページ", "página principal", "portada", "accueil",
]);

/** Localized service-namespace prefixes (Special:/Search etc.) per served wiki. */
const WIKI_SERVICE_PREFIXES = [
  "special:", "wikipedia:", "portal:", "template:", "category:", "help:", "file:",
  "خاص:", // ur special
  "زمرہ:", // ur category
  "特別:", "利用者:", // ja
  "spezial:", // de
  "especial:", // pt/es
  "spécial:", // fr
  "ویکیپیڈیا:", // ur wikipedia namespace
];

export function isWikiNoise(title: string): boolean {
  const t = title.toLowerCase();
  if (WIKI_NOISE.has(t)) return true;
  return WIKI_SERVICE_PREFIXES.some((p) => t.startsWith(p)) || /^(list of|index of)/.test(t);
}

/** Hacker News front page + best-of-yesterday (tech community attention). */
export async function collectHackerNews(): Promise<TrendCandidate[]> {
  try {
    const res = await rawGet(
      "https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=30",
    );
    if (res.status !== 200) {
      lastCollectorErrors.set("hackernews", `HTTP ${res.status}`);
      return [];
    }
    const json = JSON.parse(res.body) as { hits?: Record<string, unknown>[] };
    if ((json.hits ?? []).length === 0) lastCollectorErrors.set("hackernews", "200 OK but 0 rows parsed");
    return (json.hits ?? [])
      .map((h) => parseHnRow(h))
      .filter((p): p is NonNullable<typeof p> => p != null)
      .map((p) => mk(p.title, p.points + 1, "hackernews", p.url)!)
      .slice(0, 25);
  } catch (err) {
    lastCollectorErrors.set("hackernews", err instanceof Error ? err.message : String(err));
    return [];
  }
}

/** Reddit r/popular via OpenCLI (browser adapter; skips when disabled). */
export async function collectReddit(): Promise<TrendCandidate[]> {
  if (!openCliEnabled()) return [];
  try {
    const payload = await runOpenCli(["reddit", "popular", "--limit", "25"]);
    return asRows(payload)
      .map((row) => {
        const title = typeof row.title === "string" ? row.title : "";
        const score = Number(row.score ?? row.upvotes);
        const permalink = typeof row.permalink === "string" && row.permalink.startsWith("/")
          ? `https://www.reddit.com${row.permalink}`
          : typeof row.url === "string" && row.url.startsWith("http")
            ? row.url
            : undefined;
        return mk(title, Number.isFinite(score) && score > 0 ? score : 1, "reddit", permalink);
      })
      .filter((c): c is TrendCandidate => c != null)
      .slice(0, 25);
  } catch (err) {
    lastCollectorErrors.set("reddit", err instanceof Error ? err.message : String(err));
    return [];
  }
}

/** YouTube: most-viewed uploads this week via OpenCLI (skips when disabled). */
export async function collectYoutube(): Promise<TrendCandidate[]> {
  if (!openCliEnabled()) return [];
  try {
    const payload = await runOpenCli([
      "youtube", "search", "trending", "--sort", "views", "--upload", "week", "--limit", "12",
    ]);
    return asRows(payload)
      .map((row) => {
        const title = typeof row.title === "string" ? row.title : "";
        const views = Number(row.views);
        return mk(title, Number.isFinite(views) && views > 0 ? views : 1, "youtube");
      })
      .filter((c): c is TrendCandidate => c != null)
      .slice(0, 12);
  } catch (err) {
    lastCollectorErrors.set("youtube", err instanceof Error ? err.message : String(err));
    return [];
  }
}

/**
 * Our own archive: stories from the last 48h become candidates, grounded so
 * the board can cross-link. Weight = recency-decayed impact.
 */
export function collectArchiveCandidates(stories: ReportEvent[], now = Date.now()): TrendCandidate[] {
  const window = 48 * 3_600_000;
  return stories
    .filter((s) => now - s.publishedAt < window)
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .slice(0, 40)
    .map((s) => {
      const ageH = (now - s.publishedAt) / 3_600_000;
      const decay = Math.max(0.2, 1 - ageH / 48);
      const impact = 50 + (s.enrichment?.impactScore ?? 30) / 2; // 50..100
      return mk(s.title, Math.round(impact * decay), "archive", s.url);
    })
    .filter((c): c is TrendCandidate => c != null);
}

/** Parse `<item><title>` entries out of a Google News RSS feed (handles CDATA, brackets & entities). */
export function parseGoogleNewsRss(xml: string): string[] {
  const out: string[] = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    const tm = m[1].match(/<title>(?:<!\[CDATA\[([\s\S]*?)\]\]>|([\s\S]*?))<\/title>/i);
    const raw = decodeXmlEntities((tm?.[1] ?? tm?.[2] ?? "").trim());
    const clean = raw.replace(/\s+-\s+[^-]+$/, "").trim();
    if (clean && !/^google news/i.test(clean) && !/^top stories$/i.test(clean)) {
      out.push(clean);
    }
  }
  return out;
}

async function collectGoogleNewsFeed(feed: {
  hl: string;
  gl: string;
  ceid: string;
}): Promise<TrendCandidate[]> {
  try {
    const url = `https://news.google.com/rss?hl=${encodeURIComponent(feed.hl)}&gl=${encodeURIComponent(feed.gl)}&ceid=${encodeURIComponent(feed.ceid)}`;
    const res = await rawGet(url);
    if (res.status !== 200) {
      lastCollectorErrors.set("gnews", `HTTP ${res.status}`);
      return [];
    }
    const titles = parseGoogleNewsRss(res.body);
    const seen = new Set<string>();
    const out: TrendCandidate[] = [];
    for (const t of titles) {
      const key = trendKey(t);
      if (seen.has(key)) continue;
      seen.add(key);
      const c = mk(t, 1, "gnews");
      if (c) out.push(c);
      if (out.length >= 25) break;
    }
    if (out.length === 0) lastCollectorErrors.set("gnews", "200 OK but 0 rows parsed");
    return out;
  } catch (err) {
    lastCollectorErrors.set("gnews", err instanceof Error ? err.message : String(err));
    return [];
  }
}

/**
 * Google News RSS for one macro-region — pools primary + extra regional feeds
 * in parallel so regional headlines reflect the whole bloc.
 * Keyless XML; titles + links only (rights model: never article text).
 */
export async function collectGoogleNews(geo: TrendGeo): Promise<TrendCandidate[]> {
  const feeds = [
    { hl: geo.newsHl, gl: geo.newsGl, ceid: geo.newsCeid },
    ...(geo.extraNewsFeeds ?? []),
  ];
  const seenKeys = new Set<string>();
  const uniqueFeeds = feeds.filter((f) => {
    const k = `${f.hl}|${f.gl}|${f.ceid}`;
    if (seenKeys.has(k)) return false;
    seenKeys.add(k);
    return true;
  });
  const batches = await Promise.all(
    uniqueFeeds.map((f) =>
      cachedCollect(`gnews-feed-${f.gl}-${f.hl}`, () => collectGoogleNewsFeed(f)),
    ),
  );
  return mergeCandidates(batches.flat()).slice(0, 45);
}

/**
 * NewsNow hot-list API (adopted from the TrendRadar project's data layer —
 * github.com/sansan0/TrendRadar, which itself consumes github.com/ourongxing/newsnow).
 *
 * One keyless endpoint, ~50 platform hot-lists, upstream-cached (~30 min):
 * `GET https://newsnow.busiyi.world/api/s?id=<platform>&latest`
 *   → { status: "success"|"cache", items: [{ title, url?, mobileUrl?, extra? }] }
 *
 * Why it's valuable here: global surfaces we don't otherwise cover —
 * Product Hunt, GitHub trending, and Steam (game attention with concurrent-
 * player counts). Verified live 2026-09-04: producthunt/github/steam all
 * answer; 36kr and douban-movie upstream-broken (HTTP 500) — fine under the
 * best-effort contract (failed ids just don't report rows).
 *
 * Rights model: titles + links only, never article text. A bot-friendly UA
 * is answered (Cloudflare only challenges curl's default UA). Weight = rank
 * position on the list: #1 carries more attention than #25.
 */

export const NEWSNOW_API = "https://newsnow.busiyi.world/api/s";

/**
 * Which newsnow platforms we poll. All are global surfaces (collected once
 * per cycle, shared by every edition) — the catalog's Chinese hot-list
 * family is deliberately not used; these are the English/global lists.
 */
export const NEWSNOW_GLOBAL_IDS = ["producthunt", "github", "steam"] as const;

/**
 * Parse one newsnow item row → candidate (pure). Rank on the list converts
 * to attention weight: 1-based position, floor of 1. extra.hover (Product
 * Hunt's tagline) becomes the hint; extra.info (" △ 286") is ignored — rank
 * already encodes the signal.
 */
export function parseNewsnowItem(
  row: Record<string, unknown>,
  rank: number,
  _source: string,
): { title: string; weight: number; url?: string; hint?: string } | null {
  void _source;
  const title = typeof row.title === "string" ? row.title.trim() : "";
  if (!title) return null;
  const url = typeof row.url === "string" && row.url.startsWith("http") ? row.url : undefined;
  const extra = typeof row.extra === "object" && row.extra !== null
    ? (row.extra as Record<string, unknown>)
    : undefined;
  const hover = typeof extra?.hover === "string" ? extra.hover.trim() : "";
  const weight = Number.isFinite(rank) && rank > 0 ? Math.max(1, Math.round(30 / rank)) : 1;
  return { title, weight, url, hint: hover || undefined };
}

/** Parse a whole newsnow response body (pure). Returns [] on any shape drift. */
export function parseNewsnowBody(body: string, source: string): { title: string; weight: number; url?: string; hint?: string }[] {
  let json: { status?: string; items?: Record<string, unknown>[] };
  try {
    json = JSON.parse(body) as typeof json;
  } catch {
    return [];
  }
  if (json.status !== "success" && json.status !== "cache") return [];
  const items = Array.isArray(json.items) ? json.items : [];
  const out: { title: string; weight: number; url?: string; hint?: string }[] = [];
  for (let i = 0; i < items.length; i++) {
    const parsed = parseNewsnowItem(items[i], i + 1, source);
    if (parsed) out.push(parsed);
  }
  return out;
}

/**
 * Fetch a set of newsnow platform lists. Sequential with a small gap —
 * the operator of this free service asked for moderate pull rates
 * (TrendRadar's README passes the same courtesy along). Never throws.
 */
export async function collectNewsnow(ids: readonly string[], source = "newsnow"): Promise<TrendCandidate[]> {
  const out: TrendCandidate[] = [];
  for (const id of ids) {
    try {
      const res = await rawGet(`${NEWSNOW_API}?id=${encodeURIComponent(id)}&latest`, 10_000);
      if (res.status !== 200) {
        lastCollectorErrors.set(source, `${id}: HTTP ${res.status}`);
        continue;
      }
      const rows = parseNewsnowBody(res.body, source);
      if (rows.length === 0) {
        lastCollectorErrors.set(source, `${id}: 200 OK but 0 rows parsed`);
        continue;
      }
      for (const r of rows) {
        // Steam's extra.info is a bare concurrent-player count — give the
        // number its context so the synthesis editor can actually use it.
        const hint = r.hint && id === "steam" && /^[\d,]+$/.test(r.hint)
          ? `≈${r.hint} concurrent players on Steam`
          : r.hint;
        const c = mk(r.title, r.weight, source, r.url, hint);
        if (c) out.push(c);
      }
    } catch (err) {
      lastCollectorErrors.set(source, `${id}: ${err instanceof Error ? err.message : String(err)}`);
    }
    await new Promise((r) => setTimeout(r, 300)); // polite gap between platforms
  }
  return out;
}

/** Shared global newsnow pull — Product Hunt, GitHub trending, Steam. Once per cycle. */
export async function collectNewsnowGlobal(): Promise<TrendCandidate[]> {
  return cachedCollect("newsnow-global", () => collectNewsnow(NEWSNOW_GLOBAL_IDS));
}

/**
 * Shared global collectors — run ONCE per cycle, reused by every edition.
 */
export async function collectGlobalCandidates(): Promise<{ candidates: TrendCandidate[]; sources: string[] }> {
  const [hackernews, reddit, youtube, newsnow] = await Promise.all([
    cachedCollect("hn", collectHackerNews),
    cachedCollect("reddit", collectReddit),
    cachedCollect("youtube", collectYoutube),
    collectNewsnowGlobal(),
  ]);
  const groups = [["hackernews", hackernews], ["reddit", reddit], ["youtube", youtube], ["newsnow", newsnow]] as const;
  const sources = groups.filter(([, rows]) => rows.length > 0).map(([id]) => id);
  const candidates = mergeCandidates([...hackernews, ...reddit, ...youtube, ...newsnow]);
  return { candidates, sources };
}

/**
 * Per-edition collectors: regional surfaces + our archive grounding.
 * Global candidates are merged in by the pipeline.
 */
export async function collectRegionalCandidates(
  geo: TrendGeo,
  stories: ReportEvent[],
): Promise<{ candidates: TrendCandidate[]; sources: string[] }> {
  const [google, wikipedia, gnews] = await Promise.all([
    cachedCollect(`gtrends-${geo.id}`, () => collectGoogleTrends(geo)),
    cachedCollect(`wiki-${geo.wikiLang}`, () => collectWikipedia(geo)),
    cachedCollect(`gnews-${geo.id}`, () => collectGoogleNews(geo)),
  ]);
  const archive = collectArchiveCandidates(stories);
  const groups = [
    ["google", google], ["wikipedia", wikipedia], ["gnews", gnews], ["archive", archive],
  ] as const;
  const sources = groups.filter(([, rows]) => rows.length > 0).map(([id]) => id);
  const candidates = mergeCandidates([...google, ...wikipedia, ...gnews, ...archive]);
  return { candidates, sources };
}
