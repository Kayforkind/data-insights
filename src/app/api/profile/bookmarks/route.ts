import { NextResponse } from "next/server";
import { clientKey, RATE_LIMITS, takeToken, tooManyRequests } from "@/lib/rateLimit";
import {
  buildProfileCookieHeader,
  getProfileByToken,
  profileTokenFromCookieHeader,
  recordProfileShare,
  toggleProfileBookmark,
} from "@/lib/readerProfiles";

export const dynamic = "force-dynamic";

function isHttpsRequest(req: Request): boolean {
  try {
    return new URL(req.url).protocol === "https:";
  } catch {
    return true;
  }
}

/** GET /api/profile/bookmarks — return the authenticated reader's saved bookmarks. */
export async function GET(req: Request) {
  const token = profileTokenFromCookieHeader(req.headers.get("cookie"));
  const profile = await getProfileByToken(token);
  return NextResponse.json(
    {
      ok: true,
      bookmarks: profile?.bookmarks ?? [],
      sharedCount: profile?.sharedCount ?? 0,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

/**
 * POST /api/profile/bookmarks — toggle a bookmark, update its personal note,
 * or record a story share (`{ action: "share", storyId }`).
 */
export async function POST(req: Request) {
  const rate = takeToken(clientKey(req, "bookmark-write"), RATE_LIMITS.bookmarkWrite);
  if (!rate.ok) return tooManyRequests(rate.retryAfterSec);

  let body: {
    action?: unknown;
    storyId?: unknown;
    saved?: unknown;
    note?: unknown;
  } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Send JSON: { storyId, saved?, note? }" },
      { status: 400 },
    );
  }

  const existingToken = profileTokenFromCookieHeader(req.headers.get("cookie"));

  if (body.action === "share") {
    const sharedCount = await recordProfileShare(existingToken);
    return NextResponse.json(
      { ok: true, sharedCount },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const storyId = typeof body.storyId === "string" ? body.storyId.trim() : "";
  if (!storyId || !/^[a-z0-9-]+$/i.test(storyId)) {
    return NextResponse.json({ ok: false, error: "invalid_story_id" }, { status: 400 });
  }

  try {
    const result = await toggleProfileBookmark({
      token: existingToken,
      storyId,
      saved: typeof body.saved === "boolean" ? body.saved : undefined,
      note: typeof body.note === "string" ? body.note : undefined,
    });
    const res = NextResponse.json(
      {
        ok: true,
        saved: result.saved,
        bookmarks: result.bookmarks,
        handle: result.profile.handle,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
    if (!existingToken || existingToken !== result.profile.token) {
      res.headers.append(
        "Set-Cookie",
        buildProfileCookieHeader(result.profile.token, isHttpsRequest(req)),
      );
    }
    return res;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not save bookmark right now." },
      { status: 500 },
    );
  }
}
