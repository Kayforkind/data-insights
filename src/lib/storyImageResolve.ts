import type { ReportEvent } from "./types";
import { candidateRelevant, titleKeywordPhrase, visualSearchPlan } from "./storyImageConcepts";
import { isWeakStoryImage, storyImageKey } from "./storyImageQuality";

/**
 * Story image resolution (found, not painted).
 *
 * Before the studio spends credits painting an illustration, we try to FIND an
 * existing, rights-clean image for the story:
 *
 *   Tier 1 — Wikipedia by exact title: for stories about a company, person,
 *            product or place, the encyclopedia lead image is relevant and
 *            freely licensed. Exact-title resolution (with redirects) cannot
 *            invent a result — a name with no article is simply absent.
 *   Tier 2 — the CONTEXT tier: when the entity is too niche to have an
 *            encyclopedia page (`Pharvaris`, `Copperhead`), search the
 *            story's *concept* instead — a biotech trial finds a laboratory,
 *            a funding round finds a trading floor. See storyImageConcepts.ts.
 *   Tier 3 — Openverse: CC-licensed search. Last because it is both loose and
 *            hard rate-limited (200 anonymous requests per day).
 *
 * Two rules make the difference between "found 20 images" and "200 unique
 * cards", and both come from measuring the real queue:
 *
 *  1. SKIM, don't grab. Every search returns up to `CANDIDATES_PER_QUERY`
 *     usable results and we take the first one that (a) is on-topic for the
 *     concept, (b) is not publisher chrome, and (c) is not already on another
 *     card. Taking the top hit — the old behaviour — handed the same popular
 *     photo to story after story.
 *  2. BE A GOOD CITIZEN. Wikimedia throttles bursts by IP (we saw HTTP 429
 *     within ~100 rapid requests), and Openverse allows only 200 anonymous
 *     requests per day. So every lookup is pooled for reuse, paced through a
 *     shared limiter, backed off on 429, and the breadth tier stays on
 *     Wikipedia — whose budget is effectively unbounded.
 *
 * House rules preserved:
 * - Keyless, read-only public APIs only; a failing source returns null.
 * - We store the image URL + credit line, never article text.
 * - Source-supplied thumbnails still win (this module only runs when none).
 */

/**
 * Wikimedia asks for an identifying User-Agent with a contact route, and
 * throttles generic browser strings. Openverse asks for the same.
 */
export const RESOLVER_UA =
  "data-insights-scout/1.0 (https://insights.navigatorslab.com; ops@navigatorslab.com)";

/** Minimum thumbnail width worth showing on a card. */
const MIN_WIDTH = 300;

/** How deep a single search is skimmed. 20 pages → ~8-14 lead images. */
export const CANDIDATES_PER_QUERY = 20;

/** Minimum gap between Wikimedia calls, so a pass never looks like a burst. */
export const WIKI_MIN_INTERVAL_MS = 350;

export interface FoundImage {
  imageUrl: string;
  /** Short museum-label credit, e.g. "Wikipedia · CC BY-SA". */
  credit: string;
  via: "wikipedia" | "openverse";
  width?: number;
  /** Where the hit came from (article title / search phrase) — for logs. */
  via_title?: string;
  /** The article's short description, which is what catches namesakes. */
  description?: string;
}

// ---------------------------------------------------------------------------
// Query building (pure, tested)
// ---------------------------------------------------------------------------

/**
 * Entity names worth looking up: the enrichment's entities, then the "who".
 *
 * `who` is dropped when it is just the headline's first word. That shape is
 * an extraction artifact in this archive ("How to Build a Printer" → who:
 * "How", "Why apps want your medical records" → who: "Why"), and looking up
 * "How" on Wikipedia resolves to a disambiguation page at best — or, through
 * a loose search, to something entirely unrelated.
 */
