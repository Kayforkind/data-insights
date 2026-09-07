import { NextResponse } from "next/server";
import { likeStory } from "@/lib/likes";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  let liked = true;
  try {
    const body = (await request.json()) as { liked?: boolean };
    liked = body.liked !== false;
  } catch {
    // default to like
  }
  try {
    const count = await likeStory(id, liked);
    return NextResponse.json({ ok: true, liked, count });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "failed" },
      { status: 400 },
    );
  }
}
