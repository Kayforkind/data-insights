import type { PersonFinding } from "./types";
import {
  asRows,
  openCliResearchEnabled,
  runExternalJson,
  runOpenCli,
  ytDlpResearchEnabled,
} from "../opencli";

/**
 * Optional provider adapters for the leader dossier.
 *
 * These are deliberately separate from the keyless collectors in research.ts:
 * - official APIs are the deployable path for a server application;
 * - OpenCLI is a local/worker path that reuses an operator's logged-in Chrome;
 * - yt-dlp is a worker-side caption/metadata path, not a promise that a cloud
 *   server can bypass YouTube controls.
 *
 * Every finding is bounded and carries a method so the UI can distinguish an
 * API record, a browser read, a local CLI read, and a public mirror result.
 */

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) data-insights-leader-scout/1.0";
const WINDOW_DAYS = 60;
const WINDOW_MS = WINDOW_DAYS * 86_400_000;
const TIMEOUT_MS = 15_000;

type ProviderMethod = "official-api" | "opencli-browser" | "yt-dlp";

async function json<T>(url: string, init: RequestInit = {}): Promise<T | null> {
  try {
    const response = await fetch(url, {
      ...init,
      headers: {
        "User-Agent": UA,
        Accept: "application/json",
        ...(init.headers ?? {}),
      },
      signal: init.signal ?? AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

function cap(value: string, max = 460): string {
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

function text(row: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (value && typeof value === "object") {
      const nested = value as Record<string, unknown>;
      for (const nestedKey of ["name", "username", "screen_name", "displayName", "login", "text"]) {
        const nestedValue = nested[nestedKey];
        if (typeof nestedValue === "string" && nestedValue.trim()) return nestedValue.trim();
      }
    }
  }
  return "";
}

function metric(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return undefined;
  const match = value.replace(/,/g, "").match(/(-?\d+(?:\.\d+)?)\s*([kmb])?/i);
  if (!match) return undefined;
  const base = Number(match[1]);
  if (!Number.isFinite(base)) return undefined;
  const multiplier = match[2]?.toLowerCase() === "b" ? 1e9 : match[2]?.toLowerCase() === "m" ? 1e6 : match[2]?.toLowerCase() === "k" ? 1e3 : 1;
  return base * multiplier;
}

function numberValue(row: Record<string, unknown>, ...keys: string[]): number | undefined {
  for (const key of keys) {
    const value = row[key];
    const direct = metric(value);
    if (direct != null) return direct;
    if (value && typeof value === "object") {
      const nested = value as Record<string, unknown>;
      const nestedValue = metric(nested[key]) ?? metric(nested.value);
      if (nestedValue != null) return nestedValue;
    }
  }
  return undefined;
}

function epoch(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value < 1e12 ? value * 1000 : value;
  }
  if (typeof value !== "string") return 0;
  const trimmed = value.trim();
  const numeric = Number(trimmed.replace(/,/g, ""));
  if (Number.isFinite(numeric) && numeric > 0) return epoch(numeric);
  if (/^(today|just now)$/i.test(trimmed)) return Date.now();
  if (/^yesterday$/i.test(trimmed)) return Date.now() - 86_400_000;
  const relative = trimmed.match(/^(?:about\s+)?(\d+)\s+(second|minute|hour|day|week|month|year)s?\s+ago$/i);
  if (relative) {
    const amount = Number(relative[1]);
    const sizes: Record<string, number> = {
      second: 1_000,
      minute: 60_000,
      hour: 3_600_000,
      day: 86_400_000,
      week: 7 * 86_400_000,
      month: 30 * 86_400_000,
      year: 365 * 86_400_000,
    };
    return Date.now() - amount * (sizes[relative[2].toLowerCase()] ?? 0);
  }
  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed) ? parsed : 0;
}

function recent(value: number): boolean {
  return value === 0 || (value <= Date.now() && Date.now() - value <= WINDOW_MS);
}

function sourceLabel(source: string, method: ProviderMethod): string {
  const provider = method === "official-api" ? "official API" : method === "opencli-browser" ? "browser" : "yt-dlp";
  return `${source} · ${provider}`;
}

function videoId(raw: string): string | undefined {
  try {
    const url = new URL(raw.startsWith("http") ? raw : `https://www.youtube.com${raw}`);
    if (url.hostname.includes("youtu.be")) return url.pathname.slice(1, 12) || undefined;
    const query = url.searchParams.get("v");
    if (query) return query.slice(0, 11);
    return url.pathname.match(/\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{6,})/)?.[1]?.slice(0, 11);
  } catch {
    return /^[A-Za-z0-9_-]{6,}$/.test(raw) ? raw.slice(0, 11) : undefined;
  }
}

function youtubeUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}

