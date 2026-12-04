import { readDoc, updateDoc } from "./storage";
import { absUrl, siteUrl } from "./siteUrl";
import { readArchiveStories } from "./storyArchive";
import { listPublicLaunches } from "./productLaunches";
import { isSafePublicRecord } from "./contentSafety";
import { storyPath } from "./storySlug";
import { NEWS_CATEGORIES } from "./categories";
import { categorySlug } from "./themes";
import { SOURCES, TOPICS } from "./types";
import { readIdeas } from "./ideaStore";
import { ideaPath } from "./ideaSlug";

/**
 * Instant Search Indexing Engine:
 *  - IndexNow (https://api.indexnow.org/indexnow) -> instant indexing on Bing,
 *    ChatGPT Search, Copilot, DuckDuckGo, Yahoo, Yandex, Naver, Seznam.
 *  - Google WebSub / PubSubHubbub (https://pubsubhubbub.appspot.com/) ->
 *    real-time RSS feed push so Googlebot crawls newly published stories &
 *    launches within seconds.
 *
 * All external pushes are deduplicated in KV (`indexnow-ledger.json`), strictly
 * timeout-bounded, and fail-safe (never throwing into request or cron handlers).
 */

export const INDEXNOW_KEY =
  process.env.INDEXNOW_KEY?.trim() || "4f8b2e91c7d34a60b5e81920d4c6a7f3";

export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
export const WEBSUB_HUB_URL = "https://pubsubhubbub.appspot.com/";

const LEDGER_DOC = "indexnow-ledger.json";
const MAX_LEDGER_URLS = 3000;
const MAX_BATCH_URLS = 500;
const HUB_REFRESH_MS = 4 * 3_600_000; // Re-push core hub pages at most once every 4 hours
const RATE_LIMIT_BACKOFF_MS = 6 * 3_600_000; // Cool down 6h after IndexNow HTTP 429

const BLOCKED_PATH_PREFIXES = [
  "/admin",
  "/manager",
  "/api/",
  "/agents",
  "/command-center",
  "/search",
];

const HUB_PATHS = new Set([
  "/",
  "/categories",
  "/trends",
  "/analytics",
  "/creators",
  "/report",
  "/weekly",
  "/ideas",
  "/launch",
  "/sources",
  "/contact",
]);

export interface IndexRunRecord {
  at: number;
  host: string;
  submitted: number;
  indexNowStatus: number | null;
  webSubStatus: number | null;
  note: string;
}

export interface IndexNowLedger {
  /** Canonical URL -> epoch ms last submitted to IndexNow. */
  pushed: Record<string, number>;
  lastIndexNowAt: number | null;
  lastIndexNowStatus: number | null;
  lastSubmittedCount: number;
  totalSubmitted: number;
  lastWebSubAt: number | null;
  lastWebSubStatus: number | null;
  rateLimitedUntil?: number | null;
  recentRuns: IndexRunRecord[];
}

const EMPTY_LEDGER: IndexNowLedger = {
  pushed: {},
  lastIndexNowAt: null,
  lastIndexNowStatus: null,
  lastSubmittedCount: 0,
  totalSubmitted: 0,
  lastWebSubAt: null,
  lastWebSubStatus: null,
  rateLimitedUntil: null,
  recentRuns: [],
};

export interface IndexNowLedgerSummary {
  key: string;
  keyLocation: string;
  trackedUrls: number;
  totalSubmitted: number;
  lastIndexNowAt: number | null;
  lastIndexNowStatus: number | null;
  lastSubmittedCount: number;
  lastWebSubAt: number | null;
  lastWebSubStatus: number | null;
  rateLimitedUntil: number | null;
  recentRuns: IndexRunRecord[];
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

function defaultInsightsHost(): string {
  try {
    return new URL(siteUrl()).host;
  } catch {
    return "insights.navigatorslab.com";
  }
}

function emptyLedgerCopy(): IndexNowLedger {
  return {
    ...EMPTY_LEDGER,
    pushed: {},
    recentRuns: [],
  };
}

/**
 * Keep only valid, canonical https URLs belonging to `allowedHost`, strip
 * hashes, deduplicate, and exclude operator/API/search/unsafe routes.
 */
export function filterCanonicalUrls(urls: readonly string[], allowedHost: string): string[] {
  const targetHost = allowedHost.trim().toLowerCase();
  const seen = new Set<string>();
  const out: string[] = [];

  for (const raw of urls) {
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      continue;
    }
    if (parsed.protocol !== "https:") continue;
    if (parsed.host.toLowerCase() !== targetHost) continue;

    parsed.hash = "";
    const pathname = parsed.pathname || "/";
    const lowerPath = pathname.toLowerCase();
    if (BLOCKED_PATH_PREFIXES.some((prefix) => lowerPath === prefix || lowerPath.startsWith(prefix))) {
      continue;
    }
    if (!isSafePublicRecord(pathname, parsed.toString())) continue;

    const canonical = parsed.toString();
    if (seen.has(canonical)) continue;
    seen.add(canonical);
    out.push(canonical);
  }
  return out;
}

