import { feedText } from "./rights";
import { normalizeImageUrl } from "./imageUrl";
import { isWeakStoryImage } from "./storyImageQuality";
import type { RawEvent } from "./types";

const IMAGE_FILE = /\.(jpe?g|png|webp|gif|avif)(\?|#|$)/i;

function urlOf(node: unknown): string {
  if (typeof node === "string") return node.trim();
  if (Array.isArray(node)) return urlOf(node[0]);
  if (node && typeof node === "object") {
    const rec = node as Record<string, unknown>;
    return (
      feedText(rec.url) ||
      feedText(rec["@_url"]) ||
      feedText(rec.href) ||
      feedText(rec["@_href"]) ||
      feedText(rec.src) ||
      feedText(rec["@_src"])
    ).trim();
  }
  return "";
}

function typeOf(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const rec = node as Record<string, unknown>;
  return (feedText(rec.type) || feedText(rec["@_type"]) || feedText(rec.medium) || feedText(rec["@_medium"])).toLowerCase();
}

function isHttpUrl(url: string): boolean {
  return url.startsWith("https://") || url.startsWith("http://");
}

function isLikelyImage(url: string, mime = ""): boolean {
  if (!isHttpUrl(url)) return false;
  const lower = url.toLowerCase();
  if (lower.includes("1x1") || lower.includes("/pixel") || lower.includes("tracker") || lower.includes("doubleclick")) {
    return false;
  }
  if (mime.startsWith("image/") || mime === "image") return true;
  if (IMAGE_FILE.test(url)) return true;
  return (
    lower.includes("wp-content") ||
    lower.includes("/media/") ||
    lower.includes("/images/") ||
    lower.includes("/html/") ||
    lower.includes("cdn.") ||
    lower.includes("img.") ||
    lower.includes("cloudfront") ||
    lower.includes("googleusercontent") ||
    lower.includes("preview.redd.it") ||
    lower.includes("opengraph.githubassets.com") ||
    lower.includes("arxiv.org") ||
    lower.includes("ar5iv")
  );
}

function isDecorative(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    isWeakStoryImage(url) ||
    lower.includes("logo") ||
    lower.includes("icon") ||
    lower.includes("sprite") ||
    lower.includes("badge") ||
    lower.includes("orcid") ||
    lower.includes("creativecommons") ||
    lower.includes("/static/browse") ||
    lower.includes("arxiv-logo") ||
    lower.includes("funder") ||
    lower.includes("sponsor") ||
    lower.includes("simons-foundation")
  );
}

function collect(node: unknown, into: string[]) {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const child of node) collect(child, into);
    return;
  }
  const url = urlOf(node);
  const mime = typeOf(node);
  if (url && isLikelyImage(url, mime)) into.push(url);
  if (node && typeof node === "object") {
    const rec = node as Record<string, unknown>;
    if (rec["media:thumbnail"]) collect(rec["media:thumbnail"], into);
    if (rec["media:content"]) collect(rec["media:content"], into);
    if (rec.thumbnail) collect(rec.thumbnail, into);
    if (rec.content) collect(rec.content, into);
  }
}

function decodeFeedUrl(url: string): string {
  return normalizeImageUrl(url) ?? url.replace(/&amp;/g, "&").trim();
}

export function githubRepoFromUrl(articleUrl: string): string | undefined {
  try {
    const u = new URL(articleUrl);
    if (!u.hostname.replace(/^www\./, "").includes("github.com")) return undefined;
    const parts = u.pathname.split("/").filter(Boolean);
    if (parts.length >= 2) return `${parts[0]}/${parts[1]}`;
  } catch {
    return undefined;
  }
  return undefined;
}

function allImgSrcs(html: string): string[] {
  const matches = html.matchAll(/<img[^>]+(?:src|data-src)=["']([^"']+)["']/gi);
  const out: string[] = [];
  for (const match of matches) {
    const url = decodeFeedUrl(match[1] ?? "");
    if (url) out.push(url);
  }
  return out;
}

function resolveUrl(src: string, base: string): string {
  try {
    return new URL(src, base).href;
  } catch {
    return src;
  }
}