function absoluteYoutubeUrl(raw: string): string {
  if (raw.startsWith("http")) return raw;
  return `https://www.youtube.com${raw.startsWith("/") ? raw : `/${raw}`}`;
}

function youtubeChannelUrl(row: Record<string, unknown>): string {
  const direct = text(row, "channelUrl", "uploaderUrl", "channel_url");
  if (direct.startsWith("http")) return direct;
  const id = text(row, "channelId", "channel_id");
  return id ? `https://www.youtube.com/channel/${id}` : "";
}

function isYoutubeChannelUrl(raw: string): boolean {
  return /(?:youtube\.com|youtu\.be)\/(?:channel\/|@|c\/|user\/)/i.test(raw);
}

function captionText(raw: string): string {
  return cap(
    raw
      .replace(/WEBVTT/gi, " ")
      .replace(/\d{2}:\d{2}:\d{2}[.,]\d{3}\s*-->\s*[^\n]+/g, " ")
      .replace(/<\/?c[^>]*>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\d+\n/g, " "),
    1_100,
  );
}

function payloadText(payload: unknown): string {
  if (typeof payload === "string") return cap(payload, 1_100);
  if (Array.isArray(payload)) {
    return cap(
      payload
        .map((row) => (row && typeof row === "object" ? text(row as Record<string, unknown>, "text", "transcript", "content", "body") : String(row)))
        .filter(Boolean)
        .join(" "),
      1_100,
    );
  }
  if (payload && typeof payload === "object") {
    const row = payload as Record<string, unknown>;
    for (const key of ["transcript", "transcriptText", "text", "content", "body", "data"]) {
      const value = row[key];
      if (typeof value === "string" && value.trim()) return cap(value, 1_100);
    }
    return payloadText(asRows(payload));
  }
  return "";
}

// ---------------------------------------------------------------------------
// YouTube official Data API
// ---------------------------------------------------------------------------

type YoutubeSearchResponse = {
  items?: { id?: { videoId?: string }; snippet?: { title?: string; description?: string; channelId?: string; channelTitle?: string; publishedAt?: string; thumbnails?: { high?: { url?: string } } } }[];
};

type YoutubeVideosResponse = {
  items?: { id?: string; snippet?: { title?: string; description?: string; channelId?: string; channelTitle?: string; publishedAt?: string; thumbnails?: { high?: { url?: string } } }; statistics?: { viewCount?: string }; }[];
};

type YoutubeCommentsResponse = {
  items?: { snippet?: { topLevelComment?: { snippet?: { authorDisplayName?: string; textOriginal?: string; textDisplay?: string; likeCount?: number; publishedAt?: string } } } }[];
};

