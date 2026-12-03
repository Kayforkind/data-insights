/**
 * Canonical server-side Cloudflare Turnstile Siteverify helper.
 *
 * Fails closed on missing token, missing secret, missing hostname allowlist,
 * network errors, mismatched action, or unapproved frontend hostname.
 */

export interface VerifyTurnstileParams {
  token: unknown;
  expectedAction: string;
  remoteIp?: string;
  secret?: string;
  allowedHostnames?: readonly string[];
  fetchImpl?: typeof fetch;
}

export type VerifyTurnstileResult =
  | { ok: true; hostname: string }
  | { ok: false; reason: string };

interface SiteverifyPayload {
  success?: boolean;
  action?: string;
  hostname?: string;
  "error-codes"?: string[];
}

export async function verifyTurnstileToken(
  params: VerifyTurnstileParams,
): Promise<VerifyTurnstileResult> {
  const { token, expectedAction, remoteIp } = params;
  if (typeof token !== "string" || token.trim().length === 0 || token.length > 2048) {
    return { ok: false, reason: "missing_token" };
  }

  const secret = (params.secret ?? process.env.TURNSTILE_SECRET ?? "").trim();
  const hostList =
    params.allowedHostnames ??
    (process.env.TURNSTILE_HOSTNAMES ?? "insights.navigatorslab.com")
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean);
  const expectedHostnames = new Set(hostList.map((h) => h.toLowerCase()));

  if (!secret || expectedHostnames.size === 0) {
    return { ok: false, reason: "verification_unavailable" };
  }

  const form = new URLSearchParams({
    secret,
    response: token.trim(),
  });
  if (remoteIp && remoteIp !== "local") {
    form.set("remoteip", remoteIp);
  }

  const doFetch = params.fetchImpl ?? fetch;
  let data: SiteverifyPayload;
  try {
    const res = await doFetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form,
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { ok: false, reason: `siteverify_http_${res.status}` };
    data = (await res.json()) as SiteverifyPayload;
  } catch {
    return { ok: false, reason: "siteverify_unreachable" };
  }

  if (data.success !== true) {
    return {
      ok: false,
      reason: data["error-codes"]?.[0] ?? "challenge_failed",
    };
  }
  if (data.action !== expectedAction) {
    return { ok: false, reason: "action_mismatch" };
  }
  const returnedHost = (data.hostname ?? "").toLowerCase();
  if (!returnedHost || !expectedHostnames.has(returnedHost)) {
    return { ok: false, reason: "hostname_mismatch" };
  }

  return { ok: true, hostname: returnedHost };
}
