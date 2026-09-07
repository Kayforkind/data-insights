import { NextResponse } from "next/server";
import { reactToStory, readReactionsFor, REACTION_TYPES, type ReactionType } from "@/lib/reactions";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const counts = await readReactionsFor(id);
  return NextResponse.json({ ok: true, id, counts });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  let type: ReactionType = "like";
  let on = true;
  try {
    const body = (await request.json()) as { type?: string; active?: boolean };
    if (body.type && REACTION_TYPES.includes(body.type as ReactionType)) {
      type = body.type as ReactionType;
    }
    on = body.active !== false;
  } catch {
    // defaults: like on
  }
  try {
    const counts = await reactToStory(id, type, on);
    return NextResponse.json({ ok: true, id, type, active: on, counts });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "failed" },
      { status: 400 },
    );
  }
}
