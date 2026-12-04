import type { ReportEvent } from "./types";
import {
  ingestCapture,
  readPerspective,
  perspectiveIsFresh,
  type CapturedComment,
  type WitnessVideo,
} from "./perspectives";
import { assignStance, filterComments } from "./perspectiveCapture";
import { guessLanguage } from "./perspectives";

/**
 * Reddit reaction-thread mining (plan note 02 P5; plan note 05 item 11).
 *
 * Keyless Reddit JSON endpoints, same access pattern as ingest.ts (top.json)
 * but for story threads: search the story's tokens across reaction subreddits,
 * then pull the top comments of the best thread. Everything flows through the
 * SAME perspectives store, stance assignment, moderation, and honesty labels
 * as YouTube capture — the story page renders one combined room.
 *
 * Rights: public content, snippets capped, link back to the thread, no PII
 * beyond public handles, subreddit blocked → skip silently.
 */

const SUBREDDITS = ["technology", "worldnews", "india", "indiatech", "pakistan", "programming", "computers", "science"];
const UA = "Mozilla/5.0 (compatible; NavigatorsInsights/1.0; +https://localhost) research-sampler";

function isWorkersRuntime(): boolean {
  return (
    Symbol.for("__cloudflare-context__") in globalThis ||
    typeof (globalThis as { WebSocketPair?: unknown }).WebSocketPair !== "undefined"
  );
}

function canFetchDirectRedditJson(): boolean {
  if (!isWorkersRuntime()) return true;
  return Boolean(process.env.REDDIT_CLIENT_ID?.trim() && process.env.REDDIT_CLIENT_SECRET?.trim());
}

interface RedditListingChild {
  data?: {
    id?: string;
    title?: string;
    permalink?: string;
    subreddit?: string;
    created_utc?: number;
    score?: number;
    num_comments?: number;
    selftext?: string;
    url?: string;
  };
}

interface RedditCommentChild {
  data?: {
    id?: string;
    author?: string;
    body?: string;
    body_html?: string;
    score?: number;
    created_utc?: number;
    permalink?: string;
  };
}

export function tokensOf(story: Pick<ReportEvent, "title"> & { enrichment?: { entities?: string[] } }): string[] {
  // Entities keep ≥3-char tokens (RTX, GNN); title tokens stay ≥4 to skip noise.
  const title = story.title.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 3);
  const entities = (story.enrichment?.entities ?? []).map((e) => e.toLowerCase()).filter((e) => e.length >= 3);
  return [...new Set([...entities, ...title])].slice(0, 6);
}

async function fetchJson(url: string, timeoutMs = 12_000): Promise<unknown | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const text = await res.text();
    const trimmed = text.trimStart();
    // Reddit search returns an object; thread endpoints return an array.
    if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return null;
    return JSON.parse(trimmed);
  } catch {
    return null; // subreddit blocked/failed — skip silently, same as ingest
  }
}

/**
 * Direct-JSON access is degraded: datacenter IPs get 403 from reddit.com.
 * When OpenCLI (browser-backed adapters) is enabled it is the primary path;
 * direct JSON stays as the dev-machine fallback. Both feed the same store.
 */
async function searchOpenCli(query: string, sub: string): Promise<{ permalink: string; subreddit: string; title: string; created: number; numComments: number }[]> {
  const { openCliEnabled, runOpenCli, asRows } = await import("./opencli");
  if (!openCliEnabled()) return [];
  const payload = await runOpenCli(["reddit", "search", query, "--subreddit", sub, "--limit", "8"]);
  return asRows(payload)
    .map((row) => ({
      row,
      permalink: String(row.permalink ?? row.url ?? ""),
      title: String(row.title ?? ""),
      subreddit: String(row.subreddit ?? sub),
      numComments: Number(row.num_comments ?? row.comments ?? 0),
      created: Number(row.created_utc ?? 0) * 1000,
    }))
    .filter((r) => r.permalink.length > 0 && r.title.length > 0)
    .map(({ permalink, subreddit, title, created, numComments }) => ({
      permalink: permalink.startsWith("http") ? permalink : `https://www.reddit.com${permalink}`,
      subreddit,
      title,
      created,
      numComments,
    }));
}

