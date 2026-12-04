import { readStoryImageMeta, storyImageFilePath } from "@/lib/storyImages";
import { readDoc } from "@/lib/storage";

export const dynamic = "force-dynamic";

/**
 * Serve a story's generated editorial illustration. Storage resolution:
 * KV first (base64 — the cloud runtime has no disk), disk second (local).
 * Long cache: the file is content-addressed by regeneration — a fresh
 * painting writes a new set of records under the same id.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[a-z0-9-]+$/i.test(id)) return new Response("Bad id", { status: 400 });
  const meta = await readStoryImageMeta(id);
  if (!meta) return new Response("No generated art for this story yet", { status: 404 });

  // KV first (cloud).
  try {
    const b64 = await readDoc<string>(`story-images/${id}.jpg.b64`);
    if (b64) {
      const bytes = Buffer.from(b64, "base64");
      if (bytes.length > 0) {
        return new Response(new Uint8Array(bytes), {
          headers: {
            "Content-Type": "image/jpeg",
            "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800",
            "CDN-Cache-Control": "public, max-age=604800",
            "X-Content-Type-Options": "nosniff",
          },
        });
      }
    }
  } catch {
    /* fall through to disk */
  }

  // Disk second (local dev / local mirror).
  try {
    const { readFileSync } = await import("node:fs");
    const bytes = readFileSync(storyImageFilePath(id));
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Image file missing", { status: 404 });
  }
}
