import Link from "next/link";
import { BentoTile } from "./BentoTile";
import { PostedDate } from "@/components/PostedDate";
import { ledgerScale, trackMark } from "@/lib/signalViz";
import type { TrendEntry } from "@/lib/trends";

/**
 * The momentum ledger — every tracked topic and section as one row of a chart.
 *
 * The old version of this section was a card per topic, which cost roughly a
 * screen and a half of scrolling to say what a row chart says at a glance. A
 * ledger instead: one line per entry, today's volume as a bar, the entry's own
 * usual day as a gold tick on the same track, momentum at the right, and the
 * story driving it underneath.
 *
 * Two rules make the rows comparable rather than merely adjacent:
 *   - every row shares ONE ruler (topics and sections both, from `ledgerScale`),
 *     so bar lengths mean the same thing everywhere on the page;
 *   - the baseline tick sits on that ruler too, so "busier than usual" is a
 *     distance you can see, not a ratio you have to compute.
 */

const ROW =
  "grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_2.25rem_3.75rem] sm:grid-cols-[minmax(0,10.5rem)_minmax(0,1fr)_2.75rem_4.25rem] items-center gap-x-2.5 sm:gap-x-3";

function LedgerRows({
  entries,
  titleOf,
  hrefOf,
  scale,
}: {
  entries: readonly TrendEntry[];
  titleOf: (entry: TrendEntry) => string;
  hrefOf: (entry: TrendEntry) => string;
  scale: { max: number; ticks: number[] };
}) {
  return (
    <div className="divide-y divide-rule border-t border-rule">
      {entries.map((entry) => {
        const color = entry.color ?? "var(--indigo)";
        const today = trackMark(entry.recent, scale.max);
        const usual = trackMark(entry.baseline, scale.max);
        const read =
          entry.momentum >= 3
            ? "running hot"
            : entry.momentum >= 1.5
              ? "accelerating"
              : entry.momentum >= 1
                ? "at baseline"
                : "cooling";
        const story = entry.topStories[0];
        return (
          <div key={`${entry.kind}-${entry.topic}`} className={`${ROW} py-2 text-ink-soft`}>
            <div className="min-w-0">
              <Link
                href={hrefOf(entry)}
                prefetch={false}
                className="flex items-center gap-2 font-serif-display text-[13.5px] font-semibold text-ink transition hover:text-indigo"
              >
                <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: color }} />
                <span className="truncate" title={titleOf(entry)}>
                  {titleOf(entry)}
                </span>
              </Link>
              {story ? (
                <Link
                  href={`/story/${story.id}`}
                  prefetch={false}
                  className="mt-0.5 block truncate text-[11px] text-muted transition hover:text-gold-ink"
                  title={story.title}
                >
                  ▸ {story.title} · <PostedDate at={story.publishedAt} />
                </Link>
              ) : null}
            </div>

            {/* The track: today's bar, with the entry's usual day marked on it.
                When that usual day runs past the ruler the tick is hollow and
                pinned to the end — a distance this chart cannot show, said
                rather than faked. */}
            <div
              className="relative h-3 w-full rounded-sm bg-surface-3"
              title={
                usual.offScale
                  ? `today ${entry.recent} · usual day ${entry.baseline.toFixed(1)} — beyond this ruler`
                  : `today ${entry.recent} · usual day ${entry.baseline.toFixed(1)}`
              }
            >
              <span
                className="absolute inset-y-0 left-0 rounded-sm"
                style={{ width: `${Math.max(1.5, today.pct)}%`, background: color }}
              />
              <span
                className={
                  usual.offScale
                    ? "absolute -top-1 -bottom-1 w-[2px] border-l-2 border-dashed border-gold bg-transparent"
                    : "absolute -top-1 -bottom-1 w-[2px] bg-gold"
                }
                style={{ left: `calc(${usual.pct}% - 1px)` }}
                aria-hidden
              />
            </div>

            <span className="tnum text-right text-[12.5px] font-semibold text-ink">
              {entry.recent}
            </span>
            <span className="text-right">
              <span className="tnum block text-[12.5px] font-semibold text-ink">
                {entry.momentum.toFixed(1)}×
              </span>
              <span className="block text-[10px] uppercase tracking-[0.08em] text-muted">
                {read}
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

function LedgerAxis({ scale, unit }: { scale: { max: number; ticks: number[] }; unit: string }) {
  const displayTicks =
    scale.ticks.length > 3
      ? [scale.ticks[0], scale.ticks[Math.floor(scale.ticks.length / 2)], scale.ticks[scale.ticks.length - 1]]
      : scale.ticks;
  return (
    <div className={`${ROW} pb-1 text-[10px] uppercase tracking-[0.1em] text-muted`}>
      <span>{unit}</span>
      <span className="flex justify-between gap-2">
        {displayTicks.map((tick) => (
          <span key={tick} className="tnum whitespace-nowrap">
            {tick}
          </span>
        ))}
      </span>
      <span className="text-right">24h</span>
      <span className="text-right">momentum</span>
    </div>
  );
}

export function MomentumLedger({
  topics,
  categories,
}: {
  topics: readonly TrendEntry[];
  categories: readonly TrendEntry[];
}) {
  const scale = ledgerScale([...topics, ...categories]);
  const slug = (topic: string) => topic.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return (
    <div className="grid gap-5 xl:grid-cols-12">
      <BentoTile
        caption="Topic momentum"
        eyebrow="Today against each topic's own usual day"
        className="xl:col-span-6"
        note={
          <>
            <span className="mr-2 inline-block h-2 w-3 rounded-sm bg-gold align-middle" /> gold tick
            = that entry&apos;s usual day; a dashed tick means its usual day runs past this ruler ·
            both columns share one scale, so bar lengths compare.
          </>
        }
      >
        {topics.length > 0 ? (
          <>
            <LedgerAxis scale={scale} unit="topic" />
            <LedgerRows
              entries={topics}
              titleOf={(entry) => entry.topic}
              hrefOf={(entry) => `/topics/${slug(entry.topic)}`}
              scale={scale}
            />
          </>
        ) : (
          <p className="rounded-md border border-dashed border-rule bg-surface p-6 text-sm text-muted">
            Not enough history yet — trends need at least a few stories in the last 24 hours. Press
            Refresh or wait for the next scheduler tick.
          </p>
        )}
      </BentoTile>

      <BentoTile
        caption="Section momentum"
        eyebrow="The same reading, by desk"
        className="xl:col-span-6"
        note="A section counts every story assigned to it, including ones whose topic is not tracked separately."
      >
        {categories.length > 0 ? (
          <>
            <LedgerAxis scale={scale} unit="section" />
            <LedgerRows
              entries={categories}
              titleOf={(entry) => entry.topic}
              hrefOf={(entry) => `/search?q=${encodeURIComponent(entry.topic)}`}
              scale={scale}
            />
          </>
        ) : (
          <p className="rounded-md border border-dashed border-rule bg-surface p-6 text-sm text-muted">
            No section data yet.
          </p>
        )}
      </BentoTile>
    </div>
  );
}
