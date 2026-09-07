import {
  ingestCapture,
  type CapturedComment,
  type CommentStance,
  type PerspectiveRecord,
  type WitnessVideo,
} from "./perspectives";
import { runExternalJson } from "./opencli";

/**
 * Comment capture (plan note 02, stage 4).
 *
 * Path A — YouTube Data API v3 commentThreads (preferred: 1 quota unit/video,
 * needs YOUTUBE_API_KEY). Path B — yt-dlp --write-comments (keyless fallback,
 * slower, best-effort). Both paths feed the same moderated, capped store.
 *
 * Stance assignment here is a deterministic keyword heuristic so capture-only
 * runs still produce honest, labeled clusters; the LLM synthesis pass (stage 6)
 * can overwrite `stanceOf` later.
 */

export type CapturePath = "youtube-api" | "yt-dlp" | "none";

export interface CaptureResult {
  storyId: string;
  path: CapturePath;
  record: PerspectiveRecord | null;
  notes: string[];
}

// ---------------------------------------------------------------------------
// Stance keyword heuristics (deterministic; LLM pass may refine later)
// ---------------------------------------------------------------------------

const STANCE_KEYWORDS: { stance: CommentStance; words: RegExp }[] = [
  { stance: "supportive", words: /\b(great|amazing|finally|love|best|congrats|well done|impressive|zabardast|shabash|bahut acha|badhiya)\b/i },
  { stance: "skeptical", words: /\b(skeptic|doubt|wait and see|marketing|hype|vaporware|overpromis|show me|believe it when|dekh ke hi maanenge)\b/i },
  { stance: "critical", words: /\b(worst|scam|fail|garbage|trash|disaster|pathetic|useless|broke|stopped working|bakwas|kharab)\b/i },
  { stance: "regional-lens", words: /\b(pakistan|india|urdu|hindi|bharat|hamare|hamari|apne mulk|south asia|asia)\b/i },
  { stance: "correction", words: /\b(actually|correction|you're wrong|that's not right|incorrect|fact check|ghalat)\b/i },
  { stance: "humor", words: /\b(lol|lmao|haha|😂|🤣|joke|memes?)\b/i },
];

export function assignStance(text: string): CommentStance {
  for (const { stance, words } of STANCE_KEYWORDS) {
    if (words.test(text)) return stance;
  }
  return "off-topic";
}

// ---------------------------------------------------------------------------
// Shared filtering (stage 4 gate before persistence)
// ---------------------------------------------------------------------------

const MIN_LEN = 5;
const MAX_LEN = 500;

export function looksLikeBot(text: string): boolean {
  const t = text.trim();
  if (t.length < MIN_LEN) return true;
  if (t.length > MAX_LEN * 4) return true; // pasted walls; keep cap anyway
  if (/(?:https?:\/\/|www\.)\S+/.test(t) && t.split(/\s+/).length < 8) return true; // link spam
  if (/^(.)\1{5,}$/.test(t)) return true; // "aaaaaa"
  if (/\b(subscribe|sub back|check my (channel|page)|follow me|giveaway)\b/i.test(t)) return true;
  if (/\b(free|earn|crypto|airdrop)\b.*\b(now|click|link)\b/i.test(t)) return true;
  const words = t.toLowerCase().match(/[a-z\u0600-\u06FF\u0900-\u097F\u4E00-\u9FFF]+/g) ?? [];
  const uniq = new Set(words);
  if (words.length >= 8 && uniq.size / words.length < 0.35) return true; // copy-paste repetition
  return false;
}

export function filterComments(
  raw: { id: string; author: string; text: string; likes?: number; publishedAt: number; url: string; videoId: string }[],
  perVideoCap = 50,
): typeof raw {
  const kept: typeof raw = [];
  const seenText = new Set<string>();
  const perVideo = new Map<string, number>();
  const sorted = raw.slice().sort((a, b) => (b.likes ?? 0) - (a.likes ?? 0));
  for (const c of sorted) {
    if (looksLikeBot(c.text)) continue;
    const key = c.text.toLowerCase().replace(/\s+/g, " ").trim();
    if (seenText.has(key)) continue;
    seenText.add(key);
    const count = perVideo.get(c.videoId) ?? 0;
    if (count >= perVideoCap) continue;
    perVideo.set(c.videoId, count + 1);
    kept.push(c);
  }
  return kept;
}

