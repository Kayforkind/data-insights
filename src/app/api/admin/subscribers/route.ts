import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import { readSubscribers, subscribersToCsv } from "@/lib/subscribers";

export const dynamic = "force-dynamic";

/**
 * Admin-only reader subscriber export (JSON or RFC-4180 CSV).
 * Protected by the shared ADMIN_TOKEN cookie / X-Admin-Token header.
 */
export async function GET(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { error: "Unauthorized — sign in at /admin/login or send X-Admin-Token." },
      { status: 401, headers: { "WWW-Authenticate": "X-Admin-Token" } },
    );
  }

  const all = await readSubscribers();
  const sorted = [...all].sort((a, b) => b.addedAt - a.addedAt);
  const format = new URL(req.url).searchParams.get("format");

  if (format === "csv") {
    const stamp = new Date().toISOString().slice(0, 10);
    return new Response(subscribersToCsv(sorted), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="navigators-insights-subscribers-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  return NextResponse.json(
    { total: sorted.length, subscribers: sorted },
    { headers: { "Cache-Control": "no-store" } },
  );
}
