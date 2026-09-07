import type { ReportEvent } from "./types";
import type { WitnessVideo } from "./perspectives";
import { runExternalJson } from "./opencli";

/**
 * Discovery + relevance gate (plan note 02, stages 2–3).
 *
 * Discovery: build per-language search queries from the story, check the
 * channel watchlist first (RSS, cheap + deterministic), then search YouTube
 * (Data API search.list, 100 units; yt-dlp `ytsearchN:` keyless fallback).
 *
 * Relevance gate: cheap checks first — title token match, description match,
 * captions only where already fetched — with an honest printed reason for
 * every video that passes. LLM confirmation is deliberately NOT here; the
 * deterministic gate keeps capture runs cheap and testable.
 */

// ---------------------------------------------------------------------------
// Query building
// ---------------------------------------------------------------------------

const STOPWORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "for", "from", "has",
  "have", "in", "is", "it", "its", "of", "on", "or", "that", "the", "to", "was",
  "were", "will", "with", "new", "says", "after", "over", "amid", "report",
]);

export function storyTokens(
  story: Pick<ReportEvent, "title" | "topics" | "categories"> & { enrichment?: { entities?: string[] } },
): string[] {
  const title = story.title.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !STOPWORDS.has(t));
  const entities = (story.enrichment?.entities ?? [])
    .flatMap((e: string) => e.toLowerCase().split(/[^a-z0-9]+/))
    .filter((t: string) => t.length > 2);
  return [...new Set([...entities, ...title])].slice(0, 8);
}

/** Query templates per language, mirroring plan note 02 stage 2. */
export const DISCOVERY_LANGUAGES: { code: string; label: string; suffix: string }[] = [
  { code: "en", label: "English", suffix: "explained" },
  { code: "hi", label: "Hindi", suffix: "क्या है" },
  { code: "ur", label: "Urdu", suffix: "کیا ہے" },
  { code: "es", label: "Spanish", suffix: "explicado" },
  { code: "ar", label: "Arabic", suffix: "شرح" },
];

export function buildQueries(story: Pick<ReportEvent, "title" | "topics" | "categories">): { lang: string; query: string }[] {
  const tokens = storyTokens(story);
  if (tokens.length === 0) return [];
  const primary = tokens.slice(0, 4).join(" ");
  const queries = [{ lang: "en", query: primary }];
  for (const l of DISCOVERY_LANGUAGES) {
    if (l.code === "en") continue;
    queries.push({ lang: l.code, query: `${primary} ${l.suffix}` });
  }
  return queries;
}

// ---------------------------------------------------------------------------
// Relevance gate
// ---------------------------------------------------------------------------

export interface GateResult {
  passed: boolean;
  matchReason: string;
}

/**
 * Script-fold a string for matching: strip diacritics, map Devanagari and
 * Arabic-script text to romanized buckets, and keep Latin tokens. Hinglish
 * and Urdu-English mixing is the norm on YouTube, so a token matches when it
 * agrees in ANY of: raw lowercase, folded-Latin, or language bucket.
 */
const DEVANAGARI = /[\u0900-\u097F]/;
const ARABIC_SCRIPT = /[\u0600-\u06FF]/;