// ---------------------------------------------------------------------------
// Path A — YouTube Data API v3
// ---------------------------------------------------------------------------

type ApiCommentsResponse = {
  items?: {
    snippet?: {
      topLevelComment?: {
        id?: string;
        snippet?: {
          authorDisplayName?: string;
          textOriginal?: string;
          textDisplay?: string;
          likeCount?: number;
          publishedAt?: string;
        };
      };
    };
  }[];
};

export function youtubeApiEnabled(): boolean {
  return Boolean(process.env.YOUTUBE_API_KEY?.trim());
}

async function fetchCommentsApi(videoId: string, cap: number): Promise<{ comments: CapturedComment[]; fetched: number }> {
  const key = process.env.YOUTUBE_API_KEY!.trim();
  const url =
    `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId=${encodeURIComponent(videoId)}` +
    `&maxResults=${Math.min(cap, 100)}&order=relevance&textFormat=plainText&key=${encodeURIComponent(key)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000), cache: "no-store" });
  if (!res.ok) throw new Error(`youtube commentThreads ${res.status}`);
  const data = (await res.json()) as ApiCommentsResponse;
  const items = data.items ?? [];
  const comments: CapturedComment[] = [];
  for (const item of items) {
    const s = item.snippet?.topLevelComment?.snippet;
    const text = s?.textOriginal ?? s?.textDisplay ?? "";
    if (!text.trim()) continue;
    comments.push({
      id: item.snippet?.topLevelComment?.id ?? `api-${videoId}-${comments.length}`,
      videoId,
      author: s?.authorDisplayName ?? "unknown",
      text,
      language: "un", // guessed at ingest
      likes: s?.likeCount,
      publishedAt: s?.publishedAt ? Date.parse(s.publishedAt) : 0,
      url: `https://www.youtube.com/watch?v=${videoId}&lc=${item.snippet?.topLevelComment?.id ?? ""}`,
      status: "approved", // re-moderated at ingest
      stanceOf: assignStance(text),
    });
  }
  return { comments, fetched: comments.length };
}

// ---------------------------------------------------------------------------
// Path B — yt-dlp fallback
// ---------------------------------------------------------------------------

type YtdlpComment = { id?: string; author?: string; text?: string; like_count?: number; timestamp?: number };

