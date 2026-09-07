import { NextResponse } from "next/server";
import { readLikes } from "@/lib/likes";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ likes: await readLikes() });
}