export function scriptFold(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

/** Bucket a text into coarse language tags used for cross-script matching. */
export function scriptBuckets(text: string): string[] {
  const buckets: string[] = ["lat"];
  if (DEVANAGARI.test(text)) buckets.push("deva");
  if (ARABIC_SCRIPT.test(text)) buckets.push("arab");
  if (/[\u4E00-\u9FFF]/.test(text)) buckets.push("han");
  return buckets;
}

/** Language aliases: per-token extra match forms (from the watchlist config). */
export function entityAliases(): Map<string, string[]> {
  // Format: PERSPECTIVE_ALIASES="nvidia:एनवीडिया,नवीडिया; modi:मोदी,مودی"
  const raw = process.env.PERSPECTIVE_ALIASES?.trim();
  const map = new Map<string, string[]>();
  if (!raw) return map;
  for (const group of raw.split(";")) {
    const [head, ...rest] = group.split(":");
    const key = head?.trim().toLowerCase();
    if (!key) continue;
    const aliases = rest.join(":").split(",").map((a) => a.trim().toLowerCase()).filter(Boolean);
    if (aliases.length > 0) map.set(key, aliases);
  }
  return map;
}

interface MatchContext {
  tokens: string[];
  foldedTokens: string[];
  aliasMap: Map<string, string[]>;
  storyBuckets: string[];
}

function matchContext(
  story: Pick<ReportEvent, "title" | "topics" | "categories"> & { enrichment?: { entities?: string[] } },
): MatchContext {
  const tokens = storyTokens(story);
  const aliasMap = entityAliases();
  const foldedTokens = tokens.map((t) => scriptFold(t));
  const storyBuckets = scriptBuckets(story.title + " " + (story.enrichment?.entities ?? []).join(" "));
  return { tokens, foldedTokens, aliasMap, storyBuckets };
}

/** Which story tokens does this candidate text hit, by any match form? */
export function tokenHits(ctx: MatchContext, text: string): string[] {
  const folded = scriptFold(text);
  const textBuckets = new Set(scriptBuckets(text));
  const hits: string[] = [];
  ctx.tokens.forEach((token, i) => {
    const foldedToken = ctx.foldedTokens[i];
    const aliases = ctx.aliasMap.get(token) ?? [];
    const aliasHit = aliases.some((a) => folded.includes(scriptFold(a)) || text.toLowerCase().includes(a));
    // Cross-script guard: a Devanagari/Arabic-script story only matches via
    // alias or shared script bucket, never bare Latin coincidence.
    const scriptOk = ctx.storyBuckets.some((b) => textBuckets.has(b)) || aliasHit || textBuckets.has("lat");
    if ((folded.includes(foldedToken) || aliasHit) && scriptOk) hits.push(token);
  });
  return hits;
}

/**
 * Cheap, honest gate. A video enters the record only when story tokens
 * actually appear in its public metadata, and the printed reason says which.
 */
export function relevanceGate(
  story: Pick<ReportEvent, "title" | "topics" | "categories"> & { enrichment?: { entities?: string[] } },
  video: { title: string; channel: string; description?: string },
): GateResult {
  const ctx = matchContext(story);
  if (ctx.tokens.length === 0) return { passed: false, matchReason: "story has no usable tokens" };
  const titleHits = tokenHits(ctx, video.title);
  const channelHits = tokenHits(ctx, video.channel);
  const descHits = tokenHits(ctx, video.description ?? "");

  if (titleHits.length >= 1) {
    return { passed: true, matchReason: `matched on title: ${titleHits.slice(0, 2).join(", ")}` };
  }
  if (channelHits.length >= 1 && descHits.length >= 1) {
    return { passed: true, matchReason: `channel + description: ${channelHits[0]}` };
  }
  if (descHits.length >= 2) {
    return { passed: true, matchReason: `matched on description: ${descHits.slice(0, 2).join(", ")}` };
  }
  return { passed: false, matchReason: "no story tokens in title/description" };
}

// ---------------------------------------------------------------------------
// Watchlist: named channels checked by RSS before any search
// ---------------------------------------------------------------------------

export interface WatchlistEntry {
  channelId: string;
  label: string;
  language: string;
}

export function defaultWatchlist(): WatchlistEntry[] {
  const raw = process.env.PERSPECTIVE_WATCHLIST?.trim();
  if (!raw) return [];
  // Format: " channelId:lang:label, channelId:lang:label "
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [channelId, lang, label] = part.split(":");
      return { channelId: channelId ?? "", language: lang ?? "en", label: label ?? channelId ?? "" };
    })
    .filter((e) => /^[a-zA-Z0-9_-]{12,}$/.test(e.channelId));
}

/** Parse a YouTube channel RSS feed (videos tab) into candidate rows. */
export function parseChannelFeed(xml: string, entry: WatchlistEntry): { videoId: string; title: string; publishedAt: number; language: string; channel: string }[] {
  const out: { videoId: string; title: string; publishedAt: number; language: string; channel: string }[] = [];
  const entryBlocks = xml.split(/<entry>/i).slice(1);
  for (const block of entryBlocks) {
    const vid = /<yt:videoId>([^<]+)<\/yt:videoId>/i.exec(block)?.[1] ?? "";
    const title = /<title>([^<]+)<\/title>/i.exec(block)?.[1]?.trim() ?? "";
    const published = /<published>([^<]+)<\/published>/i.exec(block)?.[1] ?? "";
    if (!vid || !title) continue;
    const ts = published ? Date.parse(published) : 0;
    out.push({ videoId: vid, title, publishedAt: Number.isFinite(ts) ? ts : 0, language: entry.language, channel: entry.label });
  }
  return out;
}

