import { NextResponse } from "next/server";
import { readIdeaPage, type IdeaSortKey } from "@/lib/ideaStore";

export const dynamic = "force-dynamic";

/** Bounded page size: the archive is uncapped across hot + cold shards, while each page response stays fast. */
const MAX_LIMIT = 60;
const DEFAULT_LIMIT = 24;

const VALID_SORTS = new Set<IdeaSortKey>(["conviction", "newest", "signal", "novelty"]);

export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawLimit = Number(url.searchParams.get("limit"));
  const rawOffset = Number(url.searchParams.get("offset"));
  const category = url.searchParams.get("category")?.trim() || "";
  const q = url.searchParams.get("q")?.trim() || "";
  const rawSort = url.searchParams.get("sort")?.trim() as IdeaSortKey | undefined;
  const sort: IdeaSortKey = rawSort && VALID_SORTS.has(rawSort) ? rawSort : "conviction";
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(MAX_LIMIT, Math.round(rawLimit)))
    : DEFAULT_LIMIT;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.round(rawOffset)) : 0;

  const { ideas, total, vaultTotal } = await readIdeaPage(limit, offset, sort, {
    category: category || undefined,
    query: q || undefined,
  });

  return NextResponse.json({
    ideas,
    count: vaultTotal,
    total,
    limit,
    offset,
    ...(category ? { category } : {}),
    ...(q ? { q } : {}),
    sort,
  });
}