function isHubUrl(canonicalUrl: string): boolean {
  try {
    const u = new URL(canonicalUrl);
    return HUB_PATHS.has(u.pathname) && !u.search;
  } catch {
    return false;
  }
}

function pruneLedger(pushed: Record<string, number>): Record<string, number> {
  const entries = Object.entries(pushed);
  if (entries.length <= MAX_LEDGER_URLS) return pushed;
  entries.sort((a, b) => b[1] - a[1]);
  return Object.fromEntries(entries.slice(0, MAX_LEDGER_URLS));
}

export async function readIndexLedger(): Promise<IndexNowLedgerSummary> {
  const host = defaultInsightsHost();
  const ledger = (await readDoc<IndexNowLedger>(LEDGER_DOC, { fresh: true })) ?? emptyLedgerCopy();
  return {
    key: INDEXNOW_KEY,
    keyLocation: `https://${host}/${INDEXNOW_KEY}.txt`,
    trackedUrls: Object.keys(ledger.pushed ?? {}).length,
    totalSubmitted: ledger.totalSubmitted ?? 0,
    lastIndexNowAt: ledger.lastIndexNowAt ?? null,
    lastIndexNowStatus: ledger.lastIndexNowStatus ?? null,
    lastSubmittedCount: ledger.lastSubmittedCount ?? 0,
    lastWebSubAt: ledger.lastWebSubAt ?? null,
    lastWebSubStatus: ledger.lastWebSubStatus ?? null,
    rateLimitedUntil: ledger.rateLimitedUntil ?? null,
    recentRuns: Array.isArray(ledger.recentRuns) ? ledger.recentRuns.slice(0, 10) : [],
  };
}

export interface PushIndexNowResult {
  ok: boolean;
  host: string;
  submitted: number;
  skipped: number;
  status: number | null;
  error?: string;
}

/**
 * Push canonical URLs to IndexNow, deduplicating against `indexnow-ledger.json`
 * unless `force` is true (hub URLs automatically refresh after 4h).
 */
