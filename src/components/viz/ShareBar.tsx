import type { MixRow } from "@/lib/signalViz";

/**
 * A segment of a stacked bar. Deliberately wider than `MixSegment` so the
 * channel families and the wire board's mention channels can share one
 * component without either side pretending to be the other.
 */
export interface ShareSegment {
  id: string;
  label: string;
  color: string;
  count: number;
  share: number;
}

/**
 * 100%-stacked share bars: one row per topic, one segment per channel family.
 *
 * This is the chart that answers "where is this trend coming from?" — a topic
 * carried by the trade press looks completely different from one carried by
 * Product Hunt, Reddit and GitHub. Segments are inline blocks rather than SVG
 * so the labels stay selectable text and the bar wraps naturally on narrow
 * screens.
 */

function Segment({ segment, width }: { segment: ShareSegment; width: number }) {
  if (segment.share <= 0) return null;
  return (
    <span
      className="block h-full"
      style={{ width: `${width}%`, background: segment.color }}
      title={`${segment.label}: ${segment.count} ${segment.count === 1 ? "story" : "stories"} (${Math.round(segment.share * 100)}%)`}
    />
  );
}

/** A single labelled row: label, stacked bar, total. */
export function ShareRow({ row, minShare = 0.04 }: { row: MixRow; minShare?: number }) {
  return (
    <div className="grid grid-cols-[minmax(0,9.5rem)_1fr_auto] items-center gap-3">
      <span className="truncate text-[12.5px] font-medium text-ink" title={row.label}>
        {row.label}
      </span>
      <span className="flex h-3.5 w-full overflow-hidden rounded-sm bg-surface-3 ring-1 ring-rule">
        {row.segments.map((segment) => (
          <Segment
            key={segment.id}
            segment={segment}
            // Very small shares get a hairline so they stay visible instead of
            // rounding away to nothing at 1px.
            width={segment.share > 0 && segment.share < minShare ? 1.2 : segment.share * 100}
          />
        ))}
      </span>
      <span className="tnum w-10 text-right text-[12px] text-muted">{row.total}</span>
    </div>
  );
}

/** The channel legend — shared by every share bar on the page. */
export function ShareLegend({
  items,
}: {
  items: { label: string; color: string; blurb?: string }[];
}) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
      {items.map((item) => (
        <li key={item.label} className="inline-flex items-center gap-1.5 text-[11.5px] text-ink-soft">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: item.color }} />
          <span className="font-medium">{item.label}</span>
          {item.blurb ? <span className="text-muted">· {item.blurb}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/**
 * A compact inline mix bar for a card — same data as a row, no label column,
 * used inside the wire board where space is tight.
 */
export function InlineMix({ segments, height = 6 }: { segments: ShareSegment[]; height?: number }) {
  return (
    <span
      className="flex w-full overflow-hidden rounded-full bg-surface-3"
      style={{ height }}
    >
      {segments.map((segment) => (
        <Segment key={segment.id} segment={segment} width={segment.share * 100} />
      ))}
    </span>
  );
}
