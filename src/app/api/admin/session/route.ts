import { isAdminRequest } from "@/lib/adminAuth";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/session → { authenticated } for the nav badge. One tiny
 * request per page mount; nothing else exposed.
 */
export async function GET(req: Request) {
  return NextResponse.json({ authenticated: isAdminRequest(req) });
}
