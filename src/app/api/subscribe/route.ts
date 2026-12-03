import { NextResponse } from "next/server";
import { addSubscriber, ICP_TAGS, normalizeEmail, normalizeTags, subscriberCount } from "@/lib/subscribers";
import { clientKey, RATE_LIMITS, takeToken, tooManyRequests } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/**
 * POST { email, tags?: string[], source?: string }
 *
 * Records interest in the Daily Scout. This route does not send mail — no
 * delivery provider is configured — and it does not pretend otherwise: the form
 * that calls it says the send begins once delivery is wired up. Storing the
 * address is the part that can be done honestly today, and the tags are what
 * will decide which edition each reader gets.
 */
export async function POST(req: Request) {
  const rate = takeToken(clientKey(req, "subscribe"), RATE_LIMITS.subscribe);
  if (!rate.ok) return tooManyRequests(rate.retryAfterSec);

  let body: { email?: unknown; tags?: unknown; source?: unknown } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Send JSON: { email, tags? }" }, { status: 400 });
  }

  const email = normalizeEmail(typeof body.email === "string" ? body.email : undefined);
  if (!email) {
    return NextResponse.json(
      { error: "That does not look like an email address." },
      { status: 400 },
    );
  }

  const tags = normalizeTags(body.tags);
  const source =
    typeof body.source === "string" && body.source.trim()
      ? body.source.trim().slice(0, 40)
      : "footer";

  try {
    const result = await addSubscriber(email, tags, source);
    return NextResponse.json({
      ok: true,
      created: result.created,
      tags: result.subscriber.tags,
      total: result.total,
      // Named so the client can be specific about what happens next.
      deliveryConfigured: false,
      knownTags: ICP_TAGS,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not save that just now — try again in a moment." },
      { status: 500 },
    );
  }
}

/** Read-only count, so the form can say "you are number N" honestly. */
export async function GET() {
  return NextResponse.json(
    { count: await subscriberCount(), knownTags: ICP_TAGS },
    { headers: { "Cache-Control": "no-store" } },
  );
}
