import {
  capExcerpt,
  contentBasisFor,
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
  setSourceCursor,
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
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) data-insights-scout/1.0";

type FeedBody =
  | { kind: "ok"; text: string; etag?: string; lastModified?: string }
  | { kind: "not-modified" };

type SourcePayload = { events: RawEvent[]; notModified?: boolean };

type FetchResult =
  | { events: RawEvent[]; ok: true; latencyMs: number; notModified?: boolean }
  | { ok: false; error: string };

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
): Promise<FeedBody> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = {
      "User-Agent": UA,
      Accept: "application/json,text/xml,*/*",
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

async function rememberCursor(
  url: string,
  body: Extract<FeedBody, { kind: "ok" }>,
  itemCount: number,
): Promise<void> {
  if (itemCount <= 0) return;
  if (!body.etag && !body.lastModified) return;
  await setSourceCursor(url, { etag: body.etag, lastModified: body.lastModified });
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
        await sleep(1_200);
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
): Promise<SourcePayload> {
  const body = await fetchFeed(url);
  if (body.kind === "not-modified") return { events: [], notModified: true };
  const events = rssChannelItems(body.text)
    .slice(0, limit)
    .map((item) => mapRssItem(source, item, tags))
    .filter((event) => event.title && event.url);
  await rememberCursor(url, body, events.length);
  return { events };
}

async function fetchAtom(
  url: string,
  source: SourceId,
  tags: string[],
  limit: number,
): Promise<SourcePayload> {
  const body = await fetchFeed(url);
  if (body.kind === "not-modified") return { events: [], notModified: true };
  const events = atomEntries(body.text)
    .slice(0, limit)
    .map((entry) => mapAtomEntry(source, entry, tags))
    .filter((event) => event.title && event.url);
  await rememberCursor(url, body, events.length);
  return { events };
}

async function fetchHackerNews(): Promise<SourcePayload> {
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
  await rememberCursor(listUrl, idsBody, events.length);
  return { events };
}

async function fetchGitHub(): Promise<SourcePayload> {
  const since = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  const url = `https://api.github.com/search/repositories?q=stars:%3E500+pushed:%3E${since}&sort=stars&order=desc&per_page=15`;
  const body = await fetchFeed(url, 10000);
  if (body.kind === "not-modified") return { events: [], notModified: true };
  const j = JSON.parse(body.text);
  const items: Record<string, unknown>[] = j?.items ?? [];
  const events = items.map((repo) => {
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
      publishedAt: Date.parse(String(repo.pushed_at ?? "")) || Date.now(),
      score: stars,
      excerpt,
      imageUrl: githubOpenGraphImage(name),
      contentBasis: contentBasisFor("github", excerpt, "api"),
      tags: ["opensource", lang.toLowerCase(), "github"].filter(Boolean),
    } satisfies RawEvent;
  });
  await rememberCursor(url, body, events.length);
  return { events };
}

async function fetchRedditJson(): Promise<SourcePayload> {
  const subs = ["technology", "science", "netsec"];
  const out: RawEvent[] = [];
  let sawBody = false;
  let notModifiedCount = 0;
  for (const sub of subs) {
    const url = `https://www.reddit.com/r/${sub}/top.json?limit=6&t=day`;
    try {
      const body = await fetchFeed(url);
      if (body.kind === "not-modified") {
        notModifiedCount += 1;
        continue;
      }
      sawBody = true;
      if (!body.text.trimStart().startsWith("{")) continue;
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
      await rememberCursor(url, body, fromSub);
    } catch {
      // subreddit blocked/failed — skip silently
    }
  }
  if (!sawBody && notModifiedCount === subs.length) {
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

async function fetchReddit(): Promise<SourcePayload> {
  const json = await fetchRedditJson();
  let winners: RawEvent[] = [];
  try {
    winners = await fetchRedditWinners();
  } catch {
    // OpenCLI is best-effort — JSON subs still count
  }
  const events = dedupeRawByUrl([...winners, ...json.events]);
  if (events.length === 0) return json;
  return { events };
}

async function fetchYoutube(): Promise<SourcePayload> {
  if (!openCliEnabled()) return { events: [], notModified: true };
  const events = await fetchYoutubeWinners();
  return { events };
}

async function fetchInstagram(): Promise<SourcePayload> {
  if (!openCliEnabled()) return { events: [], notModified: true };
  const events = await fetchInstagramWinners();
  return { events };
}

const FETCHERS: { id: SourceId; fn: () => Promise<SourcePayload> }[] = [
  { id: "hackernews", fn: fetchHackerNews },
  { id: "producthunt", fn: () => fetchAtom("https://www.producthunt.com/feed", "producthunt", ["product", "launch"], 15) },
  { id: "techcrunch", fn: () => fetchRss("https://techcrunch.com/feed/", "techcrunch", ["news"], 15) },
  { id: "thehackernews", fn: () => fetchRss("https://feeds.feedburner.com/TheHackersNews", "thehackernews", ["security"], 15) },
  { id: "reddit", fn: fetchReddit },
  { id: "youtube", fn: fetchYoutube },
  { id: "instagram", fn: fetchInstagram },
  { id: "github", fn: fetchGitHub },
  { id: "arxiv-ai", fn: () => fetchRss("https://export.arxiv.org/rss/cs.AI", "arxiv-ai", ["ai", "research"], 12) },
  { id: "arxiv-robotics", fn: () => fetchRss("https://export.arxiv.org/rss/cs.RO", "arxiv-robotics", ["robotics", "research"], 12) },
  { id: "ieee-spectrum", fn: () => fetchRss("https://spectrum.ieee.org/feeds/feed.rss", "ieee-spectrum", ["engineering", "robotics"], 12) },
  { id: "verge", fn: () => fetchAtom("https://www.theverge.com/rss/index.xml", "verge", ["consumer", "tech"], 12) },
  { id: "engadget", fn: () => fetchRss("https://www.engadget.com/rss.xml", "engadget", ["consumer", "gadget"], 12) },
  { id: "canary-media", fn: () => fetchRss("https://www.canarymedia.com/feed", "canary-media", ["climate", "energy"], 10) },
  { id: "carbon-brief", fn: () => fetchRss("https://www.carbonbrief.org/feed", "carbon-brief", ["climate", "carbon"], 10) },
  { id: "stat-news", fn: () => fetchRss("https://www.statnews.com/feed/", "stat-news", ["biotech", "health"], 10) },
  { id: "fiercebiotech", fn: () => fetchRss("https://www.fiercebiotech.com/rss/xml", "fiercebiotech", ["biotech", "pharma"], 10) },
  { id: "endpoints", fn: () => fetchRss("https://endpoints.news/feed/", "endpoints", ["biotech", "health"], 10) },
  { id: "defiant", fn: () => fetchRss("https://www.thedefiant.io/feed", "defiant", ["web3", "crypto", "defi"], 10) },
  { id: "spacenews", fn: () => fetchRss("https://spacenews.com/feed/", "spacenews", ["space", "aerospace"], 10) },
];

export interface IngestionResult {
  events: RawEvent[];
  sourcesUsed: SourceId[];
  sourcesFailed: SourceId[];
  sourcesNotModified: SourceId[];
}

export async function ingestAll(): Promise<IngestionResult> {
  const results = await Promise.all(
    FETCHERS.map(async (f) => {
      const r = await fetchSource(f.id, f.fn);
      return { id: f.id, r };
    }),
  );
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
  return { events, sourcesUsed, sourcesFailed, sourcesNotModified };
}