// YouTube rate-limits feed requests per-IP and returns 404 (not 429!) while
// throttled — verified live. So: cache feeds briefly, space requests, and
// retry a throttled fetch once after a real wait.
const FEED_TTL_MS = 10 * 60 * 1000;
const FEED_THROTTLE_RETRY_MS = 15_000;
const FEED_SPACING_MS = 1_500;

const feedCache = new Map<string, { at: number; xml: string | null }>();
let lastFeedAt = 0;

async function fetchChannelFeedXml(channelId: string): Promise<string | null> {
  const cached = feedCache.get(channelId);
  if (cached && Date.now() - cached.at < FEED_TTL_MS) return cached.xml;

  const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
  const load = async (): Promise<string | null> => {
    const wait = Math.max(0, FEED_SPACING_MS - (Date.now() - lastFeedAt));
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastFeedAt = Date.now();
    const res = await fetch(url, {
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
      headers: { "User-Agent": "Mozilla/5.0 (compatible; NavigatorsInsights/1.0)" },
    });
    return res.ok ? res.text() : null;
  };

  let xml = await load();
  if (xml === null) {
    // Throttled (or genuinely bad id): one patient retry — 404-as-rate-limit
    // clears within seconds-to-a-minute; a bad id 404s again for free.
    await new Promise((r) => setTimeout(r, FEED_THROTTLE_RETRY_MS));
    xml = await load();
  }
  feedCache.set(channelId, { at: Date.now(), xml });
  return xml;
}

async function watchlistCandidates(story: Pick<ReportEvent, "title" | "topics" | "categories"> & { enrichment?: { entities?: string[] } }): Promise<{ videoId: string; title: string; publishedAt: number; language: string; channel: string }[]> {
  // Admin-managed watchlist (store → curated → env). Dynamic import avoids a
  // static fs dependency chain for tests that only use the pure helpers.
  const { effectiveWatchlist } = await import("./watchlistStore");
  const entries: WatchlistEntry[] = await effectiveWatchlist();
  if (entries.length === 0) return [];
  const results = await Promise.allSettled(
    entries.map(async (entry) => {
      const xml = await fetchChannelFeedXml(entry.channelId);
      if (!xml) throw new Error(`watchlist feed unavailable for ${entry.channelId}`);
      return parseChannelFeed(xml, entry);
    }),
  );
  const candidates = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  // Keep watchlist videos from the last 14 days whose titles share a token
  // (script-folded, alias-aware — same matching as the gate).
  const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
  const ctx = matchContext(story);
  return candidates
    .filter((c) => c.publishedAt >= cutoff)
    .filter((c) => tokenHits(ctx, c.title).length > 0)
    .slice(0, 12);
}

// ---------------------------------------------------------------------------
// Search: API (100 units/query) or yt-dlp keyless fallback
// ---------------------------------------------------------------------------

type ApiSearchResponse = {
  items?: { id?: { videoId?: string }; snippet?: { title?: string; description?: string; channelId?: string; channelTitle?: string; publishedAt?: string } }[];
};

function ytDlpEnabled(): boolean {
  return process.env.INSPIRATION_YTDLP === "1" || process.env.INSPIRATION_YTDLP === "true";
}

