/**
 * Story image quality gates (Navigators Insights).
 *
 * A card can look like "text with no picture" even when `imageUrl` is set:
 *
 *   WEAK      the publisher only offered a brand mark, social card, a
 *             placeholder, or a thumbnail far too small to show — site logos,
 *             OG default tiles, `.svg` wordmarks, and 32px icons served
 *             through an image optimiser. On a card these read as blank
 *             space: a 700-byte thumbnail stretched across a hero is an
 *             empty grey rectangle.
 *   DUPLICATE the same photo handed to several stories: site-wide social
 *             tiles, or a topical encyclopedia shot the resolver reused.
 *
 * Both are rejected so the story falls through to the story-image studio,
 * which commissions an original illustration instead. Kept free of Node fs so
 * the ingest path, the studio and the render path can all import it.
 */

export type StoryImageDropReason = "weak" | "duplicate";

/**
 * Filename tokens that mark publisher chrome rather than a picture of the
 * story. Matched as whole tokens, so "silicon-valley.jpg" never trips "icon"
 * the way a substring test would.
 */
const WEAK_TOKENS = new Set([
  "logo",
  "logos",
  "logotype",
  "lockup",
  "wordmark",
  "favicon",
  "sprite",
  "icon",
  "icons",
  "placeholder",
  "default",
  "fallback",
  "missing",
  "blank",
  "noimage",
  "no-image",
  "social",
  "tile",
  "briefing",
  "share",
  "sharecard",
  "og",
  "opengraph",
  "thumb",
  "thumbs",
  "thumbnail",
  "tiny",
  "spacer",
  "avatar",
]);

/**
 * A card is roughly 400 CSS px wide and the hero is wider still, so anything
 * a publisher declares as narrower than this cannot fill one. "Picture" not
 * "device pixel": a 400px declaration is fine, a 32px one is a favicon.
 */
const MIN_DECLARED_WIDTH = 400;

/** WordPress-style size suffixes this small are generated thumbs, not photos. */
const MIN_THUMB_EDGE = 200;

/**
 * True when the URL itself declares the image is too small to show: image
 * optimisers advertise the rendered width (`/_next/image?url=…&w=32`,
 * `?width=64`), and most CMSs generate `photo-150x150.jpg` squares.
 *
 * This is the failure that made the front page look broken: a 703-byte,
 * 32px-wide JPEG from a Next.js optimiser was a perfectly valid `imageUrl`,
 * so nothing replaced it and the hero rendered it across the full width.
 */
export function looksTinyImage(url: string): boolean {
  const lower = url.trim().toLowerCase();
  if (!lower) return false;
  for (const match of lower.matchAll(/[?&](?:w|width|h|height|sz|size|maxwidth|max-width)=(\d{1,5})/g)) {
    const declared = Number(match[1]);
    if (declared > 0 && declared < MIN_DECLARED_WIDTH) return true;
  }
  const suffix = lower.match(/-(\d{2,4})x(\d{2,4})(?=\.(?:jpe?g|png|webp|gif|avif))/);
  if (suffix) {
    const widest = Math.max(Number(suffix[1]), Number(suffix[2]));
    if (widest < MIN_THUMB_EDGE) return true;
  }
  return false;
}

