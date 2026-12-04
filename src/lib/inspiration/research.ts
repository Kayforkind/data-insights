import type { PersonFinding, ResearchMethod } from "./types";
import { researchLeaderReddit, researchLeaderX, researchLeaderYouTube } from "./providers";

/**
 * Multi-source person research.
 *
 * The collector deliberately stores evidence, not articles: titles, links,
 * engagement, and short capped snippets only. YouTube research goes further
 * than search-result titles: it attempts to collect a study set of recent
 * videos, channel links, available captions, and top audience comments. The
 * synthesis layer receives those materials and labels the resulting dossier
 * as a 60-day study.
 */

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) data-insights-scout/1.0";

const TIMEOUT_MS = 9_000;

/** All source families queried by the person-research pipeline. */
export const RESEARCH_SOURCES: { id: string; label: string }[] = [
  { id: "wikipedia", label: "Wikipedia" },
  { id: "web", label: "Web discovery (DuckDuckGo)" },
  { id: "news", label: "News discovery (DuckDuckGo)" },
  { id: "google-news", label: "Google News · 60 days" },
  { id: "bing-news", label: "Bing News · 60 days" },
  { id: "hackernews", label: "Hacker News" },
  { id: "reddit", label: "Reddit" },
  { id: "x", label: "X / Twitter" },
  { id: "github", label: "GitHub work" },
  { id: "github-profile", label: "GitHub profiles" },
  { id: "arxiv", label: "arXiv" },
  { id: "youtube", label: "YouTube videos" },
  { id: "youtube-channel", label: "YouTube channels" },
  { id: "youtube-transcript", label: "YouTube captions" },
  { id: "youtube-commentary", label: "YouTube audience commentary" },
];

/** The recency window used for current coverage and the video study. */
export const RECENT_WINDOW_DAYS = 60;
export const RECENT_WINDOW_MS = RECENT_WINDOW_DAYS * 86_400_000;

/** True when a dated finding falls inside the current 60-day window. */
export function isRecent(finding: PersonFinding, now = Date.now()): boolean {
  return (
    finding.publishedAt > 0 &&
    finding.publishedAt <= now &&
    now - finding.publishedAt <= RECENT_WINDOW_MS
  );
}

async function fetchJson<T>(url: string, headers?: Record<string, string>): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json", ...headers },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function fetchText(url: string, accept = "text/html,application/xhtml+xml"): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: accept },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

function cap(s: string, max = 280): string {
  return s.replace(/\s+/g, " ").trim().slice(0, max);
}

/** Strip markup and decode the entities most often found in RSS/HTML. */
function stripHtml(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)));
}

