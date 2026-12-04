import { capExcerpt, contentBasisFor, decodeEntities } from "./rights";
import { asRows, openCliEnabled, runOpenCli } from "./opencli";
import type { NewsCategory, RawEvent, ReportEvent, SocialPulse, SourceId } from "./types";

/**
 * Social "winners" for the river and the idea engine.
 *
 * Not a firehose: OpenCLI pulls trending surfaces, we keep only posts that
 * map onto an existing news desk, store them as stories, and attach a few
 * top comments as audience context for idea generation.
 */

/** Subreddits whose winning posts belong on a desk we already publish. */
export const REDDIT_DESKS: Record<string, NewsCategory> = {
  programming: "Software & Dev",
  webdev: "Software & Dev",
  python: "Software & Dev",
  rust: "Software & Dev",
  javascript: "Software & Dev",
  machinelearning: "AI",
  localllama: "AI",
  artificial: "AI",
  chatgpt: "AI",
  openai: "AI",
  netsec: "Cybersecurity",
  cybersecurity: "Cybersecurity",
  hacking: "Cybersecurity",
  startups: "Startups & Products",
  entrepreneur: "Startups & Products",
  sideproject: "Startups & Products",
  producthunt: "Startups & Products",
  gaming: "Gaming",
  games: "Gaming",
  pcgaming: "Gaming",
  nintendo: "Gaming",
  space: "Space",
  spacex: "Space",
  nasa: "Space",
  gadgets: "Consumer Tech",
  apple: "Consumer Tech",
  android: "Consumer Tech",
  technology: "Consumer Tech",
  science: "Research",
  energy: "Climate & Energy",
  climate: "Climate & Energy",
  climatechange: "Climate & Energy",
  robotics: "Robotics & Makers",
  "3dprinting": "Robotics & Makers",
  ethereum: "Web3 & Crypto",
  bitcoin: "Web3 & Crypto",
  cryptocurrency: "Web3 & Crypto",
  defi: "Web3 & Crypto",
  biology: "Biotech & Health",
  biotech: "Biotech & Health",
  medicine: "Biotech & Health",
  news: "US Domestic",
  politics: "Politics",
  worldnews: "International",
  business: "Business & Finance",
  stocks: "Business & Finance",
  economics: "Business & Finance",
};

const YT_WINNER_QUERIES: { query: string; desk: NewsCategory }[] = [
  { query: "AI news", desk: "AI" },
  { query: "startup tech", desk: "Startups & Products" },
];

export function parseEngagement(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value);
  if (typeof value !== "string") return undefined;
  const cleaned = value.trim().toLowerCase().replace(/,/g, "").replace(/\s*(views?|likes?|upvotes?|comments?)\s*$/i, "");
  const m = cleaned.match(/^([\d.]+)\s*([kmb])?$/i);
  if (!m) {
    const n = Number(cleaned);
    return Number.isFinite(n) ? Math.round(n) : undefined;
  }
  const n = Number(m[1]);
  if (!Number.isFinite(n)) return undefined;
  const suffix = (m[2] ?? "").toLowerCase();
  const mul = suffix === "k" ? 1_000 : suffix === "m" ? 1_000_000 : suffix === "b" ? 1_000_000_000 : 1;
  return Math.round(n * mul);
}

export function parseEpoch(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value < 1e12 ? value * 1000 : value;
  }
  if (typeof value === "string") {
    const asNum = Number(value);
    if (Number.isFinite(asNum) && asNum > 0) return parseEpoch(asNum);
    const ago = value.match(/^(\d+)\s+(second|minute|hour|day|week)s?\s+ago$/i);
    if (ago) {
      const n = Number(ago[1]);
      const unit = ago[2].toLowerCase();
      const ms =
        unit === "second" ? 1000
        : unit === "minute" ? 60_000
        : unit === "hour" ? 3_600_000
        : unit === "day" ? 86_400_000
        : 7 * 86_400_000;
      return Date.now() - n * ms;
    }
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return Date.now();
}

export function youtubeVideoId(url: string): string | undefined {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace(/^\//, "").slice(0, 11);
      return id.length === 11 ? id : undefined;
    }
    const v = u.searchParams.get("v");
    if (v && v.length >= 11) return v.slice(0, 11);
    const shorts = u.pathname.match(/\/shorts\/([a-zA-Z0-9_-]{11})/);
    if (shorts) return shorts[1];
  } catch {
    if (/^[a-zA-Z0-9_-]{11}$/.test(url)) return url;
  }
  return undefined;
}

export function redditPostId(url: string): string | undefined {
  const m = url.match(/\/comments\/([a-z0-9]+)\b/i);
  return m?.[1];
}