export async function pushIndexNow(
  urls: readonly string[],
  opts: {
    host?: string;
    force?: boolean;
    forceHubs?: boolean;
    timeoutMs?: number;
    note?: string;
    now?: number;
    fetchImpl?: FetchLike;
  } = {},
): Promise<PushIndexNowResult> {
  const host = (opts.host?.trim() || defaultInsightsHost()).toLowerCase();
  const now = opts.now ?? Date.now();
  const filtered = filterCanonicalUrls(urls, host);
  if (filtered.length === 0) {
    return { ok: true, host, submitted: 0, skipped: 0, status: null };
  }

  const ledger = (await readDoc<IndexNowLedger>(LEDGER_DOC, { fresh: true })) ?? emptyLedgerCopy();
  if (!opts.force && ledger.rateLimitedUntil && now < ledger.rateLimitedUntil) {
    return {
      ok: false,
      host,
      submitted: 0,
      skipped: filtered.length,
      status: 429,
      error: "Cooldown active after HTTP 429",
    };
  }
  const pushedMap = ledger.pushed ?? {};

  const toPush: string[] = [];
  for (const url of filtered) {
    if (opts.force) {
      toPush.push(url);
      continue;
    }
    const prev = pushedMap[url];
    if (prev === undefined) {
      toPush.push(url);
      continue;
    }
    if (isHubUrl(url) && (opts.forceHubs || now - prev >= HUB_REFRESH_MS)) {
      toPush.push(url);
    }
  }

  const batch = toPush.slice(0, MAX_BATCH_URLS);
  const skipped = filtered.length - batch.length;
  if (batch.length === 0) {
    return { ok: true, host, submitted: 0, skipped, status: null };
  }

  const fetchFn: FetchLike = opts.fetchImpl ?? ((input, init) => fetch(input, init));
  const payload = {
    host,
    key: INDEXNOW_KEY,
    keyLocation: `https://${host}/${INDEXNOW_KEY}.txt`,
    urlList: batch,
  };

  let status: number | null = null;
  let error: string | undefined;
  let accepted = false;

  try {
    const res = await fetchFn(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 6000),
    });
    status = res.status;
    accepted = res.status === 200 || res.status === 202;
    if (!accepted) {
      error = `HTTP ${res.status}`;
    }
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
  }

  try {
    await updateDoc<IndexNowLedger>(LEDGER_DOC, emptyLedgerCopy(), (doc) => {
      const nextPushed = { ...(doc.pushed ?? {}) };
      if (accepted) {
        for (const u of batch) nextPushed[u] = now;
      }
      const nextRuns: IndexRunRecord[] = [
        {
          at: now,
          host,
          submitted: accepted ? batch.length : 0,
          indexNowStatus: status,
          webSubStatus: doc.lastWebSubStatus ?? null,
          note: opts.note ?? "indexnow",
        },
        ...(Array.isArray(doc.recentRuns) ? doc.recentRuns : []),
      ].slice(0, 10);

      return {
        ...doc,
        pushed: pruneLedger(nextPushed),
        lastIndexNowAt: now,
        lastIndexNowStatus: status,
        lastSubmittedCount: accepted ? batch.length : 0,
        totalSubmitted: (doc.totalSubmitted ?? 0) + (accepted ? batch.length : 0),
        rateLimitedUntil:
          status === 429
            ? now + RATE_LIMIT_BACKOFF_MS
            : accepted
              ? null
              : (doc.rateLimitedUntil ?? null),
        recentRuns: nextRuns,
      };
    });
  } catch {
    // Ledger persistence failure must never break callers.
  }

  return {
    ok: accepted,
    host,
    submitted: accepted ? batch.length : 0,
    skipped,
    status,
    error,
  };
}

export interface WebSubPingResult {
  ok: boolean;
  feedUrl: string;
  status: number | null;
  error?: string;
}

/**
 * Notify Google's WebSub / PubSubHubbub hub so Googlebot re-fetches `/feed.xml`
 * immediately when new stories or launches are published.
 */
export async function pingWebSubHub(
  feedUrl = absUrl("/feed.xml"),
  opts: { timeoutMs?: number; now?: number; fetchImpl?: FetchLike } = {},
): Promise<WebSubPingResult> {
  const now = opts.now ?? Date.now();
  const fetchFn: FetchLike = opts.fetchImpl ?? ((input, init) => fetch(input, init));
  const body = `hub.mode=publish&hub.url=${encodeURIComponent(feedUrl)}`;

  let status: number | null = null;
  let ok = false;
  let error: string | undefined;

  try {
    const res = await fetchFn(WEBSUB_HUB_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(opts.timeoutMs ?? 4500),
    });
    status = res.status;
    ok = res.status === 204 || res.status === 200 || res.status === 202;
    if (!ok) error = `HTTP ${res.status}`;
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
  }

  try {
    await updateDoc<IndexNowLedger>(LEDGER_DOC, emptyLedgerCopy(), (doc) => ({
      ...doc,
      lastWebSubAt: now,
      lastWebSubStatus: status,
    }));
  } catch {
    // Non-fatal
  }

  return { ok, feedUrl, status, error };
}

export interface FreshNotifyResult {
  submitted: number;
  skipped: number;
  indexNowStatus: number | null;
  webSubStatus: number | null;
  ok: boolean;
}

/**
 * Gather the newest safe stories, community launches, and hub pages on
 * `insights.navigatorslab.com`, push new URLs to IndexNow, and ping Google's
 * WebSub hub in parallel.
 */