function str(row: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function num(row: Record<string, unknown>, ...keys: string[]): number | undefined {
  for (const key of keys) {
    const value = row[key];
    const parsed = typeof value === "number" ? value : Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function epoch(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value < 1e12 ? value * 1000 : value;
  }
  if (typeof value === "string") {
    const numeric = Number(value);
    if (Number.isFinite(numeric) && numeric > 0) return epoch(numeric);
    const relative = value.trim().match(/^(\d+)\s+(second|minute|hour|day|week|month|year)s?\s+ago$/i);
    if (relative) {
      const amount = Number(relative[1]);
      const unit = relative[2].toLowerCase();
      const sizes: Record<string, number> = {
        second: 1_000,
        minute: 60_000,
        hour: 3_600_000,
        day: 86_400_000,
        week: 7 * 86_400_000,
        month: 30 * 86_400_000,
        year: 365 * 86_400_000,
      };
      return Date.now() - amount * (sizes[unit] ?? 0);
    }
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Wikipedia
// ---------------------------------------------------------------------------

interface WikiSummary {
  title?: string;
  extract?: string;
  content_urls?: { desktop?: { page?: string } };
}

async function researchWikipedia(name: string): Promise<PersonFinding[]> {
  const out: PersonFinding[] = [];
  const slug = encodeURIComponent(name.replace(/\s+/g, "_"));
  const summary = await fetchJson<WikiSummary>(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`,
  );
  if (summary?.extract) {
    out.push({
      source: "wikipedia",
      sourceLabel: "Wikipedia",
      title: summary.title ?? name,
      url: summary.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${slug}`,
      snippet: cap(summary.extract, 700),
      publishedAt: 0,
    });
  }

  const search = await fetchJson<{
    query?: { search?: { title: string; snippet: string }[] };
  }>(
    `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(name)}&format=json&srlimit=5`,
  );
  for (const hit of search?.query?.search ?? []) {
    if (hit.title.toLowerCase() === name.toLowerCase()) continue;
    out.push({
      source: "wikipedia",
      sourceLabel: "Wikipedia",
      title: hit.title,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/\s+/g, "_"))}`,
      snippet: cap(stripHtml(hit.snippet)),
      publishedAt: 0,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// DuckDuckGo web/news discovery
// ---------------------------------------------------------------------------

interface DdgResult {
  title: string;
  url: string;
  snippet: string;
}

/** Parse DuckDuckGo's lightweight HTML endpoint. Exported for tests. */
export function parseDdgHtml(html: string): DdgResult[] {
  const out: DdgResult[] = [];
  const linkRe =
    /<a[^>]+class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
  const snippetRe = /<a[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;
  const snippets: string[] = [];
  let sm: RegExpExecArray | null;
  while ((sm = snippetRe.exec(html)) !== null) snippets.push(stripHtml(sm[1]));

  let lm: RegExpExecArray | null;
  let i = 0;
  while ((lm = linkRe.exec(html)) !== null) {
    let url = lm[1];
    const uddg = url.match(/[?&]uddg=([^&]+)/);
    if (uddg) {
      try {
        url = decodeURIComponent(uddg[1]);
      } catch {
        // leave the wrapped URL intact
      }
    }
    if (url.startsWith("//")) url = `https:${url}`;
    if (!url.startsWith("http")) continue;
    const title = stripHtml(lm[2]).trim();
    if (!title) continue;
    out.push({ title, url, snippet: snippets[i] ?? "" });
    i += 1;
    if (out.length >= 8) break;
  }
  return out;
}

async function researchDuckDuckGo(
  query: string,
  kind: "web" | "news",
): Promise<PersonFinding[]> {
  const params =
    kind === "news"
      ? `q=${encodeURIComponent(query)}&iar=news&kl=us-en`
      : `q=${encodeURIComponent(query)}&kl=us-en`;
  const html = await fetchText(`https://html.duckduckgo.com/html/?${params}`);
  if (!html) return [];
  return parseDdgHtml(html).map((result) => ({
    source: kind === "news" ? "news" : "web",
    sourceLabel: kind === "news" ? "News (DuckDuckGo)" : "Web discovery (DuckDuckGo)",
    title: result.title,
    url: result.url,
    snippet: cap(result.snippet),
    publishedAt: 0,
  }));
}

/** Extra web angles improve links, interviews, predictions, and social discovery. */
async function researchWebAngles(name: string): Promise<PersonFinding[]> {
  const queries = [
    `${name} official website`,
    `${name} interview talk`,
    `${name} podcast`,
    `${name} quotes predictions`,
    `${name} latest news`,
    `site:x.com "${name}"`,
    `site:twitter.com "${name}"`,
    `site:linkedin.com/in "${name}"`,
    `site:substack.com "${name}"`,
  ];
  const settled = await Promise.allSettled(queries.map((query) => researchDuckDuckGo(query, "web")));
  return settled.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
}

// ---------------------------------------------------------------------------
// Google News and Bing News RSS — the explicit 60-day current window
// ---------------------------------------------------------------------------

/** Parse RSS 2.0 items. Exported for tests. */
export function parseRssItems(
  xml: string,
  limit = 10,
): { title: string; link: string; pubDate: number; description: string }[] {
  const out: { title: string; link: string; pubDate: number; description: string }[] = [];
  const itemRe = /<item>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;
  while ((match = itemRe.exec(xml)) !== null && out.length < limit) {
    const item = match[1];
    const field = (name: string) =>
      item.match(new RegExp(`<${name}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${name}>`, "i"))?.[1] ?? "";
    const title = cap(stripHtml(field("title")), 180);
    let link = field("link").trim();
    const direct = link.match(/https?:[^\s"]+$/);
    if (direct) link = direct[0].replace(/&amp;/g, "&");
    const pubDate = epoch(field("pubDate"));
    const description = cap(stripHtml(field("description")));
    if (!title || !link.startsWith("http")) continue;
    out.push({ title, link, pubDate, description });
  }
  return out;
}

async function researchGoogleNews(name: string): Promise<PersonFinding[]> {
  const url =
    `https://news.google.com/rss/search?q=%22${encodeURIComponent(name)}%22+when:${RECENT_WINDOW_DAYS}d` +
    `&hl=en-US&gl=US&ceid=US:en`;
  const xml = await fetchText(url, "application/rss+xml,application/xml,text/xml");
  if (!xml) return [];
  return parseRssItems(xml, 12).map((item) => ({
    source: "google-news",
    sourceLabel: "Google News · 60 days",
    title: item.title,
    url: item.link,
    snippet: item.description,
    publishedAt: item.pubDate,
  }));
}

async function researchBingNews(name: string): Promise<PersonFinding[]> {
  const xml = await fetchText(
    `https://www.bing.com/news/search?q=${encodeURIComponent(name)}&format=rss`,
    "application/rss+xml,application/xml,text/xml",
  );
  if (!xml) return [];
  return parseRssItems(xml, 12)
    .filter((item) => item.pubDate === 0 || isRecent({ ...item, source: "bing-news", sourceLabel: "Bing News", title: item.title, url: item.link, snippet: item.description, publishedAt: item.pubDate }))
    .map((item) => ({
      source: "bing-news",
      sourceLabel: "Bing News · 60 days",
      title: item.title,
      url: item.link,
      snippet: item.description,
      publishedAt: item.pubDate,
    }));
}

// ---------------------------------------------------------------------------
// Hacker News and Reddit
// ---------------------------------------------------------------------------

async function researchHackerNews(name: string): Promise<PersonFinding[]> {
  const after = Math.floor((Date.now() - RECENT_WINDOW_MS) / 1000);
  const data = await fetchJson<{
    hits?: {
      title?: string;
      url?: string;
      objectID: string;
      points?: number;
      created_at?: string;
      story_title?: string;
      comment_text?: string;
    }[];
  }>(
    `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(name)}&tags=story&numericFilters=created_at_i>${after}&hitsPerPage=10`,
  );
  return (data?.hits ?? [])
    .filter((hit) => (hit.title ?? hit.story_title) && (hit.url || hit.objectID))
    .map((hit) => ({
      source: "hackernews",
      sourceLabel: "Hacker News",
      title: cap(hit.title ?? hit.story_title ?? name, 160),
      url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
      snippet: hit.comment_text ? cap(stripHtml(hit.comment_text), 360) : undefined,
      publishedAt: epoch(hit.created_at),
      score: hit.points,
    }));
}

async function researchReddit(name: string): Promise<PersonFinding[]> {
  const isWorkers =
    Symbol.for("__cloudflare-context__") in globalThis ||
    typeof (globalThis as { WebSocketPair?: unknown }).WebSocketPair !== "undefined";
  if (isWorkers && !process.env.REDDIT_CLIENT_ID?.trim()) {
    return [];
  }
  const data = await fetchJson<{
    data?: {
      children?: {
        data: {
          title: string;
          permalink: string;
          subreddit: string;
          ups?: number;
          created_utc?: number;
          selftext?: string;
        };
      }[];
    };
  }>(
    `https://www.reddit.com/search.json?q=${encodeURIComponent(name)}&sort=top&t=year&limit=12`,
  );
  return (data?.data?.children ?? [])
    .filter((child) => child.data?.title && child.data?.permalink)
    .map((child) => ({
      source: "reddit",
      sourceLabel: "Reddit",
      title: cap(child.data.title, 160),
      url: `https://www.reddit.com${child.data.permalink}`,
      snippet: child.data.selftext
        ? cap(child.data.selftext, 360)
        : `Discussion on r/${child.data.subreddit}`,
      publishedAt: epoch(child.data.created_utc),
      score: child.data.ups,
    }))
    .filter((finding) => finding.publishedAt === 0 || isRecent(finding));
}

// ---------------------------------------------------------------------------
// GitHub and arXiv
// ---------------------------------------------------------------------------

async function researchGitHub(name: string): Promise<PersonFinding[]> {
  const since = new Date(Date.now() - RECENT_WINDOW_MS).toISOString();
  const data = await fetchJson<{
    items?: {
      full_name: string;
      html_url: string;
      description?: string;
      stargazers_count?: number;
      pushed_at?: string;
    }[];
  }>(
    `https://api.github.com/search/repositories?q=${encodeURIComponent(name)}+pushed:%3E${since.slice(0, 10)}&sort=stars&order=desc&per_page=10`,
  );
  return (data?.items ?? []).map((repo) => ({
    source: "github",
    sourceLabel: "GitHub work",
    title: repo.full_name,
    url: repo.html_url,
    snippet: repo.description ? cap(repo.description, 360) : undefined,
    publishedAt: epoch(repo.pushed_at),
    score: repo.stargazers_count,
  }));
}

async function researchGitHubProfiles(name: string): Promise<PersonFinding[]> {
  const data = await fetchJson<{
    items?: { login?: string; html_url?: string; avatar_url?: string; followers?: number }[];
  }>(`https://api.github.com/search/users?q=${encodeURIComponent(name)}&per_page=6`);
  return (data?.items ?? [])
    .filter((user) => user.login && user.html_url)
    .map((user) => ({
      source: "github-profile",
      sourceLabel: "GitHub profiles",
      title: `${user.login} · GitHub profile`,
      url: user.html_url!,
      snippet: "Public GitHub profile discovered during person research.",
      publishedAt: 0,
      score: user.followers,
    }));
}

async function researchArxiv(name: string): Promise<PersonFinding[]> {
  const xml = await fetchText(
    `https://export.arxiv.org/api/query?search_query=all:%22${encodeURIComponent(name)}%22&max_results=8&sortBy=submittedDate&sortOrder=descending`,
    "application/atom+xml,application/xml,text/xml",
  );
  if (!xml) return [];
  const out: PersonFinding[] = [];
  const entryRe = /<entry>([\s\S]*?)<\/entry>/gi;
  let match: RegExpExecArray | null;
  while ((match = entryRe.exec(xml)) !== null) {
    const entry = match[1];
    const title = cap(stripHtml(entry.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? ""), 180);
    const link = entry.match(/<id>([\s\S]*?)<\/id>/i)?.[1]?.trim() ?? "";
    const publishedAt = epoch(entry.match(/<published>([\s\S]*?)<\/published>/i)?.[1]?.trim());
    const summary = cap(stripHtml(entry.match(/<summary>([\s\S]*?)<\/summary>/i)?.[1] ?? ""), 360);
    if (!title || !link) continue;
    if (publishedAt > 0 && !isRecent({ source: "arxiv", sourceLabel: "arXiv", title, url: link, publishedAt })) continue;
    out.push({ source: "arxiv", sourceLabel: "arXiv", title, url: link, snippet: summary, publishedAt });
  }
  return out;
}

// ---------------------------------------------------------------------------
// YouTube study: videos, channels, available captions, and top commentary
// ---------------------------------------------------------------------------

interface PipedSearchItem {
  type?: string;
  url?: string;
  title?: string;
  uploaderName?: string;
  uploaderUrl?: string;
  channelId?: string;
  views?: number;
  uploaded?: number;
  uploadedDate?: string;
  thumbnail?: string;
}

interface PipedComment {
  author?: string;
  authorName?: string;
  commentText?: string;
  text?: string;
  likeCount?: number;
  published?: number;
  publishedTimeText?: string;
}

interface PipedStream {
  subtitles?: { url?: string; code?: string; name?: string }[];
}

const PIPED_INSTANCES = [
  "https://pipedapi.kavin.rocks",
  "https://pipedapi.adminforge.de",
  "https://pipedapi.reallyaweso.me",
];

function videoIdFromUrl(raw: string): string | undefined {
  try {
    const url = new URL(raw.startsWith("http") ? raw : `https://www.youtube.com${raw}`);
    if (url.hostname.includes("youtu.be")) return url.pathname.slice(1, 12) || undefined;
    const queryId = url.searchParams.get("v");
    if (queryId) return queryId.slice(0, 11);
    const match = url.pathname.match(/\/(?:shorts|embed|watch)\/([A-Za-z0-9_-]{6,})/);
    return match?.[1]?.slice(0, 11);
  } catch {
    return undefined;
  }
}

function pipedUrl(base: string, raw: string): string {
  if (raw.startsWith("http")) return raw;
  return `${base}${raw.startsWith("/") ? raw : `/${raw}`}`;
}

function pipedRows(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.filter((row): row is Record<string, unknown> => !!row && typeof row === "object");
  }
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    for (const key of ["comments", "items", "data", "results"]) {
      if (Array.isArray(record[key])) return pipedRows(record[key]);
    }
  }
  return [];
}

function parsePipedSearchItems(payload: unknown): PipedSearchItem[] {
  return pipedRows(payload).map((row) => ({
    type: str(row, "type"),
    url: str(row, "url", "link"),
    title: str(row, "title"),
    uploaderName: str(row, "uploaderName", "channelName", "channel", "author", "name"),
    uploaderUrl: str(row, "uploaderUrl", "channelUrl", "uploaderUrl"),
    channelId: str(row, "channelId", "channel_id"),
    views: num(row, "views", "viewCount"),
    uploaded: num(row, "uploaded", "published", "publishedAt"),
    uploadedDate: str(row, "uploadedDate", "publishedText", "publishedTimeText"),
    thumbnail: str(row, "thumbnail", "thumbnailUrl"),
  }));
}

function parsePipedComments(payload: unknown): PipedComment[] {
  return pipedRows(payload).map((row) => ({
    author: str(row, "author", "authorName", "user"),
    authorName: str(row, "authorName", "author", "user"),
    commentText: str(row, "commentText", "text", "content", "comment"),
    likeCount: num(row, "likeCount", "likes"),
    published: num(row, "published", "publishedAt"),
    publishedTimeText: str(row, "publishedTimeText", "publishedText"),
  }));
}

async function pipedSearch(
  base: string,
  query: string,
  filter: "all" | "videos" | "channels" = "all",
): Promise<PipedSearchItem[]> {
  const payload = await fetchJson<unknown>(
    `${base}/search?q=${encodeURIComponent(query)}&filter=${filter}`,
  );
  return parsePipedSearchItems(payload);
}

async function pipedComments(base: string, videoId: string): Promise<PipedComment[]> {
  const payload = await fetchJson<unknown>(`${base}/comments/${encodeURIComponent(videoId)}`);
  return parsePipedComments(payload);
}

function captionText(raw: string): string {
  return cap(
    raw
      .replace(/WEBVTT/gi, " ")
      .replace(/\d{2}:\d{2}:\d{2}[.,]\d{3}\s*-->\s*[^\n]+/g, " ")
      .replace(/<\/?c[^>]*>/gi, " ")
      .replace(/\d+\n/g, " "),
    1_100,
  );
}

async function pipedTranscript(base: string, videoId: string): Promise<string> {
  const stream = await fetchJson<PipedStream>(`${base}/streams/${encodeURIComponent(videoId)}`);
  const subtitles = stream?.subtitles ?? [];
  const preferred =
    subtitles.find((sub) => (sub.code ?? "").toLowerCase().startsWith("en")) ?? subtitles[0];
  if (!preferred?.url) return "";
  const raw = await fetchText(pipedUrl(base, preferred.url), "text/vtt,text/plain,application/xml");
  return raw ? captionText(raw) : "";
}

function videoPublishedAt(item: PipedSearchItem): number {
  const uploaded = epoch(item.uploaded);
  if (uploaded) return uploaded;
  return epoch(item.uploadedDate);
}

function absoluteYoutubeUrl(raw: string, base = "https://www.youtube.com"): string {
  if (raw.startsWith("http")) return raw;
  return `${base}${raw.startsWith("/") ? raw : `/${raw}`}`;
}

function channelUrlFor(item: PipedSearchItem): string {
  if (item.uploaderUrl) return absoluteYoutubeUrl(item.uploaderUrl);
  if (item.channelId) return `https://www.youtube.com/channel/${item.channelId}`;
  if (item.url && /\/channel\/|\/@|\/c\/|\/user\//i.test(item.url)) return absoluteYoutubeUrl(item.url);
  return "";
}

async function researchYouTube(name: string): Promise<PersonFinding[]> {
  const queries = [name, `${name} interview`, `${name} talk`];
  let selectedBase = "";
  let items: PipedSearchItem[] = [];
  let channelItems: PipedSearchItem[] = [];

  for (const base of PIPED_INSTANCES) {
    const [videoSettled, channelSettled] = await Promise.all([
      Promise.allSettled(queries.map((query) => pipedSearch(base, query, "videos"))),
      Promise.allSettled([pipedSearch(base, name, "channels")]),
    ]);
    const candidateItems = videoSettled.flatMap((result) =>
      result.status === "fulfilled" ? result.value : [],
    );
    const usable = candidateItems.filter(
      (item) => item.title && item.url && (!item.type || /stream|video/i.test(item.type)),
    );
    const foundChannels = channelSettled.flatMap((result) =>
      result.status === "fulfilled" ? result.value : [],
    ).filter((item) => item.title && (item.url || item.channelId));
    if (usable.length > 0 || foundChannels.length > 0) {
      selectedBase = base;
      items = usable;
      channelItems = foundChannels;
      break;
    }
  }

  if (!selectedBase) return [];
  const unique = new Map<string, PipedSearchItem>();
  for (const item of items) {
    const id = videoIdFromUrl(item.url ?? "");
    const publishedAt = videoPublishedAt(item);
    if (!id || !item.title) continue;
    if (publishedAt > 0 && !isRecent({ source: "youtube", sourceLabel: "YouTube videos", title: item.title, url: item.url!, publishedAt })) continue;
    unique.set(id, item);
  }

  const selected = [...unique.entries()].sort((a, b) => (b[1].views ?? 0) - (a[1].views ?? 0)).slice(0, 12);
  const out: PersonFinding[] = [];
  const channels = new Set<string>();

  // Keep channel discovery separate from video results so the dossier can
  // expose a real channel destination even when the provider returns no video
  // uploader URL.
  for (const channel of channelItems.slice(0, 4)) {
    const url = channelUrlFor(channel) || absoluteYoutubeUrl(channel.url ?? "");
    if (!url || channels.has(url)) continue;
    channels.add(url);
    out.push({
      source: "youtube-channel",
      sourceLabel: "YouTube channels",
      title: `${channel.uploaderName || channel.title || name} · YouTube channel`,
      url,
      snippet: "Channel matched by the person's name search.",
      publishedAt: 0,
      channel: channel.uploaderName || channel.title,
    });
  }

  for (const [id, item] of selected) {
    const url = `https://www.youtube.com/watch?v=${id}`;
    const publishedAt = videoPublishedAt(item);
    out.push({
      source: "youtube",
      sourceLabel: "YouTube videos",
      title: cap(item.title ?? name, 180),
      url,
      snippet: item.uploaderName ? `Video by ${item.uploaderName}` : undefined,
      publishedAt,
      score: item.views,
      author: item.uploaderName,
      channel: item.uploaderName,
      videoId: id,
    });

    const channelUrl = channelUrlFor(item);
    const channelKey = channelUrl || item.uploaderName || "";
    if (channelKey && !channels.has(channelKey)) {
      channels.add(channelKey);
      out.push({
        source: "youtube-channel",
        sourceLabel: "YouTube channels",
        title: `${item.uploaderName || name} · YouTube channel`,
        url: channelUrl || `https://www.youtube.com/results?search_query=${encodeURIComponent(item.uploaderName || name)}`,
        snippet: "Channel surfaced alongside the video study set.",
        publishedAt: 0,
        channel: item.uploaderName,
      });
    }
  }

  // Study the highest-signal videos in parallel. Captions/comments are capped
  // before persistence, so even a large video study never stores a transcript.
  const studies = await Promise.allSettled(
    selected.slice(0, 8).map(async ([id, item]) => {
      const [comments, transcript] = await Promise.all([
        pipedComments(selectedBase, id),
        pipedTranscript(selectedBase, id),
      ]);
      const videoTitle = cap(item.title ?? name, 160);
      const videoUrl = `https://www.youtube.com/watch?v=${id}`;
      const commentFindings = comments
        .sort((a, b) => (b.likeCount ?? 0) - (a.likeCount ?? 0))
        .map((comment) => ({
          source: "youtube-commentary",
          sourceLabel: "YouTube audience commentary",
          title: `${videoTitle} · audience response`,
          url: videoUrl,
          snippet: cap(comment.commentText ?? "", 460),
          publishedAt: epoch(comment.published) || epoch(comment.publishedTimeText),
          score: comment.likeCount,
          author: comment.authorName || comment.author || "YouTube viewer",
          videoId: id,
          channel: item.uploaderName,
        }))
        .filter((finding) => (finding.snippet?.length ?? 0) >= 8)
        .slice(0, 6);
      const transcriptFinding: PersonFinding | null = transcript
        ? {
            source: "youtube-transcript",
            sourceLabel: "YouTube captions",
            title: `${videoTitle} · caption notes`,
            url: videoUrl,
            snippet: transcript,
            publishedAt: videoPublishedAt(item),
            videoId: id,
            channel: item.uploaderName,
          }
        : null;
      return { commentFindings, transcriptFinding };
    }),
  );

  for (const result of studies) {
    if (result.status !== "fulfilled") continue;
    out.push(...result.value.commentFindings);
    if (result.value.transcriptFinding) out.push(result.value.transcriptFinding);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Orchestrator
// ---------------------------------------------------------------------------

/** Apply a method to legacy findings written before provider provenance existed. */
function withMethod(finding: PersonFinding): PersonFinding {
  if (finding.method) return finding;
  const isYoutube = ["youtube", "youtube-channel", "youtube-transcript", "youtube-commentary"].includes(finding.source);
  return { ...finding, method: isYoutube ? "piped" : "keyless" };
}

/** Query every source family; a failing source never fails the whole study. */
export async function researchPerson(name: string): Promise<PersonFinding[]> {
  const tasks: Promise<PersonFinding[]>[] = [
    // Optional providers come first. If the same URL is returned by a public
    // mirror later, the stronger configured method wins the ordinary record.
    researchLeaderYouTube(name),
    researchLeaderReddit(name),
    researchLeaderX(name),
    researchWikipedia(name),
    researchDuckDuckGo(name, "web"),
    researchDuckDuckGo(name, "news"),
    researchWebAngles(name),
    researchGoogleNews(name),
    researchBingNews(name),
    researchHackerNews(name),
    researchReddit(name),
    researchGitHub(name),
    researchGitHubProfiles(name),
    researchArxiv(name),
    researchYouTube(name),
  ];
  const settled = await Promise.allSettled(tasks);
  const findings = settled.flatMap((result) => (result.status === "fulfilled" ? result.value : [])).map(withMethod);

  // Keep repeated commentary/caption entries, but dedupe ordinary references
  // by URL so the evidence trail remains legible. Provider results are ordered
  // before keyless/Piped results, so configured access takes precedence.
  const seen = new Set<string>();
  const seenDetail = new Set<string>();
  return findings.filter((finding) => {
    if (!finding.url) return false;
    const detailed = finding.source === "youtube-commentary" || finding.source === "youtube-transcript" || finding.source === "reddit-commentary";
    if (detailed) {
      const key = `${finding.source}|${finding.url}|${finding.title}|${finding.snippet ?? ""}|${finding.method ?? ""}`;
      if (seenDetail.has(key)) return false;
      seenDetail.add(key);
      return true;
    }
    if (seen.has(finding.url)) return false;
    seen.add(finding.url);
    return true;
  });
}
