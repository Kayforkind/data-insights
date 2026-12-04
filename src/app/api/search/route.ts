import { NextResponse } from "next/server";
import { readAllSearchableStories } from "@/lib/storyArchive";
import { ensureStories } from "@/lib/report-server";
import { searchStories } from "@/lib/search";
import type { NewsCategory, Topic } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * GET /api/search?q=&category=&topic=&limit=&offset=
 * Weighted lexical search across hot + permanently vaulted archive stories.
 */
export async function GET(req: Request) {
  await ensureStories();
  const params = new URL(req.url).searchParams;
  const q = (params.get("q") ?? "").slice(0, 200);
  const category = (params.get("category") ?? undefined) as NewsCategory | undefined;
  const topic = (params.get("topic") ?? undefined) as Topic | undefined;

  if (!q.trim()) {
    return NextResponse.json({ ok: false, error: "missing q" }, { status: 400 });
  }

  const { total, hits } = searchStories(await readAllSearchableStories(), q, {
    ...(category ? { category } : {}),
    ...(topic ? { topic } : {}),
    limit: Number(params.get("limit")) || 20,
    offset: Number(params.get("offset")) || 0,
  });

  return NextResponse.json({
    ok: true,
    query: q,
    total,
    results: hits.map((hit) => ({
      id: hit.story.id,
      title: hit.story.title,
      url: hit.story.url,
      permalink: `/story/${hit.story.id}`,
      source: hit.story.source,
      publishedAt: hit.story.publishedAt,
      dek: hit.story.summary,
      categories: hit.story.categories ?? [],
      topics: hit.story.topics,
      score: hit.score,
      matchedIn: hit.matchedIn,
    })),
  });
}