export function preciseQueries(story: ReportEvent): string[] {
  const queries: string[] = [];
  const push = (raw: string | undefined) => {
    const q = raw?.trim() ?? "";
    if (q.length >= 3 && !queries.includes(q)) queries.push(q);
  };
  for (const entity of (story.enrichment?.entities ?? []).slice(0, 3)) push(entity);
  const who = story.who?.trim() ?? "";
  const firstTitleWord = story.title.trim().split(/\s+/)[0] ?? "";
  const isTitleFragment = who.toLowerCase() === firstTitleWord.toLowerCase();
  if (who && who !== "Industry participant" && !isTitleFragment) push(who);
  return queries.slice(0, 3);
}

/** Entity queries first (highest relevance), then the cleaned headline. */
export function imageQueries(story: ReportEvent): string[] {
  const queries = preciseQueries(story);
  const title = titleKeywordPhrase(story);
  if (title && !queries.includes(title)) queries.push(title);
  return queries.slice(0, 3);
}

/** Openverse results must carry a license we can attribute. */
export function openverseUsable(r: { url?: string; license?: string; width?: number }): boolean {
  if (!r.url || !r.license) return false;
  if (isWeakStoryImage(r.url)) return false;
  if (r.width !== undefined && r.width < MIN_WIDTH) return false;
  return /^(cc0|pdm|by|by-sa)$/i.test(r.license.trim());
}

// ---------------------------------------------------------------------------
// Pacing (shared by every Wikipedia call in a process/pass)
// ---------------------------------------------------------------------------

let nextWikiSlot = 0;

/** Serialize Wikimedia calls behind a minimum interval (bursts get 429'd). */
export async function paceWikimedia(minIntervalMs = WIKI_MIN_INTERVAL_MS): Promise<void> {
  const now = Date.now();
  const at = Math.max(now, nextWikiSlot);
  nextWikiSlot = at + minIntervalMs;
  const wait = at - now;
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
}

/**
 * Throttle breaker. Wikimedia answers 429 with no `Retry-After` on this path,
 * so we pause rather than hammer: two strikes inside a minute closes the
 * door for `THROTTLE_PAUSE_MS`, then we try again. It must decay — a Worker
 * isolate outlives a request, and a latched breaker would blind the resolver
 * for the life of the process.
 */
const THROTTLE_LIMIT = 2;
const STRIKE_WINDOW_MS = 60_000;
const THROTTLE_PAUSE_MS = 120_000;
let throttleUntil = 0;
let strikes = 0;
let lastStrikeAt = 0;

export function wikiThrottled(): boolean {
  return Date.now() < throttleUntil;
}

function noteThrottle(): void {
  const now = Date.now();
  if (now - lastStrikeAt > STRIKE_WINDOW_MS) strikes = 0;
  lastStrikeAt = now;
  strikes += 1;
  if (strikes >= THROTTLE_LIMIT) throttleUntil = now + THROTTLE_PAUSE_MS;
}

/** Test/reset seam — a fresh pass starts optimistic. */
export function resetResolverState(): void {
  strikes = 0;
  throttleUntil = 0;
  lastStrikeAt = 0;
  nextWikiSlot = 0;
}

// ---------------------------------------------------------------------------
// Tier 1 + 3 — Wikipedia (entity-precise, then concept-broad)
// ---------------------------------------------------------------------------

interface WikiHit {
  title: string;
  description: string;
  imageUrl: string;
  width: number;
}

interface WikiPage {
  title?: string;
  missing?: boolean;
  description?: string;
  thumbnail?: { source?: string; width?: number };
}

interface TitleLookup {
  pages?: WikiPage[];
  redirects?: { from?: string; to?: string }[];
}

/**
 * A disambiguation page is a name, not a subject: Wikipedia marks the
 * description "Topics referred to by the same term" and/or titles the page
 * "X (disambiguation)". Its lead image is never the thing we meant.
 */
export function isDisambiguation(page: { title?: string; description?: string }): boolean {
  const title = page.title ?? "";
  const description = page.description ?? "";
  return /disambiguation/i.test(title) || /topics referred to by the same term/i.test(description);
}

