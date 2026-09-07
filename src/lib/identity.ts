/**
 * URL helpers for house contributors and reader commenters.
 * Kept free of Node fs so client components can import it.
 */

export function authorSlug(name: string): string {
  const s = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return s || "reader";
}

export function readerHref(name: string): string {
  return `/readers/${authorSlug(name)}`;
}

export function contributorHref(id: string): string {
  return `/agents/${id}`;
}

export function isAuthorSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 48;
}
