import { cookies } from "next/headers";

/**
 * Shared-secret admin auth (the pre-public gate).
 *
 * Model: set ADMIN_TOKEN in the environment (`.env.local` locally,
 * `wrangler secret put ADMIN_TOKEN` on Cloudflare). Every admin page and
 * admin API route calls `requireAdmin` / `isAdminRequest`. The token is
 * sent once via `X-Admin-Token` (or `?token=` for the first page visit) and
 * stored in an HttpOnly cookie so browser navigation keeps working without
 * pasting the token into every link. No token configured = open access, so
 * local development and the existing tests stay frictionless — the gate
 * arms itself the moment the operator sets the secret.
 */

export const ADMIN_COOKIE = "nav_admin";

function expectedToken(): string | undefined {
  return process.env.ADMIN_TOKEN?.trim() || undefined;
}

/** True when the request carries the right secret (header, query, or cookie). */
export function isAdminRequest(req: Request): boolean {
  const expected = expectedToken();
  if (!expected) return true; // no secret configured → open (local dev)
  const header = req.headers.get("x-admin-token")?.trim();
  if (header && timingSafeEqual(header, expected)) return true;
  const query = new URL(req.url).searchParams.get("token")?.trim();
  if (query && timingSafeEqual(query, expected)) return true;
  const cookie = cookieFrom(req, ADMIN_COOKIE);
  return !!cookie && timingSafeEqual(cookie, expected);
}

function cookieFrom(req: Request, name: string): string | undefined {
  const raw = req.headers.get("cookie");
  if (!raw) return undefined;
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

/** Server-component variant (pages): reads the cookie store directly. */
export async function isAdminSession(): Promise<boolean> {
  const expected = expectedToken();
  if (!expected) return true;
  const store = await cookies();
  const value = store.get(ADMIN_COOKIE)?.value?.trim();
  return !!value && timingSafeEqual(value, expected);
}

/** Constant-time-ish compare so probe requests can't timing-scan the token. */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
