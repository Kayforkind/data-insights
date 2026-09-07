import { NextResponse } from "next/server";
import { ADMIN_COOKIE } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/login — exchange the shared secret for an HttpOnly cookie.
 * Form-friendly (the login page posts here without JS) and API-friendly.
 */
export async function POST(req: Request) {
  const expected = process.env.ADMIN_TOKEN?.trim();
  if (!expected) {
    // No secret configured: nothing to unlock, send the operator to the desk.
    return NextResponse.redirect(new URL("/admin/trends", req.url), 303);
  }

  const contentType = req.headers.get("content-type") ?? "";
  let token = "";
  let next = "/admin/trends";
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
    const url = new URL("/admin/login", req.url);
    url.searchParams.set("error", "1");
    url.searchParams.set("next", next);
    return NextResponse.redirect(url, 303);
  }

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
