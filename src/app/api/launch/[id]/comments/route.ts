import { NextResponse } from "next/server";
import { clientIp, clientKey, RATE_LIMITS, takeToken, tooManyRequests } from "@/lib/rateLimit";
import { addLaunchComment } from "@/lib/productLaunches";
import { verifyTurnstileToken } from "@/lib/turnstile";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const rate = takeToken(clientKey(req, "launch-comment"), RATE_LIMITS.comments);
  if (!rate.ok) return tooManyRequests(rate.retryAfterSec);

  let body: {
    author?: unknown;
    email?: unknown;
    text?: unknown;
    website?: unknown; // honeypot
    turnstileToken?: unknown;
  } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return NextResponse.json({ error: "Bot check failed." }, { status: 403 });
  }

  const ip = clientIp(req);
  const verification = await verifyTurnstileToken({
    token: body.turnstileToken,
    expectedAction: "launch_comment",
    remoteIp: ip,
  });
  if (!verification.ok) {
    return NextResponse.json(
      { error: "Anti-bot verification failed — please complete the check and try again." },
      { status: 403 },
    );
  }

  const { id } = await context.params;
  const result = await addLaunchComment(id, {
    author: body.author,
    email: body.email,
    text: body.text,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(
    { ok: true, comment: result.comment, commentCount: result.commentCount },
    { status: 201 },
  );
}
