import { NextResponse } from "next/server";
import { readAllForecastTracking } from "@/lib/inspiration/forecastTracking";
import { readPeople } from "@/lib/inspiration/store";

export const dynamic = "force-dynamic";

/**
 * Forecast ledger read endpoint for the admin desk (and any dashboard):
 * the tracked records plus the leader list needed to label them.
 * No secrets — the same data the public forecast board shows.
 */
export async function GET() {
  const [tracking, people] = await Promise.all([
    readAllForecastTracking().catch(() => []),
    readPeople().catch(() => []),
  ]);
  return NextResponse.json({
    tracking,
    leaders: people.map((person) => ({ id: person.id, name: person.name })),
  });
}