/**
 * Resolve entity names to encyclopedia articles by EXACT TITLE, following
 * redirects — one request for the whole story.
 *
 * A search would be the wrong tool here: Wikimedia ranks loosely, so a query
 * with no real article ("Xteink X3", "How") came back with whatever scored
 * closest — an actor, a bird, a band. Exact-title resolution cannot do that.
 * A name that has no article is simply absent, and the story falls through to
 * the concept tier, which is where its picture should come from anyway.
 */
export async function lookupWikipediaTitles(
  titles: readonly string[],
): Promise<{ query: string; title: string; description: string; imageUrl: string; width: number }[]> {
  const wanted = titles.map((t) => t.trim()).filter(Boolean).slice(0, 4);
  if (wanted.length === 0 || wikiThrottled()) return [];
  try {
    await paceWikimedia();
    const url = new URL("https://en.wikipedia.org/w/api.php");
    url.searchParams.set("action", "query");
    url.searchParams.set("titles", wanted.join("|"));
    url.searchParams.set("redirects", "1");
    url.searchParams.set("prop", "pageimages|description");
    url.searchParams.set("piprop", "thumbnail");
    url.searchParams.set("pithumbsize", "800");
    url.searchParams.set("format", "json");
    url.searchParams.set("formatversion", "2");
    const res = await fetch(url, {
      headers: { "User-Agent": RESOLVER_UA, Accept: "application/json" },
      signal: AbortSignal.timeout(12_000),
    });
    if (res.status === 429) {
      noteThrottle();
      return [];
    }
    if (!res.ok) return [];
    const data = (await res.json()) as { query?: TitleLookup };
    const redirectFrom = new Map<string, string>();
    for (const redirect of data.query?.redirects ?? []) {
      if (redirect.from && redirect.to) redirectFrom.set(redirect.to, redirect.from);
    }
    const hits = (data.query?.pages ?? []).map((page) => {
      const title = page.title ?? "";
      const requested = redirectFrom.get(title) ?? title;
      return {
        query: requested,
        title,
        description: page.description ?? "",
        imageUrl: page.missing ? "" : (page.thumbnail?.source ?? ""),
        width: page.thumbnail?.width ?? 0,
      };
    });
    // Preserve the caller's order of preference (first entity beats the third).
    const rank = new Map(wanted.map((title, index) => [title.toLowerCase(), index]));
    return hits.sort(
      (a, b) => (rank.get(a.query.toLowerCase()) ?? 99) - (rank.get(b.query.toLowerCase()) ?? 99),
    );
  } catch {
    return [];
  }
}

/**
 * Skim a Wikipedia search for every usable lead image on the page, rather
 * than the single best-ranked one. Format version 2 gives an array, so hit
 * order is preserved (search rank), which the caller relies on.
 */
export async function searchWikipedia(query: string, limit = CANDIDATES_PER_QUERY): Promise<WikiHit[]> {
  if (wikiThrottled()) return [];
  try {
    await paceWikimedia();
    const url = new URL("https://en.wikipedia.org/w/api.php");
    url.searchParams.set("action", "query");
    url.searchParams.set("generator", "search");
    url.searchParams.set("gsrsearch", query);
    url.searchParams.set("gsrlimit", String(limit));
    url.searchParams.set("prop", "pageimages|description");
    url.searchParams.set("piprop", "thumbnail");
    url.searchParams.set("pithumbsize", "800");
    url.searchParams.set("format", "json");
    url.searchParams.set("formatversion", "2");
    const res = await fetch(url, {
      headers: { "User-Agent": RESOLVER_UA, Accept: "application/json" },
      signal: AbortSignal.timeout(12_000),
    });
    if (res.status === 429) {
      noteThrottle();
      return [];
    }
    if (!res.ok) return [];
    const data = (await res.json()) as { query?: { pages?: WikiPage[] } };
    return (data.query?.pages ?? [])
      .map((page) => ({
        title: page.title ?? "",
        description: page.description ?? "",
        imageUrl: page.thumbnail?.source ?? "",
        width: page.thumbnail?.width ?? 0,
      }))
      .filter((hit) => hit.imageUrl && hit.width >= MIN_WIDTH);
  } catch {
    return [];
  }
}

