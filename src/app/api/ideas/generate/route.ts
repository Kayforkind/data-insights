import { NextResponse } from "next/server";
import { readStory } from "@/lib/storyArchive";
import { ensureIdeasForStory, generateIdeasBatch } from "@/lib/ideaEngine";
import { clientKey, RATE_LIMITS, takeToken, tooManyRequests } from "@/lib/rateLimit";
import { isAdminRequest } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * POST { storyId?: string, limit?: number }
 * - storyId: spark ideas for that specific story (assessment runs first if missing)
 * - otherwise: generate for the next highest-signal stories without ideas
 */
export async function POST(req: Request) {
  // Sparks spend free-provider quota — operator action, now behind the gate.
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { error: "Unauthorized — send the admin token via X-Admin-Token header." },
      { status: 401, headers: { "WWW-Authenticate": "X-Admin-Token" } },
    );
  }
  // Idea generation spends free-provider quota; keep it bounded per client.
  const rate = takeToken(clientKey(req, "ideas"), RATE_LIMITS.ideasGenerate);
  if (!rate.ok) return tooManyRequests(rate.retryAfterSec);

  let body: { storyId?: string; limit?: number } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    // empty body → batch mode
  }

  if (body.storyId) {
    if (!/^[a-z0-9-]+$/i.test(body.storyId)) {
      return NextResponse.json({ error: "invalid story id" }, { status: 400 });
    }
    const story = await readStory(body.storyId);
    if (!story) return NextResponse.json({ error: "story not found" }, { status: 404 });
    const ideas = await ensureIdeasForStory(story);
    return NextResponse.json({ generated: ideas.length, ideas });
  }

  const limit = Math.max(1, Math.min(4, Number(body.limit) || 2));
  const generated = await generateIdeasBatch(limit);
  return NextResponse.json({ generated });
}
