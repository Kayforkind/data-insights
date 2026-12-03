import { BentoTile, MicroList, MicroRow } from "./BentoTile";
import { RankFlow } from "@/components/viz/RankFlow";
import { ShareLegend, ShareRow } from "@/components/viz/ShareBar";
import { categoryColor } from "@/lib/categories";
import {
  FAMILIES,
  rankMovement,
  topicMixes,
  type TopicMix,
} from "@/lib/signalViz";
import type { TrendBoard } from "@/lib/trendPulseStore";
import type { TrendEntry } from "@/lib/trends";
import type { NewsCategory } from "@/lib/types";

/**
 * The two instruments the story board leaves behind.
 *
 * The board opens with stories now, so the charts that survived are the two
 * that cannot be said in a story: *where is each topic coming from?* and *what
 * changed since the last board?* Both are placed down in "In detail", beside
 * the ledger, where a reader arrives already knowing which stories are moving.
 *
 * Two charts only, deliberately. A quadrant and a section ring used to sit
 * here; both were about topics rather than events, and a reader learns more
 * from one story with its facts than from a topic's position in a field.
 */
export function BoardInstruments({
  stories,
  topics,
  boards,
  geo = "global",
}: {
  stories: Parameters<typeof topicMixes>[0];
  topics: readonly TrendEntry[];
  /** Current board + history, newest first; the first entry is `now`. */
  boards: readonly TrendBoard[];
  geo?: string;
}) {
  const mixes = topicMixes(stories, topics);
  const topMixes = [...mixes].sort((a, b) => b.momentum - a.momentum).slice(0, 6);
  const movement = boards[0] ? rankMovement(boards[0].items) : null;
  const moved =
    movement && (movement.risers.length > 0 || movement.fallers.length > 0) ? movement : null;

  return (
    <div className="grid gap-5 xl:grid-cols-12">
      <BentoTile
        caption="Who is carrying each trend"
        eyebrow="One row per topic"
        className="xl:col-span-7"
        note="A trend carried by several channels is corroborated; one carried by a single desk is that desk's story."
      >
        {topMixes.length > 0 ? (
          <div className="space-y-3">
            <ShareLegend
              items={FAMILIES.map((family) => ({
                label: family.label,
                color: family.color,
                blurb: family.blurb,
              }))}
            />
            <div className="space-y-2.5 border-t border-rule pt-3.5">
              {topMixes.map((row: TopicMix) => (
                <ShareRow key={row.topic} row={row} />
              ))}
            </div>
          </div>
        ) : (
          <p className="py-10 text-center text-[13px] text-muted">
            No topic has enough stories in the window to break down by channel.
          </p>
        )}
      </BentoTile>

      <BentoTile
        caption="Movement since the last board"
        eyebrow="Against the previous snapshot"
        className="xl:col-span-5"
        note={
          movement && movement.steady.length > 0
            ? `${movement.steady.length} further item${movement.steady.length === 1 ? "" : "s"} held their exact place.`
            : undefined
        }
      >
        {moved ? (
          <RankFlow movement={moved} limit={4} columns={1} />
        ) : !movement ? (
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-1">
            <span className="museum-label-gold">Awaiting history</span>
            <p className="text-[13px] leading-6 text-ink-soft">
              No board compiled yet — movement appears once two snapshots exist.
            </p>
          </div>
        ) : movement.fresh.length > 0 && movement.steady.length === 0 ? (
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-1">
            <span className="museum-label-gold">Full turnover</span>
            <p className="text-[13px] leading-6 text-ink-soft">
              All {movement.fresh.length} items entered since the previous snapshot.
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-1">
            <span className="museum-label-gold">Held steady</span>
            <p className="text-[13px] leading-6 text-ink-soft">
              {movement.steady.length} item{movement.steady.length === 1 ? "" : "s"} held{" "}
              {movement.steady.length === 1 ? "its" : "their"} exact place since the previous snapshot.
            </p>
          </div>
        )}

        {movement && movement.fresh.length > 0 ? (
          <div className="mt-4">
            <div className="text-[9.5px] uppercase tracking-[0.16em] text-muted">New to the board</div>
            <MicroList>
              {movement.fresh.slice(0, 4).map((item) => (
                <li key={item.key}>
                  <MicroRow
                    label={item.title}
                    value={`#${item.rank}`}
                    color={categoryColor(item.category as NewsCategory)}
                    href={`/trends/${encodeURIComponent(item.key)}?geo=${encodeURIComponent(geo)}`}
                    title={item.title}
                  />
                </li>
              ))}
            </MicroList>
          </div>
        ) : null}
      </BentoTile>
    </div>
  );
}
