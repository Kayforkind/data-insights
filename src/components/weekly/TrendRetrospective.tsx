import Link from "next/link";
import { retrospectivesFromHistory, movementLabel } from "@/lib/trendRetrospective";
import type { TrendBoard } from "@/lib/trendPulseStore";
import { isOffTopicTrend } from "@/lib/trendHygiene";
import { isDisallowedTrend } from "@/lib/trendPulseCollect";

/**
 * "The Wire, over the week" (weekly review section).
 *
 * The week's trend boards condensed: a one-sentence narrative per edition
 * and the notable items — climbers, holders, fallers — each linking to its
 * trend room. Every rank traces to a stored snapshot; the honest empty
 * state prints when no boards exist in the window.
 */

const MOVE_STYLE: Record<string, string> = {
  climber: "bg-emerald-50 text-emerald-700",
  faller: "bg-rose-50 text-rose-700",
  persistent: "bg-indigo-50 text-indigo-700",
  oscillating: "bg-amber-50 text-amber-700",
  new: "bg-sky-50 text-sky-700",
};

export async function TrendRetrospective({ sectionNumber = 4 }: { sectionNumber?: number } = {}) {
  const num = String(sectionNumber).padStart(2, "0");
  // History boards (newest first, excluding current) per edition.
  const { effectiveGeos } = await import("@/lib/trendGeos");
  const { readTrendHistory, readTrendBoard } = await import("@/lib/trendPulseStore");
  const geos = effectiveGeos();

  const historyByGeo = await Promise.all(
    geos.map(async (g) => {
      // Include the current board: the retrospective window is the week,
      // and the newest board is part of it.
      const [board, history] = await Promise.all([readTrendBoard(g.id), readTrendHistory(g.id, 42)]);
      const boards: TrendBoard[] = board ? [board, ...history.slice(0, 41)] : history.slice(0, 42);
      return { geo: g.id, boards };
    }),
  );

  const retros = retrospectivesFromHistory(historyByGeo);

  if (retros.length === 0) {
    return (
      <section className="border-b border-rule bg-surface">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
          <div className="max-w-2xl">
            <div className="text-[11px] uppercase tracking-[0.24em] text-gold">{num} / The Wire over the week</div>
            <p className="mt-3 text-[14px] leading-6 text-ink-soft">
              No trend boards were compiled during this review window yet — the retrospective
              appears once the Wire has a few cycles behind it.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="border-b border-rule bg-surface">
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
        <div className="max-w-2xl">
          <div className="text-[11px] uppercase tracking-[0.24em] text-gold">{num} / The Wire over the week</div>
          <h2 className="mt-3 font-serif-display text-4xl font-semibold leading-tight text-ink md:text-5xl">
            What the boards said
          </h2>
          <p className="mt-3 text-[15px] leading-6 text-ink-soft">
            The week&apos;s trending boards, read as one story: who climbed, who held, who fell away.
            Every rank traces to a stored board snapshot.
          </p>
        </div>

        <div className="mt-7 grid gap-5 lg:grid-cols-3">
          {retros.map((retro) => {
            const safeEntries = retro.entries.filter((e) => !isDisallowedTrend(e.title));
            const cleanEntries = safeEntries.filter((e) => !isOffTopicTrend(e.title));
            const shown = (cleanEntries.length > 0 ? cleanEntries : safeEntries).slice(0, 4);
            return (
            <article key={retro.geo} className="paper-card flex flex-col p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-serif-display text-xl font-semibold text-ink">
                  {retro.geo === "global" ? "Global Wire" : `${retro.geo.toUpperCase()} Wire`}
                </h3>
                <Link
                  href={`/trends?geo=${retro.geo}`}
                  className="text-[10.5px] uppercase tracking-[0.12em] text-gold-soft underline decoration-gold/60 underline-offset-4 hover:text-gold"
                >
                  board →
                </Link>
              </div>
              <p className="mt-3 text-[13px] leading-6 text-ink-soft">{retro.narrative}</p>
              <ul className="mt-4 space-y-2 border-t border-rule pt-4">
                {shown.map((e) => (
                  <li key={e.key}>
                    <Link
                      href={`/trends/${encodeURIComponent(e.key)}?geo=${e.geo}`}
                      className="group flex items-baseline justify-between gap-2"
                    >
                      <span className="min-w-0 truncate text-[12.5px] font-medium text-ink group-hover:text-indigo">
                        {e.title}
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.1em] ${MOVE_STYLE[e.movement] ?? "bg-surface-2 text-muted"}`}>
                        {movementLabel(e.movement)}
                      </span>
                    </Link>
                    <div className="mt-0.5 text-[10px] uppercase tracking-[0.1em] text-muted">
                      {e.boardsOn}/{e.boardsTotal} cycles · best #{e.bestRank}
                      {e.firstRank != null && e.lastRank != null && e.firstRank !== e.lastRank
                        ? ` · #${e.firstRank}→#${e.lastRank}`
                        : ""}
                    </div>
                  </li>
                ))}
              </ul>
            </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
