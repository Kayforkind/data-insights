import fs from "node:fs/promises";
import path from "node:path";
import { FREELLMAPI_KEY, freellmapiImagesUrl } from "./freellm";
import { readDoc, writeDoc } from "./storage";
import type { ReportEvent } from "./types";

/**
 * The story image studio (Navigators Insights).
 *
 * Two-stage pipeline so every post can carry a real image:
 *
 *   Stage 1 — the BRIEF. An LLM turns the story into "hard instructions":
 *   a concrete art-direction prompt (scene, subject, composition, light,
 *   mood, palette, what to avoid) written for an image model. The brief is
 *   copied to the database (storyImagePrompt on the archive row) so it can
 *   be reused, edited, or re-run at any time — even months later.
 *
 *   Stage 2 — the PAINTING. The brief goes to the FreeLLMAPI
 *   /images/generations endpoint; the bytes land in
 *   .data-insights/story-images/<id>.jpg with a meta record alongside.
 *
 * House rules (matching the portrait studio):
 * - Every generated image is an original illustration — no scraped photos,
 *   no rights risk. The prompt explicitly forbids real logos and faces.
 * - Generation is best-effort and capped per pass; on failure the story
 *   keeps its typographic plate and the brief stays for the next attempt.
 * - Source-supplied thumbnails still win: we only paint when imageUrl is empty.
 */

const IMAGE_DIR = path.join(process.cwd(), ".data-insights", "story-images");
/** Bytes painted per tick, max — image models are the slowest call we make. */
export const IMAGES_PER_PASS = 3;

export interface StoryImageMeta {
  storyId: string;
  file: string;
  prompt: string;
  model: string;
  generatedAt: number;
}

export interface StoryImageJob {
  storyId: string;
  title: string;
  category: string;
  prompt: string;
}

function metaPath(storyId: string): string {
  return path.join(IMAGE_DIR, `${storyId}.json`);
}

export function storyImageFilePath(storyId: string): string {
  return path.join(IMAGE_DIR, `${storyId}.jpg`);
}

/** KV document names (cloud storage; disk is the local mirror). */
const KV_IMG = (id: string) => `story-images/${id}.jpg.b64`;
const KV_META = (id: string) => `story-images/${id}.json`;

export async function readStoryImageMeta(storyId: string): Promise<StoryImageMeta | null> {
  // KV first (cloud runtime), disk second (local runtime / cold cache).
  try {
    const kv = await readDoc<StoryImageMeta>(KV_META(storyId));
    if (kv) return kv;
  } catch {
    /* fall through to disk */
  }
  try {
    return JSON.parse(await fs.readFile(metaPath(storyId), "utf8")) as StoryImageMeta;
  } catch {
    return null;
  }
}

export async function hasStoryImage(storyId: string): Promise<boolean> {
  if (await readStoryImageMeta(storyId)) return true;
  try {
    await fs.access(storyImageFilePath(storyId));
    return true;
  } catch {
    return false;
  }
}

/* ---------------------------------------------------------------------------
 * Stage 1 — the brief ("hard instructions for the artist")
 * ------------------------------------------------------------------------ */

const BRIEF_SYSTEM = [
  "You are a newspaper art director commissioning an editorial illustration for a story.",
  "Given a headline, source teaser and category, write ONE image-generation prompt as hard instructions for an image model.",
  "Rules for the artwork: abstract-editorial style (vector-painterly), it must not depict real identifiable people, real brand logos, or readable text.",
  "The image should explain the story's core idea visually through metaphor, objects, scenes and composition — like a quality magazine cover brief.",
  "Respond with ONLY compact JSON (no markdown fences):",
  '{"imagePrompt": "one dense paragraph of art direction: subject and scene, composition and camera angle, palette, lighting, mood, style; end with \\"no text, no watermarks, no real logos, no real faces\\"", "alt": "one-sentence accessibility description of the intended image"}',
].join(" ");

