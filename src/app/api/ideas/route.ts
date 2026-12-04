import { NextResponse } from "next/server";
import { ideaConvictionScore } from "@/lib/ideaQuality";
import { ideaCount, readIdeaPage, readIdeas } from "@/lib/ideaStore";
import type { NewsCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Bounded page size: the archive is capped, but the response should not be. */
const MAX_LIMIT = 60;
const DEFAULT_LIMIT = 24;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawLimit = Number(url.searchParams.get("limit"));
  const rawOffset = Number(url.searchParams.get("offset"));
  const category = url.searchParams.get("category")?.trim() || "";
  const sortParam = url.searchParams.get("sort") === "newest" ? "newest" : "conviction";
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(MAX_LIMIT, Math.round(rawLimit)))
    : DEFAULT_LIMIT;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.round(rawOffset)) : 0;

  if (category) {
    const all = await readIdeas();
    const filtered = all.filter((i) => i.categories.includes(category as NewsCategory));
    if (sortParam === "conviction") {
      filtered.sort((a, b) => {
        const diff = ideaConvictionScore(b) - ideaConvictionScore(a);
        return diff !== 0 ? diff : b.generatedAt - a.generatedAt;
      });
    }
    return NextResponse.json({
      ideas: filtered.slice(offset, offset + limit),
      count: all.length,
      total: filtered.length,
      limit,
      offset,
      category,
      sort: sortParam,
    });
  }

  const { ideas, total } = await readIdeaPage(limit, offset, sortParam);
  return NextResponse.json({
    ideas,
    count: await ideaCount(),
    total,
    limit,
    offset,
    sort: sortParam,
  });
}