export async function notifyFreshInsightsContent(opts: {
  extraUrls?: string[];
  force?: boolean;
  forceHubs?: boolean;
  note?: string;
  timeoutMs?: number;
} = {}): Promise<FreshNotifyResult> {
  const [stories, launches, ideas] = await Promise.all([
    readArchiveStories().catch(() => []),
    listPublicLaunches(undefined, "new").catch(() => []),
    readIdeas().catch(() => []),
  ]);

  const hubUrls = [
    absUrl("/"),
    absUrl("/categories"),
    absUrl("/trends"),
    absUrl("/analytics"),
    absUrl("/creators"),
    absUrl("/report"),
    absUrl("/weekly"),
    absUrl("/ideas"),
    absUrl("/launch"),
    absUrl("/sources"),
  ];

  const categoryUrls = NEWS_CATEGORIES.filter(
    (c) => c.id !== "Top News" && c.id !== "Other",
  ).map((c) => absUrl(`/category/${categorySlug(c.id)}`));

  const topicUrls = TOPICS.map((topic) =>
    absUrl(`/topics/${topic.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}`),
  );

  const sourceUrls = Object.keys(SOURCES).map((id) => absUrl(`/sources/${id}`));

  const storyUrls = [...stories]
    .filter((s) => isSafePublicRecord(s.title, s.summary, s.url))
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .slice(0, 60)
    .map((s) => absUrl(storyPath(s)));

  const ideaUrls = [...ideas]
    .filter((idea) => isSafePublicRecord(idea.title, idea.problem, idea.description))
    .sort((a, b) => b.generatedAt - a.generatedAt)
    .slice(0, 35)
    .map((idea) => absUrl(ideaPath(idea)));

  const launchUrls = launches
    .slice(0, 15)
    .map((l) => absUrl(`/launch/${l.id}`));

  const allUrls = [
    ...(opts.extraUrls ?? []),
    ...hubUrls,
    ...categoryUrls,
    ...topicUrls,
    ...sourceUrls,
    ...ideaUrls,
    ...launchUrls,
    ...storyUrls,
  ];
  const timeout = opts.timeoutMs ?? 5500;

  const [idx, websub] = await Promise.all([
    pushIndexNow(allUrls, {
      force: opts.force,
      forceHubs: opts.forceHubs,
      timeoutMs: timeout,
      note: opts.note ?? "fresh-content",
    }),
    pingWebSubHub(absUrl("/feed.xml"), { timeoutMs: Math.min(timeout, 4500) }),
  ]);

  return {
    submitted: idx.submitted,
    skipped: idx.skipped,
    indexNowStatus: idx.status,
    webSubStatus: websub.status,
    ok: idx.ok || websub.ok,
  };
}

/** Fallback canonical list for navigatorslab.com if sitemap fetch is unavailable. */
const FALLBACK_ROOT_URLS = [
  "https://navigatorslab.com/",
  "https://navigatorslab.com/tools/",
  "https://navigatorslab.com/apps/",
];

/**
 * Fetch `https://navigatorslab.com/sitemap.xml` (falling back to core URLs)
 * and push all root-domain pages to IndexNow under `host: "navigatorslab.com"`.
 */
export async function pushNavigatorsRootUrls(opts: {
  timeoutMs?: number;
  fetchImpl?: FetchLike;
} = {}): Promise<PushIndexNowResult> {
  const fetchFn: FetchLike = opts.fetchImpl ?? ((input, init) => fetch(input, init));
  const collected = new Set<string>(FALLBACK_ROOT_URLS);

  for (const sitemapUrl of [
    "https://navigatorslab.com/sitemap.xml",
    "https://navigatorslab.com/tools/sitemap.xml",
  ]) {
    try {
      const res = await fetchFn(sitemapUrl, {
        headers: { Accept: "application/xml,text/xml" },
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) continue;
      const xml = await res.text();
      const matches = xml.matchAll(/<loc>\s*(https:\/\/navigatorslab\.com[^<]*)\s*<\/loc>/gi);
      for (const m of matches) {
        if (m[1]) collected.add(m[1].trim());
      }
    } catch {
      // Keep fallback URLs
    }
  }

  return pushIndexNow([...collected], {
    host: "navigatorslab.com",
    force: true,
    timeoutMs: opts.timeoutMs ?? 6000,
    note: "root-domain-sync",
    fetchImpl: fetchFn,
  });
}
