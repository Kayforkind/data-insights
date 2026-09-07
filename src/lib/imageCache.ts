import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

/**
 * Disk cache for the image proxy (/api/img).
 *
 * Publisher CDNs are slow, flaky, and rate-limit bursts; the same thumbnails
 * are requested on every page render. Cache bytes on disk keyed by URL hash
 * and serve straight from disk on repeats. Pruned to IMAGE_CACHE_MAX_BYTES
 * (oldest first) on write, so the folder can't grow unbounded.
 */

const CACHE_DIR = path.join(process.cwd(), ".data-insights", "img-cache");
const IMAGE_CACHE_MAX_BYTES = 200 * 1024 * 1024; // 200 MB
const META_EXT = ".meta.json";

function keyFor(url: string): string {
  return crypto.createHash("sha256").update(url).digest("hex").slice(0, 32);
}

const dataPath = (key: string) => path.join(CACHE_DIR, key);
const metaPath = (key: string) => path.join(CACHE_DIR, `${key}${META_EXT}`);

export interface CachedImage {
  bytes: Buffer;
  contentType: string;
}

/**
 * Transcode to WebP (quality 78) before caching — typically 30-60% smaller
 * than the source JPEG/PNG, which cuts both disk use and page weight. SVG
 * and already-WebP sources pass through untouched; on any encoder failure
 * the original bytes are cached as-is (cache must never break the proxy).
 */
async function toWebp(bytes: Buffer, contentType: string): Promise<{ bytes: Buffer; contentType: string }> {
  try {
    if (contentType.includes("svg") || contentType.includes("webp") || contentType.includes("gif")) {
      return { bytes, contentType };
    }
    const sharp = (await import("sharp")).default;
    const out = await sharp(bytes).webp({ quality: 78 }).toBuffer();
    // Guard: a pathological source could encode larger — keep the smaller one.
    if (out.length < bytes.length) {
      return { bytes: Buffer.from(out), contentType: "image/webp" };
    }
    return { bytes, contentType };
  } catch {
    return { bytes, contentType };
  }
}

export async function getCachedImage(url: string): Promise<CachedImage | null> {
  const key = keyFor(url);
  try {
    const [bytes, metaRaw] = await Promise.all([
      fs.readFile(dataPath(key)),
      fs.readFile(metaPath(key), "utf8"),
    ]);
    const meta = JSON.parse(metaRaw) as { contentType?: string };
    // Touch the access time so pruning keeps hot images.
    await fs.utimes(dataPath(key), new Date(), new Date()).catch(() => undefined);
    return { bytes, contentType: meta.contentType ?? "image/jpeg" };
  } catch {
    return null;
  }
}

export async function putCachedImage(
  url: string,
  bytes: Buffer,
  contentType: string,
): Promise<{ bytes: Buffer; contentType: string }> {
  const key = keyFor(url);
  const stored = await toWebp(bytes, contentType);
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    await Promise.all([
      fs.writeFile(dataPath(key), stored.bytes),
      fs.writeFile(metaPath(key), JSON.stringify({ contentType: stored.contentType, url, at: Date.now() })),
    ]);
    void pruneCache(); // best-effort, never blocks the response
  } catch {
    // cache write failures are invisible to the caller
  }
  return stored;
}

/** Prune to the size cap, oldest-accessed first. */
async function pruneCache(): Promise<void> {
  try {
    const entries = await fs.readdir(CACHE_DIR);
    const files = entries.filter((f) => !f.endsWith(META_EXT));
    const sized: { file: string; size: number; at: number }[] = [];
    let total = 0;
    for (const file of files) {
      try {
        const s = await fs.stat(path.join(CACHE_DIR, file));
        sized.push({ file, size: s.size, at: s.atimeMs });
        total += s.size;
      } catch {
        // raced with a delete — fine
      }
    }
    if (total <= IMAGE_CACHE_MAX_BYTES) return;
    sized.sort((a, b) => a.at - b.at);
    for (const item of sized) {
      if (total <= IMAGE_CACHE_MAX_BYTES * 0.85) break;
      try {
        await fs.rm(dataPath(item.file));
        await fs.rm(metaPath(item.file)).catch(() => undefined);
        total -= item.size;
      } catch {
        // ignore
      }
    }
  } catch {
    // best-effort
  }
}
