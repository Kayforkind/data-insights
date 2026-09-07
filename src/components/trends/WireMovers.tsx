import Link from "next/link";
import { effectiveGeos } from "@/lib/trendGeos";
import { readTrendBoard, readTrendHistory, type TrendItem } from "@/lib/trendPulseStore";
import { isDisallowedTrend } from "@/lib/trendPulseCollect";

/**
 * "The Wire — top movers" (daily report section).
 *
 * The daily brief is the operator's morning document; this section answers
 * "what is moving across our trend boards" in one view: climbers, fallers,
 * and persistent fixtures across ALL country editions. Every delta comes
 * from the real prevRank stamped by the last cycle — nothing invented, and
 * an honest empty state when boards are new or unchanged.
 */

export interface WireMover {
  key: string;
  title: string;
  geo: string;
  rank: number;
  prevRank?: number;
  daysOn?: number;
  momentum: TrendItem["momentum"];
  whyNow?: string;
}

/** Pure: collect the movement events from one edition's live board. */
export function moversFromBoard(board: { geo: string; items: TrendItem[] }): {
  climbers: WireMover[];
  fallers: WireMover[];
  persistent: WireMover[];
} {
  const climbers: WireMover[] = [];
  const fallers: WireMover[] = [];
  const persistent: WireMover[] = [];
  for (const it of board.items) {
    if (isDisallowedTrend(it.title)) continue;
    const mover: WireMover = {
      key: it.key,
      title: it.title,
      geo: board.geo,
      rank: it.rank,
      prevRank: it.prevRank,
      daysOn: it.daysOn,
      momentum: it.momentum,
      whyNow: it.whyNow,
    };
    if (it.prevRank == null) {
      // New entries are climbers by definition (they entered the board).
      if (it.rank <= 5) climbers.push(mover);
    } else if (it.prevRank > it.rank) {
      climbers.push(mover);
    } else if (it.prevRank < it.rank) {
      fallers.push(mover);
    } else if (it.rank <= 3) {
      persistent.push(mover);
    }
  }
  const byRank = (a: WireMover, b: WireMover) => a.rank - b.rank;
  climbers.sort(byRank);
  fallers.sort(byRank);
  persistent.sort(byRank);
  return { climbers, fallers, persistent };
}

export async function WireMovers() {
  const geos = effectiveGeos();
  const all = await Promise.all(
    geos.map(async (g) => {
      const board = await readTrendBoard(g.id);
      return board ? moversFromBoard(board) : { climbers: [], fallers: [], persistent: [] };
    }),
  );

  const climbers = all.flatMap((m) => m.climbers);
  const fallers = all.flatMap((m) => m.fallers);
  const persistent = all.flatMap((m) => m.persistent);

  if (climbers.length === 0 && fallers.length === 0 && persistent.length === 0) {
    return (
      <section className="section-wash border-b border-rule">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
          <div className="text-[11px] uppercase tracking-[0.24em] text-gold">The Wire · top movers</div>
          <p className="mt-3 max-w-2xl text-[14px] leading-6 text-ink-soft">
            No movement since the last cycle — every board held its ranks. Movement appears
            once two consecutive boards differ.
          </p>
        </div>
      </section>
    );
  }

  const editions = new Set([...climbers, ...fallers, ...persistent].map((m) => m.geo)).size;

  return (
    <section className="section-wash border-b border-rule">
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-[11px] uppercase tracking-[0.24em] text-gold">The Wire · top movers</div>
          <span className="text-[11px] uppercase tracking-[0.12em] text-muted">
            {editions} edition{editions === 1 ? "" : "s"} · deltas from real board history
          </span>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <MoverColumn
            label="Climbing"
            accent="text-emerald-700"
            movers={climbers.slice(0, 5)}
            note={climbers.length > 5 ? `+${climbers.length - 5} more` : undefined}
          />
          <MoverColumn
            label="Slipping"
            accent="text-rose-700"
            movers={fallers.slice(0, 5)}
            note={fallers.length > 5 ? `+${fallers.length - 5} more` : undefined}
          />
          <MoverColumn
            label="Holding steady"
            accent="text-indigo"
            movers={persistent.slice(0, 5)}
            note={persistent.length > 5 ? `+${persistent.length - 5} more` : undefined}
          />
        </div>

        <div className="mt-4 text-right">
          <Link href="/trends" className="text-[12px] font-medium text-ink-soft underline decoration-gold/60 underline-offset-4 transition hover:text-gold">
            The full board →
          </Link>
        </div>
      </div>
    </section>
  );
}

function MoverColumn({
  label,
  accent,
  movers,
  note,
}: {
  label: string;
  accent: string;
  movers: WireMover[];
  note?: string;
}) {
  return (
    <div className="paper-card p-5">
      <h3 className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${accent}`}>{label}</h3>
      {movers.length === 0 ? (
        <p className="mt-3 text-[12.5px] text-muted">None this cycle.</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {movers.map((m) => (
            <li key={`${m.geo}--${m.key}`}>
              <Link
                href={`/trends/${encodeURIComponent(m.key)}?geo=${m.geo}`}
                className="group block"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate text-[13px] font-medium text-ink group-hover:text-indigo">
                    {m.title}
                  </span>
                  <span className="tnum shrink-0 text-[11px] text-muted">
                    {m.prevRank == null ? "new" : `#${m.prevRank}→#${m.rank}`}
                  </span>
                </div>
                <div className="mt-0.5 text-[10px] uppercase tracking-[0.1em] text-muted">
                  {m.geo} board{m.daysOn != null ? ` · ${m.daysOn}d on` : ""}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {note ? <p className="mt-3 text-[10.5px] uppercase tracking-[0.1em] text-muted">{note}</p> : null}
    </div>
  );
}
