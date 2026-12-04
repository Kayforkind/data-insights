import { primaryCategory } from "./categories";
import { categorySlug } from "./themes";
import type { NewsCategory } from "./types";

/**
 * Pure, client-safe SEO-friendly slug helpers for individual startup &
 * business opportunity pages (`/ideas/[slug]`).
 *
 * Canonical URL shape:
 *   /ideas/<idea-title-keywords>-<desk>-opportunity--<canonicalIdeaId>
 *
 * Bare `/ideas/<id>` or stale slug prefixes resolve via `extractCanonicalIdeaId`
 * and 308 permanentRedirect to the canonical URL.
 */

const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "but", "for", "with", "from", "that", "this",
  "into", "over", "after", "about", "through", "without", "your", "their", "our",
]);

function slugifyIdeaTitle(title: string, maxLen = 56): string {
  const cleaned = title
    .toLowerCase()
    .replace(/'s\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (!cleaned) return "venture-blueprint";
  const raw = cleaned.split(/\s+/).filter(Boolean);
  const meaningful =
    raw.length > 7 ? raw.filter((w, i) => i === 0 || !STOPWORDS.has(w)) : raw;
  const tokens = meaningful.length >= 3 ? meaningful : raw;
  const picked: string[] = [];
  let len = 0;
  for (const t of tokens) {
    const next = len === 0 ? t.length : len + 1 + t.length;
    if (next > maxLen && picked.length >= 3) break;
    picked.push(t);
    len = next;
    if (picked.length >= 9) break;
  }
  return picked.join("-") || "venture-blueprint";
}

export function extractCanonicalIdeaId(slugOrId: string): string {
  let raw = slugOrId.trim();
  if (!raw) return "";
  try {
    raw = decodeURIComponent(raw);
  } catch {
    // preserve raw when percent-encoding is malformed
  }
  const sep = raw.lastIndexOf("--");
  if (sep !== -1 && sep + 2 < raw.length) {
    return raw.slice(sep + 2).trim();
  }
  return raw;
}

export function buildIdeaSlug(idea: {
  id: string;
  title: string;
  categories?: NewsCategory[];
}): string {
  const canonicalId = extractCanonicalIdeaId(idea.id);
  const titlePart = slugifyIdeaTitle(idea.title, 56);
  const desk = primaryCategory(idea.categories);
  const deskPart = desk && desk !== "Other" && desk !== "Top News" ? categorySlug(desk) : "";
  const parts = [titlePart];
  if (deskPart && !titlePart.includes(deskPart)) {
    parts.push(deskPart);
  }
  if (!titlePart.endsWith("opportunity") && !parts.includes("opportunity")) {
    parts.push("opportunity");
  }
  return `${parts.join("-")}--${canonicalId}`;
}

export function ideaPath(idea: {
  id: string;
  title?: string;
  categories?: NewsCategory[];
}): string {
  const canonicalId = extractCanonicalIdeaId(idea.id);
  if (idea.title && idea.title.trim().length > 0) {
    return `/ideas/${buildIdeaSlug({
      id: canonicalId,
      title: idea.title,
      categories: idea.categories,
    })}`;
  }
  return `/ideas/${encodeURIComponent(canonicalId)}`;
}

/** Pure helper stripping redundant "MVP:" prefixes for both server and client views. */
export function cleanMvpText(approach?: string): string | null {
  if (!approach) return null;
  return approach
    .replace(/^(?:mvp\s*:\s*|mvp\s+is\s+)/i, (m) => (m.toLowerCase().includes("is") ? "A " : ""))
    .replace(/^A a\s+/i, "A ")
    .replace(/^A an\s+/i, "An ");
}
