import type { RankSeries } from "@/lib/signalViz";

/**
 * Rank over time, one line per item, from the archived board snapshots.
 *
 * Rank is inverted (1 at the top) because that is how a reader thinks about a
 * board. A board where an item was absent is a gap in the line, not a jump to
 * the bottom — the difference between "it fell off" and "it was 20th" matters,
 * and drawing a line through it would invent a rank that never existed.
 */

const W = 660;
const H = 230;
const PAD = { top: 18, right: 96, bottom: 30, left: 34 };

export function RankTimeline({
  series,
  boards,
}: {
  series: readonly RankSeries[];
  boards: number;
}) {
  const active = series.filter((line) => line.ranks.some((rank) => rank !== null));
  if (active.length === 0 || boards === 0) return null;
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const deepest = Math.max(
    3,
    ...active.flatMap((line) => line.ranks.filter((rank): rank is number => rank !== null)),
  );
  const x = (index: number) => PAD.left + (boards > 1 ? (index / (boards - 1)) * plotW : plotW / 2);
  const y = (rank: number) => PAD.top + ((rank - 1) / Math.max(1, deepest - 1)) * plotH;
  const everyOther = boards > 8 ? 2 : 1;

  return (
    <figure className="w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Rank of the top ${active.length} trends across the last ${boards} boards`}
      >
        {/* Rank gridlines. */}
        {[1, Math.ceil(deepest / 2), deepest].map((rank) => (
          <g key={rank}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(rank)}
              y2={y(rank)}
              stroke="var(--rule)"
              strokeDasharray="3 4"
            />
            <text x={PAD.left - 6} y={y(rank) + 3.5} textAnchor="end" fontSize="9.5" fill="var(--muted)">
              #{rank}
            </text>
          </g>
        ))}

        {active.map((line, lineIndex) => {
          // Break the polyline wherever the item was off the board, so gaps
          // read as gaps.
          const segments: { x: number; y: number }[][] = [];
          let current: { x: number; y: number }[] = [];
          line.ranks.forEach((rank, index) => {
            if (rank === null) {
              if (current.length > 0) segments.push(current);
              current = [];
              return;
            }
            current.push({ x: x(index), y: y(rank) });
          });
          if (current.length > 0) segments.push(current);

          const singlePoint = segments.every((seg) => seg.length < 2);
          const lastIndex = line.ranks.reduce<number>(
            (found, rank, index) => (rank === null ? found : index),
            -1,
          );
          const lastRank = lastIndex >= 0 ? line.ranks[lastIndex] : null;

          return (
            <g key={line.key}>
              {segments.map((segment, segmentIndex) => (
                <polyline
                  key={segmentIndex}
                  points={segment.map((point) => `${point.x},${point.y}`).join(" ")}
                  fill="none"
                  stroke={line.color}
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  opacity={1 - lineIndex * 0.1}
                />
              ))}
              {line.ranks.map((rank, index) =>
                rank === null ? null : (
                  <circle
                    key={index}
                    cx={x(index)}
                    cy={y(rank)}
                    r={singlePoint ? "3.5" : "2.6"}
                    fill={line.color}
                    stroke="var(--surface)"
                    strokeWidth="1"
                  >
                    <title>{`${line.title} — board ${index + 1}: #${rank}`}</title>
                  </circle>
                ),
              )}
              {lastRank !== null ? (
                <text
                  x={x(lastIndex) + 7}
                  y={y(lastRank) + 3.5}
                  fontSize="10"
                  fill="var(--ink-soft)"
                >
                  {line.title.length > 14 ? `${line.title.slice(0, 13)}…` : line.title}
                </text>
              ) : null}
            </g>
          );
        })}

        {Array.from({ length: boards }).map((_, index) =>
          index % everyOther === 0 ? (
            <text
              key={index}
              x={x(index)}
              y={H - 10}
              textAnchor="middle"
              fontSize="9.5"
              fill="var(--muted)"
            >
              {index + 1}
            </text>
          ) : null,
        )}
        <text x={W - 8} y={H - 10} textAnchor="end" fontSize="9.5" fill="var(--muted)">
          board →
        </text>
      </svg>
      <figcaption className="mt-2 text-[11.5px] leading-5 text-muted">
        #{1} is the top of a board. Each point is a stored snapshot, so a flat line means a trend
        genuinely held its place; a break means it dropped off the board entirely.
      </figcaption>
    </figure>
  );
}

export interface TopicVolumeSeries {
  topic: string;
  color: string;
  values: number[];
}

/**
 * Seven-day daily volume trajectories for the top accelerating topics.
 * Shown in Section 06 whenever board turnover leaves fewer than two multi-board
 * rank trajectories, so "Over time" always carries a real multi-day reading.
 */
export function TopicVolumeTimeline({ series }: { series: readonly TopicVolumeSeries[] }) {
  if (series.length === 0) return null;
  const days = Math.max(...series.map((s) => s.values.length), 2);
  const peak = Math.max(2, ...series.flatMap((s) => s.values));
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (index: number) => PAD.left + (days > 1 ? (index / (days - 1)) * plotW : plotW / 2);
  const y = (val: number) => PAD.top + plotH - (val / peak) * plotH;
  const yTicks = [0, Math.round(peak / 2), peak];

  return (
    <figure className="w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Seven-day daily story volume for the top ${series.length} accelerating topics`}
      >
        {yTicks.map((tick) => (
          <g key={tick}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke="var(--rule)"
              strokeDasharray="3 4"
            />
            <text x={PAD.left - 6} y={y(tick) + 3.5} textAnchor="end" fontSize="9.5" fill="var(--muted)">
              {tick}
            </text>
          </g>
        ))}

        {series.map((line, lineIndex) => {
          const pts = line.values.map((v, i) => ({ x: x(i), y: y(v), v }));
          const last = pts[pts.length - 1];
          return (
            <g key={line.topic}>
              <polyline
                points={pts.map((p) => `${p.x},${p.y}`).join(" ")}
                fill="none"
                stroke={line.color}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                opacity={1 - lineIndex * 0.08}
              />
              {pts.map((p, idx) => (
                <circle
                  key={idx}
                  cx={p.x}
                  cy={p.y}
                  r="2.6"
                  fill={line.color}
                  stroke="var(--surface)"
                  strokeWidth="1"
                >
                  <title>{`${line.topic} — day ${idx + 1}: ${p.v} stories`}</title>
                </circle>
              ))}
              {last ? (
                <text x={last.x + 7} y={last.y + 3.5} fontSize="10" fill="var(--ink-soft)">
                  {line.topic.length > 14 ? `${line.topic.slice(0, 13)}…` : line.topic}
                </text>
              ) : null}
            </g>
          );
        })}

        {Array.from({ length: days }).map((_, idx) => {
          const label = idx === days - 1 ? "today" : `-${days - 1 - idx}d`;
          return (
            <text
              key={idx}
              x={x(idx)}
              y={H - 10}
              textAnchor="middle"
              fontSize="9.5"
              fill="var(--muted)"
            >
              {label}
            </text>
          );
        })}
        <text x={W - 8} y={H - 10} textAnchor="end" fontSize="9.5" fill="var(--muted)">
          7d volume →
        </text>
      </svg>
      <figcaption className="mt-2 text-[11.5px] leading-5 text-muted">
        Daily archived story volume across the last {days} days for the fastest-moving topics
        (wire board items turned over completely between recent snapshots).
      </figcaption>
    </figure>
  );
}
