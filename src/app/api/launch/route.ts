import { NextResponse } from "next/server";
import { clientIp, clientKey, RATE_LIMITS, takeToken, tooManyRequests } from "@/lib/rateLimit";
import {
  LAUNCH_CATEGORIES,
  LAUNCH_POST_TYPES,
  listPublicLaunches,
  submitProductLaunch,
} from "@/lib/productLaunches";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { pingWebSubHub, pushIndexNow } from "@/lib/instantIndex";
import { absUrl } from "@/lib/siteUrl";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ip = clientIp(req);
  const url = new URL(req.url);
  const sortParam = url.searchParams.get("sort");
  const sort = sortParam === "new" || sortParam === "votes" ? sortParam : "top";
  const launches = await listPublicLaunches(ip, sort);
  return NextResponse.json(
    { launches, categories: LAUNCH_CATEGORIES, postTypes: LAUNCH_POST_TYPES },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(req: Request) {
  const rate = takeToken(clientKey(req, "launch-submit"), RATE_LIMITS.launchSubmit);
  if (!rate.ok) return tooManyRequests(rate.retryAfterSec);

  let body: {
    postType?: unknown;
    productName?: unknown;
    tagline?: unknown;
    description?: unknown;
    productUrl?: unknown;
    category?: unknown;
    founderName?: unknown;
    founderEmail?: unknown;
    turnstileToken?: unknown;
    website?: unknown; // hidden honeypot
  } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  // Hidden honeypot check — silently reject automated form fillers.
  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return NextResponse.json({ error: "Bot check failed." }, { status: 403 });
  }

  const ip = clientIp(req);
  const verification = await verifyTurnstileToken({
    token: body.turnstileToken,
    expectedAction: "launch_submit",
    remoteIp: ip,
  });
  if (!verification.ok) {
    return NextResponse.json(
      { error: "Anti-bot verification failed — please complete the check and try again." },
      { status: 403 },
    );
  }

  const result = await submitProductLaunch(
    {
      postType: body.postType,
      productName: body.productName,
      tagline: body.tagline,
      description: body.description,
      productUrl: body.productUrl,
      category: body.category,
      founderName: body.founderName,
      founderEmail: body.founderEmail,
    },
    ip,
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  // Push the new launch thread and feed to IndexNow + Google WebSub right away
  // (strictly bounded to 3.5s so Worker isolate finishes it cleanly without delaying UX).
  try {
    await Promise.race([
      Promise.all([
        pushIndexNow(
          [absUrl(`/launch/${result.launch.id}`), absUrl("/launch")],
          { force: true, timeoutMs: 3000, note: "launch-post" },
        ),
        pingWebSubHub(absUrl("/feed.xml"), { timeoutMs: 3000 }),
      ]),
      new Promise((resolve) => setTimeout(resolve, 3500)),
    ]);
  } catch {
    // Never fail launch submission if an indexing endpoint is slow or unreachable.
  }

  return NextResponse.json({ ok: true, launch: result.launch }, { status: 201 });
}
