import { NextResponse } from "next/server";
import { readPerson } from "@/lib/inspiration/store";
import { readCommunityIdeas, submitCommunityIdea, voteCommunityIdea } from "@/lib/inspiration/communityIdeas";
import { clientKey, takeToken, tooManyRequests } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/** Public read for the admin desk: published + pending submissions. */
export async function GET() {
  const ideas = await readCommunityIdeas().catch(() => []);
  return NextResponse.json({ ideas });
}

/**
 * The open studio API.
 *
 * - submit: a visitor anchors a build to one leader idea; the same
 *   moderation chain as comments runs before anything is stored.
 * - vote:   a pressure-test vote ("I would test this one first"); one vote
 *   per visitor per idea, enforced by a hashed voter key.
 *
 * Rate limits mirror the comment endpoints: submissions are cheap but
 * moderation costs an LLM call, so burst 3 / 1 per minute; voting is pure
 * bookkeeping, so burst 10 / 20 per minute.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    action?: "submit" | "vote";
    leaderId?: string;
    anchorIdea?: string;
    title?: string;
    problem?: string;
    build?: string;
    handle?: string;
    ideaId?: string;
  };

  if (body.action === "submit") {
    const limit = takeToken(clientKey(req, "idea-submit"), { capacity: 3, refillPerMinute: 1 });
    if (!limit.ok) return tooManyRequests(limit.retryAfterSec);

    if (!body.leaderId) return NextResponse.json({ error: "leader required" }, { status: 400 });
    const person = await readPerson(body.leaderId);
    if (!person || person.status !== "ready") {
      return NextResponse.json({ error: "leader not ready" }, { status: 404 });
    }

    const result = await submitCommunityIdea({
      leaderId: person.id,
      leaderName: person.name,
      anchorIdea: body.anchorIdea ?? "",
      title: body.title ?? "",
      problem: body.problem ?? "",
      build: body.build ?? "",
      handle: body.handle,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.reason ?? "rejected" }, { status: 400 });
    }
    return NextResponse.json({
      ok: true,
      idea: result.idea,
      message:
        result.idea?.status === "pending"
          ? "Stored as awaiting review — it will appear once it clears moderation."
          : "Published to the open studio.",
    });
  }

  if (body.action === "vote") {
    const limit = takeToken(clientKey(req, "idea-vote"), { capacity: 10, refillPerMinute: 20 });
    if (!limit.ok) return tooManyRequests(limit.retryAfterSec);

    if (!body.ideaId) return NextResponse.json({ error: "ideaId required" }, { status: 400 });
    const result = await voteCommunityIdea(body.ideaId, clientKey(req, "idea-vote"));
    if (!result.ok) {
      return NextResponse.json({ error: result.reason ?? "vote rejected" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, idea: result.idea });
  }

  return NextResponse.json({ error: "unknown action" }, { status: 400 });
}
