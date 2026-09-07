import { NextResponse } from "next/server";
import {
  readPeople,
  readPerson,
  readSettings,
  readTodayPerson,
  readLatestReady,
  personCount,
} from "@/lib/inspiration/store";

export const dynamic = "force-dynamic";

/** Public API: today's inspiration + the full pipeline state. */
export async function GET() {
  const [today, latest, people, settings, count] = await Promise.all([
    readTodayPerson(),
    readLatestReady(),
    readPeople(),
    readSettings(),
    personCount(),
  ]);
  return NextResponse.json({
    today: today ?? latest,
    people: people.map((p) => ({
      id: p.id,
      name: p.name,
      tagline: p.tagline,
      addedBy: p.addedBy,
      status: p.status,
      featuredOn: p.featuredOn,
      popularityScore: p.popularityScore,
      findingsCount: p.findings.length,
      sourcesQueried: p.sourcesQueried,
      researchedAt: p.researchedAt,
    })),
    settings,
    count,
  });
}

/** Single person lookup by slug. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { id?: string };
  if (!body.id) return NextResponse.json({ error: "id required" }, { status: 400 });
  const person = await readPerson(body.id);
  if (!person) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ person });
}