/** Filename tokens of the last path segment. */
function fileTokens(url: string): string[] {
  const name = url.replace(/[?#].*$/, "").split("/").pop() ?? "";
  return name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/**
 * Directories that exist to hold chrome: `/thumb/hero.jpg`, `/avatars/j.jpg`.
 * Matched as EXACT path segments, never as substrings — an article slug like
 * `/blog/social-media-report/cover.jpg` must not read as "social tile".
 */
const CHROME_DIRS = new Set([
  "thumb",
  "thumbs",
  "thumbnail",
  "thumbnails",
  "avatar",
  "avatars",
  "icon",
  "icons",
  "sprite",
  "sprites",
  "logo",
  "logos",
  "tile",
  "tiles",
]);

/**
 * Unmistakable brand/header/social-card directories that NEVER hold real
 * story photography even when nested deep inside CMS paths (e.g.
 * `fred.stlouisfed.org/-/media/.../Header/FRED.png` or
 * `www.canada.ca/content/dam/ircc/images/twittercard/...`).
 */
const DEEP_CHROME_DIRS = new Set([
  "header",
  "headers",
  "site-header",
  "masthead",
  "twittercard",
  "twittercards",
  "sharecard",
  "sharecards",
  "brandmark",
  "wordmarks",
]);

function allDirectories(url: string): string[] {
  let pathname = url;
  try {
    pathname = new URL(url).pathname;
  } catch {
    pathname = url.replace(/[?#].*$/, "");
  }
  const segments = pathname.split("/").filter(Boolean);
  segments.pop(); // filename checked separately
  return segments.map((segment) => segment.toLowerCase());
}

/**
 * The URL's leading directories (the filename is checked separately).
 *
 * Only the first two are considered, because position matters: an asset
 * library puts chrome at its root (`/thumbs/hero.jpg`), while Wikimedia
 * serves REAL photographs from `…/commons/thumb/…` — judging by any segment
 * would have thrown away every image the resolver finds.
 */
function leadingDirectories(url: string): string[] {
  return allDirectories(url).slice(0, 2);
}

/**
 * Hosts that serve a *generated* tile instead of a photograph.
 *
 * GitHub renders the repository name onto a white card for every repo and
 * serves it from `opengraph.githubassets.com`. It is a real 1200×600 image and
 * it carries no filename, so nothing else here catches it — but on a card it
 * reads exactly like the failure this module exists to prevent: a white
 * rectangle with text, where a picture of the story should be.
 */
const CARD_HOSTS = new Set(["opengraph.githubassets.com"]);

function imageHost(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/**
 * True when an image is technically present but useless on a card: brand
 * marks, social/OG defaults, placeholders, anything the URL declares as
 * thumbnail-sized, generated repository cards, and every vector `.svg`
 * (photos are never SVG; site wordmarks and icons almost always are).
 */
export function isWeakStoryImage(url: string | undefined | null): boolean {
  if (!url) return false;
  const lower = url.trim().toLowerCase();
  if (!lower) return false;
  if (CARD_HOSTS.has(imageHost(lower))) return true;
  if (/\.svg([?#]|$)/.test(lower)) return true;
  if (/[/_-]1x1\./.test(lower)) return true;
  if (looksTinyImage(lower)) return true;
  if (leadingDirectories(lower).some((segment) => CHROME_DIRS.has(segment))) return true;
  if (allDirectories(lower).some((segment) => DEEP_CHROME_DIRS.has(segment))) return true;
  return fileTokens(lower).some(
    (token) =>
      WEAK_TOKENS.has(token) ||
      // "avatars", "thumbs", "sprites": the plural is the same chrome.
      (token.endsWith("s") && WEAK_TOKENS.has(token.slice(0, -1))),
  );
}

/**
 * Cross-story identity for an image: host + path, lower-cased, with resize
 * and cache parameters stripped — `img.jpg?w=1200` is the same picture as
 * `img.jpg`.
 */
export function storyImageKey(url: string): string {
  const trimmed = url.trim().toLowerCase();
  try {
    const parsed = new URL(trimmed);
    return `${parsed.hostname.replace(/^www\./, "")}${parsed.pathname}`.replace(/\/+$/, "");
  } catch {
    return trimmed.replace(/[?#].*$/, "").replace(/\/+$/, "");
  }
}

export interface StoryImagePlan {
  /** story id → the image it keeps. */
  keep: Map<string, string>;
  /** story id → why its stored image was rejected. */
  drop: Map<string, StoryImageDropReason>;
}

/**
 * Decide, for stories in reading order (newest first), which keep the image
 * they have and which need commissioned art. The first story to claim an
 * image keeps it; every later story sharing that picture is treated as
 * repeated coverage of the same visual, so readers never see it twice.
 */
export function planStoryImages(
  stories: readonly { id: string; imageUrl?: string }[],
): StoryImagePlan {
  const keep = new Map<string, string>();
  const drop = new Map<string, StoryImageDropReason>();
  const owners = new Map<string, string>();

  for (const story of stories) {
    const url = story.imageUrl?.trim();
    if (!url) continue;
    if (isWeakStoryImage(url)) {
      drop.set(story.id, "weak");
      continue;
    }
    const key = storyImageKey(url);
    if (owners.has(key)) {
      drop.set(story.id, "duplicate");
      continue;
    }
    owners.set(key, story.id);
    keep.set(story.id, url);
  }

  return { keep, drop };
}

/** Copies of the stories with rejected images removed (never mutates input). */
export function applyStoryImagePlan<T extends { id: string; imageUrl?: string }>(
  stories: readonly T[],
): T[] {
  const { drop } = planStoryImages(stories);
  return stories.map((story) => (drop.has(story.id) ? { ...story, imageUrl: undefined } : story));
}

/**
 * Should the studio commission an illustration for this story? True when it
 * has no image at all, or only a rejected one. Reuse needs the whole archive,
 * so pair this with `planStoryImages`.
 */
export function needsStoryArt(story: { imageUrl?: string }): boolean {
  return !story.imageUrl || isWeakStoryImage(story.imageUrl);
}

export interface StoryArtPlan<T> {
  /** Stories that should end up with original art, in the order given. */
  candidates: T[];
  /** Images the archive already shows; the resolver must not reuse them. */
  usedKeys: Set<string>;
}

/**
 * The studio's work queue: every story whose stored image is missing, weak or
 * a repeat, minus the ones already briefed (their brief is retried from the
 * admin path, not re-briefed here).
 */
export function planStoryArt<
  T extends { id: string; imageUrl?: string; storyImagePrompt?: string },
>(stories: readonly T[]): StoryArtPlan<T> {
  const { keep } = planStoryImages(stories);
  const usedKeys = new Set<string>();
  for (const url of keep.values()) usedKeys.add(storyImageKey(url));
  const candidates = stories.filter(
    (story) =>
      !story.storyImagePrompt && (!story.imageUrl || needsStoryArt(story) || !keep.has(story.id)),
  );
  return { candidates, usedKeys };
}

/** Why a story is still waiting on commissioned art. */
export type StoryArtReason = "missing" | "weak" | "duplicate" | "briefed";

export interface StoryArtWorkItem {
  id: string;
  reason: StoryArtReason;
}

export interface StoryArtWorklist {
  /** Stories the studio still has to illustrate, in reading order. */
  items: StoryArtWorkItem[];
  counts: {
    total: number;
    /** Stories already showing a real, un-shared publisher picture. */
    photos: number;
    missing: number;
    weak: number;
    duplicate: number;
    /** Already briefed; retried from the admin path, not re-briefed. */
    briefed: number;
  };
}

/**
 * The operator's view of the art queue: which stories still lack a real
 * picture, and why. Feeds the admin panel so the backlog is visible instead
 * of implied by whatever the homepage happens to show.
 */
export function storyArtWorklist(
  stories: readonly { id: string; imageUrl?: string; storyImagePrompt?: string }[],
): StoryArtWorklist {
  const { keep, drop } = planStoryImages(stories);
  const counts: StoryArtWorklist["counts"] = {
    total: stories.length,
    photos: keep.size,
    missing: 0,
    weak: 0,
    duplicate: 0,
    briefed: 0,
  };
  const items: StoryArtWorkItem[] = [];

  for (const story of stories) {
    if (keep.has(story.id)) continue;
    // An image that was not kept is by definition a dropped one.
    const reason: StoryArtReason = story.imageUrl
      ? (drop.get(story.id) ?? "missing")
      : story.storyImagePrompt
        ? "briefed"
        : "missing";
    counts[reason] += 1;
    items.push({ id: story.id, reason });
  }

  return { items, counts };
}