/** Search Reddit for a thread matching the story. Returns the best thread. */
export async function findReactionThread(
  story: Pick<ReportEvent, "id" | "title"> & { enrichment?: { entities?: string[] } },
): Promise<{ permalink: string; subreddit: string; title: string; created: number; numComments: number } | null> {
  const tokens = tokensOf(story);
  if (tokens.length === 0) return null;
  const query = tokens.slice(0, 4).join(" ");

  for (const sub of SUBREDDITS.slice(0, 4)) {
    // Primary: OpenCLI browser adapter (residential session, no 403).
    let rows: { permalink: string; subreddit: string; title: string; created: number; numComments: number }[] = [];
    try {
      rows = await searchOpenCli(query, sub);
    } catch {
      rows = [];
    }
    // Fallback: direct JSON (works from residential IPs; skipped on Cloudflare
    // Workers without OAuth credentials to eliminate guaranteed HTTP 403 loops).
    if (rows.length === 0 && canFetchDirectRedditJson()) {
      const url = `https://www.reddit.com/r/${sub}/search.json?q=${encodeURIComponent(query)}&restrict_sr=1&sort=relevance&limit=5&t=month`;
      const payload = (await fetchJson(url)) as { data?: { children?: RedditListingChild[] } } | null;
      rows = (payload?.data?.children ?? [])
        .filter((c) => c.data?.permalink && c.data?.title)
        .map((c) => ({
          permalink: `https://www.reddit.com${c.data!.permalink}`,
          subreddit: c.data!.subreddit ?? sub,
          title: c.data!.title!,
          created: (c.data!.created_utc ?? 0) * 1000,
          numComments: c.data!.num_comments ?? 0,
        }));
    }
    for (const r of rows) {
      const titleLower = r.title.toLowerCase();
      const hits = tokens.filter((t) => titleLower.includes(t)).length;
      if (hits >= 1 && r.numComments >= 10) {
        return { permalink: r.permalink, subreddit: r.subreddit, title: r.title, created: r.created, numComments: r.numComments };
      }
    }
  }
  return null;
}

/** Pull top comments from a thread (OpenCLI browser adapter primary, JSON fallback). */
export async function fetchThreadComments(
  permalink: string,
  cap = 30,
): Promise<{ comments: CapturedComment[]; fetched: number }> {
  // Primary: OpenCLI `reddit read <post-id>` (browser session; works where
  // datacenter IPs get 403). post-id = the base36 id from the permalink.
  const postId = permalink.match(/comments\/([a-z0-9]+)/i)?.[1];
  if (postId) {
    try {
      const { openCliEnabled, runOpenCli, asRows } = await import("./opencli");
      if (openCliEnabled()) {
        const payload = await runOpenCli(["reddit", "read", postId, "--limit", String(Math.min(cap, 50))]);
        const rows = asRows(payload);
        const comments: CapturedComment[] = [];
        for (const row of rows) {
          // Adapter row types: the first row is the "POST", replies are "L0".."Ln".
          const type = String(row.type ?? "");
          if (type.toUpperCase() === "POST" || type === "") continue;
          if (type !== "comment" && !/^L\d+$/i.test(type)) continue;
          const body = typeof row.text === "string" ? row.text : "";
          if (!body || body === "[deleted]" || body === "[removed]") continue;
          comments.push({
            id: `rd-${String(row.id ?? comments.length)}`,
            videoId: "reddit-thread",
            author: String(row.author ?? "unknown"),
            text: body,
            language: guessLanguage(body),
            likes: Number(row.score ?? 0) || undefined,
            publishedAt: Number(row.created_utc ?? 0) * 1000 || Date.now(),
            url: permalink,
            status: "approved", // re-moderated at ingest
            stanceOf: assignStance(body),
          });
        }
        if (comments.length > 0) return { comments, fetched: comments.length };
      }
    } catch {
      // fall through to JSON path
    }
  }

  // Fallback: direct JSON (residential IPs only; skipped on Workers without OAuth).
  if (!canFetchDirectRedditJson()) return { comments: [], fetched: 0 };
  const url = `${permalink.replace(/\/$/, "")}.json?limit=${Math.min(cap, 100)}&sort=top&depth=1`;
  const payload = (await fetchJson(url)) as unknown;
  if (!Array.isArray(payload) || payload.length < 2) return { comments: [], fetched: 0 };
  const listingRoot = payload[1] as { data?: { children?: RedditCommentChild[] } } | undefined;
  const listing = listingRoot?.data?.children ?? [];
  const comments: CapturedComment[] = [];
  for (const child of listing) {
    const d = child.data;
    const body = typeof d?.body === "string" ? d.body : "";
    if (!body || body === "[deleted]" || body === "[removed]") continue;
    comments.push({
      id: `rd-${d?.id ?? comments.length}`,
      videoId: "reddit-thread", // perspectives schema reuses the field as source key
      author: d?.author ?? "unknown",
      text: body,
      language: guessLanguage(body),
      likes: d?.score,
      publishedAt: (d?.created_utc ?? 0) * 1000,
      url: permalink,
      status: "approved", // re-moderated at ingest
      stanceOf: assignStance(body),
    });
  }
  return { comments, fetched: comments.length };
}

