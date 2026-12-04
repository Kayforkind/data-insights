import { NextResponse } from "next/server";
import { ADMIN_COOKIE } from "@/lib/adminAuth";
import {
  takeToken,
  clientKey,
  tooManyRequests,
  RATE_LIMITS,
  recordLoginFailure,
  clearLoginFailures,
  loginFailureBackoff,
} from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/login — exchange the shared secret for an HttpOnly cookie.
 * Form-friendly (the login page posts here without JS) and API-friendly.
 */
export async function POST(req: Request) {
  const expected = process.env.ADMIN_TOKEN?.trim();
  if (!expected) {
    // No secret configured: nothing to unlock, send the operator to the desk.
    return NextResponse.redirect(new URL("/admin/manager", req.url), 303);
  }

  // Doorway throttle: token bucket + failure-streak backoff. The bucket
  // alone would still allow 5 instant guesses per minute forever; the streak
  // makes repeated guessing exponentially more expensive.
  const key = clientKey(req, "login");
  const limit = takeToken(key, RATE_LIMITS.login);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSec);
  const backoff = loginFailureBackoff(key);
  if (backoff > 0) return tooManyRequests(backoff);

  const contentType = req.headers.get("content-type") ?? "";
  let token = "";
  let next = "/admin/manager";
  if (contentType.includes("application/json")) {
    const body = (await req.json().catch(() => ({}))) as { token?: string; next?: string };
    token = body.token?.trim() ?? "";
    next = body.next?.startsWith("/") ? body.next : next;
  } else {
    const form = await req.formData().catch(() => null);
    token = String(form?.get("token") ?? "").trim();
    const n = String(form?.get("next") ?? "");
    if (n.startsWith("/")) next = n;
  }

  if (!token || token !== expected) {
    const penalty = recordLoginFailure(key);
    const url = new URL("/admin/login", req.url);
    url.searchParams.set("error", "1");
    url.searchParams.set("next", next);
    const res = NextResponse.redirect(url, 303);
    if (penalty > 0) res.headers.set("Retry-After", String(penalty));
    return res;
  }

  clearLoginFailures(key);
  const res = NextResponse.redirect(new URL(next, req.url), 303);
  res.cookies.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}

/** POST /api/admin/logout — clear the cookie. */
export async function DELETE(req: Request) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
