import { NextResponse } from "next/server";
import { clientIp, clientKey, RATE_LIMITS, takeToken, tooManyRequests } from "@/lib/rateLimit";
import { voteProductLaunch } from "@/lib/productLaunches";
import { verifyTurnstileToken } from "@/lib/turnstile";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const rate = takeToken(clientKey(req, "launch-vote"), RATE_LIMITS.launchVote);
  if (!rate.ok) return tooManyRequests(rate.retryAfterSec);

  let body: { turnstileToken?: unknown } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const ip = clientIp(req);
  const verification = await verifyTurnstileToken({
    token: body.turnstileToken,
    expectedAction: "launch_vote",
    remoteIp: ip,
  });
  if (!verification.ok) {
    return NextResponse.json(
      { error: "Anti-bot check failed — please wait a second and try voting again." },
      { status: 403 },
    );
  }

  const { id } = await context.params;
  const result = await voteProductLaunch(id, ip);
  if (!result.ok) {
    return NextResponse.json(
      {
        error: result.error,
        alreadyVoted: result.alreadyVoted,
        votes: result.votes,
      },
      { status: result.status },
    );
  }

  return NextResponse.json({ ok: true, votes: result.votes, alreadyVoted: false });
}