/**
 * Mine Reddit reactions for one story and merge into its perspective record.
 * Reddit evidence is stored as a pseudo-witness ("the thread") plus comments;
 * synthesis can then re-run over the combined sample.
 */
export async function mineRedditForStory(
  story: Pick<ReportEvent, "id" | "title"> & { enrichment?: { entities?: string[] } },
): Promise<{ ok: boolean; added: number; thread?: string; reason?: string }> {
  const thread = await findReactionThread(story);
  if (!thread) return { ok: false, added: 0, reason: "no reaction thread found" };

  const { comments, fetched } = await fetchThreadComments(thread.permalink, 30);
  const kept = filterComments(
    comments.map((c) => ({ id: c.id, author: c.author, text: c.text, likes: c.likes, publishedAt: c.publishedAt, url: c.url, videoId: c.videoId })),
    30,
  );
  if (kept.length === 0) return { ok: false, added: 0, thread: thread.permalink, reason: "all comments filtered" };

  const existing = await readPerspective(story.id);
  const witness: WitnessVideo = {
    videoId: "reddit-thread",
    title: thread.title,
    channel: `r/${thread.subreddit}`.replace(/^r\/r\//, "r/"),
    url: thread.permalink,
    publishedAt: thread.created,
    language: "en",
    matchReason: `reaction thread with ${thread.numComments} comments`,
    studyState: "excerpted",
    commentsFetched: fetched,
    commentsKept: kept.length,
  };

  // Merge: keep YouTube comments (different videoId namespace) and add Reddit's.
  const mergedComments = [
    ...(existing?.comments ?? []).filter((c) => c.videoId !== "reddit-thread"),
    ...kept.map((c) => ({ ...c, videoId: "reddit-thread" })),
  ];
  const mergedVideos = [
    ...(existing?.videos ?? []).filter((v) => v.videoId !== "reddit-thread"),
    witness,
  ];

  const record = await ingestCapture({
    storyId: story.id,
    captureMethod: existing?.captureMethod === "youtube-api" ? "youtube-api" : "reddit-json",
    videos: mergedVideos,
    comments: mergedComments,
    windowStart: existing?.windowStart ?? Date.now() - 14 * 24 * 60 * 60 * 1000,
    windowEnd: Date.now(),
  });

  return { ok: true, added: kept.length, thread: thread.permalink };
}

/** Batch: mine Reddit for the top-N impact stories lacking a Reddit witness. */
export async function mineRedditBatch(limit = 3, stories?: ReportEvent[]): Promise<{ mined: number; notes: string[] }> {
  let pool = stories;
  if (!pool) {
    const { readArchiveStories } = await import("./storyArchive");
    pool = await readArchiveStories();
  }
  const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
  const eligible = pool
    .filter((s) => s.publishedAt >= cutoff)
    .sort((a, b) => (b.enrichment?.impactScore ?? 0) - (a.enrichment?.impactScore ?? 0))
    .slice(0, limit);

  let mined = 0;
  const notes: string[] = [];
  for (const story of eligible) {
    const result = await mineRedditForStory(story);
    if (result.ok) {
      mined += 1;
      notes.push(`${story.id}: +${result.added} reddit comments`);
    } else {
      notes.push(`${story.id}: ${result.reason ?? "skipped"}`);
    }
  }
  return { mined, notes };
}
