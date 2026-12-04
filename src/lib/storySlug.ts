import { primaryCategory } from "./categories";
import { categorySlug } from "./themes";
import { SOURCES, type NewsCategory } from "./types";

/**
 * Pure, client-safe SEO-friendly story slug helpers.
 *
 * Canonical URL shape:
 *   /story/<what-the-story-is-about>-<desk>-insights--<canonicalId>
 *
 * Example:
 *   /story/warren-says-huang-lied-about-nvidia-chips-in-china-ai-insights--digg-0yfvnw7
 *
 * Backward compatibility:
 *   Old short links (`/story/digg-0yfvnw7`) resolve cleanly via
 *   `extractCanonicalStoryId()` and permanently redirect (`308`) to the
 *   canonical SEO slug so zero permalinks ever break.
 */

const STOPWORDS = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "but",
  "for",
  "nor",
  "with",
  "from",
  "that",
  "this",
  "these",
  "those",
  "into",
  "onto",
  "over",
  "under",
  "about",
  "after",
  "before",
  "between",
  "through",
  "during",
  "without",
  "within",
  "its",
  "their",
  "our",
  "your",
  "his",
  "her",
  "was",
  "were",
  "are",
  "been",
  "being",
  "have",
  "has",
  "had",
]);

const KNOWN_SOURCES_DESC = Object.keys(SOURCES).sort((a, b) => b.length - a.length);

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&#x27;/gi, "'")
    .replace(/&rsquo;|&lsquo;|’|‘/gi, "'")
    .replace(/&mdash;|&ndash;/gi, " ");
}

function slugifyTitleKeywords(title: string, maxLen = 58): string {
  const cleaned = decodeBasicEntities(title)
    .toLowerCase()
    .replace(/'s\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (!cleaned) return "signal";

  const rawTokens = cleaned.split(/\s+/).filter(Boolean);
  const meaningful =
    rawTokens.length > 7
      ? rawTokens.filter((w, idx) => idx === 0 || !STOPWORDS.has(w))
      : rawTokens;
  const tokens = meaningful.length >= 3 ? meaningful : rawTokens;

  const picked: string[] = [];
  let length = 0;
  for (const token of tokens) {
    const nextLen = length === 0 ? token.length : length + 1 + token.length;
    if (nextLen > maxLen && picked.length >= 3) break;
    picked.push(token);
    length = nextLen;
    if (picked.length >= 10) break;
  }

  return picked.join("-") || "signal";
}

/** Build the canonical SEO-friendly slug segment for `/story/[slug]`. */
export function buildStorySlug(story: {
  id: string;
  title: string;
  categories?: NewsCategory[];
}): string {
  const canonicalId = extractCanonicalStoryId(story.id);
  const titlePart = slugifyTitleKeywords(story.title, 58);
  const desk = primaryCategory(story.categories);
  const deskPart = desk && desk !== "Other" && desk !== "Top News" ? categorySlug(desk) : "";

  const parts = [titlePart];
  if (deskPart && !titlePart.includes(deskPart)) {
    parts.push(deskPart);
  }
  if (!titlePart.endsWith("insights") && !parts.includes("insights")) {
    parts.push("insights");
  }
  return `${parts.join("-")}--${canonicalId}`;
}

/** Canonical relative path `/story/<seo-slug>--<id>` (falls back to `/story/<id>` if title missing). */
export function storyPath(story: {
  id: string;
  title?: string;
  categories?: NewsCategory[];
}): string {
  const canonicalId = extractCanonicalStoryId(story.id);
  if (story.title && story.title.trim().length > 0) {
    return `/story/${buildStorySlug({
      id: canonicalId,
      title: story.title,
      categories: story.categories,
    })}`;
  }
  return `/story/${encodeURIComponent(canonicalId)}`;
}

/**
 * Recover the canonical short story ID (`digg-0yfvnw7`, `openai-news-1a2b3c4`, etc.)
 * from either a raw ID or a full SEO-friendly slug.
 */
export function extractCanonicalStoryId(slugOrId: string): string {
  let raw = slugOrId.trim();
  if (!raw) return "";
  try {
    raw = decodeURIComponent(raw);
  } catch {
    // keep raw if malformed percent-encoding
  }
  const sepIdx = raw.lastIndexOf("--");
  if (sepIdx !== -1 && sepIdx + 2 < raw.length) {
    return raw.slice(sepIdx + 2).trim();
  }
  // Fallback: match `-<knownSource>-<base36hash>` at the end of a single-hyphen slug.
  for (const src of KNOWN_SOURCES_DESC) {
    const marker = `-${src}-`;
    const pos = raw.lastIndexOf(marker);
    if (pos > 0) {
      const candidate = raw.slice(pos + 1);
      if (/^[a-z0-9-]+-[a-z0-9]{4,14}$/i.test(candidate)) {
        return candidate;
      }
    }
  }
  return raw;
}