/**
 * Entity-precise find: resolve the story's names by exact title and take the
 * best unclaimed article image. No relevance gate is needed (an entity match
 * is the entity), but disambiguation pages, missing articles and chrome are
 * all refused — those are exactly the "nonsense article" cases.
 */
export async function findEntityImage(
  story: ReportEvent,
  usedKeys: ReadonlySet<string> = new Set(),
  pools?: Map<string, FoundImage[]>,
): Promise<FoundImage | null> {
  const titles = preciseQueries(story);
  if (titles.length === 0) return null;
  const poolKey = `entity:${[...titles].sort().join("|")}`;
  let candidates = pools?.get(poolKey);
  if (!candidates) {
    const hits = await lookupWikipediaTitles(titles);
    candidates = hits
      .filter((hit) => hit.imageUrl && hit.width >= MIN_WIDTH)
      .filter((hit) => !isDisambiguation(hit))
      .map((hit) => ({
        imageUrl: hit.imageUrl,
        credit: `Wikipedia · ${hit.title}`,
        via: "wikipedia" as const,
        width: hit.width,
        via_title: hit.title,
        description: hit.description,
      }));
    pools?.set(poolKey, candidates);
  }
  return pickCandidate(candidates, { usedKeys });
}

// ---------------------------------------------------------------------------
// Tier 2 — Openverse (CC-licensed search, rate-limited)
// ---------------------------------------------------------------------------

interface OpenverseHit {
  url?: string;
  license?: string;
  width?: number;
  creator?: string;
  title?: string;
  foreign_landing_url?: string;
}

/**
 * One Openverse search, mapped to candidates. Anonymous access allows only
 * 200 requests/day, so callers pass a shared pool and this is only reached
 * for entity-precise queries.
 */
