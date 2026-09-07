import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";

/**
 * Wrap an admin API handler with the shared-secret gate. Returns a 401 the
 * client can react to when the secret is configured and missing.
 */
export function withAdminAuth(
  handler: (req: Request) => Promise<NextResponse> | NextResponse,
): (req: Request) => Promise<NextResponse> {
  return async (req: Request) => {
    if (!isAdminRequest(req)) {
      return NextResponse.json(
        { error: "Unauthorized — send the admin token via X-Admin-Token header." },
        { status: 401, headers: { "WWW-Authenticate": "X-Admin-Token" } },
      );
    }
    return handler(req);
  };
}