interface BriefOut {
  imagePrompt: string;
  alt?: string;
}

/** Quality gate over the LLM's Partial<BriefOut> (chatJSON contract). */
function briefValid(out: Partial<BriefOut>): out is BriefOut {
  return (
    typeof out.imagePrompt === "string" &&
    out.imagePrompt.length >= 60 &&
    out.imagePrompt.length <= 1200 &&
    typeof out.alt === "string" &&
    out.alt.length >= 10
  );
}

/** Deterministic brief used when the LLM chain is down — still usable art direction. */
export function fallbackBrief(story: Pick<ReportEvent, "title" | "summary" | "categories">): BriefOut {
  const cat = story.categories?.[0] ?? "Technology";
  return {
    imagePrompt:
      `Abstract editorial illustration for a ${cat} news story: ${story.title}. ` +
      "Modern vector-painterly magazine style, dramatic rim lighting, deep navy and warm gold palette, " +
      "strong central metaphor composition, clean negative space. " +
      "No text, no watermarks, no real logos, no real faces.",
    alt: `Editorial illustration representing: ${story.title}`,
  };
}

/**
 * Stage 1 — produce the art brief for a story. Uses the shared free-provider
 * LLM chain (chatJSON) with a quality gate; falls back to a deterministic
 * template so a story always ends up with usable instructions in the DB.
 */
export async function writeImageBrief(story: ReportEvent): Promise<BriefOut> {
  const { chatJSON } = await import("./enrich");
  const userPrompt = [
    `Headline: ${story.title}`,
    `Category: ${story.categories?.[0] ?? "Technology"}`,
    story.excerpt ? `Source teaser (may be truncated): ${story.excerpt}` : "No teaser available — brief from the headline.",
  ].join("\n");

  const out = await chatJSON<BriefOut>(BRIEF_SYSTEM, userPrompt, {
    maxTokens: 400,
    temperature: 0.4,
    validate: briefValid,
  });
  if (out && briefValid(out.data)) return out.data as BriefOut;
  return fallbackBrief(story);
}

/* ---------------------------------------------------------------------------
 * Stage 2 — the painting
 * ------------------------------------------------------------------------ */

