import { NextResponse } from "next/server";
import { addWatchlistChannel, removeWatchlistChannel, effectiveWatchlist } from "@/lib/watchlistStore";
import { runPerspectivesPass } from "@/lib/perspectivePipeline";
import { mineRedditBatch } from "@/lib/perspectiveReddit";
import { runEdgeConfirmPass } from "@/lib/edgeConfirm";
import { readEdgeReviews, edgeReviewStats, recordEdgeReview } from "@/lib/edgeReviews";
import { clientKey, RATE_LIMITS, takeToken, tooManyRequests } from "@/lib/rateLimit";
import { isAdminRequest } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

/**
 * Admin actions for the Perspectives engine (plan note 02 P6).
 * Same posture as /api/inspiration/admin: local single-operator instance,
 * rate limiter as the only guard.
 *
 * Actions:
 * - watchlist-add:    { channelId, label, language, kind?, note? }
 * - watchlist-remove: { channelId }
 * - watchlist-get:    (returns effective list)
 * - run-pass:         discovery → capture → synthesis for top stories
 * - mine-reddit:      Reddit reaction mining for top stories
 */
export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { error: "Unauthorized — send the admin token via X-Admin-Token header." },
      { status: 401, headers: { "WWW-Authenticate": "X-Admin-Token" } },
    );
  }
  const limit = takeToken(clientKey(req, "perspectives-admin"), {
    capacity: 6,
    refillPerMinute: 6,
  });
  if (!limit.ok) return tooManyRequests(limit.retryAfterSec);

  const body = (await req.json().catch(() => ({}))) as {
    action?: string;
    channelId?: string;
    label?: string;
    language?: string;
    kind?: string;
    note?: string;
    limit?: number;
    from?: string;
    to?: string;
    type?: string | null;
  };

  switch (body.action) {
    case "watchlist-add": {
      const channelId = body.channelId?.trim() ?? "";
      const label = body.label?.trim() ?? "";
      const language = body.language?.trim().toLowerCase() ?? "";
      if (!/^[a-zA-Z0-9_-]{12,}$/.test(channelId)) {
        return NextResponse.json({ error: "channelId must be a valid YouTube channel id (UC…, 24 chars)" }, { status: 400 });
      }
      if (!label || language.length < 2) {
        return NextResponse.json({ error: "label and language required" }, { status: 400 });
      }
      const kinds = ["named-commentator", "regional-explainer", "practitioner", "reviewer"] as const;
      const kind = kinds.includes(body.kind as (typeof kinds)[number]) ? (body.kind as (typeof kinds)[number]) : "practitioner";
      const store = await addWatchlistChannel({ channelId, label, language, kind, note: body.note?.trim() || undefined });
      return NextResponse.json({ ok: true, channels: store.channels });
    }

    case "watchlist-remove": {
      if (!body.channelId) return NextResponse.json({ error: "channelId required" }, { status: 400 });
      const store = await removeWatchlistChannel(body.channelId);
      return NextResponse.json({ ok: true, channels: store.channels });
    }

    case "watchlist-get": {
      return NextResponse.json({ ok: true, channels: await effectiveWatchlist() });
    }

    case "run-pass": {
      const run = await runPerspectivesPass(Math.min(Math.max(body.limit ?? 2, 1), 6));
      return NextResponse.json({ ok: true, run });
    }

    case "mine-reddit": {
      const result = await mineRedditBatch(Math.min(Math.max(body.limit ?? 2, 1), 6));
      return NextResponse.json({ ok: true, result });
    }

    case "edges-confirm": {
      const run = await runEdgeConfirmPass(Math.min(Math.max(body.limit ?? 6, 1), 20));
      return NextResponse.json({ ok: true, run });
    }

    case "edges-reviews": {
      const [reviews, stats] = await Promise.all([readEdgeReviews(), edgeReviewStats()]);
      return NextResponse.json({ ok: true, reviews: reviews.slice(0, 100), stats });
    }

    case "edge-review": {
      // Admin verdict on one pair: retype (type: "continuation"…) or dismiss
      // (type: null). Admin verdicts are final — the LLM pass never overwrites.
      const from = body.from?.trim() ?? "";
      const to = body.to?.trim() ?? "";
      if (!from || !to || from === to) {
        return NextResponse.json({ error: "from and to story ids required" }, { status: 400 });
      }
      const rawType = body.type === null || body.type === "dismiss" ? null : body.type ?? null;
      const VALID_TYPES = ["continuation", "contradiction", "context", "consequence", "corroboration", "supply-chain", "theme-sibling", "idea-echo"] as const;
      const type = rawType && (VALID_TYPES as readonly string[]).includes(rawType) ? (rawType as (typeof VALID_TYPES)[number]) : null;
      await recordEdgeReview({ from, to, type, verifiedBy: "admin", note: body.note?.trim() || undefined });
      return NextResponse.json({ ok: true, stats: await edgeReviewStats() });
    }

    default:
      return NextResponse.json({ error: "unknown action" }, { status: 400 });
  }
}
