import type { Movement } from "@/lib/signalViz";

/**
 * The rank flow: what climbed, what slipped, since the previous board.
 *
 * Movement is drawn as a direction with magnitude — an arrow whose length is
 * the number of places moved — because "up 3" and "up 9" are the same glyph in
 * a table but different shapes here. An item that moved no places is counted
 * but not drawn: the flow is about change.
 */

function FlowRow({
  title,
  places,
  direction,
}: {
  title: string;
  places: number;
  direction: "up" | "down";
}) {
  const up = direction === "up";
  // The bar is relative to the biggest move on the board, so a quiet day still
  // shows its movement instead of six invisible slivers.
  const width = Math.min(100, places * 11);
  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-3">
      <span className="min-w-0">
        <span className="block truncate text-[12.5px] text-ink" title={title}>
          {title}
        </span>
        <span className="mt-1 flex h-2 w-full overflow-hidden rounded-full bg-surface-3">
          <span
            className="block h-full rounded-full"
            style={{
              width: `${width}%`,
              background: up ? "#16a34a" : "#dc2626",
            }}
          />
        </span>
      </span>
      <span
        className="tnum shrink-0 text-[12.5px] font-semibold"
        style={{ color: up ? "#15803d" : "#b91c1c" }}
      >
        {up ? "▲" : "▼"} {places}
      </span>
    </li>
  );
}

export function RankFlow({
  movement,
  limit = 5,
  columns = 2,
}: {
  movement: Movement;
  limit?: number;
  /** 1 stacks climbing over slipping — used when the chart sits in a narrow tile. */
  columns?: 1 | 2;
}) {
  const { risers, fallers, fresh, steady } = movement;
  return (
    <div className={columns === 2 ? "grid gap-5 sm:grid-cols-2" : "space-y-4"}>
      <div>
        <h4 className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
          Climbing
        </h4>
        {risers.length > 0 ? (
          <ul className="mt-2.5 space-y-2.5">
            {risers.slice(0, limit).map(({ item, places }) => (
              <FlowRow key={item.key} title={item.title} places={places} direction="up" />
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[12px] text-muted">Nothing climbed since the last board.</p>
        )}
      </div>
      <div>
        <h4 className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-red-700 dark:text-red-400">
          Slipping
        </h4>
        {fallers.length > 0 ? (
          <ul className="mt-2.5 space-y-2.5">
            {fallers.slice(0, limit).map(({ item, places }) => (
              <FlowRow key={item.key} title={item.title} places={places} direction="down" />
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[12px] text-muted">Nothing slipped since the last board.</p>
        )}
      </div>
      <p className={`text-[11.5px] text-muted ${columns === 2 ? "sm:col-span-2" : "border-t border-rule pt-3"}`}>
        {fresh.length} new to the board · {steady.length} holding their place · movement is measured
        against the previous snapshot, never estimated.
      </p>
    </div>
  );
}
