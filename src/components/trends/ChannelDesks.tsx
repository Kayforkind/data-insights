import Link from "next/link";
import { BentoTile, BigStat } from "./BentoTile";
import { Sparkline } from "@/components/viz/Sparkline";
import { FAMILIES, dailySeries, sourceFamily } from "@/lib/signalViz";
import { SOURCES } from "@/lib/types";
import type { ReportEvent, SourceId } from "@/lib/types";

/**
 * The five channel desks — news, products, developer attention, social,
 * research — as a mosaic sized by the day's real volume.
 *
 * This is the section that says trends are not only news. Where it used to be
 * five identical cards, the busiest desk now takes half the grid and the
 * quieter ones share the remainder: a reader can see which desk is carrying the
 * day before reading a single number, because the tile sizes ARE the ranking.
 *
 * Each desk shows its real volume, its seven-day shape, what it is pushing
 * today, and the feeds that actually published. A quiet desk says so rather
 * than padding the tile.
 */

const DAY = 86_400_000;

/**
 * The desk's clock, named so it is read once per render pass and can be
 * injected by tests and previews. Same pattern as the age helpers in
 * TrendingNow: an explicit read instead of an implicit one buried in a filter.
 */
function deskNow(): number {
  return Date.now();
}

/** Compute balanced 12-col bento spans for N active desks so every row is full. */
function spansFor(count: number): readonly string[] {
  if (count <= 1) return ["xl:col-span-12"];
  if (count === 2) return ["xl:col-span-6", "xl:col-span-6"];
  if (count === 3) return ["xl:col-span-12", "xl:col-span-6", "xl:col-span-6"];
  if (count === 4) return ["xl:col-span-6", "xl:col-span-6", "xl:col-span-6", "xl:col-span-6"];
  return ["xl:col-span-6", "xl:col-span-6", "xl:col-span-4", "xl:col-span-4", "xl:col-span-4"];
}

interface DeskRead {
  id: string;
  label: string;
  blurb: string;
  color: string;
  mine: ReportEvent[];
  weekStories: ReportEvent[];
  series: number[];
  week: number;
  share: number;
  sources: string[];
}

function readDesk(
  stories: readonly ReportEvent[],
  recent: readonly ReportEvent[],
  total: number,
  now: number,
): DeskRead[] {
  const reads = FAMILIES.map((family) => {
    const mine = recent.filter((story) => sourceFamily(story.source) === family.id);
    const weekStories = stories.filter(
      (story) => sourceFamily(story.source) === family.id && now - story.publishedAt < 7 * DAY,
    );
    const series = dailySeries(stories, 7, (story) => sourceFamily(story.source) === family.id, now);
    const sampleForSources = mine.length > 0 ? mine : weekStories;
    return {
      id: family.id,
      label: family.label,
      blurb: family.blurb,
      color: family.color,
      mine,
      weekStories,
      series,
      week: series.reduce((sum, value) => sum + value, 0),
      share: total > 0 ? Math.round((mine.length / total) * 100) : 0,
      sources: [
        ...new Set(
          sampleForSources.map((story) => SOURCES[story.source as SourceId]?.label ?? story.source),
        ),
      ],
    };
  });
  // Busiest first; ties keep the declared channel order so the layout is stable
  // between renders rather than reshuffling equal desks.
  return reads.sort((a, b) => b.mine.length - a.mine.length || b.week - a.week);
}

