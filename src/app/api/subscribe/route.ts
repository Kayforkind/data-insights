import { NextResponse } from "next/server";
import {
  addSubscriber,
  ICP_TAGS,
  normalizeEmail,
  normalizeLocation,
  normalizeName,
  normalizeTags,
  subscriberCount,
} from "@/lib/subscribers";
import { clientKey, RATE_LIMITS, takeToken, tooManyRequests } from "@/lib/rateLimit";
import { isAdminRequest } from "@/lib/adminAuth";
import {
  buildProfileCookieHeader,
  profileTokenFromCookieHeader,
  upsertReaderProfile,
} from "@/lib/readerProfiles";

export const dynamic = "force-dynamic";

export const READER_COOKIE = "ni_reader";

function hasReaderCookie(req: Request): boolean {
  const raw = req.headers.get("cookie");
  if (!raw) return false;
  return raw.split(";").some((part) => part.trim() === `${READER_COOKIE}=1`);
}

function suggestedLocationFromHeaders(req: Request): string | null {
  const city = req.headers.get("cf-ipcity")?.trim();
  const region = req.headers.get("cf-region")?.trim();
  const country = req.headers.get("cf-ipcountry")?.trim().toUpperCase();
  if (!country || country === "XX" || country === "T1") return null;

  const parts: string[] = [];
  if (city) parts.push(city);
  if (region && region.toLowerCase() !== city?.toLowerCase()) parts.push(region);
  if (parts.length > 0) {
    parts.push(country);
    return parts.join(", ");
  }
  try {
    const names = new Intl.DisplayNames(["en"], { type: "region" });
    return names.of(country) ?? country;
  } catch {
    return country;
  }
}

/**
 * POST { email, name?, location?, marketingConsent?, tags?, source?, requireProfile? }
 *
 * Registers a reader (Name, Email, Location, optional desks & marketing opt-in),
 * stores them in subscribers.json (KV on Cloudflare), and sets the first-party
 * `ni_reader=1` cookie so the metered gate unlocks seamlessly.
 */
export async function POST(req: Request) {
  const rate = takeToken(clientKey(req, "subscribe"), RATE_LIMITS.subscribe);
  if (!rate.ok) return tooManyRequests(rate.retryAfterSec);

  let body: {
    email?: unknown;
    name?: unknown;
    location?: unknown;
    marketingConsent?: unknown;
    tags?: unknown;
    source?: unknown;
    requireProfile?: unknown;
  } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Send JSON: { email, name, location }" }, { status: 400 });
  }

  const email = normalizeEmail(typeof body.email === "string" ? body.email : undefined);
  if (!email) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 },
    );
  }

  const source =
    typeof body.source === "string" && body.source.trim()
      ? body.source.trim().slice(0, 40)
      : "footer";
  const requireProfile = source === "gate" || body.requireProfile === true;

  const name = normalizeName(body.name);
  if (requireProfile && !name) {
    return NextResponse.json(
      { error: "Please enter your name (at least 2 characters)." },
      { status: 400 },
    );
  }

  const location = normalizeLocation(body.location);
  if (requireProfile && !location) {
    return NextResponse.json(
      { error: "Please enter your city or country." },
      { status: 400 },
    );
  }

  const tags = normalizeTags(body.tags);
  const detectedGeo = suggestedLocationFromHeaders(req) ?? undefined;
  const marketingConsent = body.marketingConsent !== false;

  try {
    const result = await addSubscriber(email, tags, source, {
      name,
      location,
      detectedGeo,
      marketingConsent,
    });
    // Also provision or re-link the cloud-synced Reader Profile so bookmarks &
    // sharing attribution work seamlessly right after unlocking the gate.
    let profileToken: string | null = null;
    let profileHandle: string | undefined;
    try {
      const upserted = await upsertReaderProfile({
        token: profileTokenFromCookieHeader(req.headers.get("cookie")),
        name: result.subscriber.name || name || email.split("@")[0],
        email,
        location: result.subscriber.location || location,
        tags: result.subscriber.tags,
      });
      profileToken = upserted.profile.token;
      profileHandle = upserted.profile.handle;
    } catch {
      // non-fatal — newsletter registration succeeded
    }
    const isHttps = (() => {
      try {
        return new URL(req.url).protocol === "https:";
      } catch {
        return true;
      }
    })();
    const res = NextResponse.json({
      ok: true,
      created: result.created,
      tags: result.subscriber.tags,
      total: result.total,
      profileHandle,
      subscriber: {
        name: result.subscriber.name,
        location: result.subscriber.location,
        marketingConsent: result.subscriber.marketingConsent,
      },
      knownTags: ICP_TAGS,
    });
    res.headers.append(
      "Set-Cookie",
      `${READER_COOKIE}=1; Path=/; Max-Age=31536000; SameSite=Lax${isHttps ? "; Secure" : ""}`,
    );
    if (profileToken) {
      res.headers.append("Set-Cookie", buildProfileCookieHeader(profileToken, isHttps));
    }
    return res;
  } catch {
    return NextResponse.json(
      { error: "Could not save that just now — try again in a moment." },
      { status: 500 },
    );
  }
}

/** Read-only count, Cloudflare geo prefill suggestion, and unlock state. */
export async function GET(req: Request) {
  const unlocked = hasReaderCookie(req) || isAdminRequest(req);
  const suggestedLocation = suggestedLocationFromHeaders(req);
  return NextResponse.json(
    {
      count: await subscriberCount(),
      knownTags: ICP_TAGS,
      suggestedLocation,
      unlocked,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