export async function searchOpenverse(query: string): Promise<FoundImage[]> {
  try {
    const url = new URL("https://api.openverse.org/v1/images/");
    url.searchParams.set("q", query);
    url.searchParams.set("license", "cc0,pdm,by,by-sa");
    url.searchParams.set("page_size", "20");
    const res = await fetch(url, {
      headers: { "User-Agent": RESOLVER_UA, Accept: "application/json" },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: OpenverseHit[] };
    return (data.results ?? []).filter(openverseUsable).map((hit) => ({
      imageUrl: hit.url!,
      credit: `${hit.creator?.trim() || "Openverse contributor"} · ${hit.license!.toUpperCase()} via Openverse`,
      via: "openverse" as const,
      width: hit.width,
      via_title: hit.title,
    }));
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Selection (pure, tested)
// ---------------------------------------------------------------------------

/**
 * How well a candidate answers the concept: 2 when the article's own name is
 * on-topic ("Laboratory glassware" for a lab concept), 1 when only its
 * description is ("Public research university" — true but weak), -1 when it
 * is off-topic or a namesake. Ranked rather than merely filtered, so a strong
 * match further down the search results beats a weak match at the top.
 */
export function relevanceScore(candidate: FoundImage, allow: readonly string[]): number {
  if (allow.length === 0) return 0;
  const description = candidate.description ?? "";
  if (!candidateRelevant({ title: candidate.via_title, description }, allow)) return -1;
  const title = (candidate.via_title ?? "").toLowerCase();
  return allow.some((token) => title.includes(token)) ? 2 : 1;
}

/**
 * The best candidate a card may actually show: on-topic for the concept, not
 * publisher chrome, and not already claimed by another story. Everything here
 * is a pure function over already-fetched candidates, so the whole "which
 * picture does this story get" decision is unit-testable.
 */
export function pickCandidate(
  candidates: readonly FoundImage[],
  options: { usedKeys?: ReadonlySet<string>; allow?: readonly string[] } = {},
): FoundImage | null {
  const used = options.usedKeys ?? new Set<string>();
  const allow = options.allow ?? [];
  let best: FoundImage | null = null;
  let bestScore = -1;
  for (const candidate of candidates) {
    if (!candidate.imageUrl) continue;
    if (isWeakStoryImage(candidate.imageUrl)) continue;
    if (used.has(storyImageKey(candidate.imageUrl))) continue;
    const score = relevanceScore(candidate, allow);
    if (score < 0 || score <= bestScore) continue;
    best = candidate;
    bestScore = score;
    if (score === 2) break; // a named match — nothing later can beat it
  }
  return best;
}

// ---------------------------------------------------------------------------
// The resolver
// ---------------------------------------------------------------------------

export interface ResolveOptions {
  /** Image keys already claimed — never handed out again. */
  usedKeys?: ReadonlySet<string>;
  /** Searches already performed (phrase → candidates), shared across stories. */
  pools?: Map<string, FoundImage[]>;
  /** New (uncached) searches allowed for this story. */
  budget?: number;
  /** Hard cap on phrases tried for one story. */
  maxPhrases?: number;
}

/**
 * Resolve a story to a found image, or null to commission artwork.
 *
 * Order is relevance-first: the entity's own encyclopedia page, then an
 * entity Openverse search, then the story's concept phrases (breadth), and
 * finally the headline itself. Anything that survives goes through the same
 * on-topic / not-chrome / not-already-used gate, so a "slightly relevant"
 * picture is only ever used when it is also a picture nobody else has.
 */
export async function resolveStoryImage(
  story: ReportEvent,
  options: ResolveOptions = {},
): Promise<FoundImage | null> {
  const usedKeys = options.usedKeys ?? new Set<string>();
  const pools = options.pools;
  const plan = visualSearchPlan(story, options.maxPhrases ?? 6);
  let budget = options.budget ?? 6;

  /** Pooled lookup: a phrase searched by an earlier story is free. */
  const pooled = async (phrase: string, fetchIt: () => Promise<FoundImage[]>): Promise<FoundImage[]> => {
    const cached = pools?.get(phrase);
    if (cached) return cached;
    if (budget <= 0) return [];
    budget -= 1;
    const results = await fetchIt();
    pools?.set(phrase, results);
    return results;
  };

  // Tier 1 — entity-precise Wikipedia, resolved by exact title (one request).
  const entity = await findEntityImage(story, usedKeys, pools);
  if (entity) return entity;

  // Tier 2 — the story's concept, skimmed from Wikipedia's breadth.
  for (const phrase of plan.phrases) {
    if (budget <= 0 && !pools?.get(phrase)) break;
    const candidates = await pooled(phrase, () => searchWikipedia(phrase).then(toWikiCandidates));
    const hit = pickCandidate(candidates, { usedKeys, allow: plan.allow });
    if (hit) return hit;
  }

  // Tier 3 — Openverse, last and scarcest (200 anonymous requests a day).
  // Only the concept's best phrases are tried, because its search is loose:
  // measured against the real queue it returned a bee species for an AI story
  // and a holiday photo for a drug trial. The concept's allow gate is what
  // keeps it honest, so it is applied here as strictly as in tier 2.
  for (const phrase of plan.phrases.slice(0, 2)) {
    if (budget <= 0 && !pools?.get(`ov:${phrase}`)) break;
    const candidates = await pooled(`ov:${phrase}`, () => searchOpenverse(phrase));
    const hit = pickCandidate(candidates, { usedKeys, allow: plan.allow });
    if (hit) return hit;
  }

  return null;
}

/** Map Wikipedia search hits onto found-image candidates (credit included). */
function toWikiCandidates(hits: WikiHit[]): FoundImage[] {
  return hits.map((hit) => ({
    imageUrl: hit.imageUrl,
    credit: `Wikipedia · ${hit.title}`,
    via: "wikipedia" as const,
    width: hit.width,
    via_title: hit.title,
    description: hit.description,
  }));
}
