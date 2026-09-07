import fs from "node:fs/promises";
import path from "node:path";
import { FREELLMAPI_KEY, freellmapiImagesUrl } from "../freellm";

/**
 * The portrait studio (Navigators Insights — leader pages).
 *
 * Every leader gets ONE generated portrait, painted for this publication by
 * the FreeLLMAPI image endpoint, stored on disk under .data-insights/ (the
 * project's JSON-file database folder), and served from /api/inspiration/
 * portrait/<slug>. Scraped press photos are being retired from leader
 * surfaces: a generated portrait is consistent, rights-clean, and honest —
 * the caption says it is an illustration, never a photograph.
 *
 * House rules:
 * - One portrait per leader, deterministic style, regenerated on demand.
 * - The caption always states "original illustration … not a photograph".
 * - Generation is best-effort: on failure we fall back to the existing
 *   SmartImage monogram (no broken images, no placeholder stock photos).
 */

const PORTRAIT_DIR = path.join(process.cwd(), ".data-insights", "portraits");

export interface PortraitRecord {
  slug: string;
  /** Relative filename inside .data-insights/portraits/. */
  file: string;
  prompt: string;
  model: string;
  generatedAt: number;
}

function portraitMetaPath(slug: string): string {
  return path.join(PORTRAIT_DIR, `${slug}.json`);
}

export function portraitFilePath(slug: string): string {
  return path.join(PORTRAIT_DIR, `${slug}.jpg`);
}

export async function readPortrait(slug: string): Promise<PortraitRecord | null> {
  try {
    return JSON.parse(await fs.readFile(portraitMetaPath(slug), "utf8")) as PortraitRecord;
  } catch {
    return null;
  }
}

/** The portrait exists and its image file is on disk. */
export async function hasPortrait(slug: string): Promise<boolean> {
  const meta = await readPortrait(slug);
  if (!meta) return false;
  try {
    await fs.access(portraitFilePath(slug));
    return true;
  } catch {
    return false;
  }
}

/**
 * The editorial house style: a dignified gallery portrait. Deliberately
 * painterly, not photoreal — it must never be mistaken for a real press
 * photograph of the person.
 */
export function portraitPrompt(name: string, tagline?: string): string {
  return [
    `Original editorial portrait illustration of ${name}${tagline ? `, ${tagline}` : ""}.`,
    "Dignified museum-gallery style: dark navy backdrop, warm golden lamplight from above,",
    "oil-painting texture with visible brushwork, strong Rembrandt lighting, thoughtful expression,",
    "head-and-shoulders composition, fine art portrait, no text, no watermark.",
    "Painterly illustration — clearly an artwork, not a photograph.",
  ].join(" ");
}

/**
 * Generate and persist the portrait. Returns the record, or null when the
 * gateway is unreachable / refuses. Overwrites any existing portrait.
 */
export async function generatePortrait(
  slug: string,
  name: string,
  tagline?: string,
): Promise<PortraitRecord | null> {
  const prompt = portraitPrompt(name, tagline);
  try {
    const res = await fetch(freellmapiImagesUrl(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(FREELLMAPI_KEY ? { Authorization: `Bearer ${FREELLMAPI_KEY}` } : {}),
      },
      body: JSON.stringify({
        model: "auto",
        prompt,
        n: 1,
        size: "1024x1024",
      }),
      signal: AbortSignal.timeout(120_000),
    });
    if (!res.ok) {
      console.warn(`[portraits] gateway refused for ${slug}: ${res.status}`);
      return null;
    }
    const data = (await res.json()) as { data?: { b64_json?: string; url?: string }[] };
    const first = data.data?.[0];
    let bytes: Buffer | null = null;
    if (first?.b64_json) {
      bytes = Buffer.from(first.b64_json, "base64");
    } else if (first?.url) {
      const imgRes = await fetch(first.url, { signal: AbortSignal.timeout(60_000) });
      if (imgRes.ok) bytes = Buffer.from(await imgRes.arrayBuffer());
    }
    if (!bytes || bytes.length < 1_000) {
      console.warn(`[portraits] no usable image payload for ${slug}`);
      return null;
    }
    await fs.mkdir(PORTRAIT_DIR, { recursive: true });
    await fs.writeFile(portraitFilePath(slug), bytes);
    const record: PortraitRecord = {
      slug,
      file: `${slug}.jpg`,
      prompt,
      model: "freellmapi/auto",
      generatedAt: Date.now(),
    };
    await fs.writeFile(portraitMetaPath(slug), JSON.stringify(record, null, 2));
    console.log(`[portraits] generated portrait for ${slug} (${bytes.length} bytes)`);
    return record;
  } catch (err) {
    console.warn(`[portraits] generation failed for ${slug}: ${err instanceof Error ? err.message : err}`);
    return null;
  }
}

/** Generate only when missing. Returns true when a portrait is on disk after the call. */
export async function ensurePortrait(slug: string, name: string, tagline?: string): Promise<boolean> {
  if (await hasPortrait(slug)) return true;
  return !!(await generatePortrait(slug, name, tagline));
}
