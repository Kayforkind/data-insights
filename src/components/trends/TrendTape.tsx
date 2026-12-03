import Link from "next/link";
import { Sparkline } from "@/components/viz/Sparkline";
import { tapeRows } from "@/lib/signalViz";
import type { TrendBoard } from "@/lib/trendPulseStore";
import type { TrendEntry } from "@/lib/trends";
import type { ReportEvent } from "@/lib/types";

/**
 * The tape — the live band under the trends masthead.
 *
 * One cell per tracked topic, fastest first, each carrying its own seven-day
 * shape and today's multiple. It is the page's shop window: a reader who reads
 * nothing else still learns what is moving and how hard, and every number in
 * it comes from the same archive read as the charts below.
 *
 * The cap on the left names the source of the quotes (board number and age) and
 * stays put while the tape scrolls sideways on a narrow screen, so a scrolling
 * band never loses its provenance.
 */
export function TrendTape({
  topics,
  stories,
  board,
  at,
}: {
  topics: readonly TrendEntry[];
  stories: readonly ReportEvent[];
  board?: TrendBoard;
  /** The desk's clock, injectable for tests and previews. */
  at?: number;
}) {
  const now = at ?? tapeNow();
  const rows = tapeRows(topics, stories, { limit: 14, now });
  if (rows.length === 0) return null;

  const age = board ? ageHours(board.generatedAt, now) : null;
  const hot = rows.filter((row) => row.momentum >= 2).length;

  return (
    <section aria-label="The tape — tracked topics, fastest first" className="tape-band overflow-hidden">
      <div className="flex min-w-0 items-stretch">
        {/* The cap is the tape's masthead and it must never be the thing that
            widens the page: on a phone it keeps to the board number and the
            full provenance line waits for room. */}
        <div className="tape-cap relative z-10 flex shrink-0 flex-col justify-center gap-1 px-4 py-3 pl-5 sm:px-8">
          <span className="flex items-center gap-2 whitespace-nowrap text-[10.5px] font-semibold uppercase tracking-[0.22em] text-[#d6b16a]">
            <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[#e1306c]" />
            The tape
          </span>
          <span className="tnum whitespace-nowrap text-[10.5px] uppercase tracking-[0.12em] text-[#8b93a3]">
            {board ? `#${board.boardNumber}` : `${rows.length} tracked`}
            <span className="hidden sm:inline">
              {` · ${rows.length} tracked`}
              {hot > 0 ? ` · ${hot} above 2×` : ""}
              {age ? ` · ${age}` : ""}
            </span>
          </span>
        </div>

        <div className="relative min-w-0 flex-1">
          <ol className="tape-track flex snap-x snap-mandatory overflow-x-auto">
          {rows.map((row) => (
            <li key={row.id} className="tape-cell flex min-w-[9.25rem] shrink-0 snap-start">
              <Link
                href={row.href}
                prefetch={false}
                className="group flex w-full flex-col gap-1 px-3 py-3 transition hover:bg-[#d6b16a]/[0.07]"
              >
                <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-[#b8bdc9]">
                  <span
                    className="inline-block h-2 w-2 shrink-0 rounded-sm"
                    style={{ background: row.color }}
                  />
                  <span className="truncate" title={row.label}>
                    {row.label}
                  </span>
                </span>
                <span className="block w-full">
                  <Sparkline
                    values={row.series}
                    color={row.color}
                    width={150}
                    height={30}
                    label={`${row.label} daily volume, last 7 days`}
                  />
                </span>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="tnum text-[16px] font-semibold leading-none text-[#e8e6df]">
                    {row.momentum.toFixed(1)}
                    <span className="text-[11px] font-normal text-[#8b93a3]">× baseline</span>
                  </span>
                  <span className="tnum text-[11px] text-[#8b93a3]">{row.recent} / 24h</span>
                </span>
              </Link>
            </li>
          ))}
          </ol>
          {/* The tape runs off the edge on a narrow screen; the fade is the hint
              that there are more quotes to the right. */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#0c172b] to-transparent"
          />
        </div>
      </div>
      <p className="border-t border-[#d6b16a]/20 px-5 py-1.5 text-[10.5px] uppercase tracking-[0.14em] text-[#8b93a3] sm:px-8">
        Sparkline is the topic&apos;s own seven-day daily volume · multiple is today against its
        six-day baseline · scroll the tape for every tracked topic
      </p>
    </section>
  );
}

/**
 * The desk's clock, named so it is read once per render pass and can be
 * injected by tests and previews — the same explicit-read pattern the other
 * trends components use instead of burying a clock call inside a filter.
 */
function tapeNow(): number {
  return Date.now();
}

function ageHours(ms: number, now: number): string {
  const hours = (now - ms) / 3_600_000;
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m old`;
  if (hours < 24) return `${hours.toFixed(1)}h old`;
  return `${(hours / 24).toFixed(1)}d old`;
}
