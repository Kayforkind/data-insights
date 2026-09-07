import { NextResponse } from "next/server";
import { readCommentsForStory, needsAgentReply } from "@/lib/comments";
import { readStory } from "@/lib/storyArchive";
import { ensureAgentReply } from "@/lib/commentAgents";
import { takeToken, clientKey, tooManyRequests, RATE_LIMITS } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/**
 * POST /api/stories/{id}/comments/{commentId}/reply
 * Ask the house contributor to answer a comment (used by the "Ask the
 * editors" button and as a fallback when the background pass didn't run).
 * Rate-limited; replies are safety-gated before persisting.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; commentId: string }> },
) {
  const { id, commentId } = await params;
  const limited = takeToken(clientKey(request, "agentReply"), RATE_LIMITS.agentReply);
  if (!limited.ok) return tooManyRequests(limited.retryAfterSec);

  const story = await readStory(id);
  if (!story) return NextResponse.json({ ok: false, error: "story not found" }, { status: 404 });

  const comment = (await readCommentsForStory(id)).find((c) => c.id === commentId);
  if (!comment) return NextResponse.json({ ok: false, error: "comment not found" }, { status: 404 });
  if (!needsAgentReply(comment)) {
    return NextResponse.json({
      ok: true,
      alreadyReplied: true,
      reply: comment.agentReplies[comment.agentReplies.length - 1] ?? null,
    });
  }

  const result = await ensureAgentReply(story, comment);
  if (!result) {
    return NextResponse.json({ ok: false, error: "reply unavailable" }, { status: 503 });
  }
  return NextResponse.json({ ok: true, reply: result.reply });
}