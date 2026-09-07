import { NextResponse } from "next/server";
import { addPerson, refreshPerson, pickNextByPopularity } from "@/lib/inspiration/pipeline";
import { readSettings, writeSettings, deletePerson, patchPerson, readPerson } from "@/lib/inspiration/store";
import { setForecastStatus } from "@/lib/inspiration/forecastTracking";
import { moderateCommunityIdea } from "@/lib/inspiration/communityIdeas";
import { clientKey, RATE_LIMITS, takeToken, tooManyRequests } from "@/lib/rateLimit";
import { isAdminRequest } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

/**
 * Admin actions for the Inspiration of the Day pipeline.
 *
 * Actions:
 * - add:        add a person by name (optionally research immediately)
 * - research:   (re)run research for one person
 * - delete:     remove a person from the pipeline
 * - feature:    schedule a person for a given day
 * - mode:       switch admin/auto mode
 * - auto-pick:  run the popularity scan now (auto mode preview)
 *
 * NOTE: This is a local, single-operator instance (no auth layer exists in
 * the app). The rate limiter is the only guard, matching /api/refresh.
 */
export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { error: "Unauthorized — send the admin token via X-Admin-Token header." },
      { status: 401, headers: { "WWW-Authenticate": "X-Admin-Token" } },
    );
  }
  const limit = takeToken(clientKey(req, "inspiration-admin"), {
    capacity: 6,
    refillPerMinute: 6,
  });
  if (!limit.ok) return tooManyRequests(limit.retryAfterSec);

  const body = (await req.json().catch(() => ({}))) as {
    action?: string;
    name?: string;
    id?: string;
    note?: string;
    research?: boolean;
    date?: string;
    mode?: "admin" | "auto";
    forecastKey?: string;
    status?: string;
    ideaId?: string;
    ideaStatus?: string;
  };

  switch (body.action) {
    case "add": {
      if (!body.name?.trim()) {
        return NextResponse.json({ error: "name required" }, { status: 400 });
      }
      const person = await addPerson(body.name.trim(), {
        note: body.note,
        research: body.research ?? true,
      });
      return NextResponse.json({ ok: true, person });
    }

    case "research": {
      if (!body.id) return NextResponse.json({ error: "id required" }, { status: 400 });
      const person = await refreshPerson(body.id);
      if (!person) return NextResponse.json({ error: "not found" }, { status: 404 });
      return NextResponse.json({ ok: true, person });
    }

    case "delete": {
      if (!body.id) return NextResponse.json({ error: "id required" }, { status: 400 });
      const ok = await deletePerson(body.id);
      return NextResponse.json({ ok });
    }

    case "feature": {
      if (!body.id) return NextResponse.json({ error: "id required" }, { status: 400 });
      const date = body.date ?? new Date().toISOString().slice(0, 10);
      const person = await patchPerson(body.id, { featuredOn: date });
      if (!person) return NextResponse.json({ error: "not found" }, { status: 404 });
      return NextResponse.json({ ok: true, person });
    }

    case "unfeature": {
      if (!body.id) return NextResponse.json({ error: "id required" }, { status: 400 });
      const person = await patchPerson(body.id, { featuredOn: null });
      if (!person) return NextResponse.json({ error: "not found" }, { status: 404 });
      return NextResponse.json({ ok: true, person });
    }

    case "mode": {
      if (body.mode !== "admin" && body.mode !== "auto") {
        return NextResponse.json({ error: "mode must be admin|auto" }, { status: 400 });
      }
      const settings = await readSettings();
      await writeSettings({ ...settings, mode: body.mode });
      return NextResponse.json({ ok: true, settings: { ...settings, mode: body.mode } });
    }

    case "auto-pick": {
      const person = await pickNextByPopularity();
      if (!person) {
        return NextResponse.json(
          { ok: false, message: "No strong candidate found — need more story data." },
          { status: 200 },
        );
      }
      return NextResponse.json({ ok: true, person });
    }

    // Forecast desk: the only path to supported/weakened/contradicted.
    case "forecast-status": {
      if (!body.id || !body.forecastKey) {
        return NextResponse.json({ error: "id and forecastKey required" }, { status: 400 });
      }
      if (!body.status || !["open", "supported", "weakened", "contradicted"].includes(body.status)) {
        return NextResponse.json({ error: "status must be open|supported|weakened|contradicted" }, { status: 400 });
      }
      const record = await setForecastStatus(
        body.id,
        body.forecastKey,
        body.status as "open" | "supported" | "weakened" | "contradicted",
        body.note ?? "",
      );
      if (!record) return NextResponse.json({ error: "forecast not tracked" }, { status: 404 });
      return NextResponse.json({ ok: true, record });
    }

    // Open-studio moderation: publish / hide / pending.
    case "idea-moderate": {
      if (!body.ideaId || !body.ideaStatus) {
        return NextResponse.json({ error: "ideaId and ideaStatus required" }, { status: 400 });
      }
      if (!body.ideaStatus || !["published", "pending", "hidden"].includes(body.ideaStatus)) {
        return NextResponse.json({ error: "ideaStatus must be published|pending|hidden" }, { status: 400 });
      }
      const idea = await moderateCommunityIdea(body.ideaId, body.ideaStatus as "published" | "pending" | "hidden");
      if (!idea) return NextResponse.json({ error: "idea not found" }, { status: 404 });
      return NextResponse.json({ ok: true, idea });
    }

    // The portrait studio: (re)paint this leader's portrait now.
    case "portrait": {
      if (!body.id) return NextResponse.json({ error: "id required" }, { status: 400 });
      const person = await readPerson(body.id);
      if (!person) return NextResponse.json({ error: "not found" }, { status: 404 });
      const { generatePortrait } = await import("@/lib/inspiration/portraits");
      const record = await generatePortrait(person.id, person.name, person.dossier?.tagline ?? person.tagline);
      if (!record) {
        return NextResponse.json(
          { ok: false, error: "The gateway could not paint this portrait — check FreeLLMAPI and try again." },
          { status: 502 },
        );
      }
      return NextResponse.json({ ok: true, record });
    }

    default:
      return NextResponse.json({ error: "unknown action" }, { status: 400 });
  }
}