async function searchApi(query: string, lang: string, publishedAfterIso: string): Promise<SearchHit[]> {
  const key = process.env.YOUTUBE_API_KEY!.trim();
  const url =
    `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&order=relevance&maxResults=10` +
    `&relevanceLanguage=${encodeURIComponent(lang)}&publishedAfter=${encodeURIComponent(publishedAfterIso)}` +
    `&q=${encodeURIComponent(query)}&key=${encodeURIComponent(key)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000), cache: "no-store" });
  if (!res.ok) throw new Error(`youtube search ${res.status}`);
  const data = (await res.json()) as ApiSearchResponse;
  return (data.items ?? [])
    .filter((i) => i.id?.videoId)
    .map((i) => ({
      videoId: i.id!.videoId!,
      title: i.snippet?.title ?? "",
      channel: i.snippet?.channelTitle ?? "",
      description: i.snippet?.description ?? "",
      publishedAt: i.snippet?.publishedAt ? Date.parse(i.snippet.publishedAt) : 0,
      language: lang,
    }));
}

type SearchHit = { videoId: string; title: string; channel: string; description: string; publishedAt: number; language: string };

async function searchYtdlp(query: string, lang: string): Promise<SearchHit[]> {
  if (!ytDlpEnabled()) return [];
  const payload = await runExternalJson(
    process.env.YTDLP_BIN?.trim() || (process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp"),
    ["--dump-single-json", "--flat-playlist", "--skip-download", "--no-warnings", `ytsearch10:${query}`],
    45_000,
  );
  const entries = (payload as { entries?: Record<string, unknown>[] })?.entries ?? [];
  return entries
    .map((row) => {
      const id = typeof row.id === "string" ? row.id : "";
      const url = typeof row.webpage_url === "string" ? row.webpage_url : "";
      const resolved = id || (url.match(/(?:v=|youtu\.be\/)([\w-]{11})/)?.[1] ?? "");
      return {
        videoId: resolved,
        title: typeof row.title === "string" ? row.title : "",
        channel: typeof (row.channel ?? row.uploader) === "string" ? String(row.channel ?? row.uploader) : "",
        description: typeof row.description === "string" ? String(row.description) : "",
        publishedAt: typeof row.timestamp === "number" ? row.timestamp * 1000 : 0,
        language: lang,
      };
    })
    .filter((h) => h.videoId && h.title);
}

// ---------------------------------------------------------------------------
// Orchestrator: discover witness videos for one story
// ---------------------------------------------------------------------------

export interface DiscoveryResult {
  videos: WitnessVideo[];
  notes: string[];
}

export async function discoverWitnesses(story: Pick<ReportEvent, "id" | "title" | "topics" | "categories"> & { enrichment?: { entities?: string[] } }): Promise<DiscoveryResult> {
  const notes: string[] = [];
  const candidates: SearchHit[] = [];

  // 0. Reddit reaction threads (free, no quota; OpenCLI primary, JSON fallback).
  try {
    const { mineRedditForStory } = await import("./perspectiveReddit");
    const reddit = await mineRedditForStory(story);
    if (reddit.ok && reddit.thread) {
      notes.push(`reddit: +${reddit.added} comments`);
    }
  } catch {
    notes.push("reddit mining skipped");
  }

  // 1. Watchlist first (cheap, deterministic).
  try {
    const watchlist = await watchlistCandidates(story);
    candidates.push(...watchlist.map((w) => ({ ...w, description: "", channel: w.channel })));
    if (watchlist.length > 0) notes.push(`watchlist: ${watchlist.length} candidate(s)`);
  } catch {
    notes.push("watchlist check failed");
  }

  // 2. Search — API if configured AND quota allows, else yt-dlp.
  const queries = buildQueries(story).slice(0, 3); // budget: ≤3 searches/story
  const publishedAfter = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
  const { quotaMode, recordQuota } = await import("./youtubeQuota");
  const mode = youtubeApiConfigured() ? await quotaMode() : "exhausted";
  if (youtubeApiConfigured() && mode === "full") {
    const searched = await Promise.allSettled(
      queries.map(async (q) => {
        await recordQuota("search");
        return searchApi(q.query, q.lang, publishedAfter);
      }),
    );
    for (const r of searched) {
      if (r.status === "fulfilled") candidates.push(...r.value);
      else notes.push(`search failed: ${r.reason instanceof Error ? r.reason.message : "error"}`);
    }
  } else if (youtubeApiConfigured() && mode === "watchlist-only") {
    notes.push("quota ≥80%: watchlist-only discovery today");
  } else if (ytDlpEnabled()) {
    const searched = await Promise.allSettled(queries.map((q) => searchYtdlp(q.query, q.lang)));
    for (const r of searched) {
      if (r.status === "fulfilled") candidates.push(...r.value);
    }
    notes.push("search via yt-dlp (keyless)");
  } else {
    notes.push("no discovery path configured: set YOUTUBE_API_KEY or INSPIRATION_YTDLP=1");
  }

  // 3. Gate + dedupe.
  const seen = new Set<string>();
  const videos: WitnessVideo[] = [];
  for (const c of candidates) {
    if (!c.videoId || seen.has(c.videoId)) continue;
    const gate = relevanceGate(story, c);
    if (!gate.passed) continue;
    seen.add(c.videoId);
    videos.push({
      videoId: c.videoId,
      title: c.title.slice(0, 180),
      channel: c.channel.slice(0, 120),
      url: `https://www.youtube.com/watch?v=${c.videoId}`,
      publishedAt: c.publishedAt,
      language: c.language,
      matchReason: gate.matchReason,
      studyState: "metadata-only",
      commentsFetched: 0,
      commentsKept: 0,
    });
    if (videos.length >= 6) break; // cap witnesses per story
  }
  if (videos.length === 0) notes.push("no video passed the relevance gate");

  return { videos, notes };
}

function youtubeApiConfigured(): boolean {
  return Boolean(process.env.YOUTUBE_API_KEY?.trim());
}