/** Call the image endpoint with a brief; returns image bytes or null. */
async function paint(prompt: string): Promise<Buffer | null> {
  try {
    const res = await fetch(freellmapiImagesUrl(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(FREELLMAPI_KEY ? { Authorization: `Bearer ${FREELLMAPI_KEY}` } : {}),
      },
      body: JSON.stringify({ model: "auto", prompt, n: 1, size: "1024x1024" }),
      signal: AbortSignal.timeout(120_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { data?: { b64_json?: string; url?: string }[] };
    const first = data.data?.[0];
    if (first?.b64_json) return Buffer.from(first.b64_json, "base64");
    if (first?.url) {
      const imgRes = await fetch(first.url, { signal: AbortSignal.timeout(60_000) });
      if (!imgRes.ok) return null;
      return Buffer.from(await imgRes.arrayBuffer());
    }
    return null;
  } catch {
    return null;
  }
}

export interface ImagePassResult {
  briefed: number;
  painted: number;
  /** Images found free (Wikipedia/Openverse) — zero credits spent. */
  found: number;
}

/**
 * Persist one painted image everywhere it needs to live: disk (local dev,
 * local cache) and KV as base64 (the cloud runtime has no disk). Meta JSON
 * goes to both too. Failure of one layer is non-fatal — the other keeps it.
 */
async function persistImage(
  storyId: string,
  bytes: Buffer,
  prompt: string,
): Promise<void> {
  const meta: StoryImageMeta = {
    storyId,
    file: `${storyId}.jpg`,
    prompt,
    model: "freellmapi/auto",
    generatedAt: Date.now(),
  };
  try {
    await fs.mkdir(IMAGE_DIR, { recursive: true });
    await fs.writeFile(storyImageFilePath(storyId), bytes);
    await fs.writeFile(metaPath(storyId), JSON.stringify(meta, null, 2));
  } catch (err) {
    console.warn(
      `[story-images] disk persist failed for ${storyId}:`,
      err instanceof Error ? err.message : err,
    );
  }
  try {
    await writeDoc(KV_META(storyId), meta);
    await writeDoc(KV_IMG(storyId), bytes.toString("base64"));
  } catch (err) {
    console.warn(
      `[story-images] KV persist failed for ${storyId}:`,
      err instanceof Error ? err.message : err,
    );
  }
}

/**
 * The scheduler pass: for up to `limit` imageless recent stories,
 * 1) write the brief to the DB (always), 2) paint + persist + patch the
 * archive row (best-effort). Source thumbnails still win — only stories
 * with NO imageUrl are considered.
 */
export async function runStoryImagePass(limit = IMAGES_PER_PASS): Promise<ImagePassResult> {
  const { readArchiveStories, patchStoryImages, patchStoryFoundImage } = await import("./storyArchive");
  const stories = (await readArchiveStories())
    .filter((s) => !s.imageUrl && !s.storyImagePrompt)
    .slice(0, limit);

  let briefed = 0;
  let painted = 0;
  let found = 0;
  const patches: { id: string; imageUrl: string }[] = [];
  const foundPatches: { id: string; imageUrl: string; credit: string }[] = [];

  for (const story of stories) {
    try {
      // Tier 0 — FIND before we paint: Wikipedia/Openverse are free and
      // instant. A hit costs zero credits and keeps rights-clean provenance.
      const { resolveStoryImage } = await import("./storyImageResolve");
      const foundImage = await resolveStoryImage(story);
      if (foundImage) {
        foundPatches.push({ id: story.id, imageUrl: foundImage.imageUrl, credit: foundImage.credit });
        found += 1;
        continue;
      }

      // Stage 1 — the brief is the durable artifact; store it on the row.
      const brief = await writeImageBrief(story);
      await patchStoryImagePrompt(story.id, brief.imagePrompt);
      briefed += 1;

      // Stage 2 — paint (best-effort).
      const bytes = await paint(brief.imagePrompt);
      if (!bytes || bytes.length < 1_000) continue;
      await persistImage(story.id, bytes, brief.imagePrompt);
      patches.push({ id: story.id, imageUrl: `/api/story-image/${encodeURIComponent(story.id)}` });
      painted += 1;
    } catch {
      // keep going — next pass retries
    }
  }

  if (patches.length > 0) await patchStoryImages(patches);
  if (foundPatches.length > 0) await patchStoryFoundImage(foundPatches);
  return { briefed, painted, found };
}

/* ---------------------------------------------------------------------------
 * Archive persistence for the brief itself
 * ------------------------------------------------------------------------ */

/** Store the hard instructions on the archive row (`storyImagePrompt`). */
export async function patchStoryImagePrompt(id: string, prompt: string): Promise<void> {
  const { patchStoryImagePrompt: patchInArchive } = await import("./storyArchive");
  await patchInArchive(id, prompt);
}

/**
 * Paint from an EXISTING stored brief (admin retry path): reuses the hard
 * instructions already copied to the database instead of writing new ones.
 */
export async function paintFromStoredBrief(storyId: string): Promise<boolean> {
  const { readArchiveStories } = await import("./storyArchive");
  const story = (await readArchiveStories()).find((s) => s.id === storyId);
  if (!story?.storyImagePrompt) return false;
  const bytes = await paint(story.storyImagePrompt);
  if (!bytes || bytes.length < 1_000) return false;
  await persistImage(storyId, bytes, story.storyImagePrompt);
  const { patchStoryImages } = await import("./storyArchive");
  await patchStoryImages([{ id: storyId, imageUrl: `/api/story-image/${encodeURIComponent(storyId)}` }]);
  return true;
}