export function ChannelDesks({ stories, at }: { stories: readonly ReportEvent[]; at?: number }) {
  const now = at ?? deskNow();
  const recent = stories.filter((story) => now - story.publishedAt < DAY);
  const total = recent.length;
  const desks = readDesk(stories, recent, total, now);
  const activeDesks = desks.filter((d) => d.mine.length > 0 || d.week > 0);
  const quietDesks = desks.filter((d) => d.mine.length === 0 && d.week === 0);
  const renderedDesks = activeDesks.length > 0 ? activeDesks : desks;
  const spans = spansFor(renderedDesks.length);
  const weekTotal = desks.reduce((sum, desk) => sum + desk.week, 0);

  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-12">
      {renderedDesks.map((desk, index) => {
        const lead = index === 0;
        const span = spans[Math.min(index, spans.length - 1)];
        const shownStories = (desk.mine.length > 0 ? desk.mine : desk.weekStories)
          .slice()
          .sort((a, b) => b.publishedAt - a.publishedAt)
          .slice(0, lead ? 4 : 3);
        const shareLabel =
          desk.mine.length > 0 && desk.share === 0 ? "<1%" : `${desk.share}%`;
        const unitWord = desk.mine.length === 1 ? "story" : "stories";
        return (
          <BentoTile
            key={desk.id}
            caption={desk.label}
            eyebrow={lead ? "Today's loudest desk" : desk.blurb}
            className={`${span} ${lead ? "sm:col-span-2" : ""}`}
            note={
              desk.sources.length > 0 ? (
                <span className="flex flex-wrap gap-x-2 gap-y-1 uppercase tracking-[0.1em]">
                  {desk.sources.slice(0, lead ? 6 : 3).map((label) => (
                    <span key={label} className="rounded-sm bg-surface-2 px-1.5 py-0.5">
                      {label}
                    </span>
                  ))}
                  {desk.sources.length > (lead ? 6 : 3) ? (
                    <span>+{desk.sources.length - (lead ? 6 : 3)} more</span>
                  ) : null}
                </span>
              ) : (
                "No feed on this desk published in the current window."
              )
            }
          >
            {/* min-w-0 on the row as well as the text column: a truncated
                headline still reports its full width as a min-content size, and
                without this one long title widens the whole mosaic. */}
            <div
              className={`flex min-w-0 flex-col gap-3 ${lead ? "sm:flex-row sm:items-start sm:justify-between sm:gap-4" : ""}`}
            >
              <div className="min-w-0 flex-1">
                {lead ? (
                  <BigStat
                    value={desk.mine.length.toLocaleString()}
                    unit={`${unitWord} / 24h`}
                    label={desk.label}
                    color={desk.color}
                    sub={`${shareLabel} of everything published today · ${desk.week} in the last 7 days`}
                  />
                ) : (
                  <>
                    <div className="tnum font-serif-display text-3xl font-semibold leading-none text-ink">
                      {desk.mine.length}
                    </div>
                    <div className="mt-1 text-[10.5px] uppercase tracking-[0.14em] text-muted">
                      {`${unitWord} / 24h · ${shareLabel} of today`}
                    </div>
                  </>
                )}

                {shownStories.length > 0 ? (
                  <ul className="mt-3 min-w-0 space-y-1.5 border-t border-rule pt-3">
                    {desk.mine.length === 0 ? (
                      <li className="text-[10px] uppercase tracking-[0.14em] text-muted">
                        Latest from the last 7 days
                      </li>
                    ) : null}
                    {shownStories.map((story) => (
                      <li key={story.id} className="min-w-0 overflow-hidden">
                        {/* line-clamp rather than truncate: both cut the title
                            to one line, but nowrap text reports its full width
                            as an intrinsic size and drags the whole mosaic
                            wider than a phone. */}
                        <Link
                          href={`/story/${story.id}`}
                          prefetch={false}
                          className="block line-clamp-1 text-[12.5px] text-ink-soft transition hover:text-gold-ink"
                          title={story.title}
                        >
                          <span style={{ color: desk.color }}>▸</span> {story.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 border-t border-rule pt-3 text-[12px] text-muted">
                    Quiet on this desk today.
                  </p>
                )}
              </div>

              <div
                className={`min-w-0 overflow-hidden ${lead ? "w-full shrink-0 sm:w-[190px]" : "w-full pt-1"}`}
              >
                <Sparkline
                  values={desk.series}
                  color={desk.color}
                  width={lead ? 200 : 180}
                  height={lead ? 46 : 34}
                  label={`${desk.label} daily volume, last 7 days`}
                />
                <div className="mt-1 flex items-baseline justify-between text-[10.5px] text-muted">
                  <span>{desk.week} in 7d</span>
                  <span className="tnum">{weekTotal > 0 ? `${Math.round((desk.week / weekTotal) * 100)}%` : "—"}</span>
                </div>
              </div>
            </div>
          </BentoTile>
        );
      })}

      <BentoTile
        caption="How to read this"
        eyebrow="The partition rule"
        className="sm:col-span-2 xl:col-span-12"
      >
        <div className="space-y-2 text-[12.5px] leading-6 text-ink-soft">
          <p>
            One story, one channel — the partition is fixed in code, so the shares sum to the
            day&apos;s whole and active desks run widest-tile-first by volume.
          </p>
          {quietDesks.length > 0 ? (
            <p className="text-[12px] text-muted">
              <strong className="font-semibold text-ink-soft">Quiet in current 7d window:</strong>{" "}
              {quietDesks.map((d) => d.label).join(" · ")} (0 items published; folded here rather
              than shown as empty tiles).
            </p>
          ) : null}
          <p className="text-muted">
            Sparkline: the last seven days, oldest left. Between them the channels cover all{" "}
            {FAMILIES.reduce((sum, family) => sum + family.sources.length, 0)} ingested feeds — the
            chips name only the ones that published in the window.
          </p>
        </div>
      </BentoTile>
    </div>
  );
}
