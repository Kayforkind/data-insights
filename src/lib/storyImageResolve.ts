import type { ReportEvent } from "./types";

/**
 * Story image resolution (found, not painted).
 *
 * Before the studio spends FreeLLMAPI credits painting an illustration, we
 * try to FIND an existing, rights-clean image for the story:
 *
 *   Tier 1 — Wikipedia page images: for stories about a company, person,
 *            product, or place, the encyclopedia lead image is relevant and
 *            freely licensed. Keyless REST API.
 *   Tier 2 — Openverse: CC-licensed image search over Flickr, Wikimedia,
 *            museums and more. Keyless (rate-limited).
 *
 * Only when both tiers fail does the story fall through to the paid paint
 * pass. Every found image records where it came from (imageCredit on the
 * story row) so the honesty labels stay intact: these are found photographs,
 * clearly distinct from our generated illustrations.
 *
 * House rules preserved:
 * - Keyless, read-only public APIs only; a failing source returns null.
 * - We store the image URL + credit line, never article text.
 * - Source-supplied thumbnails still win (this module only runs when none).
 */

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) data-insights-scout/1.0";

/** Minimum thumbnail width worth showing on a card. */
const MIN_WIDTH = 300;

export interface FoundImage {
  imageUrl: string;
  /** Short museum-label credit, e.g. "Wikipedia · CC BY-SA". */
  credit: string;
  via: "wikipedia" | "openverse";
  width?: number;
}

// ---------------------------------------------------------------------------
// Query building (pure, tested)
// ---------------------------------------------------------------------------

const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "of", "in", "on", "for", "to", "with", "at",
  "by", "from", "is", "are", "was", "were", "be", "been", "new", "how",
  "why", "what", "its", "it's", "after", "before", "over", "into", "amid",
  "says", "said", "will", "can", "could", "should", "may", "might", "us",
]);

/** Entity queries from the enrichment, then a trimmed title query. */
export function imageQueries(story: ReportEvent): string[] {
  const queries: string[] = [];
  const entities = (story.enrichment?.entities ?? []).slice(0, 2);
  for (const e of entities) {
    const q = e.trim();
    if (q.length >= 3 && !queries.includes(q)) queries.push(q);
  }
  const who = story.who?.trim();
  if (who && who !== "Industry participant" && who.length >= 3 && !queries.includes(who)) {
    queries.push(who);
  }
  const titleWords = story.title
    .replace(/[|–—:,'"""()]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w.toLowerCase()))
    .slice(0, 6)
    .join(" ");
  if (titleWords.length >= 6 && !queries.includes(titleWords)) queries.push(titleWords);
  return queries.slice(0, 3);
}

/** Openverse results must carry a license we can attribute. */
export function openverseUsable(r: { url?: string; license?: string; width?: number }): boolean {
  if (!r.url || !r.license) return false;
  if (r.width !== undefined && r.width < MIN_WIDTH) return false;
  return /^(cc0|pdm|by|by-sa)$/i.test(r.license.trim());
}

// ---------------------------------------------------------------------------
// Tier 1 — Wikipedia page image
// ---------------------------------------------------------------------------

interface WikiPage {
  title?: string;
  thumbnail?: { source?: string; width?: number };
}

/** One search call per query; the pageimages prop returns the lead thumbnail. */
export async function findWikipediaImage(query: string): Promise<FoundImage | null> {
  try {
    const url = new URL("https://en.wikipedia.org/w/api.php");
    url.searchParams.set("action", "query");
    url.searchParams.set("generator", "search");
    url.searchParams.set("gsrsearch", query);
    url.searchParams.set("gsrlimit", "3");
    url.searchParams.set("prop", "pageimages");
    url.searchParams.set("piprop", "thumbnail");
    url.searchParams.set("pithumbsize", "800");
    url.searchParams.set("format", "json");
    url.searchParams.set("origin", "*");
    const res = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { query?: { pages?: Record<string, WikiPage> } };
    const pages = Object.values(data.query?.pages ?? {});
    // First page (best search rank) that carries a usable thumbnail wins.
    for (const page of pages) {
      const src = page.thumbnail?.source;
      if (!src) continue;
      const width = page.thumbnail?.width ?? 0;
      if (width < MIN_WIDTH) continue;
      return {
        imageUrl: src,
        credit: `Wikipedia · ${page.title ?? query}`,
        via: "wikipedia",
        width,
      };
    }
    return null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Tier 2 — Openverse (CC-licensed search)
// ---------------------------------------------------------------------------

interface OpenverseHit {
  url?: string;
  license?: string;
  width?: number;
  creator?: string;
  foreign_landing_url?: string;
}

export async function findOpenverseImage(query: string): Promise<FoundImage | null> {
  try {
    const url = new URL("https://api.openverse.org/v1/images/");
    url.searchParams.set("q", query);
    url.searchParams.set("license", "cc0,pdm,by,by-sa");
    url.searchParams.set("page_size", "5");
    const res = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { results?: OpenverseHit[] };
    const hit = (data.results ?? []).find(openverseUsable);
    if (!hit?.url) return null;
    const who = hit.creator?.trim() || "Openverse contributor";
    return {
      imageUrl: hit.url,
      credit: `${who} · ${hit.license!.toUpperCase()} via Openverse`,
      via: "openverse",
      width: hit.width,
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// The resolver
// ---------------------------------------------------------------------------

/** Try every keyless tier in order; null means "nothing found — paint it". */
export async function resolveStoryImage(story: ReportEvent): Promise<FoundImage | null> {
  for (const query of imageQueries(story)) {
    const wiki = await findWikipediaImage(query);
    if (wiki) return wiki;
  }
  const titleQuery = imageQueries(story).at(-1);
  if (titleQuery) {
    const ov = await findOpenverseImage(titleQuery);
    if (ov) return ov;
  }
  return null;
}
