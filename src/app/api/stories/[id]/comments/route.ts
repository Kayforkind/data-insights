import { NextResponse } from "next/server";
import { addComment, readCommentsForStory, visibleComments } from "@/lib/comments";
import { moderateComment } from "@/lib/moderation";
import { readStory } from "@/lib/storyArchive";
import { takeToken, clientKey, tooManyRequests, RATE_LIMITS } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/**
 * GET /api/stories/{id}/comments — approved + pending (flagged) comments,
 * each with its agent replies. Removed comments stay hidden.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const all = await readCommentsForStory(id);
  return NextResponse.json({
    ok: true,
    storyId: id,
    comments: visibleComments(all),
  });
}

/**
 * POST /api/stories/{id}/comments — create a comment.
 * Rate-limited per IP, moderated (deterministic + LLM). Approved comments get
 * an agent reply generated in the background; pending ones wait for review.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const limited = takeToken(clientKey(request, "comments"), RATE_LIMITS.comments);
  if (!limited.ok) return tooManyRequests(limited.retryAfterSec);

  const story = await readStory(id);
  if (!story) return NextResponse.json({ ok: false, error: "story not found" }, { status: 404 });

  let author = "";
  let text = "";
  try {
    const body = (await request.json()) as { author?: unknown; text?: unknown };
    author = typeof body.author === "string" ? body.author : "";
    text = typeof body.text === "string" ? body.text : "";
  } catch {
    return NextResponse.json({ ok: false, error: "invalid body" }, { status: 400 });
  }
  if (!text.trim()) {
    return NextResponse.json({ ok: false, error: "empty comment" }, { status: 400 });
  }

  const moderated = await moderateComment(text);
  if (moderated.status === "removed") {
    return NextResponse.json(
      { ok: false, error: "comment_removed", reason: moderated.reason },
      { status: 422 },
    );
  }

  const comment = await addComment(id, author, text, moderated.status, moderated.reason);

  // Approved comments get an agent reply — run in the background so the POST
  // stays fast; the UI polls and shows "editors are drafting…" meanwhile.
  if (comment.status === "approved") {
    const { replyToPendingComments } = await import("@/lib/commentAgents");
    void replyToPendingComments(story).catch(() => undefined);
  }

  return NextResponse.json(
    {
      ok: true,
      comment: {
        id: comment.id,
        author: comment.author,
        text: comment.text,
        status: comment.status,
        moderationReason: comment.moderationReason ?? null,
        createdAt: comment.createdAt,
        agentReplies: comment.agentReplies,
      },
      replyPending: comment.status === "approved",
    },
    { status: 201 },
  );
}