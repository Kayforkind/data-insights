import { NextResponse } from "next/server";
import { isAdminRequest, isAdminSession } from "@/lib/adminAuth";
import {
  notifyFreshInsightsContent,
  pushNavigatorsRootUrls,
  readIndexLedger,
} from "@/lib/instantIndex";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(isAdminRequest(req) || (await isAdminSession()))) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const ledger = await readIndexLedger();
  return NextResponse.json({ ok: true, ledger });
}

export async function POST(req: Request) {
  if (!(isAdminRequest(req) || (await isAdminSession()))) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  let body: { scope?: unknown; force?: unknown } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    // Allow empty POST body (defaults to "both")
  }

  const scope =
    body.scope === "insights" || body.scope === "root" || body.scope === "both"
      ? body.scope
      : "both";
  const force = body.force === true;

  const insights =
    scope === "insights" || scope === "both"
      ? await notifyFreshInsightsContent({
          force,
          forceHubs: true,
          note: "admin-manual",
        })
      : null;

  const root =
    scope === "root" || scope === "both"
      ? await pushNavigatorsRootUrls()
      : null;

  const ledger = await readIndexLedger();
  return NextResponse.json({
    ok: Boolean(insights?.ok || root?.ok),
    scope,
    insights,
    root,
    ledger,
  });
}
