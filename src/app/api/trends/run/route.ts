import { NextResponse } from "next/server";
import { clientKey, RATE_LIMITS, takeToken, tooManyRequests } from "@/lib/rateLimit";
import { isAdminRequest } from "@/lib/adminAuth";
import { runTrendPulseCycle, trendPulseStatus } from "@/lib/trendPulse";
import { effectiveGeos, geoById } from "@/lib/trendGeos";
import { lastCollectorErrors } from "@/lib/trendPulseCollect";
import { readTrendBoard } from "@/lib/trendPulseStore";
import { processTrendItem, runTrendPerspectivesPass } from "@/lib/trendPerspectives";

export const dynamic = "force-dynamic";

/**
 * TrendPulse manual controls (Obsidian: Trends/00 plan §5, geo editions).
 * GET  → per-edition status (board age, next run, cadence) for the countdowns.
 * POST → run one cycle now. Body { geo: "IN" } runs a single edition;
 *        empty body runs every edition. Rate-limited like other admin routes.
 */
export async function GET() {
  const status = await trendPulseStatus();
  // Collector health: the real reason each source is missing, for the admin.
  const collectorErrors = Object.fromEntries(lastCollectorErrors);
  return NextResponse.json({ ...status, collectorErrors });
}

export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { error: "Unauthorized — send the admin token via X-Admin-Token header." },
      { status: 401, headers: { "WWW-Authenticate": "X-Admin-Token" } },
    );
  }
  const limit = takeToken(clientKey(req, "trends-run"), {
    capacity: 4,
    refillPerMinute: 4,
  });
  if (!limit.ok) return tooManyRequests(limit.retryAfterSec);
  void RATE_LIMITS;

  const body = (await req.json().catch(() => ({}))) as { geo?: string; key?: string; bridgeOnly?: boolean };
  const all = effectiveGeos();

  // Deep-read one trend item now (the perspectives bridge, on demand).
  if (body.key) {
    const geo = body.geo ?? "global";
    const board = await readTrendBoard(geo);
    const item = board?.items.find((i) => i.key === body.key);
    if (!item) {
      return NextResponse.json({ error: `trend '${body.key}' not on the ${geo} board` }, { status: 404 });
    }
    const result = await processTrendItem(item, geo);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }

  // Perspectives bridge pass only (no re-collection, no re-synthesis).
  if (body.bridgeOnly) {
    const geo = body.geo ?? "global";
    if (!all.some((g) => g.id === geo)) {
      return NextResponse.json({ error: `unknown geo '${geo}'` }, { status: 400 });
    }
    const status = await runTrendPerspectivesPass(geo);
    return NextResponse.json({ notes: [`${geo}: ${status.captured} captured, ${status.synthesized} synthesized of ${status.total} attempted${status.skipped ? `, ${status.skipped} skipped` : ""}`, ...status.notes] });
  }

  if (body.geo) {
    const geo = geoById(body.geo);
    if (!geo) {
      return NextResponse.json({ error: `unknown geo '${body.geo}'` }, { status: 400 });
    }
    // Single-edition run: temporarily pin the effective list. Forced, because
    // an operator naming an edition means "rebuild this one", not "rebuild this
    // one if its cadence has expired".
    const prev = process.env.TRENDS_GEOS;
    process.env.TRENDS_GEOS = geo.id;
    try {
      const result = await runTrendPulseCycle({ force: true });
      return NextResponse.json(result, { status: result.ok ? 200 : 500 });
    } finally {
      if (prev === undefined) delete process.env.TRENDS_GEOS;
      else process.env.TRENDS_GEOS = prev;
    }
  }

  // "Run every edition" from the admin panel is an explicit override, so it
  // ignores cadence the way the single-edition button does. The scheduler
  // never takes this path — it is due-driven or it is rebaking fresh boards.
  const result = await runTrendPulseCycle({ force: true });
  return NextResponse.json(
    { ...result, editions: all.map((g) => g.id) },
    { status: result.ok ? 200 : 500 },
  );
}