export function deskHintFromTags(tags?: string[]): NewsCategory | undefined {
  if (!tags) return undefined;
  for (const tag of tags) {
    const m = tag.match(/^desk:(.+)$/);
    if (!m) continue;
    return m[1] as NewsCategory;
  }
  return undefined;
}

function str(row: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const v = row[key];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

function subredditKey(raw: string): string {
  return raw.replace(/^r\//i, "").trim().toLowerCase();
}

export function mapRedditWinner(row: Record<string, unknown>): RawEvent | null {
  const title = str(row, "title");
  const url = str(row, "url", "permalink");
  if (!title || !url) return null;
  const sub = subredditKey(str(row, "subreddit"));
  const desk = REDDIT_DESKS[sub];
  if (!desk) return null;
  const selftext = str(row, "selftext");
  const excerpt = capExcerpt(selftext) ?? `Winning on r/${sub}`;
  const image = str(row, "preview_image_url") || undefined;
  const score = parseEngagement(row.score ?? row.upvotes);
  return {
    source: "reddit",
    title,
    url,
    author: str(row, "author") || undefined,
    publishedAt: parseEpoch(row.created_utc ?? row.created),
    score,
    excerpt,
    imageUrl: image && image.startsWith("http") ? image : undefined,
    contentBasis: contentBasisFor("reddit", excerpt, "api"),
    tags: ["community", sub, `desk:${desk}`],
    socialPulse: { platform: "reddit", score, reactions: [] },
  };
}

export function mapYoutubeWinner(
  row: Record<string, unknown>,
  desk: NewsCategory,
): RawEvent | null {
  const title = str(row, "title");
  const url = str(row, "url") || (str(row, "video_id") ? `https://www.youtube.com/watch?v=${str(row, "video_id")}` : "");
  if (!title || !url) return null;
  const id = youtubeVideoId(url) ?? str(row, "video_id");
  if (!id) return null;
  const channel = str(row, "channel", "author");
  const excerpt = capExcerpt(channel ? `Winning on YouTube · ${channel}` : "Winning on YouTube");
  const score = parseEngagement(row.views);
  return {
    source: "youtube",
    title,
    url: `https://www.youtube.com/watch?v=${id}`,
    author: channel || undefined,
    publishedAt: parseEpoch(row.published ?? row.publishedAt),
    score,
    excerpt,
    imageUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    contentBasis: contentBasisFor("youtube", excerpt, "api"),
    tags: ["video", `desk:${desk}`],
    socialPulse: { platform: "youtube", score, reactions: [] },
  };
}

export function mapInstagramWinner(row: Record<string, unknown>): RawEvent | null {
  const user = str(row, "user", "username", "author");
  const caption = str(row, "caption", "title", "text");
  const shortcode = str(row, "shortcode", "code", "id");
  const url =
    str(row, "url", "permalink", "link") ||
    (shortcode ? `https://www.instagram.com/p/${shortcode}/` : "") ||
    (user ? `https://www.instagram.com/${user}/` : "");
  if (!caption || !url || url.endsWith(`/${user}/`)) return null;
  const title = caption.split("\n")[0].slice(0, 140);
  const excerpt = capExcerpt(caption) ?? `Winning on Instagram · @${user}`;
  const score = parseEngagement(row.likes);
  return {
    source: "instagram",
    title,
    url,
    author: user || undefined,
    publishedAt: parseEpoch(row.date ?? row.published ?? row.timestamp),
    score,
    excerpt,
    contentBasis: contentBasisFor("instagram", excerpt, "api"),
    tags: ["social", user && `ig:${user}`, "desk:Consumer Tech"].filter(Boolean) as string[],
    socialPulse: { platform: "instagram", score, reactions: [] },
  };
}

function pulseFromComments(
  platform: SocialPulse["platform"],
  rows: Record<string, unknown>[],
  score?: number,
  commentCount?: number,
): SocialPulse {
  const reactions = rows
    .map((row) => {
      const type = str(row, "type").toLowerCase();
      if (type === "post" || type === "op") return null;
      const text = str(row, "text", "body", "comment").slice(0, 280).trim();
      const author = str(row, "author", "user") || "reader";
      if (text.length < 8) return null;
      return {
        author: author.replace(/^u\//, "").slice(0, 40),
        text,
        score: parseEngagement(row.score ?? row.likes),
      };
    })
    .filter((row): row is NonNullable<typeof row> => row != null)
    .slice(0, 5);
  return { platform, score, commentCount, reactions };
}

export async function fetchRedditWinners(): Promise<RawEvent[]> {
  if (!openCliEnabled()) return [];
  const payload = await runOpenCli(["reddit", "popular", "--limit", "25"]);
  return asRows(payload)
    .map(mapRedditWinner)
    .filter((event): event is RawEvent => event != null)
    .slice(0, 12);
}

export async function fetchYoutubeWinners(): Promise<RawEvent[]> {
  if (!openCliEnabled()) return [];
  const out: RawEvent[] = [];
  const seen = new Set<string>();
  for (const { query, desk } of YT_WINNER_QUERIES) {
    try {
      const payload = await runOpenCli([
        "youtube",
        "search",
        query,
        "--sort",
        "views",
        "--upload",
        "week",
        "--limit",
        "6",
      ]);
      for (const row of asRows(payload)) {
        const event = mapYoutubeWinner(row, desk);
        if (!event || seen.has(event.url)) continue;
        seen.add(event.url);
        out.push(event);
      }
    } catch {
      // one query failing should not kill the rest
    }
  }
  return out.slice(0, 16);
}

export async function fetchInstagramWinners(): Promise<RawEvent[]> {
  if (!openCliEnabled()) return [];
  const payload = await runOpenCli(["instagram", "explore", "--limit", "16"]);
  return asRows(payload)
    .map(mapInstagramWinner)
    .filter((event): event is RawEvent => event != null)
    .slice(0, 10);
}

function stripCommentHtml(raw: string): string {
  return decodeEntities(
    raw
      .replace(/<p>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );
}

/**
 * Pure extractor for Worker-native Hacker News Algolia item comments
 * (`GET https://hn.algolia.com/api/v1/items/:id`), giving the Startup Idea
 * engine real practitioner objections and pain quotes on Cloudflare Workers.
 */
export function pulseFromAlgoliaHnItem(
  item: Record<string, unknown>,
  fallbackScore?: number,
): SocialPulse | null {
  const children = Array.isArray(item.children) ? item.children : [];
  const reactions = children
    .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === "object"))
    .map((c) => {
      const rawText = typeof c.text === "string" ? stripCommentHtml(c.text) : "";
      if (rawText.length < 30 || /^\[?(deleted|dead|flagged)\]?$/i.test(rawText)) return null;
      return {
        author: typeof c.author === "string" && c.author.trim() ? c.author.trim().slice(0, 40) : "hn-reader",
        text: rawText.slice(0, 260),
        score: typeof c.points === "number" && Number.isFinite(c.points) ? c.points : undefined,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null)
    .slice(0, 5);
  if (reactions.length === 0) return null;
  const score =
    typeof item.points === "number" && Number.isFinite(item.points)
      ? item.points
      : fallbackScore;
  return {
    platform: "hackernews",
    score,
    commentCount: children.length,
    reactions,
  };
}

async function fetchHackerNewsPulse(story: ReportEvent): Promise<SocialPulse | null> {
  try {
    let hnId: string | null = null;
    const direct = story.url.match(/news\.ycombinator\.com\/item\?id=(\d+)/i);
    if (direct?.[1]) {
      hnId = direct[1];
    } else if (story.url.startsWith("http")) {
      const searchUrl = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(
        story.url,
      )}&restrictSearchableAttributes=url&tags=story&hitsPerPage=1`;
      const res = await fetch(searchUrl, { signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        const data = (await res.json()) as { hits?: { objectID?: string }[] };
        hnId = data.hits?.[0]?.objectID ?? null;
      }
    }
    if (!hnId) return null;
    const itemRes = await fetch(`https://hn.algolia.com/api/v1/items/${encodeURIComponent(hnId)}`, {
      signal: AbortSignal.timeout(6000),
    });
    if (!itemRes.ok) return null;
    const item = (await itemRes.json()) as Record<string, unknown>;
    return pulseFromAlgoliaHnItem(item, story.score);
  } catch {
    return null;
  }
}

export async function fetchSocialPulse(story: ReportEvent): Promise<SocialPulse | null> {
  const source = story.source;
  if (openCliEnabled() && (source === "reddit" || source === "youtube" || source === "instagram")) {
    try {
      if (source === "reddit") {
        const id = redditPostId(story.url);
        if (!id) return null;
        const payload = await runOpenCli([
          "reddit",
          "read",
          id,
          "--sort",
          "top",
          "--limit",
          "6",
          "--depth",
          "1",
          "--max-length",
          "280",
        ]);
        return pulseFromComments("reddit", asRows(payload), story.score);
      }
      if (source === "youtube") {
        const payload = await runOpenCli(["youtube", "comments", story.url, "--limit", "8"]);
        return pulseFromComments("youtube", asRows(payload), story.score);
      }
      return {
        platform: "instagram",
        score: story.score,
        reactions: story.excerpt
          ? [{ author: story.who || "caption", text: story.excerpt.slice(0, 280) }]
          : [],
      };
    } catch {
      return null;
    }
  }
  // Worker-native fallback: pull real Hacker News discussion comments via keyless Algolia API.
  return fetchHackerNewsPulse(story);
}

export function socialSources(): SourceId[] {
  return ["reddit", "youtube", "instagram"];
}
