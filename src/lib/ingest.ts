import {
  capExcerpt,
  contentBasisFor,
  decodeEntities,
  feedText,
} from "./rights";
import { recordSourceFailure, recordSourceSuccess } from "./sourceHealth";
import { buildRunRecord, recordIngestionRun } from "./rawLog";
import {
  atomEntries,
  mapAtomEntry,
  mapRssItem,
  rssChannelItems,
} from "./feedParse";
import { githubOpenGraphImage, redditPreviewImage } from "./feedImage";
import {
  conditionalRequestHeaders,
  cursorFromHttpHeaders,
  getSourceCursor,
  type SourceCursor,
} from "./sourceCursors";
import {
  fetchInstagramWinners,
  fetchRedditWinners,
  fetchYoutubeWinners,
  REDDIT_DESKS,
} from "./socialTrends";
import { openCliEnabled } from "./opencli";
import type { RawEvent, SourceId } from "./types";

const UA =
  "Mozilla/5.0 (compatible; NavigatorsInsights/1.0; +https://insights.navigatorslab.com)";

type FeedBody =
  | { kind: "ok"; text: string; etag?: string; lastModified?: string }
  | { kind: "not-modified" };

type SourcePayload = { events: RawEvent[]; notModified?: boolean };

type FetchResult =
  | { events: RawEvent[]; ok: true; latencyMs: number; notModified?: boolean }
  | { ok: false; error: string };

type CursorBatch = Record<string, Pick<SourceCursor, "etag" | "lastModified">>;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export type SourceOutcome = "used" | "not-modified" | "failed";

/** Classify one source fetch so a 304 / unchanged body is success, not "no items". */
export function sourceOutcome(
  result:
    | { ok: true; events: RawEvent[]; notModified?: boolean }
    | { ok: false; error: string },
): SourceOutcome {
  if (!result.ok) return "failed";
  if (result.notModified) return "not-modified";
  if (result.events.length > 0) return "used";
  return "failed";
}

async function fetchFeed(
  url: string,
  timeoutMs = 8000,
  useCursor = true,
  extraHeaders?: Record<string, string>,
): Promise<FeedBody> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = {
      "User-Agent": UA,
      Accept: "application/json,application/rss+xml,application/atom+xml,text/xml,*/*",
      ...extraHeaders,
    };
    if (useCursor) {
      Object.assign(headers, conditionalRequestHeaders(await getSourceCursor(url)));
    }
    const res = await fetch(url, {
      headers,
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (res.status === 304) return { kind: "not-modified" };
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    const text = await res.text();
    const validators = cursorFromHttpHeaders((name) => res.headers.get(name));
    return {
      kind: "ok",
      text,
      etag: validators?.etag,
      lastModified: validators?.lastModified,
    };
  } finally {
    clearTimeout(t);
  }
}

function stageCursor(
  batch: CursorBatch,
  url: string,
  body: Extract<FeedBody, { kind: "ok" }>,
  itemCount: number,
): void {
  if (itemCount <= 0) return;
  if (!body.etag && !body.lastModified) return;
  batch[url] = { etag: body.etag, lastModified: body.lastModified };
}

/**
 * One source fetch with resilience: a single automatic retry after a short
 * backoff (transient 429/5xx/network blips are common on feeds), plus real
 * health recording — latency on success, classified error on final failure.
 */
async function fetchSource(
  id: SourceId,
  fn: () => Promise<SourcePayload>,
): Promise<FetchResult> {
  const startedAt = Date.now();
  let lastError = "unknown error";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const { events, notModified } = await fn();
      recordSourceSuccess(id, Date.now() - startedAt);
      return { events, ok: true, latencyMs: Date.now() - startedAt, notModified };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      if (attempt === 0) {
        await sleep(1_000);
        continue;
      }
    }
  }
  recordSourceFailure(id, lastError);
  return { ok: false, error: lastError };
}

async function fetchRss(
  url: string,
  source: SourceId,
  tags: string[],
  limit: number,
  cursors: CursorBatch,
  useCursor = true,
): Promise<SourcePayload> {
  const body = await fetchFeed(url, 8000, useCursor);
  if (body.kind === "not-modified") return { events: [], notModified: true };
  const events = rssChannelItems(body.text)
    .slice(0, limit)
    .map((item) => mapRssItem(source, item, tags))
    .filter((event) => event.title && event.url);
  stageCursor(cursors, url, body, events.length);
  return { events };
}

async function fetchRssWithFallback(
  primaryUrl: string,
  fallbackUrls: readonly string[],
  source: SourceId,
  tags: string[],
  limit: number,
  cursors: CursorBatch,
  useCursor = true,
  stripSuffixRe?: RegExp,
): Promise<SourcePayload> {
  let primaryErr: unknown;
  try {
    const res = await fetchRss(primaryUrl, source, tags, limit, cursors, useCursor);
    if (res.notModified || res.events.length > 0) return res;
  } catch (err) {
    primaryErr = err;
  }

  for (const fbUrl of fallbackUrls) {
    try {
      const body = await fetchFeed(fbUrl, 8000, false);
      if (body.kind === "not-modified") continue;
      const events = rssChannelItems(body.text)
        .slice(0, limit)
        .map((item) => {
          const ev = mapRssItem(source, item, tags);
          if (stripSuffixRe && ev.title) {
            ev.title = ev.title.replace(stripSuffixRe, "").trim();
          }
          return ev;
        })
        .filter((event) => event.title && event.url);
      if (events.length > 0) return { events };
    } catch {
      // try next fallback
    }
  }

  throw primaryErr instanceof Error
    ? primaryErr
    : new Error(`all RSS feeds failed for ${source}`);
}

async function fetchAtom(
  url: string,
  source: SourceId,
  tags: string[],
  limit: number,
  cursors: CursorBatch,
  useCursor = true,
): Promise<SourcePayload> {
  const body = await fetchFeed(url, 8000, useCursor);
  if (body.kind === "not-modified") return { events: [], notModified: true };
  const events = atomEntries(body.text)
    .slice(0, limit)
    .map((entry) => mapAtomEntry(source, entry, tags))
    .filter((event) => event.title && event.url);
  stageCursor(cursors, url, body, events.length);
  return { events };
}

/**
 * Hacker News front page via 1-request Algolia API (saving 15 Workers
 * subrequests per tick), with automatic fallback to Firebase topstories.
 */
