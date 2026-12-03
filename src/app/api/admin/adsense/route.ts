import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/adminAuth";
import { formatAdsTxt, readAdSenseConfig, writeAdSenseConfig } from "@/lib/adsense";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminSession())) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const config = await readAdSenseConfig();
  return NextResponse.json({
    ok: true,
    config,
    adsTxt: formatAdsTxt(config),
  });
}

export async function POST(req: Request) {
  if (!(await isAdminSession())) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  let body: {
    enabled?: unknown;
    clientId?: unknown;
    autoAds?: unknown;
    slots?: {
      leaderboard?: unknown;
      inFeed?: unknown;
      articleFooter?: unknown;
    };
  } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  try {
    const config = await writeAdSenseConfig({
      enabled: typeof body.enabled === "boolean" ? body.enabled : undefined,
      clientId: body.clientId,
      autoAds: typeof body.autoAds === "boolean" ? body.autoAds : undefined,
      slots: body.slots
        ? {
            leaderboard:
              typeof body.slots.leaderboard === "string" ? body.slots.leaderboard : undefined,
            inFeed: typeof body.slots.inFeed === "string" ? body.slots.inFeed : undefined,
            articleFooter:
              typeof body.slots.articleFooter === "string" ? body.slots.articleFooter : undefined,
          }
        : undefined,
    });
    return NextResponse.json({
      ok: true,
      config,
      adsTxt: formatAdsTxt(config),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to save AdSense settings" },
      { status: 400 },
    );
  }
}
