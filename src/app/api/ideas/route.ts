import { NextResponse } from "next/server";
import { ideaCount, readIdeaPage } from "@/lib/ideaStore";

export const dynamic = "force-dynamic";

/** Bounded page size: the archive is capped, but the response should not be. */
const MAX_LIMIT = 60;
const DEFAULT_LIMIT = 24;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawLimit = Number(url.searchParams.get("limit"));
  const rawOffset = Number(url.searchParams.get("offset"));
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(MAX_LIMIT, Math.round(rawLimit)))
    : DEFAULT_LIMIT;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.round(rawOffset)) : 0;

  const { ideas, total } = await readIdeaPage(limit, offset);
  return NextResponse.json({ ideas, count: await ideaCount(), total, limit, offset });
}