async function fetchHackerNews(cursors: CursorBatch): Promise<SourcePayload> {
  const algoliaUrl = "https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=15";
  try {
    const body = await fetchFeed(algoliaUrl, 8000, false);
    if (body.kind === "ok") {
      const data = JSON.parse(body.text) as { hits?: Record<string, unknown>[] };
      const hits = Array.isArray(data.hits) ? data.hits : [];
      const events: RawEvent[] = [];
      for (const h of hits) {
        const title = typeof h.title === "string" ? h.title.trim() : "";
        const objectID = typeof h.objectID === "string" ? h.objectID.trim() : "";
        if (!title || !objectID) continue;
        const url =
          typeof h.url === "string" && h.url.startsWith("http")
            ? h.url
            : `https://news.ycombinator.com/item?id=${objectID}`;
        const createdSec = Number(h.created_at_i ?? 0);
        events.push({
          source: "hackernews",
          title,
          url,
          author: typeof h.author === "string" ? h.author : undefined,
          publishedAt: createdSec > 0 ? createdSec * 1000 : Date.now(),
          score: typeof h.points === "number" ? h.points : undefined,
          contentBasis: "title-only",
          tags: [],
        });
      }
      if (events.length > 0) return { events };
    }
  } catch {
    // Fall through to Firebase REST API
  }

  const listUrl =
    "https://hacker-news.firebaseio.com/v0/topstories.json?limitToFirst=20&orderBy=%22%24key%22";
  const idsBody = await fetchFeed(listUrl);
  if (idsBody.kind === "not-modified") return { events: [], notModified: true };
  const ids: number[] = JSON.parse(idsBody.text);
  const top = ids.slice(0, 15);
  const items = await Promise.all(
    top.map((id) =>
      fetchFeed(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, 8000, false),
    ),
  );
  const events: RawEvent[] = [];
  for (const item of items) {
    if (item.kind !== "ok") continue;
    try {
      const j = JSON.parse(item.text);
      if (!j || j.type !== "story" || !j.title) continue;
      events.push({
        source: "hackernews",
        title: j.title,
        url: j.url || `https://news.ycombinator.com/item?id=${j.id}`,
        author: j.by,
        publishedAt: (j.time ?? 0) * 1000,
        score: j.score,
        contentBasis: "title-only",
        tags: [],
      });
    } catch {
      // skip malformed
    }
  }
  stageCursor(cursors, listUrl, idsBody, events.length);
  return { events };
}

/**
 * ArXiv preprints: poll the modern `rss.arxiv.org` host first (with stagger to
 * avoid concurrent edge rate limits), automatically falling back to ArXiv's
 * lightweight official Atom query API if RSS returns 403/5xx or empty.
 */
async function fetchArxiv(
  category: "cs.AI" | "cs.RO",
  source: SourceId,
  tags: string[],
  staggerMs: number,
  cursors: CursorBatch,
  useCursor = true,
): Promise<SourcePayload> {
  if (staggerMs > 0) await sleep(staggerMs);
  const rssUrl = `https://rss.arxiv.org/rss/${category}`;
  try {
    const body = await fetchFeed(rssUrl, 10000, useCursor);
    if (body.kind === "not-modified") return { events: [], notModified: true };
    const events = rssChannelItems(body.text)
      .slice(0, 12)
      .map((item) => mapRssItem(source, item, tags))
      .filter((event) => event.title && event.url);
    if (events.length > 0) {
      stageCursor(cursors, rssUrl, body, events.length);
      return { events };
    }
  } catch {
    // Fall back to ArXiv official Atom API
  }

  const apiUrl = `https://export.arxiv.org/api/query?search_query=cat:${encodeURIComponent(
    category,
  )}&sortBy=submittedDate&sortOrder=descending&max_results=12`;
  const apiBody = await fetchFeed(apiUrl, 10000);
  if (apiBody.kind === "not-modified") return { events: [], notModified: true };
  const events = atomEntries(apiBody.text)
    .slice(0, 12)
    .map((entry) => mapAtomEntry(source, entry, tags))
    .filter((event) => event.title && event.url);
  stageCursor(cursors, apiUrl, apiBody, events.length);
  return { events };
}

function mapGitHubRepos(items: Record<string, unknown>[]): RawEvent[] {
  return items.map((repo) => {
    const name = String(repo.full_name ?? repo.name ?? "");
    const stars = Number(repo.stargazers_count ?? 0);
    const desc = String(repo.description ?? "");
    const lang = String(repo.language ?? "");
    const excerpt = capExcerpt(desc);
    return {
      source: "github" as const,
      title: name,
      url: String(repo.html_url ?? `https://github.com/${name}`),
      author: String((repo.owner as { login?: string } | undefined)?.login ?? ""),
      publishedAt: Date.parse(String(repo.pushed_at ?? repo.created_at ?? "")) || Date.now(),
      score: stars,
      excerpt,
      imageUrl: githubOpenGraphImage(name),
      contentBasis: contentBasisFor("github", excerpt, "api"),
      tags: ["opensource", lang.toLowerCase(), "github"].filter(Boolean),
    } satisfies RawEvent;
  });
}

/**
 * GitHub Search: combines active high-star leaders AND Day-1 breakout repos
 * created within the last 7 days. Authenticates automatically when optional
 * `GITHUB_TOKEN` is set (5,000 req/hr vs 60 req/hr unauthenticated).
 */
