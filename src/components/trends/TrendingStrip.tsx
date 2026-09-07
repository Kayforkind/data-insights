import Link from "next/link";
import { readTrendBoard } from "@/lib/trendPulseStore";
import { effectiveGeos } from "@/lib/trendGeos";
import type { TrendItem } from "@/lib/trendPulseStore";

/**
 * The home page's Wire strip (Trends plan — home integration).
 *
 * Five cards from the global board's top ranks, each linking to the trend's
 * deep-read room. Honest by construction: renders nothing when no board
 * exists yet (the /trends page owns the first-run empty state), and shows
 * the board's real age so a stale board is visible as stale.
 */

const MOMENTUM_DOT: Record<TrendItem["momentum"], string> = {
  breaking: "bg-red-500",
  surging: "bg-gold",
  rising: "bg-emerald-500",
};

export async function TrendingStrip() {
  const board = await readTrendBoard("global");
  if (!board || board.items.length === 0) return null;

  const editions = effectiveGeos().length;
  const ageH = (Date.now() - board.generatedAt) / 3_600_000;
  const age = ageH < 1
    ? `${Math.max(1, Math.round(ageH * 60))}m ago`
    : ageH < 24
      ? `${ageH.toFixed(0)}h ago`
      : `${(ageH / 24).toFixed(1)}d ago`;

  return (
    <section aria-label="Trending now" className="border-b border-rule bg-surface">
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.24em] text-gold">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-red-500" />
              The Wire
            </span>
            <span className="text-[11px] uppercase tracking-[0.14em] text-muted">
              board #{board.boardNumber} · {age}
              {board.degraded ? " · degraded" : ""}
            </span>
          </div>
          <Link
            href="/trends"
            className="text-[12px] font-medium text-ink-soft underline decoration-gold/60 underline-offset-4 transition hover:text-gold"
          >
            The full board{editions > 1 ? ` · ${editions} editions` : ""} →
          </Link>
        </div>

        <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {board.items.slice(0, 5).map((item) => (
            <li key={item.key}>
              <Link
                href={`/trends/${encodeURIComponent(item.key)}?geo=global`}
                className="paper-card paper-card-hover group flex h-full flex-col p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="tnum font-serif-display text-2xl font-semibold leading-none text-gold/80">
                    {item.rank}
                  </span>
                  <span className={`inline-block h-2 w-2 rounded-full ${MOMENTUM_DOT[item.momentum]}`} title={item.momentum} />
                </div>
                <h3 className="mt-2.5 line-clamp-2 font-serif-display text-[15px] font-semibold leading-snug text-ink transition group-hover:text-indigo">
                  {item.title}
                </h3>
                {item.whyNow ? (
                  <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-4 text-muted">{item.whyNow}</p>
                ) : null}
                <span className="mt-auto pt-2 text-[10px] uppercase tracking-[0.12em] text-gold-soft">
                  {item.category}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
