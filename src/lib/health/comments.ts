import type { ModerationStatus } from "@/lib/moderation";
import { readDoc, writeDoc } from "@/lib/storage";
import {
  HEALTH_PERSPECTIVE_TAGS,
  type HealthPerspectiveTag,
  type HealthStoryComment,
} from "./types";

export {
  HEALTH_PERSPECTIVE_TAGS,
  type HealthPerspectiveTag,
  type HealthStoryComment,
};

const MAX_COMMENTS_PER_GUIDE = 300;
const slugQueues = new Map<string, Promise<unknown>>();

function normalizeSlug(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
}

function docNameForSlug(slug: string): string {
  return `health-comments--${slug}.json`;
}

function shortId(seed: string): string {
  let h = 5381;
  for (let i = 0; i < seed.length; i++) h = ((h << 5) + h + seed.charCodeAt(i)) | 0;
  return `${Date.now().toString(36)}-${Math.abs(h).toString(36).slice(0, 6)}`;
}

export function normalizePerspectiveTag(raw: unknown): HealthPerspectiveTag {
  if (typeof raw === "string") {
    const found = HEALTH_PERSPECTIVE_TAGS.find((t) => t.toLowerCase() === raw.trim().toLowerCase());
    if (found) return found;
  }
  return "Personal Experience";
}

/**
 * Per-slug KV/file storage (`health-comments--<slug>.json`) scales to 800+
 * health guides without single-document KV contention or 25 MB size limits.
 */
export async function readHealthComments(rawSlug: string): Promise<HealthStoryComment[]> {
  const slug = normalizeSlug(rawSlug);
  if (!slug || slug.length < 3) return [];
  const list = await readDoc<HealthStoryComment[]>(docNameForSlug(slug));
  if (!Array.isArray(list)) return [];
  return list.slice().sort((a, b) => b.createdAt - a.createdAt);
}

export function visibleHealthComments(comments: readonly HealthStoryComment[]): HealthStoryComment[] {
  return comments.filter((c) => c.status === "approved" || c.status === "pending");
}

export async function addHealthComment(input: {
  slug: string;
  author: string;
  perspectiveTag?: unknown;
  text: string;
  status: ModerationStatus;
  moderationReason?: string;
}): Promise<HealthStoryComment> {
  const slug = normalizeSlug(input.slug);
  if (!slug || slug.length < 3) throw new Error("invalid health guide slug");

  const comment: HealthStoryComment = {
    id: shortId(`${slug}:${input.text}:${Date.now()}`),
    slug,
    author: input.author.trim().slice(0, 40) || "Reader",
    perspectiveTag: normalizePerspectiveTag(input.perspectiveTag),
    text: input.text.trim().slice(0, 800),
    status: input.status,
    moderationReason: input.moderationReason,
    createdAt: Date.now(),
  };

  const prev = slugQueues.get(slug) ?? Promise.resolve();
  const run = prev.then(async () => {
    const existing = (await readDoc<HealthStoryComment[]>(docNameForSlug(slug))) ?? [];
    const next = [...(Array.isArray(existing) ? existing : []), comment].slice(-MAX_COMMENTS_PER_GUIDE);
    await writeDoc(docNameForSlug(slug), next, { compact: true });
    return comment;
  });
  slugQueues.set(
    slug,
    run.catch(() => undefined),
  );
  return run;
}