function ytdlpBin(): string {
  return process.env.YTDLP_BIN?.trim() || (process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp");
}

function ytDlpEnabled(): boolean {
  return process.env.INSPIRATION_YTDLP === "1" || process.env.INSPIRATION_YTDLP === "true";
}

async function fetchCommentsYtdlp(videoId: string, cap: number): Promise<{ comments: CapturedComment[]; fetched: number }> {
  if (!ytDlpEnabled()) return { comments: [], fetched: 0 };
  const payload = await runExternalJson(
    ytdlpBin(),
    [
      "--dump-single-json",
      "--skip-download",
      "--no-warnings",
      "--no-playlist",
      "--write-comments",
      `--extractor-args`, `youtube:max_comments=${cap},${Math.ceil(cap / 4)},${Math.ceil(cap / 5)},${Math.ceil(cap / 5)}`,
      `https://www.youtube.com/watch?v=${videoId}`,
    ],
    60_000,
  );
  const meta = payload as { comments?: YtdlpComment[] };
  const rows = Array.isArray(meta?.comments) ? meta.comments : [];
  const comments: CapturedComment[] = [];
  for (const row of rows) {
    const text = typeof row.text === "string" ? row.text : "";
    if (!text.trim()) continue;
    comments.push({
      id: row.id ?? `ytdlp-${videoId}-${comments.length}`,
      videoId,
      author: row.author ?? "unknown",
      text,
      language: "un",
      likes: row.like_count,
      publishedAt: (row.timestamp ?? 0) * 1000,
      url: `https://www.youtube.com/watch?v=${videoId}`,
      status: "approved", // re-moderated at ingest
      stanceOf: assignStance(text),
    });
  }
  return { comments, fetched: comments.length };
}

// ---------------------------------------------------------------------------
// Orchestrator: capture comments for already-discovered witness videos
// ---------------------------------------------------------------------------

export async function captureForStory(input: {
  storyId: string;
  videos: WitnessVideo[];
  perVideoCap?: number;
}): Promise<CaptureResult> {
  const notes: string[] = [];
  const cap = input.perVideoCap ?? 50;
  const videos = input.videos.slice(0, 8); // engine budget: ≤8 videos/story

  if (videos.length === 0) {
    return { storyId: input.storyId, path: "none", record: null, notes: ["no witness videos passed discovery"] };
  }

  const useApi = youtubeApiEnabled();
  const useYtdlp = ytDlpEnabled();
  if (!useApi && !useYtdlp) {
    return {
      storyId: input.storyId,
      path: "none",
      record: null,
      notes: ["no capture path configured: set YOUTUBE_API_KEY (preferred) or INSPIRATION_YTDLP=1 (fallback)"],
    };
  }

  // Quota gate (plan note 07): the API path is refused once today's budget is
  // exhausted; yt-dlp fallback may still run if enabled.
  let apiAllowed = useApi;
  if (useApi) {
    const { quotaMode } = await import("./youtubeQuota");
    const mode = await quotaMode();
    if (mode === "exhausted") {
      apiAllowed = false;
      notes.push("YouTube API quota exhausted for today; falling back where configured");
    }
  }

  const allComments: CapturedComment[] = [];
  const videoStats = new Map<string, { fetched: number; kept: number }>();
  let path: CapturePath = "none";
  let failures = 0;

  for (const video of videos) {
    let batch: { comments: CapturedComment[]; fetched: number } = { comments: [], fetched: 0 };
    try {
      if (apiAllowed) {
        batch = await fetchCommentsApi(video.videoId, cap);
        const { recordQuota } = await import("./youtubeQuota");
        await recordQuota("commentThreads");
        path = "youtube-api";
      } else {
        batch = await fetchCommentsYtdlp(video.videoId, cap);
        path = "yt-dlp";
      }
    } catch (err) {
      failures += 1;
      notes.push(`${video.videoId}: primary path failed (${err instanceof Error ? err.message : "error"})`);
      // Failover to the other path before giving up on this video.
      try {
        if (apiAllowed && ytDlpEnabled()) {
          batch = await fetchCommentsYtdlp(video.videoId, cap);
          path = "yt-dlp";
        } else if (!apiAllowed && useApi) {
          batch = await fetchCommentsApi(video.videoId, cap);
          const { recordQuota } = await import("./youtubeQuota");
          await recordQuota("commentThreads");
          path = "youtube-api";
        }
      } catch {
        notes.push(`${video.videoId}: fallback path also failed`);
        continue;
      }
    }
    const kept = filterComments(
      batch.comments.map((c) => ({
        id: c.id, author: c.author, text: c.text, likes: c.likes,
        publishedAt: c.publishedAt, url: c.url, videoId: c.videoId,
      })),
      cap,
    );
    videoStats.set(video.videoId, { fetched: batch.fetched, kept: kept.length });
    allComments.push(...kept.map((c) => ({ ...c, language: "un", status: "approved" as const, stanceOf: assignStance(c.text) })));
  }

  if (allComments.length === 0) {
    notes.push(`capture produced 0 kept comments across ${videos.length} video(s)`);
  }

  const now = Date.now();
  const record = await ingestCapture({
    storyId: input.storyId,
    captureMethod: path === "youtube-api" ? "youtube-api" : path === "yt-dlp" ? "yt-dlp" : "manual",
    videos: videos.map((v) => ({ ...v, commentsFetched: videoStats.get(v.videoId)?.fetched ?? 0, commentsKept: videoStats.get(v.videoId)?.kept ?? 0 })),
    comments: allComments,
    windowStart: now - 14 * 24 * 60 * 60 * 1000,
    windowEnd: now,
  });

  if (failures > 0) notes.push(`${failures} video(s) needed failover`);
  return { storyId: input.storyId, path, record, notes };
}
