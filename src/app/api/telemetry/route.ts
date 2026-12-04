import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import { clientKey, RATE_LIMITS, takeToken, tooManyRequests } from "@/lib/rateLimit";
import { recordAnalyticsEvent, type AnalyticsEventType } from "@/lib/siteAnalytics";

export const dynamic = "force-dynamic";

const BOT_UA_RE =
  /bot|spider|crawler|headless|lighthouse|mediapartners-google|adsbot-google|google-inspectiontool|googleother|gptbot|oai-searchbot|claudebot|perplexitybot|ahrefsbot|semrushbot|bingpreview|slurp|duckduckbot|facebookexternalhit|twitterbot|linkedinbot|slackbot|discordbot|whatsapp|applebot/i;

const VALID_TYPES = new Set<AnalyticsEventType>([
  "pageview",
  "gate_voluntary",
  "gate_required",
  "gate_converted",
]);

/**
 * POST /api/telemetry — privacy-safe first-party traffic & 60s gate funnel beacon.
 *
 * - Never reads or stores IP addresses or PII.
 * - Ignores bots/crawlers and signed-in admin sessions so operator browsing
 *   never inflates audience analytics.
 */
export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  if (!ua || BOT_UA_RE.test(ua)) {
    return NextResponse.json({ ok: true, skipped: "bot" }, { headers: { "Cache-Control": "no-store" } });
  }
  if (process.env.ADMIN_TOKEN?.trim() && isAdminRequest(req)) {
    return NextResponse.json({ ok: true, skipped: "admin" }, { headers: { "Cache-Control": "no-store" } });
  }

  const limit = takeToken(clientKey(req, "telemetry"), RATE_LIMITS.telemetry);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSec);

  const clen = Number(req.headers.get("content-length") ?? 0);
  if (clen > 4096) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const rawType = typeof body.type === "string" ? body.type : "";
  if (!VALID_TYPES.has(rawType as AnalyticsEventType)) {
    return NextResponse.json({ error: "Invalid event type" }, { status: 400 });
  }

  const country = req.headers.get("cf-ipcountry");
  const recorded = await recordAnalyticsEvent({
    type: rawType as AnalyticsEventType,
    path: typeof body.path === "string" ? body.path.slice(0, 200) : undefined,
    newDailyVisitor: body.newDailyVisitor === true,
    country,
    device: body.device === "mobile" ? "mobile" : "desktop",
    referrer: typeof body.referrer === "string" ? body.referrer.slice(0, 300) : undefined,
  });

  return NextResponse.json(
    { ok: true, recorded },
    { headers: { "Cache-Control": "no-store" } },
  );
}