async function researchYoutubeOfficial(name: string): Promise<PersonFinding[]> {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  if (!key) return [];

  const publishedAfter = new Date(Date.now() - WINDOW_MS).toISOString();
  const queries = [name, `${name} interview`];
  const searchResults = await Promise.all(
    queries.map((query) =>
      json<YoutubeSearchResponse>(
        `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&order=viewCount&maxResults=15&publishedAfter=${encodeURIComponent(publishedAfter)}&q=${encodeURIComponent(query)}&key=${encodeURIComponent(key)}`,
      ),
    ),
  );

  const ids = [...new Set(searchResults.flatMap((result) => (result?.items ?? []).map((item) => item.id?.videoId).filter((id): id is string => !!id)))].slice(0, 18);
  if (ids.length === 0) return [];

  const details = await json<YoutubeVideosResponse>(
    `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${ids.join(",")}&key=${encodeURIComponent(key)}`,
  );
  const videos = (details?.items ?? []).filter((item) => item.id && item.snippet?.title);
  const out: PersonFinding[] = [];
  const channels = new Set<string>();

  for (const item of videos) {
    const publishedAt = epoch(item.snippet?.publishedAt);
    if (!recent(publishedAt)) continue;
    const id = item.id!;
    const url = youtubeUrl(id);
    out.push({
      source: "youtube",
      sourceLabel: sourceLabel("YouTube videos", "official-api"),
      title: cap(item.snippet!.title!, 180),
      url,
      snippet: item.snippet?.description ? cap(item.snippet.description) : undefined,
      publishedAt,
      score: Number(item.statistics?.viewCount) || undefined,
      channel: item.snippet?.channelTitle,
      videoId: id,
      method: "official-api",
    });
    const channelId = item.snippet?.channelId;
    if (channelId && !channels.has(channelId)) {
      channels.add(channelId);
      out.push({
        source: "youtube-channel",
        sourceLabel: sourceLabel("YouTube channels", "official-api"),
        title: `${item.snippet?.channelTitle ?? name} · YouTube channel`,
        url: `https://www.youtube.com/channel/${channelId}`,
        snippet: "Channel returned by the YouTube Data API alongside the study set.",
        publishedAt: 0,
        channel: item.snippet?.channelTitle,
        method: "official-api",
      });
    }
  }

  const commentResults = await Promise.allSettled(
    videos
      .filter((item) => item.id && recent(epoch(item.snippet?.publishedAt)))
      .slice(0, 6)
      .map(async (item) => {
        const comments = await json<YoutubeCommentsResponse>(
          `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId=${encodeURIComponent(item.id!)}&maxResults=10&order=relevance&textFormat=plainText&key=${encodeURIComponent(key)}`,
        );
        return { item, comments };
      }),
  );
  for (const result of commentResults) {
    if (result.status !== "fulfilled" || !result.value.comments) continue;
    const item = result.value.item;
    for (const comment of result.value.comments.items ?? []) {
      const detail = comment.snippet?.topLevelComment?.snippet;
      const body = detail?.textOriginal || detail?.textDisplay || "";
      if (body.length < 8 || !item.id) continue;
      out.push({
        source: "youtube-commentary",
        sourceLabel: sourceLabel("YouTube audience commentary", "official-api"),
        title: `${cap(item.snippet?.title ?? name, 150)} · audience response`,
        url: youtubeUrl(item.id),
        snippet: cap(body),
        publishedAt: epoch(detail?.publishedAt),
        score: detail?.likeCount,
        author: detail?.authorDisplayName || "YouTube viewer",
        channel: item.snippet?.channelTitle,
        videoId: item.id,
        method: "official-api",
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// yt-dlp metadata and caption worker
// ---------------------------------------------------------------------------

type YtdlpMetadata = Record<string, unknown> & {
  id?: string;
  title?: string;
  webpage_url?: string;
  uploader?: string;
  channel?: string;
  upload_date?: string;
  timestamp?: number;
  view_count?: number;
  subtitles?: Record<string, { url?: string; ext?: string }[]>;
  automatic_captions?: Record<string, { url?: string; ext?: string }[]>;
};

function ytdlpBin(): string {
  return process.env.YTDLP_BIN?.trim() || (process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp");
}

function ytdlpDate(value: unknown): number {
  if (typeof value === "string" && /^\d{8}$/.test(value)) {
    const parsed = Date.parse(`${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}T00:00:00Z`);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return epoch(value);
}

function ytdlpEntries(payload: unknown): Record<string, unknown>[] {
  if (payload && typeof payload === "object" && !Array.isArray(payload)) {
    const entries = (payload as Record<string, unknown>).entries;
    if (Array.isArray(entries)) return entries.filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === "object");
  }
  return asRows(payload);
}

async function ytdlpMetadata(url: string): Promise<YtdlpMetadata | null> {
  try {
    return await runExternalJson(ytdlpBin(), ["--dump-single-json", "--skip-download", "--no-warnings", "--no-playlist", url], 30_000) as YtdlpMetadata;
  } catch {
    return null;
  }
}

function subtitleUrl(metadata: YtdlpMetadata): string {
  const maps = [metadata.subtitles, metadata.automatic_captions];
  for (const map of maps) {
    if (!map) continue;
    const languages = Object.keys(map).sort((a, b) => {
      const aEn = /^en(?:[-_]|$)/i.test(a) ? 0 : 1;
      const bEn = /^en(?:[-_]|$)/i.test(b) ? 0 : 1;
      return aEn - bEn;
    });
    for (const language of languages) {
      const track = (map[language] ?? []).find((item) => item.url && /vtt|srv|json|ttml/i.test(item.ext ?? "")) ?? (map[language] ?? []).find((item) => item.url);
      if (track?.url) return track.url;
    }
  }
  return "";
}

async function researchYoutubeYtdlp(name: string): Promise<PersonFinding[]> {
  if (!ytDlpResearchEnabled()) return [];
  let payload: unknown;
  try {
    payload = await runExternalJson(
      ytdlpBin(),
      ["--dump-single-json", "--flat-playlist", "--skip-download", "--no-warnings", `ytsearch15:${name} interview`],
      45_000,
    );
  } catch {
    return [];
  }

  const rows = ytdlpEntries(payload);
  const selected = rows
    .map((row) => {
      const id = text(row, "id", "video_id");
      const url = text(row, "webpage_url", "url", "original_url") || (id ? youtubeUrl(id) : "");
      return { row, id: videoId(url) ?? id, url };
    })
    .filter((item): item is { row: Record<string, unknown>; id: string; url: string } => !!item.id && !!item.url)
    .filter((item) => recent(ytdlpDate(item.row.upload_date ?? item.row.timestamp ?? item.row.release_date)))
    .slice(0, 12);
  const out: PersonFinding[] = [];
  const seen = new Set<string>();

  for (const item of selected) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    const row = item.row;
    const publishedAt = ytdlpDate(row.upload_date ?? row.timestamp ?? row.release_date);
    out.push({
      source: "youtube",
      sourceLabel: sourceLabel("YouTube videos", "yt-dlp"),
      title: cap(text(row, "title") || name, 180),
      url: youtubeUrl(item.id),
      snippet: text(row, "description") ? cap(text(row, "description")) : undefined,
      publishedAt,
      score: numberValue(row, "view_count", "views", "viewCount"),
      author: text(row, "uploader", "channel", "uploader_id"),
      channel: text(row, "channel", "uploader"),
      videoId: item.id,
      method: "yt-dlp",
    });
  }

  const studies = await Promise.allSettled(
    selected.slice(0, 8).map(async (item) => {
      const metadata = await ytdlpMetadata(item.url);
      if (!metadata) return null;
      const track = subtitleUrl(metadata);
      if (!track) return null;
      const response = await fetch(track, {
        headers: { "User-Agent": UA, Accept: "text/vtt,text/plain,application/xml" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      }).catch(() => null);
      if (!response?.ok) return null;
      const raw = await response.text().catch(() => "");
      const transcript = captionText(raw);
      if (!transcript) return null;
      return { item, transcript };
    }),
  );
  for (const result of studies) {
    if (result.status !== "fulfilled" || !result.value) continue;
    const { item, transcript } = result.value;
    out.push({
      source: "youtube-transcript",
      sourceLabel: sourceLabel("YouTube captions", "yt-dlp"),
      title: `${cap(text(item.row, "title") || name, 160)} · caption notes`,
      url: youtubeUrl(item.id),
      snippet: transcript,
      publishedAt: ytdlpDate(item.row.upload_date ?? item.row.timestamp ?? item.row.release_date),
      author: text(item.row, "uploader", "channel"),
      channel: text(item.row, "channel", "uploader"),
      videoId: item.id,
      method: "yt-dlp",
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// OpenCLI browser adapters
// ---------------------------------------------------------------------------

function browserVideoRows(payload: unknown): Record<string, unknown>[] {
  return asRows(payload).filter((row) => text(row, "title") && (text(row, "url", "link", "webpage_url") || text(row, "id", "video_id")));
}

async function researchYoutubeOpenCli(name: string): Promise<PersonFinding[]> {
  if (!openCliResearchEnabled()) return [];
  const queries = [name, `${name} interview`];
  const rows: Record<string, unknown>[] = [];
  let channelRows: Record<string, unknown>[] = [];
  for (const query of queries) {
    try {
      const payload = await runOpenCli(["youtube", "search", query, "--type", "video", "--sort", "views", "--upload", "year", "--limit", "12"]);
      rows.push(...browserVideoRows(payload));
    } catch {
      // Browser Bridge may be unavailable; the official/Piped paths remain valid.
    }
  }
  try {
    const payload = await runOpenCli(["youtube", "search", name, "--type", "channel", "--limit", "6"]);
    channelRows = browserVideoRows(payload);
  } catch {
    // Channel discovery is optional; video results remain useful without it.
  }

  const selected = rows
    .map((row) => {
      const rawUrl = text(row, "url", "link", "webpage_url");
      const id = videoId(rawUrl) ?? text(row, "id", "video_id");
      return { row, id, url: id ? youtubeUrl(id) : rawUrl };
    })
    .filter((item): item is { row: Record<string, unknown>; id: string; url: string } => !!item.id && !!item.url)
    .filter((item) => recent(epoch(item.row.publishedAt ?? item.row.uploaded ?? item.row.uploadedDate ?? item.row.published)))
    .slice(0, 12);

  const out: PersonFinding[] = [];
  const seen = new Set<string>();
  const channels = new Set<string>();
  for (const row of channelRows) {
    const rawUrl = text(row, "url", "link", "webpage_url");
    if (!rawUrl || !isYoutubeChannelUrl(rawUrl)) continue;
    const url = absoluteYoutubeUrl(rawUrl);
    if (channels.has(url)) continue;
    channels.add(url);
    out.push({
      source: "youtube-channel",
      sourceLabel: sourceLabel("YouTube channels", "opencli-browser"),
      title: `${text(row, "title") || name} · YouTube channel`,
      url,
      snippet: "Channel surfaced by the logged-in browser study.",
      publishedAt: 0,
      channel: text(row, "channel", "uploader", "title"),
      method: "opencli-browser",
    });
  }
  for (const item of selected) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    const row = item.row;
    const publishedAt = epoch(row.publishedAt ?? row.uploaded ?? row.uploadedDate ?? row.published);
    const channel = text(row, "uploaderName", "channelName", "channel", "author", "uploader");
    out.push({
      source: "youtube",
      sourceLabel: sourceLabel("YouTube videos", "opencli-browser"),
      title: cap(text(row, "title") || name, 180),
      url: item.url,
      snippet: channel ? `Video by ${channel}` : undefined,
      publishedAt,
      score: numberValue(row, "views", "viewCount", "view_count"),
      author: channel,
      channel,
      videoId: item.id,
      method: "opencli-browser",
    });
    const channelUrl = youtubeChannelUrl(row);
    if (channelUrl && !channels.has(channelUrl)) {
      channels.add(channelUrl);
      out.push({
        source: "youtube-channel",
        sourceLabel: sourceLabel("YouTube channels", "opencli-browser"),
        title: `${channel || name} · YouTube channel`,
        url: channelUrl,
        snippet: "Channel surfaced by the logged-in browser study.",
        publishedAt: 0,
        channel,
        method: "opencli-browser",
      });
    }
  }

  const studies = await Promise.allSettled(
    selected.slice(0, 8).map(async (item) => {
      const [transcriptResult, commentsResult] = await Promise.allSettled([
        runOpenCli(["youtube", "transcript", item.url]),
        runOpenCli(["youtube", "comments", item.url, "--limit", "8"]),
      ]);
      const transcript = transcriptResult.status === "fulfilled" ? payloadText(transcriptResult.value) : "";
      const comments = commentsResult.status === "fulfilled" ? asRows(commentsResult.value) : [];
      return { item, transcript, comments };
    }),
  );
  for (const result of studies) {
    if (result.status !== "fulfilled") continue;
    const { item, transcript, comments } = result.value;
    const title = cap(text(item.row, "title") || name, 160);
    const channel = text(item.row, "uploaderName", "channelName", "channel", "author", "uploader");
    if (transcript.length > 0) {
      out.push({
        source: "youtube-transcript",
        sourceLabel: sourceLabel("YouTube captions", "opencli-browser"),
        title: `${title} · caption notes`,
        url: item.url,
        snippet: captionText(transcript),
        publishedAt: epoch(item.row.publishedAt ?? item.row.uploaded ?? item.row.uploadedDate ?? item.row.published),
        author: channel,
        channel,
        videoId: item.id,
        method: "opencli-browser",
      });
    }
    for (const comment of comments) {
      const body = text(comment, "commentText", "text", "content", "body", "comment");
      if (body.length < 8) continue;
      out.push({
        source: "youtube-commentary",
        sourceLabel: sourceLabel("YouTube audience commentary", "opencli-browser"),
        title: `${title} · audience response`,
        url: item.url,
        snippet: cap(body),
        publishedAt: epoch(comment.published ?? comment.publishedAt ?? comment.publishedTimeText),
        score: numberValue(comment, "likeCount", "likes", "score"),
        author: text(comment, "authorName", "author", "user") || "YouTube viewer",
        channel,
        videoId: item.id,
        method: "opencli-browser",
      });
    }
  }
  return out;
}

async function researchRedditOfficial(name: string): Promise<PersonFinding[]> {
  const clientId = process.env.REDDIT_CLIENT_ID?.trim();
  const clientSecret = process.env.REDDIT_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return [];

  const tokenBody = await json<{ access_token?: string }>("https://www.reddit.com/api/v1/access_token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": process.env.REDDIT_USER_AGENT?.trim() || UA,
    },
    body: "grant_type=client_credentials",
  });
  const token = tokenBody?.access_token;
  if (!token) return [];
  const headers = { Authorization: `bearer ${token}`, "User-Agent": process.env.REDDIT_USER_AGENT?.trim() || UA };
  const result = await json<{ data?: { children?: { data?: Record<string, unknown> }[] } }>(
    `https://oauth.reddit.com/search.json?q=${encodeURIComponent(name)}&sort=relevance&t=year&limit=20`,
    { headers },
  );
  const posts = (result?.data?.children ?? []).map((child) => child.data).filter((row): row is Record<string, unknown> => !!row && !!text(row, "title", "name"));
  return redditFindingsFromRows(posts, "official-api", token, headers, name);
}

function redditPostUrl(row: Record<string, unknown>): string {
  const permalink = text(row, "permalink");
  if (permalink.startsWith("http")) return permalink;
  if (permalink.startsWith("/")) return `https://www.reddit.com${permalink}`;
  const direct = text(row, "url", "link");
  return direct.startsWith("http") ? direct : "";
}

function redditPostId(url: string, row?: Record<string, unknown>): string {
  const direct = text(row ?? {}, "id", "postId", "post_id");
  if (direct) return direct;
  return url.match(/\/comments\/([a-z0-9]+)/i)?.[1] ?? "";
}

function redditFindingFromRow(row: Record<string, unknown>, method: ProviderMethod, name: string): PersonFinding | null {
  const url = redditPostUrl(row);
  const title = text(row, "title", "name");
  if (!url || !title) return null;
  const publishedAt = epoch(row.created_utc ?? row.created ?? row.createdAt);
  if (!recent(publishedAt)) return null;
  const subreddit = text(row, "subreddit", "subreddit_name_prefixed");
  return {
    source: "reddit",
    sourceLabel: sourceLabel("Reddit", method),
    title: cap(title, 180),
    url,
    snippet: text(row, "selftext", "excerpt", "text") ? cap(text(row, "selftext", "excerpt", "text")) : `Discussion about ${name}${subreddit ? ` on r/${subreddit.replace(/^r\//i, "")}` : ""}`,
    publishedAt,
    score: numberValue(row, "ups", "score", "upvotes"),
    author: text(row, "author", "authorName"),
    method,
  };
}

function flattenRedditComments(payload: unknown): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  const visit = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    const row = value as Record<string, unknown>;
    const data = row.data && typeof row.data === "object" ? row.data as Record<string, unknown> : row;
    if (text(data, "body", "text", "comment") && !text(data, "title")) out.push(data);
    const replies = data.replies;
    if (replies && typeof replies === "object") visit(replies);
    const children = data.children;
    if (Array.isArray(children)) children.forEach(visit);
  };
  if (Array.isArray(payload)) payload.forEach(visit);
  else visit(payload);
  return out;
}

async function redditFindingsFromRows(
  rows: Record<string, unknown>[],
  method: ProviderMethod,
  token: string | undefined,
  headers: Record<string, string> | undefined,
  name: string,
): Promise<PersonFinding[]> {
  const posts = rows.map((row) => redditFindingFromRow(row, method, name)).filter((row): row is PersonFinding => !!row);
  if (!token || !headers) return posts;
  const comments = await Promise.allSettled(
    rows
      .map((row) => ({ row, url: redditPostUrl(row) }))
      .filter((item) => !!redditPostId(item.url, item.row))
      .slice(0, 5)
      .map(async ({ row, url }) => {
        const id = redditPostId(url, row);
        const payload = await json<unknown>(`https://oauth.reddit.com/comments/${id}.json?limit=8&sort=top&depth=1`, { headers });
        return { row, url, comments: flattenRedditComments(payload) };
      }),
  );
  for (const result of comments) {
    if (result.status !== "fulfilled") continue;
    const parent = text(result.value.row, "title") || name;
    for (const comment of result.value.comments.slice(0, 8)) {
      const body = text(comment, "body", "text", "comment");
      if (body.length < 8) continue;
      posts.push({
        source: "reddit-commentary",
        sourceLabel: sourceLabel("Reddit discussion", method),
        title: `${cap(parent, 140)} · Reddit response`,
        url: result.value.url,
        snippet: cap(body),
        publishedAt: epoch(comment.created_utc ?? comment.created ?? comment.createdAt),
        score: numberValue(comment, "score", "ups", "upvotes"),
        author: text(comment, "author", "authorName") || "Reddit user",
        method,
      });
    }
  }
  return posts;
}

async function researchRedditOpenCli(name: string): Promise<PersonFinding[]> {
  if (!openCliResearchEnabled()) return [];
  let payload: unknown;
  try {
    payload = await runOpenCli(["reddit", "search", name, "--sort", "top", "--time", "year", "--limit", "18"]);
  } catch {
    return [];
  }
  const rows = asRows(payload);
  const findings = rows
    .map((row) => redditFindingFromRow(row, "opencli-browser", name))
    .filter((row): row is PersonFinding => !!row);
  const commentResults = await Promise.allSettled(
    rows
      .map((row) => ({ row, url: redditPostUrl(row) }))
      .filter((item) => !!redditPostId(item.url, item.row))
      .slice(0, 5)
      .map(async ({ row, url }) => {
        const id = redditPostId(url, row);
        const result = await runOpenCli(["reddit", "read", id, "--sort", "top", "--limit", "8", "--depth", "1", "--max-length", "280"]);
        return { row, url, rows: asRows(result) };
      }),
  );
  for (const result of commentResults) {
    if (result.status !== "fulfilled") continue;
    const parent = text(result.value.row, "title") || name;
    for (const comment of result.value.rows) {
      const body = text(comment, "body", "text", "comment", "content");
      if (body.length < 8 || text(comment, "title")) continue;
      findings.push({
        source: "reddit-commentary",
        sourceLabel: sourceLabel("Reddit discussion", "opencli-browser"),
        title: `${cap(parent, 140)} · Reddit response`,
        url: result.value.url,
        snippet: cap(body),
        publishedAt: epoch(comment.created_utc ?? comment.created ?? comment.createdAt ?? comment.publishedAt),
        score: numberValue(comment, "score", "ups", "upvotes"),
        author: text(comment, "author", "authorName", "user") || "Reddit user",
        method: "opencli-browser",
      });
    }
  }
  return findings;
}

export async function researchLeaderReddit(name: string): Promise<PersonFinding[]> {
  const results = await Promise.allSettled([researchRedditOfficial(name), researchRedditOpenCli(name)]);
  return results.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
}

// ---------------------------------------------------------------------------
// X / Twitter official API and browser adapter
// ---------------------------------------------------------------------------

function normalizedName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function xHandleFor(name: string): string {
  const direct = process.env.INSPIRATION_X_HANDLE?.trim().replace(/^@/, "");
  if (direct) return direct;
  try {
    const configured = JSON.parse(process.env.INSPIRATION_X_HANDLES ?? "{}") as Record<string, unknown>;
    const value = configured[normalizedName(name)] ?? configured[name.toLowerCase().replace(/\s+/g, "-")];
    if (typeof value === "string" && value.trim()) return value.trim().replace(/^@/, "");
  } catch {
    // Invalid optional configuration falls back to search.
  }
  const known: Record<string, string> = { "sam altman": "sama" };
  return known[normalizedName(name)] ?? "";
}

type XResponse = {
  data?: Record<string, unknown>[] | Record<string, unknown>;
  includes?: { users?: Record<string, unknown>[] };
};

function xPostFinding(row: Record<string, unknown>, method: ProviderMethod, username?: string, userMap: Record<string, string> = {}): PersonFinding | null {
  const id = text(row, "id", "tweet_id", "tweetId", "statusId");
  const body = text(row, "text", "full_text", "rawContent", "content");
  if (!id || body.length < 2) return null;
  const authorId = text(row, "author_id", "authorId");
  const author = username || userMap[authorId] || text(row, "username", "screen_name", "authorUsername", "user");
  const url = text(row, "url", "tweetUrl", "permalink", "link") || (author ? `https://x.com/${author}/status/${id}` : `https://x.com/search?q=${encodeURIComponent(body.slice(0, 80))}`);
  const metrics = row.public_metrics && typeof row.public_metrics === "object" ? row.public_metrics as Record<string, unknown> : row;
  const score = [
    ["like_count", "likes"],
    ["retweet_count", "retweets"],
    ["reply_count", "replies"],
    ["quote_count", "quotes"],
  ].reduce((sum, keys) => sum + (numberValue(metrics, ...keys) || 0), 0) || numberValue(metrics, "views");
  const publishedAt = epoch(row.created_at ?? row.createdAt ?? row.date ?? row.timestamp);
  if (!recent(publishedAt)) return null;
  return {
    source: "x",
    sourceLabel: sourceLabel("X / Twitter", method),
    title: `${author ? `@${author} · ` : "X post · "}${cap(body, 150)}`,
    url,
    snippet: cap(body),
    publishedAt,
    score,
    author: author ? `@${author}` : "X user",
    method,
  };
}

async function researchXOfficial(name: string): Promise<PersonFinding[]> {
  const token = (process.env.X_API_BEARER_TOKEN || process.env.TWITTER_BEARER_TOKEN || process.env.X_BEARER_TOKEN)?.trim();
  if (!token) return [];
  const headers = { Authorization: `Bearer ${token}` };
  const handle = xHandleFor(name);
  const out: PersonFinding[] = [];

  if (handle) {
    const userResponse = await json<{ data?: { id?: string; username?: string } }>(
      `https://api.x.com/2/users/by/username/${encodeURIComponent(handle)}?user.fields=username,name`,
      { headers },
    );
    const userId = userResponse?.data?.id;
    if (userId) {
      const timeline = await json<XResponse>(
        `https://api.x.com/2/users/${userId}/tweets?max_results=100&start_time=${encodeURIComponent(new Date(Date.now() - WINDOW_MS).toISOString())}&exclude=retweets,replies&tweet.fields=created_at,public_metrics,author_id,lang`,
        { headers },
      );
      for (const row of Array.isArray(timeline?.data) ? timeline.data : []) {
        const finding = xPostFinding(row, "official-api", userResponse.data?.username || handle, { [userId]: userResponse.data?.username || handle });
        if (finding) out.push(finding);
      }
      return out;
    }
  }

  const endpoint = process.env.X_API_SEARCH_ENDPOINT?.trim() || "https://api.x.com/2/tweets/search/recent";
  const query = `\"${name}\" -is:retweet`;
  const search = await json<XResponse>(
    `${endpoint}?query=${encodeURIComponent(query)}&max_results=100&tweet.fields=created_at,public_metrics,author_id,lang&expansions=author_id&user.fields=username,name`,
    { headers },
  );
  const userMap: Record<string, string> = {};
  for (const user of search?.includes?.users ?? []) {
    const id = text(user, "id");
    const username = text(user, "username", "screen_name");
    if (id && username) userMap[id] = username;
  }
  for (const row of Array.isArray(search?.data) ? search.data : []) {
    const finding = xPostFinding(row, "official-api", undefined, userMap);
    if (finding) out.push(finding);
  }
  return out;
}

async function researchXOpenCli(name: string): Promise<PersonFinding[]> {
  if (!openCliResearchEnabled()) return [];
  const handle = xHandleFor(name);
  const queries = [name, ...(handle ? [`from:${handle}`] : [])];
  const out: PersonFinding[] = [];
  for (const query of queries) {
    try {
      const payload = await runOpenCli(["twitter", "search", query, "--filter", "live", "--limit", "30"]);
      for (const row of asRows(payload)) {
        const finding = xPostFinding(row, "opencli-browser", handle || undefined);
        if (finding) out.push(finding);
      }
    } catch {
      // Browser Bridge unavailable or session expired; keyless web/news remains.
    }
  }
  return out;
}

export async function researchLeaderX(name: string): Promise<PersonFinding[]> {
  const results = await Promise.allSettled([researchXOfficial(name), researchXOpenCli(name)]);
  return results.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
}

/** YouTube provider chain; Piped remains the final fallback in research.ts. */
export async function researchLeaderYouTube(name: string): Promise<PersonFinding[]> {
  const results = await Promise.allSettled([
    researchYoutubeOfficial(name),
    researchYoutubeOpenCli(name),
    researchYoutubeYtdlp(name),
  ]);
  return results.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
}
