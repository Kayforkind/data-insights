import { NextResponse } from "next/server";
import { clientIp, clientKey, RATE_LIMITS, takeToken, tooManyRequests } from "@/lib/rateLimit";
import { addContactMessage } from "@/lib/contactMessages";
import { verifyTurnstileToken } from "@/lib/turnstile";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const rate = takeToken(clientKey(req, "contact"), RATE_LIMITS.contact);
  if (!rate.ok) return tooManyRequests(rate.retryAfterSec);

  let body: {
    name?: unknown;
    email?: unknown;
    topic?: unknown;
    message?: unknown;
    turnstileToken?: unknown;
    company_fax?: unknown; // hidden honeypot
  } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (typeof body.company_fax === "string" && body.company_fax.trim().length > 0) {
    return NextResponse.json({ error: "Bot check failed." }, { status: 403 });
  }

  const ip = clientIp(req);
  const verification = await verifyTurnstileToken({
    token: body.turnstileToken,
    expectedAction: "contact_message",
    remoteIp: ip,
  });
  if (!verification.ok) {
    return NextResponse.json(
      { error: "Anti-bot verification failed — please complete the check and retry." },
      { status: 403 },
    );
  }

  const saved = await addContactMessage({
    name: body.name,
    email: body.email,
    topic: body.topic,
    message: body.message,
  });

  if (!saved.ok) {
    return NextResponse.json({ error: saved.error }, { status: 400 });
  }

  return NextResponse.json({ ok: true, id: saved.message.id });
}