export function extractArxivId(url: string): string | undefined {
  const abs = url.match(
    /arxiv\.org\/(?:abs|pdf|html)\/([0-9]{4}\.[0-9]{4,5}(?:v\d+)?|[a-z-]+(?:\.[A-Z]{2})?\/[0-9]{7})/i,
  );
  if (!abs?.[1]) return undefined;
  return abs[1].replace(/\.pdf$/i, "").replace(/v\d+$/i, "");
}

async function fetchHtml(
  url: string,
  timeoutMs = 5000,
): Promise<{ html: string; finalUrl: string } | undefined> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; data-insights-scout/1.0)",
        Accept: "text/html",
      },
      signal: ctrl.signal,
      redirect: "follow",
    });
    if (!res.ok) return undefined;
    // res.url is the post-redirect URL — relative image paths must resolve
    // against it, not the original (ArXiv redirects /html/<id> to a versioned URL).
    return { html: (await res.text()).slice(0, 200_000), finalUrl: res.url };
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchArxivFigure(id: string): Promise<string | undefined> {
  const bases = [
    `https://arxiv.org/html/${id}`,
    `https://ar5iv.labs.arxiv.org/html/${id}`,
  ];
  for (const base of bases) {
    const page = await fetchHtml(base, 7000);
    if (!page) continue;
    // Resolve figure paths against the final (post-redirect) page URL so
    // versioned asset paths like /html/<id>v1/figures/x.png stay valid.
    const figures = allImgSrcs(page.html)
      .map((src) => resolveUrl(src, page.finalUrl))
      .filter((src) => isLikelyImage(src, "image/") && !isDecorative(src));
    if (figures[0]) return figures[0];
  }
  return fetchPageImage(`https://arxiv.org/abs/${id}`);
}

/**
 * Thumbnail the publisher already attached to the feed item.
 * Does not fetch article HTML or read content:encoded.
 */
export function imageFromFeedItem(item: Record<string, unknown>): string | undefined {
  const found: string[] = [];
  collect(item["media:thumbnail"], found);
  collect(item["media:content"], found);
  collect(item["media:group"], found);
  collect(item["itunes:image"], found);
  collect(item.enclosure, found);

  const links = item.link;
  if (Array.isArray(links)) {
    for (const link of links) {
      const rel = feedText((link as { rel?: unknown; "@_rel"?: unknown })?.rel) ||
        feedText((link as { "@_rel"?: unknown })["@_rel"]);
      const type = typeOf(link);
      if (rel === "enclosure" || type.startsWith("image/")) {
        collect(link, found);
      }
    }
  }

  const htmlFields = [
    item.description,
    item.summary,
    item.content,
    item["content:encoded"],
  ];
  for (const field of htmlFields) {
    const html = typeof field === "string" ? field : feedText(field);
    const fromHtml = firstImgInHtml(html);
    if (fromHtml) found.push(fromHtml);
  }

  // Publisher chrome (logos, social cards, OG defaults) is worse than no image
  // at all — it renders as a blank tile — so the studio gets the story instead.
  return found
    .map(decodeFeedUrl)
    .map((url) => normalizeImageUrl(url))
    .find((url): url is string => !!url && !isWeakStoryImage(url));
}

function firstImgInHtml(html: string): string | undefined {
  return allImgSrcs(html).find((url) => isLikelyImage(url, "image/"));
}

async function fetchPageImage(articleUrl: string): Promise<string | undefined> {
  if (!articleUrl.startsWith("http")) return undefined;
  const page = await fetchHtml(articleUrl, 4500);
  if (!page) return undefined;
  const html = page.html;
  const tagged =
    html.match(
      /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    ) ||
    html.match(
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
    ) ||
    html.match(
      /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
    ) ||
    html.match(
      /<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/i,
    );
  const candidates: string[] = [];
  if (tagged?.[1]) candidates.push(decodeFeedUrl(tagged[1]));
  for (const src of allImgSrcs(html)) {
    candidates.push(resolveUrl(src, page.finalUrl || articleUrl));
  }

  for (const raw of candidates) {
    let image = raw;
    if (image.startsWith("//")) image = `https:${image}`;
    const url = normalizeImageUrl(image);
    if (!url || !isLikelyImage(url, "image/") || isDecorative(url)) continue;
    if (await imageLooksReachable(url)) return url;
  }
  return undefined;
}

