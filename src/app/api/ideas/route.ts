import { NextResponse } from "next/server";
import { readIdeas, ideaCount } from "@/lib/ideaStore";

export const dynamic = "force-dynamic";

export async function GET() {
  const ideas = await readIdeas();
  return NextResponse.json({ ideas, count: await ideaCount() });
}
