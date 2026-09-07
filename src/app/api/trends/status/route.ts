import { NextResponse } from "next/server";
import { trendPulseStatus } from "@/lib/trendPulse";
import { effectiveGeos } from "@/lib/trendGeos";
import { lastCollectorErrors } from "@/lib/trendPulseCollect";
import { readTrendBoard } from "@/lib/trendPulseStore";
import { trendPerspectiveState, TRENDS_PERSPECTIVES_PER_PASS } from "@/lib/trendPerspectives";
import { readPerspectivesFor, perspectiveIsFresh } from "@/lib/perspectives";
import { trendPerspectiveId } from "@/lib/trendPulseStore";

export const dynamic = "force-dynamic";

/**
 * The trends admin panel's status feed: per-edition boards with per-item
 * deep-read states, the bridge budgets, and collector health. One read per
 * board item record (batched through readPerspectivesFor).
 */
export async function GET() {
  const status = await trendPulseStatus();
  const geos = effectiveGeos();

  const boards = await Promise.all(
    geos.map(async (g) => {
      const board = await readTrendBoard(g.id);
      if (!board) return null;
      const ids = board.items.map((i) => trendPerspectiveId(i.key, g.id));
      const records = ids.length > 0 ? await readPerspectivesFor(ids) : [];
      const items = board.items.map((item, idx) => ({
        key: item.key,
        title: item.title,
        rank: item.rank,
        deep: trendPerspectiveState(records[idx]),
        fresh: records[idx] ? perspectiveIsFresh(records[idx]) : false,
      }));
      return {
        geo: g.id,
        items,
        model: board.model,
        sources: board.sources,
        degraded: board.degraded,
        boardNumber: board.boardNumber,
      };
    }),
  );

  return NextResponse.json({
    ...status,
    collectorErrors: Object.fromEntries(lastCollectorErrors),
    budgets: {
      perPass: TRENDS_PERSPECTIVES_PER_PASS,
      perCycle: Number(process.env.TRENDS_PERSPECTIVES_BUDGET ?? 4),
      enabled: process.env.TRENDS_PERSPECTIVES_ENABLED !== "0",
    },
    boards: boards.filter((b): b is NonNullable<typeof b> => b !== null),
  });
}
