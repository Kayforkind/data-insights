import { NextResponse } from "next/server";
import { clientIp } from "@/lib/rateLimit";
import { isAdminSession } from "@/lib/adminAuth";
import { deleteLaunchItemAdmin, getPublicLaunchById } from "@/lib/productLaunches";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const data = await getPublicLaunchById(id, clientIp(req));
  if (!data) {
    return NextResponse.json({ error: "Thread not found." }, { status: 404 });
  }
  return NextResponse.json(
    { ok: true, ...data },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

/** Admin moderation endpoint: remove a post or a single comment (`?commentId=...`). */
export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isAdminSession())) {
    return NextResponse.json({ error: "Admin session required." }, { status: 401 });
  }
  const { id } = await context.params;
  const url = new URL(req.url);
  const commentId = url.searchParams.get("commentId") ?? undefined;
  const removed = await deleteLaunchItemAdmin(id, commentId);
  if (!removed) {
    return NextResponse.json({ error: "Item not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, removed: true });
}
