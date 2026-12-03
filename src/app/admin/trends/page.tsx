import type { Metadata } from "next";
import { isAdminSession } from "@/lib/adminAuth";
import { AdminGate } from "@/components/admin/AdminGate";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { TrendsAdmin, type StatusPayload } from "@/components/trends/TrendsAdmin";
import { trendPulseStatus } from "@/lib/trendPulse";
import { effectiveGeos } from "@/lib/trendGeos";
import { lastCollectorErrors } from "@/lib/trendPulseCollect";
import { readTrendBoard, trendPerspectiveId } from "@/lib/trendPulseStore";
import { trendPerspectiveState, TRENDS_PERSPECTIVES_PER_PASS } from "@/lib/trendPerspectives";
import { readPerspectivesFor, perspectiveIsFresh } from "@/lib/perspectives";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Trends Admin — Navigators Insights",
  description: "Operate The Wire: board status, deep-read coverage, collector health, manual runs.",
  robots: { index: false, follow: false },
};

/** Initial payload mirrors /api/trends/status (shared rendering, zero fetch). */
export default async function TrendsAdminPage() {
  if (!(await isAdminSession())) return <AdminGate />;
  const status = await trendPulseStatus();
  const geos = effectiveGeos();

  const boards = (await Promise.all(
    geos.map(async (g) => {
      const board = await readTrendBoard(g.id);
      if (!board) return null;
      const ids = board.items.map((i) => trendPerspectiveId(i.key, g.id));
      const records = ids.length > 0 ? await readPerspectivesFor(ids) : [];
      return {
        geo: g.id,
        items: board.items.map((item, idx) => ({
          key: item.key,
          title: item.title,
          rank: item.rank,
          deep: trendPerspectiveState(records[idx]),
          fresh: records[idx] ? perspectiveIsFresh(records[idx]) : false,
        })),
        model: board.model,
        sources: board.sources,
        degraded: board.degraded,
        boardNumber: board.boardNumber,
      };
    }),
  )).filter((b): b is NonNullable<typeof b> => b !== null);

  const initial: StatusPayload = {
    ...status,
    collectorErrors: Object.fromEntries(lastCollectorErrors),
    budgets: {
      perPass: TRENDS_PERSPECTIVES_PER_PASS,
      perCycle: Number(process.env.TRENDS_PERSPECTIVES_BUDGET ?? 4),
      enabled: process.env.TRENDS_PERSPECTIVES_ENABLED !== "0",
    },
    boards,
  };

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <header className="border-b border-rule bg-surface">
        <div className="mx-auto max-w-5xl px-5 pb-10 pt-12 sm:px-8">
          <div className="text-[11px] uppercase tracking-[0.3em] text-gold">The Wire · operations</div>
          <h1 className="mt-2 font-serif-display text-4xl font-semibold text-ink">Trends Admin</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Board cadence, deep-read coverage per edition, collector health, and manual runs —
            the full cycle, one edition, the perspectives bridge, or a single trend.
          </p>
          <a href="/agents" className="mt-3 inline-flex text-[12.5px] font-semibold text-gold hover:text-gold-soft">
            The Engine Room — agent roster &amp; output stats →
          </a>
        </div>
      </header>
      <TrendsAdmin initial={initial} />
    </main>
  );
}