function extractYoutubeThumbFromUrl(rawUrl: string): string | undefined {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes("youtu.be")) {
      const vid = u.pathname.replace(/^\//, "").slice(0, 11);
      if (/^[a-zA-Z0-9_-]{11}$/.test(vid)) return `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
    }
    if (u.hostname.includes("youtube.com")) {
      const vid = u.searchParams.get("v")?.slice(0, 11);
      if (vid && /^[a-zA-Z0-9_-]{11}$/.test(vid)) {
        return `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
      }
    }
  } catch {
    // ignore
  }
  return undefined;
}

/**
 * Digg cluster pages list the underlying primary publisher URLs (#source-posts)
 * while their own og:image is a text tile. Resolve a real photo from those
 * linked publisher articles or embedded YouTube coverage first.
 */
async function resolveDiggClusterImage(diggUrl: string): Promise<string | undefined> {
  const page = await fetchHtml(diggUrl, 4_500);
  if (!page) return undefined;

  const extLinks: string[] = [];
  const seen = new Set<string>();
  const skipHosts =
    /(?:^|\.)(?:digg\.com|twitter\.com|x\.com|facebook\.com|instagram\.com|tiktok\.com|reddit\.com|linkedin\.com|apple\.com|play\.google\.com|cloudflare\.com|w3\.org)$/i;

  for (const m of page.html.matchAll(/href="(https?:\/\/[^"#\s]+)"/gi)) {
    const href = decodeFeedUrl(m[1] ?? "");
    if (!href || seen.has(href)) continue;
    try {
      const u = new URL(href);
      if (skipHosts.test(u.hostname)) continue;
      seen.add(href);
      extLinks.push(href);
    } catch {
      // ignore invalid URL
    }
    if (extLinks.length >= 12) break;
  }

  // Prefer editorial article publisher photos first, keeping YouTube thumbnails as fast fallback.
  let ytThumb: string | undefined;
  const articleLinks: string[] = [];
  for (const link of extLinks) {
    const yt = extractYoutubeThumbFromUrl(link);
    if (yt) {
      ytThumb ??= yt;
    } else {
      articleLinks.push(link);
    }
  }

  for (const link of articleLinks.slice(0, 4)) {
    const found = await fetchPageImage(link);
    if (found) return found;
  }
  if (ytThumb && (await imageLooksReachable(ytThumb))) {
    return ytThumb;
  }
  return undefined;
}

const WIKI_STOPWORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "into", "over", "after",
  "says", "said", "gets", "new", "more", "why", "how", "what", "will", "about",
  "your", "they", "their", "have", "has", "was", "were", "are", "not", "but",
]);

/**
 * Lightweight Wikipedia lead-image fallback so any story whose publisher blocks
 * og:image still receives a relevant, rights-clean editorial photograph.
 */