async function fetchGitHub(cursors: CursorBatch): Promise<SourcePayload> {
  const since = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  const token = process.env.GITHUB_TOKEN?.trim();
  const authHeaders: Record<string, string> = {
    Accept: "application/vnd.github+json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const leadersUrl = `https://api.github.com/search/repositories?q=stars:%3E500+pushed:%3E${since}&sort=stars&order=desc&per_page=10`;
  const breakoutUrl = `https://api.github.com/search/repositories?q=created:%3E${since}+stars:%3E80&sort=stars&order=desc&per_page=8`;

  const [leadersRes, breakoutRes] = await Promise.allSettled([
    fetchFeed(leadersUrl, 10000, true, authHeaders),
    fetchFeed(breakoutUrl, 10000, true, authHeaders),
  ]);

  let notModifiedCount = 0;
  let totalCalls = 0;
  const collected: RawEvent[] = [];

  for (const [url, res] of [
    [leadersUrl, leadersRes],
    [breakoutUrl, breakoutRes],
  ] as const) {
    if (res.status !== "fulfilled") continue;
    totalCalls += 1;
    if (res.value.kind === "not-modified") {
      notModifiedCount += 1;
      continue;
    }
    try {
      const j = JSON.parse(res.value.text) as { items?: Record<string, unknown>[] };
      const mapped = mapGitHubRepos(Array.isArray(j.items) ? j.items : []);
      collected.push(...mapped);
      stageCursor(cursors, url, res.value, mapped.length);
    } catch {
      // skip malformed payload
    }
  }

  if (totalCalls > 0 && notModifiedCount === totalCalls) {
    return { events: [], notModified: true };
  }
  const events = dedupeRawByUrl(collected);
  if (events.length === 0 && leadersRes.status === "rejected") {
    const msg =
      leadersRes.reason instanceof Error
        ? leadersRes.reason.message
        : String(leadersRes.reason);
    // Unauthenticated GitHub Search API frequently returns 403 from shared
    // Cloudflare Worker egress IPs; treat keyless 403s as a clean skip.
    if (!token && isWorkersRuntime() && /\b403\b/.test(msg)) {
      return { events: [], notModified: true };
    }
    throw leadersRes.reason instanceof Error
      ? leadersRes.reason
      : new Error(msg);
  }
  return { events };
}

/**
 * Pure parser for the official CISA Known Exploited Vulnerabilities JSON
 * catalog (sorted newest `dateAdded` first). Exported for unit tests.
 */
export function parseCisaKevBody(text: string, limit = 10): RawEvent[] {
  let parsed: { vulnerabilities?: Record<string, unknown>[] };
  try {
    parsed = JSON.parse(text) as { vulnerabilities?: Record<string, unknown>[] };
  } catch {
    return [];
  }
  const list = Array.isArray(parsed.vulnerabilities) ? parsed.vulnerabilities : [];
  const sorted = [...list].sort((a, b) =>
    String(b.dateAdded ?? "").localeCompare(String(a.dateAdded ?? "")),
  );
  const out: RawEvent[] = [];
  for (const v of sorted.slice(0, limit)) {
    const cve = String(v.cveID ?? "").trim();
    const vendor = String(v.vendorProject ?? "").trim();
    const product = String(v.product ?? "").trim();
    const vulnName = String(v.vulnerabilityName ?? "").trim();
    const desc = String(v.shortDescription ?? "").trim();
    const due = String(v.dueDate ?? "").trim();
    const added = String(v.dateAdded ?? "").trim();
    if (!cve || (!vulnName && !product)) continue;
    const prefix = [vendor, product].filter(Boolean).join(" ");
    const title = `${cve}: ${prefix ? `${prefix} — ` : ""}${vulnName || desc.slice(0, 90)}`;
    const excerpt = capExcerpt(
      [desc, due ? `Federal remediation due ${due}.` : ""].filter(Boolean).join(" "),
    );
    const parsedTime = added ? Date.parse(`${added}T12:00:00Z`) : Number.NaN;
    out.push({
      source: "cisa-kev",
      title,
      url: `https://nvd.nist.gov/vuln/detail/${encodeURIComponent(cve)}`,
      author: "CISA",
      publishedAt: Number.isFinite(parsedTime) ? parsedTime : Date.now(),
      excerpt,
      contentBasis: contentBasisFor("cisa-kev", excerpt, "api"),
      tags: ["security", "cve", "kev", "advisory"],
    });
  }
  return out;
}

async function fetchCisaKev(cursors: CursorBatch, useCursor = true): Promise<SourcePayload> {
  const url =
    "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";
  const body = await fetchFeed(url, 12000, useCursor);
  if (body.kind === "not-modified") return { events: [], notModified: true };
  const events = parseCisaKevBody(body.text, 10);
  stageCursor(cursors, url, body, events.length);
  return { events };
}

/** Curated keyless YouTube Channel Atom XML feeds (100% Workers-native, zero API quota). */
const YOUTUBE_ATOM_CHANNELS: readonly { id: string; label: string; desk: string }[] = [
  { id: "UCcefcZRL2oaA_uBNeo5UOWg", label: "Y Combinator", desk: "Startups & Products" },
  { id: "UCXUPKJO5MZQN11PqgIvyuvQ", label: "Andrej Karpathy", desk: "AI" },
  { id: "UCNJ1Ymd5yFuUPtn21xtRbbw", label: "AI Explained", desk: "AI" },
  { id: "UCsBjURrPoezykLs9EqgamOA", label: "Fireship", desk: "Software & Dev" },
  { id: "UCbfYPyITQ-7l4upoX8nvctg", label: "Two Minute Papers", desk: "AI" },
  { id: "UC9-y-6csu5WGm29I7JiwpnA", label: "Computerphile", desk: "Software & Dev" },
];

async function fetchYoutubeAtomChannels(cursors: CursorBatch): Promise<SourcePayload> {
  const out: RawEvent[] = [];
  let notModifiedCount = 0;

  const settled = await Promise.allSettled(
    YOUTUBE_ATOM_CHANNELS.map(async (ch) => {
      const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${ch.id}`;
      const body = await fetchFeed(url, 8000);
      return { ch, url, body };
    }),
  );

  for (const res of settled) {
    if (res.status !== "fulfilled") continue;
    const { ch, url, body } = res.value;
    if (body.kind === "not-modified") {
      notModifiedCount += 1;
      continue;
    }
    const entries = atomEntries(body.text).slice(0, 3);
    let added = 0;
    for (const entry of entries) {
      const base = mapAtomEntry("youtube", entry, ["video", "youtube", `desk:${ch.desk}`]);
      if (!base.title || !base.url) continue;
      const mediaGroup = entry["media:group"] as Record<string, unknown> | undefined;
      const mediaDesc = mediaGroup ? feedText(mediaGroup["media:description"]) : "";
      const excerpt = base.excerpt ?? capExcerpt(mediaDesc);
      const authorObj = entry.author as Record<string, unknown> | undefined;
      const author = (authorObj ? feedText(authorObj.name) : "") || ch.label;
      out.push({
        ...base,
        author,
        excerpt,
        contentBasis: contentBasisFor("youtube", excerpt, "feed"),
      });
      added += 1;
    }
    stageCursor(cursors, url, body, added);
  }

  if (out.length === 0 && notModifiedCount === YOUTUBE_ATOM_CHANNELS.length) {
    return { events: [], notModified: true };
  }
  const sorted = dedupeRawByUrl(out)
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .slice(0, 15);
  return { events: sorted };
}

let redditOAuthCache: { token: string; expiresAt: number } | null = null;

async function fetchRedditOAuthToken(): Promise<string | null> {
  const clientId = process.env.REDDIT_CLIENT_ID?.trim();
  const clientSecret = process.env.REDDIT_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  if (redditOAuthCache && Date.now() < redditOAuthCache.expiresAt) {
    return redditOAuthCache.token;
  }
  try {
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const res = await fetch("https://www.reddit.com/api/v1/access_token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": UA,
      },
      body: "grant_type=client_credentials",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    const token = data.access_token?.trim() || null;
    if (!token) return null;
    const ttlMs = Math.max(60_000, Math.min(3_000_000, ((data.expires_in ?? 3600) - 300) * 1000));
    redditOAuthCache = { token, expiresAt: Date.now() + ttlMs };
    return token;
  } catch {
    return null;
  }
}

function isWorkersRuntime(): boolean {
  return (
    Symbol.for("__cloudflare-context__") in globalThis ||
    typeof (globalThis as { WebSocketPair?: unknown }).WebSocketPair !== "undefined"
  );
}

async function fetchRedditJson(cursors: CursorBatch): Promise<SourcePayload> {
  const subs = ["technology", "science", "netsec"];
  const oauthToken = await fetchRedditOAuthToken();
  // Reddit blocks unauthenticated .json requests from Cloudflare Worker IPs
  // with HTTP 403; skip cleanly instead of burning 6 doomed subrequests/tick.
  if (!oauthToken && isWorkersRuntime()) {
    return { events: [], notModified: true };
  }
  const baseHost = oauthToken ? "https://oauth.reddit.com" : "https://www.reddit.com";
  const extraHeaders = oauthToken ? { Authorization: `Bearer ${oauthToken}` } : undefined;

  const out: RawEvent[] = [];
  let sawValidJson = false;
  let notModifiedCount = 0;

  for (const sub of subs) {
    const url = `${baseHost}/r/${sub}/top.json?limit=6&t=day`;
    try {
      const body = await fetchFeed(url, 8000, true, extraHeaders);
      if (body.kind === "not-modified") {
        notModifiedCount += 1;
        continue;
      }
      if (!body.text.trimStart().startsWith("{")) continue;
      sawValidJson = true;
      const j = JSON.parse(body.text);
      const children = j?.data?.children ?? [];
      let fromSub = 0;
      for (const c of children) {
        const d = c.data;
        if (!d?.title) continue;
        fromSub += 1;
        out.push({
          source: "reddit",
          title: d.title,
          url: d.url,
          author: d.author,
          publishedAt: (d.created_utc ?? 0) * 1000,
          score: d.ups,
          contentBasis: "title-only",
          imageUrl: redditPreviewImage(d),
          tags: ["community", sub, REDDIT_DESKS[sub] ? `desk:${REDDIT_DESKS[sub]}` : ""].filter(Boolean),
        });
      }
      stageCursor(cursors, url, body, fromSub);
    } catch {
      // subreddit blocked/failed — skip silently
    }
  }
  if (!sawValidJson && (notModifiedCount === subs.length || !oauthToken)) {
    // Datacenter IPs are soft-blocked by Reddit without OAuth2 — treat as clean skip
    // rather than an alertable parser failure.
    return { events: [], notModified: true };
  }
  return { events: out };
}

function dedupeRawByUrl(events: RawEvent[]): RawEvent[] {
  const seen = new Set<string>();
  const out: RawEvent[] = [];
  for (const event of events) {
    if (!event.url || seen.has(event.url)) continue;
    seen.add(event.url);
    out.push(event);
  }
  return out;
}

async function fetchReddit(cursors: CursorBatch): Promise<SourcePayload> {
  const json = await fetchRedditJson(cursors);
  let winners: RawEvent[] = [];
  if (openCliEnabled()) {
    try {
      winners = await fetchRedditWinners();
    } catch {
      // OpenCLI is best-effort — JSON subs still count
    }
  }
  const events = dedupeRawByUrl([...winners, ...json.events]);
  if (events.length === 0) return json;
  return { events };
}

async function fetchYoutube(cursors: CursorBatch): Promise<SourcePayload> {
  const atom = await fetchYoutubeAtomChannels(cursors);
  let winners: RawEvent[] = [];
  if (openCliEnabled()) {
    try {
      winners = await fetchYoutubeWinners();
    } catch {
      // OpenCLI is optional on desktop
    }
  }
  const events = dedupeRawByUrl([...winners, ...atom.events]);
  if (events.length === 0) return atom;
  return { events };
}

async function fetchInstagram(): Promise<SourcePayload> {
  if (!openCliEnabled()) return { events: [], notModified: true };
  const events = await fetchInstagramWinners();
  return { events };
}

const DIGG_VERTICALS = [
  { url: "https://digg.com/ai", desk: "AI", tags: ["ai", "frontier"], limit: 5 },
  { url: "https://digg.com/tech", desk: "Software & Dev", tags: ["tech", "dev"], limit: 5 },
  {
    url: "https://digg.com/world-business",
    desk: "Business & Finance",
    tags: ["business", "world"],
    limit: 4,
  },
  { url: "https://digg.com/science", desk: "Research", tags: ["science", "research"], limit: 4 },
] as const;

function parseDiggRelativeAgeMs(numStr: string, unit: string): number {
  const n = Number.parseInt(numStr, 10);
  if (!Number.isFinite(n) || n < 0) return 0;
  switch (unit.toLowerCase()) {
    case "s":
      return n * 1_000;
    case "m":
      return n * 60_000;
    case "h":
      return n * 3_600_000;
    case "d":
      return n * 86_400_000;
    case "w":
      return n * 7 * 86_400_000;
    default:
      return 0;
  }
}

/**
 * Linear O(N) parser for Digg's public SSR vertical HTML (robots.txt Allow: /).
 * Splits strictly on `data-slot="item-title"` — never runs backtracking regexes
 * across full multi-hundred-KB documents — and caps publisher teasers at 280 chars.
 */
export function parseDiggHtml(
  html: string,
  desk: string,
  extraTags: readonly string[] = [],
  now = Date.now(),
): RawEvent[] {
  const chunks = html.split('data-slot="item-title"').slice(1);
  const events: RawEvent[] = [];
  const seen = new Set<string>();

  for (const chunk of chunks) {
    const head = chunk.slice(0, 3_600);
    const metaSlice = chunk.slice(0, 16_000);

    const pathMatch = head.match(/href="(\/[a-z0-9-]+\/[a-z0-9]+)"/i);
    const headlineMatch = head.match(/data-post-headline="true">([\s\S]*?)<\/h3>/i);
    if (!pathMatch || !headlineMatch) continue;

    const url = `https://digg.com${pathMatch[1]}`;
    if (seen.has(url)) continue;

    const title = decodeEntities(
      headlineMatch[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
    );
    if (!title || title.length < 8) continue;
    seen.add(url);

    const descMatch = head.match(/data-post-description="true">([\s\S]*?)<\/p>/i);
    const excerpt = descMatch ? capExcerpt(decodeEntities(descMatch[1])) : undefined;

    const votesMatch = metaSlice.match(
      /aria-live="polite"[^>]*>\s*<span class="sr-only">([\d,]+)<\/span>/i,
    );
    const diggVotes = votesMatch
      ? Number.parseInt(votesMatch[1].replace(/,/g, ""), 10)
      : undefined;

    const sourcesMatch = metaSlice.match(/#source-posts">\s*([\d,]+)\s+Sources?<\/a>/i);
    const sourcesCount = sourcesMatch
      ? Number.parseInt(sourcesMatch[1].replace(/,/g, ""), 10)
      : undefined;

    const ageMatch = metaSlice.match(
      /data-slot="post-source-meta-time-compact"[^>]*>[^0-9]*(\d+)\s*([smhdw])/i,
    );
    const ageMs = ageMatch ? parseDiggRelativeAgeMs(ageMatch[1], ageMatch[2]) : 0;
    const publishedAt = now - ageMs;

    const validVotes = typeof diggVotes === "number" && Number.isFinite(diggVotes) ? diggVotes : 0;
    const validSources =
      typeof sourcesCount === "number" && Number.isFinite(sourcesCount) ? sourcesCount : 0;
    const score = validVotes + validSources * 2;

    events.push({
      source: "digg",
      title,
      url,
      publishedAt,
      score: score > 0 ? score : undefined,
      excerpt,
      // Omit Digg's /opengraph-image text tile so our editorial photo studio
      // resolves real photography instead of a weak OG headline card.
      imageUrl: undefined,
      contentBasis: contentBasisFor("digg", excerpt, "feed"),
      tags: [`desk:${desk}`, "digg", ...extraTags],
      socialPulse:
        validVotes > 0 || validSources > 1
          ? {
              platform: "digg",
              score: validVotes || validSources,
              reactions:
                validSources > 0
                  ? [
                      {
                        author: "Digg Sources",
                        text: `Corroborated across ${validSources} publisher sources on Digg.`,
                      },
                    ]
                  : [],
            }
          : undefined,
    });
  }

  return events;
}

async function fetchDigg(cursors: CursorBatch): Promise<SourcePayload> {
  const results = await Promise.allSettled(
    DIGG_VERTICALS.map(async (vertical) => {
      const body = await fetchFeed(vertical.url, 8_000, true, {
        Accept: "text/html,application/xhtml+xml,*/*",
      });
      if (body.kind === "not-modified") {
        return { events: [] as RawEvent[], notModified: true };
      }
      const parsed = parseDiggHtml(body.text, vertical.desk, vertical.tags).slice(
        0,
        vertical.limit,
      );
      stageCursor(cursors, vertical.url, body, parsed.length);
      return { events: parsed, notModified: false };
    }),
  );

  const collected: RawEvent[] = [];
  let okCount = 0;
  let notModifiedCount = 0;
  for (const res of results) {
    if (res.status === "fulfilled") {
      okCount += 1;
      if (res.value.notModified) notModifiedCount += 1;
      collected.push(...res.value.events);
    }
  }

  if (okCount === 0) {
    throw new Error("all Digg verticals failed");
  }
  const events = dedupeRawByUrl(collected).slice(0, 16);
  if (events.length === 0 && notModifiedCount === okCount) {
    return { events: [], notModified: true };
  }
  return { events };
}

async function fetchFederalRegister(
  url: string,
  source: SourceId,
  tags: string[],
  limit: number,
  cursors: CursorBatch,
  useCursor = true,
): Promise<SourcePayload> {
  const body = await fetchFeed(url, 7_500, useCursor);
  if (body.kind === "not-modified") return { events: [], notModified: true };
  type FrDoc = {
    title?: string;
    html_url?: string;
    abstract?: string;
    publication_date?: string;
    type?: string;
    agencies?: { name?: string }[];
  };
  const parsed = JSON.parse(body.text) as { results?: FrDoc[] };
  const rows = Array.isArray(parsed.results) ? parsed.results : [];
  const events: RawEvent[] = [];
  for (const doc of rows.slice(0, limit)) {
    const title = decodeEntities((doc.title ?? "").trim());
    const link = (doc.html_url ?? "").trim();
    if (!title || !link) continue;
    const agencyNames = (doc.agencies ?? [])
      .map((a) => a.name)
      .filter((n): n is string => Boolean(n))
      .slice(0, 2)
      .join(", ");
    const rawText = [doc.type ? `[${doc.type}]` : "", agencyNames ? `${agencyNames}:` : "", doc.abstract ?? ""]
      .filter(Boolean)
      .join(" ");
    const excerpt = capExcerpt(decodeEntities(rawText));
    const parsedTime = doc.publication_date ? Date.parse(`${doc.publication_date}T12:00:00Z`) : NaN;
    events.push({
      source,
      title,
      url: link,
      author: agencyNames || undefined,
      publishedAt: Number.isFinite(parsedTime) ? Math.min(Date.now(), parsedTime) : Date.now(),
      excerpt,
      contentBasis: contentBasisFor(source, excerpt, "api"),
      tags,
    });
  }
  stageCursor(cursors, url, body, events.length);
  return { events };
}

function cdataText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const rec = value as Record<string, unknown>;
    if (typeof rec["cdata!"] === "string") return rec["cdata!"];
    if (typeof rec["#text"] === "string") return rec["#text"];
  }
  return "";
}

async function fetchWorldBankNews(cursors: CursorBatch, useCursor = true): Promise<SourcePayload> {
  const url =
    "https://search.worldbank.org/api/v2/news?format=json&rows=12&lang_exact=English";
  const body = await fetchFeed(url, 7_500, useCursor);
  if (body.kind === "not-modified") return { events: [], notModified: true };
  const parsed = JSON.parse(body.text) as { documents?: Record<string, Record<string, unknown>> };
  const docs = parsed.documents ?? {};
  const events: RawEvent[] = [];
  const now = Date.now();
  for (const [key, doc] of Object.entries(docs)) {
    if (key === "facets" || !doc || typeof doc !== "object") continue;
    const title = decodeEntities(cdataText(doc.title).trim());
    const rawUrl = typeof doc.url === "string" ? doc.url.trim().replace(/^http:\/\//i, "https://") : "";
    if (!title || !rawUrl) continue;
    const descr = decodeEntities(cdataText(doc.descr).trim());
    const excerpt = capExcerpt(descr);
    const parsedDate = typeof doc.lnchdt === "string" ? Date.parse(doc.lnchdt) : NaN;
    events.push({
      source: "worldbank-news",
      title,
      url: rawUrl,
      publishedAt: Number.isFinite(parsedDate) ? Math.min(now, parsedDate) : now,
      excerpt,
      contentBasis: contentBasisFor("worldbank-news", excerpt, "api"),
      tags: ["worldbank", "global-economy", "opportunities", "data"],
    });
    if (events.length >= 12) break;
  }
  stageCursor(cursors, url, body, events.length);
  return { events };
}

async function fetchHnJobs(cursors: CursorBatch, useCursor = true): Promise<SourcePayload> {
  const url = "https://hn.algolia.com/api/v1/search_by_date?tags=job&hitsPerPage=12";
  const body = await fetchFeed(url, 7_500, useCursor);
  if (body.kind === "not-modified") return { events: [], notModified: true };
  type AlgoliaHit = {
    objectID?: string;
    title?: string;
    url?: string | null;
    author?: string;
    created_at_i?: number;
  };
  const parsed = JSON.parse(body.text) as { hits?: AlgoliaHit[] };
  const hits = Array.isArray(parsed.hits) ? parsed.hits : [];
  const events: RawEvent[] = [];
  for (const hit of hits) {
    const title = decodeEntities((hit.title ?? "").trim());
    if (!title) continue;
    const link =
      hit.url && hit.url.trim().length > 0
        ? hit.url.trim()
        : hit.objectID
          ? `https://news.ycombinator.com/item?id=${hit.objectID}`
          : "";
    if (!link) continue;
    const excerpt = capExcerpt(`Active Y Combinator & tech job opportunity posted via Hacker News Jobs.`);
    events.push({
      source: "hn-jobs",
      title,
      url: link,
      author: hit.author || undefined,
      publishedAt:
        typeof hit.created_at_i === "number" && Number.isFinite(hit.created_at_i)
          ? hit.created_at_i * 1000
          : Date.now(),
      excerpt,
      contentBasis: contentBasisFor("hn-jobs", excerpt, "api"),
      tags: ["jobs", "hiring", "careers", "yc"],
    });
  }
  stageCursor(cursors, url, body, events.length);
  return { events };
}

function buildFetchers(
  cursors: CursorBatch,
  bypassCursorSources?: ReadonlySet<SourceId>,
): { id: SourceId; fn: () => Promise<SourcePayload> }[] {
  const uc = (id: SourceId) => !bypassCursorSources?.has(id);
  const rss = (url: string, id: SourceId, tags: string[], limit: number) => () =>
    fetchRss(url, id, tags, limit, cursors, uc(id));
  const atom = (url: string, id: SourceId, tags: string[], limit: number) => () =>
    fetchAtom(url, id, tags, limit, cursors, uc(id));
  const rssFb = (
    primaryUrl: string,
    fallbacks: readonly string[],
    id: SourceId,
    tags: string[],
    limit: number,
    stripSuffixRe?: RegExp,
  ) => () => fetchRssWithFallback(primaryUrl, fallbacks, id, tags, limit, cursors, uc(id), stripSuffixRe);

  return [
    { id: "hackernews", fn: () => fetchHackerNews(cursors) },
    { id: "producthunt", fn: atom("https://www.producthunt.com/feed", "producthunt", ["product", "launch"], 15) },
    { id: "techcrunch", fn: rss("https://techcrunch.com/feed/", "techcrunch", ["news"], 15) },
    { id: "thehackernews", fn: rss("https://feeds.feedburner.com/TheHackersNews", "thehackernews", ["security"], 15) },
    { id: "reddit", fn: () => fetchReddit(cursors) },
    { id: "youtube", fn: () => fetchYoutube(cursors) },
    { id: "instagram", fn: fetchInstagram },
    { id: "github", fn: () => fetchGitHub(cursors) },
    { id: "arxiv-ai", fn: () => fetchArxiv("cs.AI", "arxiv-ai", ["ai", "research"], 0, cursors, uc("arxiv-ai")) },
    { id: "arxiv-robotics", fn: () => fetchArxiv("cs.RO", "arxiv-robotics", ["robotics", "research"], 350, cursors, uc("arxiv-robotics")) },
    { id: "ieee-spectrum", fn: rss("https://spectrum.ieee.org/feeds/feed.rss", "ieee-spectrum", ["engineering", "robotics"], 12) },
    { id: "verge", fn: atom("https://www.theverge.com/rss/index.xml", "verge", ["consumer", "tech"], 12) },
    { id: "engadget", fn: rss("https://www.engadget.com/rss.xml", "engadget", ["consumer", "gadget"], 12) },
    { id: "canary-media", fn: rss("https://www.canarymedia.com/feed", "canary-media", ["climate", "energy"], 10) },
    { id: "carbon-brief", fn: rss("https://www.carbonbrief.org/feed", "carbon-brief", ["climate", "carbon"], 10) },
    { id: "stat-news", fn: rss("https://www.statnews.com/feed/", "stat-news", ["biotech", "health"], 10) },
    { id: "gen-biotech", fn: rss("https://www.genengnews.com/feed/", "gen-biotech", ["biotech", "pharma"], 10) },
    { id: "endpoints", fn: rss("https://endpoints.news/feed/", "endpoints", ["biotech", "health"], 10) },
    { id: "defiant", fn: rss("https://www.thedefiant.io/feed", "defiant", ["web3", "crypto", "defi"], 10) },
    { id: "spacenews", fn: rss("https://spacenews.com/feed/", "spacenews", ["space", "aerospace"], 10) },
    // P1: Primary Frontier AI Labs & Cloud/Developer Engineering
    { id: "openai-news", fn: rss("https://openai.com/news/rss.xml", "openai-news", ["ai", "frontier-lab"], 10) },
    { id: "deepmind-blog", fn: rss("https://deepmind.google/blog/rss.xml", "deepmind-blog", ["ai", "research"], 10) },
    {
      id: "huggingface-blog",
      fn: rssFb(
        "https://huggingface.co/blog/feed.xml",
        ["https://news.google.com/rss/search?q=site:huggingface.co/blog+when:14d&hl=en-US&gl=US&ceid=US:en"],
        "huggingface-blog",
        ["ai", "opensource"],
        10,
      ),
    },
    { id: "simon-willison", fn: atom("https://simonwillison.net/atom/everything/", "simon-willison", ["ai", "dev"], 10) },
    { id: "cloudflare-blog", fn: rss("https://blog.cloudflare.com/rss/", "cloudflare-blog", ["infra", "security", "dev"], 10) },
    { id: "github-blog", fn: rss("https://github.blog/feed/", "github-blog", ["opensource", "dev"], 10) },
    { id: "lobsters", fn: rss("https://lobste.rs/rss", "lobsters", ["dev", "systems", "community"], 12) },
    // P2: Primary Security Advisories, Deep Tech & Regulatory Catalysts
    { id: "cisa-kev", fn: () => fetchCisaKev(cursors, uc("cisa-kev")) },
    { id: "krebs-security", fn: rss("https://krebsonsecurity.com/feed/", "krebs-security", ["security", "breach"], 10) },
    {
      id: "bleepingcomputer",
      fn: rssFb(
        "https://www.bleepingcomputer.com/feed/",
        ["https://news.google.com/rss/search?q=site:bleepingcomputer.com+when:3d&hl=en-US&gl=US&ceid=US:en"],
        "bleepingcomputer",
        ["security", "cve"],
        12,
        /\s+-\s+BleepingComputer$/i,
      ),
    },
    { id: "arstechnica", fn: rss("https://feeds.arstechnica.com/arstechnica/index", "arstechnica", ["tech", "policy"], 12) },
    { id: "mit-tech-review", fn: rss("https://www.technologyreview.com/feed/", "mit-tech-review", ["research", "ai"], 10) },
    { id: "ftc-press", fn: rss("https://www.ftc.gov/feeds/press-release.xml", "ftc-press", ["regulation", "policy"], 10) },
    // P3: Politics, Legislation & World Affairs (broadens human & crawler reach)
    { id: "npr-politics", fn: rss("https://feeds.npr.org/1014/rss.xml", "npr-politics", ["politics", "policy", "us"], 12) },
    { id: "thehill", fn: rss("https://thehill.com/news/feed/", "thehill", ["politics", "congress", "policy"], 12) },
    {
      id: "politico",
      fn: rssFb(
        "https://rss.politico.com/politics-news.xml",
        ["https://news.google.com/rss/search?q=site:politico.com+when:2d&hl=en-US&gl=US&ceid=US:en"],
        "politico",
        ["politics", "policy", "government"],
        12,
        /\s+-\s+POLITICO$/i,
      ),
    },
    { id: "bbc-world", fn: rss("https://feeds.bbci.co.uk/news/world/rss.xml", "bbc-world", ["international", "geopolitics", "world"], 12) },
    // P4: Multi-Source Curated Intelligence Aggregator (AI, Tech, World Business, Science)
    { id: "digg", fn: () => fetchDigg(cursors) },
    // P5: Global Regional News, Non-US Tech/Startups & Deep Science/Innovation
    { id: "rest-of-world", fn: rss("https://restofworld.org/feed/latest/", "rest-of-world", ["international", "global-tech", "innovation"], 10) },
    { id: "sifted", fn: rss("https://sifted.eu/feed", "sifted", ["europe", "startups", "innovation"], 10) },
    { id: "nikkei-asia", fn: rss("https://asia.nikkei.com/rss/feed/nar", "nikkei-asia", ["asia", "business", "supply-chain"], 10) },
    { id: "dw-world", fn: rss("https://rss.dw.com/xml/rss-en-all", "dw-world", ["europe", "international", "policy"], 10) },
    { id: "france24", fn: rss("https://www.france24.com/en/rss", "france24", ["europe", "africa", "international"], 10) },
    { id: "aljazeera", fn: rss("https://www.aljazeera.com/xml/rss/all.xml", "aljazeera", ["mena", "global-south", "international"], 10) },
    { id: "scmp", fn: rss("https://www.scmp.com/rss/91/feed", "scmp", ["asia", "china", "international"], 10) },
    { id: "cna-asia", fn: rss("https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml", "cna-asia", ["asean", "apac", "international"], 10) },
    { id: "nature-news", fn: rss("https://www.nature.com/nature.rss", "nature-news", ["science", "research", "innovation"], 10) },
    { id: "quanta", fn: rss("https://www.quantamagazine.org/feed/", "quanta", ["science", "math", "quantum", "research"], 10) },
    { id: "phys-org", fn: rss("https://phys.org/rss-feed/", "phys-org", ["science", "engineering", "innovation"], 10) },
    { id: "fast-company", fn: rss("https://www.fastcompany.com/latest/rss", "fast-company", ["innovation", "design", "startups"], 10) },
    // P6: US & International Government, Central Banks & Multilateral Agencies
    { id: "federal-register", fn: () => fetchFederalRegister("https://www.federalregister.gov/api/v1/documents.json?per_page=12&order=newest&conditions[significant]=1", "federal-register", ["government", "regulation", "policy"], 12, cursors, uc("federal-register")) },
    { id: "sec-press", fn: rss("https://www.sec.gov/news/pressreleases.rss", "sec-press", ["government", "markets", "sec"], 10) },
    { id: "fed-press", fn: rss("https://www.federalreserve.gov/feeds/press_all.xml", "fed-press", ["central-bank", "rates", "markets"], 10) },
    {
      id: "fda-press",
      fn: rssFb(
        "https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/press-releases/rss.xml",
        ["https://news.google.com/rss/search?q=site:fda.gov/news-events/press-announcements+when:14d&hl=en-US&gl=US&ceid=US:en"],
        "fda-press",
        ["government", "biotech", "fda"],
        10,
      ),
    },
    { id: "nist-news", fn: rss("https://www.nist.gov/news-events/news/rss.xml", "nist-news", ["government", "standards", "ai", "cyber"], 10) },
    { id: "nsf-news", fn: rss("https://new.nsf.gov/rss/rss_www_news.xml", "nsf-news", ["government", "science", "grants"], 10) },
    { id: "energy-gov", fn: rss("https://www.energy.gov/rss.xml", "energy-gov", ["government", "energy", "grid"], 10) },
    { id: "gao-reports", fn: rss("https://www.gao.gov/rss/reports.xml", "gao-reports", ["government", "audit", "data"], 10) },
    { id: "uk-gov", fn: atom("https://www.gov.uk/search/news-and-communications.atom", "uk-gov", ["government", "uk", "policy"], 10) },
    { id: "ecb-press", fn: rss("https://www.ecb.europa.eu/rss/press.html", "ecb-press", ["central-bank", "europe", "rates"], 10) },
    { id: "eu-parliament", fn: rss("https://www.europarl.europa.eu/rss/doc/top-stories/en.xml", "eu-parliament", ["government", "eu", "policy"], 10) },
    { id: "un-news", fn: rss("https://news.un.org/feed/subscribe/en/news/all/rss.xml", "un-news", ["international", "migration", "un"], 10) },
    { id: "worldbank-news", fn: () => fetchWorldBankNews(cursors, uc("worldbank-news")) },
    // P7: Stocks, Financial Hub, Crypto & Commodities (Money Flows)
    { id: "cnbc-finance", fn: rss("https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664", "cnbc-finance", ["stocks", "markets", "money-flows"], 12) },
    { id: "marketwatch", fn: rss("https://feeds.content.dowjones.io/public/rss/mw_topstories", "marketwatch", ["stocks", "markets", "bonds"], 12) },
    { id: "seeking-alpha", fn: rss("https://seekingalpha.com/market_currents.xml", "seeking-alpha", ["stocks", "earnings", "markets"], 12) },
    {
      id: "coindesk",
      fn: rssFb(
        "https://www.coindesk.com/arc/outboundfeeds/rss/",
        ["https://news.google.com/rss/search?q=site:coindesk.com+when:2d&hl=en-US&gl=US&ceid=US:en"],
        "coindesk",
        ["crypto", "etf", "money-flows"],
        12,
        /\s+-\s+CoinDesk$/i,
      ),
    },
    { id: "cointelegraph", fn: rss("https://cointelegraph.com/rss", "cointelegraph", ["crypto", "web3", "defi"], 12) },
    { id: "decrypt", fn: rss("https://decrypt.co/feed", "decrypt", ["crypto", "web3", "ai"], 10) },
    { id: "investing-comm", fn: rss("https://www.investing.com/rss/news_11.rss", "investing-comm", ["commodities", "gold", "oil"], 10) },
    {
      id: "oilprice",
      fn: rssFb(
        "https://oilprice.com/rss/main",
        ["https://news.google.com/rss/search?q=site:oilprice.com+when:3d&hl=en-US&gl=US&ceid=US:en"],
        "oilprice",
        ["commodities", "oil", "energy"],
        10,
        /\s+-\s+OilPrice\.com$/i,
      ),
    },
    { id: "eia-energy", fn: rss("https://www.eia.gov/rss/todayinenergy.xml", "eia-energy", ["commodities", "energy", "data"], 10) },
    // P8: Data Analytics, Demographics, Immigration, Jobs, Business Opportunities & Motivation
    { id: "pew-research", fn: rss("https://www.pewresearch.org/feed/", "pew-research", ["data", "demographics", "surveys"], 10) },
    { id: "ourworldindata", fn: atom("https://ourworldindata.org/atom.xml", "ourworldindata", ["data", "population", "analytics"], 10) },
    { id: "census-gov", fn: rss("https://www.census.gov/economic-indicators/indicator.xml", "census-gov", ["government", "data", "census"], 10) },
    { id: "bls-latest", fn: rss("https://www.bls.gov/feed/bls_latest.rss", "bls-latest", ["government", "jobs", "labor", "data"], 10) },
    { id: "fred-blog", fn: rss("https://fredblog.stlouisfed.org/feed/", "fred-blog", ["data", "macro", "analytics"], 10) },
    { id: "canada-ircc", fn: atom("https://api.io.canada.ca/io-server/gc/news/en/v2?dept=departmentofcitizenshipandimmigration&sort=publishedDate&orderBy=desc&pick=12&format=atom", "canada-ircc", ["government", "immigration", "visas"], 10) },
    { id: "prb-pop", fn: rss("https://www.prb.org/feed/", "prb-pop", ["demographics", "population", "human-dynamics"], 10) },
    { id: "hn-jobs", fn: () => fetchHnJobs(cursors, uc("hn-jobs")) },
    { id: "sba-fedreg", fn: () => fetchFederalRegister("https://www.federalregister.gov/api/v1/documents.json?per_page=10&order=newest&conditions[agencies][]=small-business-administration", "sba-fedreg", ["government", "business-opportunities", "sba"], 10, cursors, uc("sba-fedreg")) },
    { id: "entrepreneur", fn: rss("https://www.entrepreneur.com/latest.rss", "entrepreneur", ["business-opportunities", "startups"], 10) },
    { id: "psyche-aeon", fn: rss("https://psyche.co/feed.rss", "psyche-aeon", ["motivation", "mindset", "human-dynamics"], 10) },
    // P9: World Religions & Cultural Events
    { id: "religion-news", fn: rss("https://religionnews.com/feed/", "religion-news", ["religion", "interfaith", "events"], 10) },
    { id: "pew-religion", fn: rss("https://www.pewresearch.org/topic/religion/feed/", "pew-religion", ["religion", "data", "demographics"], 10) },
    { id: "vatican-news", fn: rss("https://www.vaticannews.va/en.rss.xml", "vatican-news", ["religion", "global", "interfaith"], 10) },
    { id: "conv-religion", fn: atom("https://theconversation.com/global/topics/religion-412/articles.atom", "conv-religion", ["religion", "culture", "research"], 10) },
    // P10: Stars, Galaxies, Cosmos & Scientific Discoveries
    { id: "nasa-universe", fn: rss("https://www.nasa.gov/universe/feed/", "nasa-universe", ["cosmos", "stars", "galaxies", "nasa"], 10) },
    { id: "nasa-breaking", fn: rss("https://www.nasa.gov/news-release/feed/", "nasa-breaking", ["cosmos", "space", "discoveries"], 10) },
    { id: "universe-today", fn: rss("https://www.universetoday.com/feed/", "universe-today", ["stars", "galaxies", "astrophysics"], 10) },
    { id: "earthsky", fn: rss("https://earthsky.org/feed/", "earthsky", ["stars", "sky-events", "cosmos"], 10) },
    { id: "sciencedaily-sp", fn: rss("https://www.sciencedaily.com/rss/space_time.xml", "sciencedaily-sp", ["cosmos", "galaxies", "physics"], 10) },
    { id: "sciencedaily-top", fn: rss("https://www.sciencedaily.com/rss/top/science.xml", "sciencedaily-top", ["discoveries", "science"], 10) },
    { id: "smithsonian-sci", fn: rss("https://www.smithsonianmag.com/rss/science-nature/", "smithsonian-sci", ["discoveries", "nature", "history"], 10) },
    // P11: Cybercrime, Frauds, Scams & User/Consumer Safety
    { id: "ftc-scams", fn: rss("https://consumer.ftc.gov/blog/gd-rss.xml", "ftc-scams", ["fraud", "scams", "user-safety"], 10) },
    { id: "doj-press", fn: rss("https://www.justice.gov/news/rss?type[0]=press_release", "doj-press", ["cybercrime", "fraud", "government"], 10) },
    { id: "dark-reading", fn: rss("https://www.darkreading.com/rss.xml", "dark-reading", ["cybercrime", "security"], 10) },
    { id: "malwarebytes", fn: rss("https://www.malwarebytes.com/blog/feed/index.xml", "malwarebytes", ["scams", "user-safety", "cybercrime"], 10) },
    { id: "cpsc-recalls", fn: rss("https://www.cpsc.gov/Newsroom/CPSC-RSS-Feed/Recalls-RSS", "cpsc-recalls", ["user-safety", "recalls", "government"], 10) },
    // P12: Insurance, Risk & Real-World Industries
    { id: "insurance-jrnl", fn: rss("https://www.insurancejournal.com/rss/news/", "insurance-jrnl", ["insurance", "risk", "underwriting"], 10) },
    { id: "artemis-ins", fn: rss("https://www.artemis.bm/feed/", "artemis-ins", ["insurance", "reinsurance", "catastrophe"], 10) },
    { id: "supplychain-dive", fn: rss("https://www.supplychaindive.com/feeds/news/", "supplychain-dive", ["supply-chain", "logistics", "industries"], 10) },
    { id: "mfg-dive", fn: rss("https://www.manufacturingdive.com/feeds/news/", "mfg-dive", ["manufacturing", "factories", "industries"], 10) },
    { id: "retail-dive", fn: rss("https://www.retaildive.com/feeds/news/", "retail-dive", ["retail", "commerce", "industries"], 10) },
    { id: "healthcare-dive", fn: rss("https://www.healthcaredive.com/feeds/news/", "healthcare-dive", ["healthcare", "insurance", "industries"], 10) },
    { id: "housingwire", fn: rss("https://www.housingwire.com/feed/", "housingwire", ["housing", "real-estate", "insurance"], 10) },
    // P13: Regional Global (Oceania, Africa, LatAm, India), EU Deep R&D & US State/Municipal
    { id: "abc-au", fn: rss("https://www.abc.net.au/news/feed/51120/rss.xml", "abc-au", ["australia", "oceania", "international"], 10) },
    { id: "rba-au", fn: rss("https://www.rba.gov.au/rss/rss-cb-media-releases.xml", "rba-au", ["australia", "central-bank", "rates"], 10) },
    {
      id: "disrupt-africa",
      fn: rssFb(
        "https://disruptafrica.com/feed/",
        [
          "https://news.google.com/rss/search?q=site:disruptafrica.com+when:7d&hl=en-US&gl=US&ceid=US:en",
          "https://techcabal.com/feed/",
        ],
        "disrupt-africa",
        ["africa", "startups", "fintech"],
        10,
        /\s+-\s+Disrupt Africa$/i,
      ),
    },
    { id: "african-biz", fn: rss("https://african.business/feed", "african-biz", ["africa", "business", "trade"], 10) },
    { id: "latamlist", fn: rss("https://latamlist.com/feed/", "latamlist", ["latam", "startups", "venture"], 10) },
    { id: "mercopress", fn: rss("https://en.mercopress.com/rss/", "mercopress", ["latam", "trade", "commodities"], 10) },
    { id: "thehindu-tech", fn: rss("https://www.thehindu.com/sci-tech/technology/feeder/default.rss", "thehindu-tech", ["india", "tech", "policy"], 10) },
    { id: "inc42", fn: rss("https://inc42.com/feed/", "inc42", ["india", "startups", "saas"], 10) },
    { id: "rbi-press", fn: rss("https://rbi.org.in/pressreleases_rss.xml", "rbi-press", ["india", "central-bank", "fintech"], 10) },
    { id: "cern-courier", fn: rss("https://cerncourier.com/feed/", "cern-courier", ["physics", "research", "eu-rd"], 10) },
    { id: "eso-space", fn: rss("https://www.eso.org/public/news/feed/", "eso-space", ["cosmos", "galaxies", "astronomy"], 10) },
    { id: "ec-press", fn: rss("https://ec.europa.eu/commission/presscorner/api/rss?language=en", "ec-press", ["eu", "government", "grants"], 10) },
    { id: "statescoop", fn: rss("https://statescoop.com/feed/", "statescoop", ["us-states", "govtech", "procurement"], 10) },
    { id: "routefifty", fn: rss("https://www.routefifty.com/rss/all/", "routefifty", ["municipal", "state-policy", "infrastructure"], 10) },
  ];
}

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const slots = Math.min(Math.max(1, concurrency), items.length);
  await Promise.all(
    Array.from({ length: slots }, async () => {
      while (cursor < items.length) {
        const idx = cursor;
        cursor += 1;
        results[idx] = await worker(items[idx]!);
      }
    }),
  );
  return results;
}

export interface IngestionResult {
  events: RawEvent[];
  sourcesUsed: SourceId[];
  sourcesFailed: SourceId[];
  sourcesNotModified: SourceId[];
  pendingCursors: Record<string, Pick<SourceCursor, "etag" | "lastModified">>;
}

export async function ingestAll(options?: {
  bypassCursorSources?: ReadonlySet<SourceId>;
}): Promise<IngestionResult> {
  const pendingCursors: CursorBatch = {};
  const rawFetchers = buildFetchers(pendingCursors, options?.bypassCursorSources);
  // Rotate starting offset every 30-min cron cycle so even under strict worker
  // subrequest ceilings, every single source rotates to the front cleanly.
  const rotation =
    rawFetchers.length > 0
      ? Math.floor(Date.now() / (30 * 60_000)) % rawFetchers.length
      : 0;
  const fetchers = [
    ...rawFetchers.slice(rotation),
    ...rawFetchers.slice(0, rotation),
  ];

  // Bounded 6-slot worker pool matching Cloudflare Workers' 6-socket outbound
  // concurrency cap so AbortController timers only run on active sockets.
  const results = await mapWithConcurrency(fetchers, 6, async (f) => {
    const r = await fetchSource(f.id, f.fn);
    return { id: f.id, r };
  });

  const events: RawEvent[] = [];
  const sourcesUsed: SourceId[] = [];
  const sourcesFailed: SourceId[] = [];
  const sourcesNotModified: SourceId[] = [];
  const runSources: Parameters<typeof buildRunRecord>[0] = [];
  for (const { id, r } of results) {
    const outcome = sourceOutcome(r);
    switch (outcome) {
      case "used": {
        if (!r.ok) throw new Error("sourceOutcome used without ok");
        events.push(...r.events);
        sourcesUsed.push(id);
        runSources.push({ id, ok: true, items: r.events.length, latencyMs: r.latencyMs });
        break;
      }
      case "not-modified": {
        if (!r.ok) throw new Error("sourceOutcome not-modified without ok");
        sourcesUsed.push(id);
        sourcesNotModified.push(id);
        runSources.push({
          id,
          ok: true,
          items: 0,
          latencyMs: r.latencyMs,
          notModified: true,
        });
        break;
      }
      case "failed": {
        sourcesFailed.push(id);
        runSources.push({
          id,
          ok: false,
          items: r.ok ? r.events.length : 0,
          error: r.ok ? "no items" : r.error,
        });
        break;
      }
      default: {
        const _exhaustive: never = outcome;
        throw new Error(`unhandled source outcome: ${_exhaustive}`);
      }
    }
  }
  // Retain the raw record (bounded) — best-effort, never breaks ingestion.
  try {
    await recordIngestionRun(buildRunRecord(runSources, events));
  } catch {
    // raw retention is observability, not correctness
  }
  return { events, sourcesUsed, sourcesFailed, sourcesNotModified, pendingCursors };
}
