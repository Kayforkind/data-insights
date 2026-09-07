import { readFileSync } from "node:fs";
import { readPortrait, portraitFilePath } from "@/lib/inspiration/portraits";

export const dynamic = "force-dynamic";

/**
 * Serve a leader's generated portrait from the .data-insights database
 * folder. Long cache: portraits are content-addressed by regeneration, and
 * a fresh one changes the slug's file anyway.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const meta = await readPortrait(slug);
  if (!meta) return new Response("No portrait for this leader yet", { status: 404 });
  try {
    const bytes = readFileSync(portraitFilePath(slug));
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Portrait file missing", { status: 404 });
  }
}