async function findWikipediaTopicPhoto(title: string): Promise<string | undefined> {
  const cleaned = title
    .replace(/&amp;/gi, "&")
    .replace(/&#39;|&apos;|’/g, "'")
    .replace(/[^a-zA-Z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length < 8) return undefined;

  const words = cleaned.split(" ").filter((w) => w.length >= 3 && !WIKI_STOPWORDS.has(w.toLowerCase()));
  const capitalized = words.filter((w) => /^[A-Z]/.test(w)).slice(0, 4);
  const query = (capitalized.length >= 2 ? capitalized : words.slice(0, 4)).join(" ");
  if (query.length < 4) return undefined;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3_500);
  try {
    const endpoint = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      query,
    )}&gsrlimit=6&prop=pageimages&piprop=thumbnail&pithumbsize=960&format=json&origin=*`;
    const res = await fetch(endpoint, {
      signal: ctrl.signal,
      headers: {
        "User-Agent": "data-insights-scout/1.0 (https://insights.navigatorslab.com; ops@navigatorslab.com)",
        Accept: "application/json",
      },
    });
    if (!res.ok) return undefined;
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          { index?: number; thumbnail?: { source?: string; width?: number; height?: number } }
        >;
      };
    };
    const pages = Object.values(data.query?.pages ?? {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99),
    );
    for (const p of pages) {
      const src = p.thumbnail?.source;
      const width = p.thumbnail?.width ?? 0;
      if (!src || width < 300) continue;
      const lower = src.toLowerCase();
      if (lower.includes(".svg") || lower.includes("flag_of") || lower.includes("map") || isDecorative(src)) {
        continue;
      }
      return normalizeImageUrl(src) ?? src;
    }
    return undefined;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

/** Keep the URL unless the publisher is clearly serving a 404 / HTML error page. */
async function imageLooksReachable(url: string): Promise<boolean> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: ctrl.signal,
      headers: {
        Accept: "image/avif,image/webp,image/*,*/*;q=0.8",
        "User-Agent": "Mozilla/5.0 (compatible; data-insights-scout/1.0)",
      },
    });
    if (res.status === 404 || res.status === 410) return false;
    const ctype = (res.headers.get("content-type") ?? "").toLowerCase();
    if (ctype.startsWith("text/html") || ctype.startsWith("application/json")) return false;
    return true;
  } catch {
    return true;
  } finally {
    clearTimeout(timer);
  }
}

async function findSmartImage(event: RawEvent): Promise<string | undefined> {
  const repo = githubRepoFromUrl(event.url);
  if (repo) return githubOpenGraphImage(repo);
  const arxivId = extractArxivId(event.url);
  if (arxivId || event.source === "arxiv-ai" || event.source === "arxiv-robotics") {
    if (arxivId) {
      const figure = await fetchArxivFigure(arxivId);
      if (figure) return normalizeImageUrl(figure);
    }
  }
  if (event.source === "digg" || event.url.includes("digg.com/")) {
    const diggImg = await resolveDiggClusterImage(event.url);
    if (diggImg) return diggImg;
  }
  const pageImg = await fetchPageImage(event.url);
  if (pageImg) return pageImg;
  if (event.title && event.title.trim().length >= 8) {
    return findWikipediaTopicPhoto(event.title);
  }
  return undefined;
}

/** Fill gaps: paper figures for ArXiv, publisher photos for Digg, otherwise og/twitter or Wikipedia photo. */
export async function hydrateMissingImages(events: RawEvent[]): Promise<void> {
  await Promise.all(
    events.map(async (event) => {
      if (event.imageUrl) {
        event.imageUrl = normalizeImageUrl(event.imageUrl) ?? event.imageUrl;
        return;
      }
      event.imageUrl = await findSmartImage(event);
    }),
  );
}

/** Fill imageless archive rows (capped). Also replaces stored 404 thumbnails. */
export async function hydrateImagelessEvents(
  events: { id: string; url: string; source: RawEvent["source"]; title?: string; imageUrl?: string }[],
): Promise<{ id: string; imageUrl: string }[]> {
  const found: { id: string; imageUrl: string }[] = [];
  await Promise.all(
    events.map(async (event) => {
      const current = normalizeImageUrl(event.imageUrl) ?? event.imageUrl;
      if (current && !isWeakStoryImage(current) && (await imageLooksReachable(current))) {
        if (current !== event.imageUrl) found.push({ id: event.id, imageUrl: current });
        return;
      }
      const imageUrl = await findSmartImage({
        source: event.source,
        title: event.title ?? "",
        url: event.url,
        publishedAt: 0,
        contentBasis: "title-only",
      });
      if (imageUrl && !isWeakStoryImage(imageUrl)) found.push({ id: event.id, imageUrl });
    }),
  );
  return found;
}

export function redditPreviewImage(data: Record<string, unknown>): string | undefined {
  const preview = data.preview as
    | { images?: { source?: { url?: string } }[] }
    | undefined;
  const fromPreview = preview?.images?.[0]?.source?.url;
  const previewUrl = normalizeImageUrl(fromPreview);
  if (previewUrl) return previewUrl;
  const thumb = String(data.thumbnail ?? "");
  if (thumb.startsWith("http")) return normalizeImageUrl(thumb);
  return undefined;
}

export function githubOpenGraphImage(fullName: string): string | undefined {
  if (!fullName.includes("/")) return undefined;
  return `https://opengraph.githubassets.com/1/${fullName}`;
}
