import { NextResponse } from "next/server";
import { clientKey, RATE_LIMITS, takeToken, tooManyRequests } from "@/lib/rateLimit";
import {
  buildProfileCookieHeader,
  clearProfileCookieHeader,
  getProfileByToken,
  profileTokenFromCookieHeader,
  toClientProfile,
  upsertReaderProfile,
} from "@/lib/readerProfiles";
import {
  addSubscriber,
  ICP_TAGS,
  normalizeEmail,
  normalizeName,
} from "@/lib/subscribers";
import { READER_COOKIE } from "@/app/api/subscribe/route";

export const dynamic = "force-dynamic";

function isHttpsRequest(req: Request): boolean {
  try {
    return new URL(req.url).protocol === "https:";
  } catch {
    return true;
  }
}

/** GET /api/profile — read the current reader's cloud-synced profile (token stripped). */
export async function GET(req: Request) {
  const token = profileTokenFromCookieHeader(req.headers.get("cookie"));
  const profile = await getProfileByToken(token);
  return NextResponse.json(
    {
      ok: true,
      profile: profile ? toClientProfile(profile) : null,
      knownTags: ICP_TAGS,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

/**
 * POST /api/profile — create, update, or email-relink a Reader Profile.
 * Automatically syncs email registrations with `subscribers.json` + unlocks
 * the 60-second `ReaderGate` (`ni_reader=1`).
 */
export async function POST(req: Request) {
  const rate = takeToken(clientKey(req, "profile-write"), RATE_LIMITS.profileWrite);
  if (!rate.ok) return tooManyRequests(rate.retryAfterSec);

  let body: {
    name?: unknown;
    email?: unknown;
    bio?: unknown;
    location?: unknown;
    avatarColor?: unknown;
    tags?: unknown;
    publicProfile?: unknown;
    mergeBookmarks?: unknown;
    marketingConsent?: unknown;
  } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Send JSON: { name, email?, bio?, location?, tags? }" },
      { status: 400 },
    );
  }

  const cleanName = normalizeName(body.name);
  const cleanEmail = normalizeEmail(typeof body.email === "string" ? body.email : undefined);
  if (!cleanName && !cleanEmail) {
    return NextResponse.json(
      { ok: false, error: "Please enter a display name (at least 2 characters) or a valid email." },
      { status: 400 },
    );
  }

  const mergeBookmarks = Array.isArray(body.mergeBookmarks)
    ? body.mergeBookmarks.filter((id): id is string => typeof id === "string")
    : undefined;

  const existingToken = profileTokenFromCookieHeader(req.headers.get("cookie"));

  try {
    const { profile, created } = await upsertReaderProfile({
      token: existingToken,
      name: cleanName,
      email: cleanEmail ?? undefined,
      bio: typeof body.bio === "string" ? body.bio : undefined,
      location: typeof body.location === "string" ? body.location : undefined,
      avatarColor: typeof body.avatarColor === "string" ? body.avatarColor : undefined,
      tags: body.tags,
      publicProfile:
        typeof body.publicProfile === "boolean" ? body.publicProfile : undefined,
      mergeBookmarks,
    });

    // Keep newsletter subscribers & 60s gate unified whenever an email is attached.
    if (profile.email) {
      await addSubscriber(profile.email, profile.tags, "profile", {
        name: profile.name,
        location: profile.location,
        marketingConsent: body.marketingConsent !== false,
      }).catch(() => {
        // non-fatal — profile save succeeded
      });
    }

    const https = isHttpsRequest(req);
    const res = NextResponse.json(
      {
        ok: true,
        created,
        profile: toClientProfile(profile),
        knownTags: ICP_TAGS,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
    res.headers.append("Set-Cookie", buildProfileCookieHeader(profile.token, https));
    if (profile.email) {
      res.headers.append(
        "Set-Cookie",
        `${READER_COOKIE}=1; Path=/; Max-Age=31536000; SameSite=Lax${https ? "; Secure" : ""}`,
      );
    }
    return res;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not save your profile right now — please try again." },
      { status: 500 },
    );
  }
}

/** DELETE /api/profile — disconnect this browser session without deleting cloud bookmarks. */
export async function DELETE(req: Request) {
  const https = isHttpsRequest(req);
  const res = NextResponse.json(
    { ok: true, signedOut: true },
    { headers: { "Cache-Control": "private, no-store" } },
  );
  res.headers.append("Set-Cookie", clearProfileCookieHeader(https));
  return res;
}
