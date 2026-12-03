import Link from "next/link";
import type { ReactNode } from "react";
import { InstrumentFrame } from "@/components/observatory/InstrumentFrame";

/**
 * The bento kit for the trends desk.
 *
 * The page is a mosaic, not a stack of sections: tiles carry different spans
 * because the data inside them carries different weight, so a reader knows
 * what matters before reading a word. A bento grid where every tile is the
 * same size is just a card layout with rounded corners — the size IS the
 * hierarchy here, which is why the span lives on the caller and not on some
 * inner element.
 *
 * Three pieces: the tile (frame, eyebrow, note), the big stat (one number),
 * and the micro row (one line of a list inside a tile). Every one is
 * server-rendered and uses the room's own tokens, so all four themes recolour
 * them without a client bundle.
 */

/** A tile with the desk's instrument chrome: caption, optional eyebrow, optional footnote. */
export function BentoTile({
  caption,
  eyebrow,
  lead,
  note,
  className = "",
  children,
}: {
  caption: string;
  /** The one-line read that sits above the chart. */
  eyebrow?: string;
  /** A large statement — a sentence or a number — between eyebrow and chart. */
  lead?: ReactNode;
  /** A footnote pinned to the bottom of the tile. */
  note?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <InstrumentFrame caption={caption} className={`flex flex-col p-5 pt-6 ${className}`}>
      {eyebrow ? (
        <div className="text-[10px] uppercase tracking-[0.2em] text-gold">{eyebrow}</div>
      ) : null}
      {lead ? <div className="mt-1.5">{lead}</div> : null}
      <div className="mt-3 min-w-0 flex-1">{children}</div>
      {note ? (
        <div className="mt-3 border-t border-rule pt-2.5 text-[11.5px] leading-5 text-muted">
          {note}
        </div>
      ) : null}
    </InstrumentFrame>
  );
}

/**
 * One number, sized like it matters. Used for the day's headline reading —
 * the hottest signal, a desk's share — where a chart would be overkill and a
 * sentence would be underkill.
 */
export function BigStat({
  value,
  unit,
  label,
  sub,
  href,
  color = "var(--gold)",
}: {
  value: string;
  unit?: string;
  label: string;
  sub?: string;
  href?: string;
  /** The rule under the numeral — the topic or desk it belongs to. */
  color?: string;
}) {
  const body = (
    <>
      <div className="flex items-baseline gap-1.5">
        <span className="tnum font-serif-display text-5xl font-semibold leading-none text-ink">
          {value}
        </span>
        {unit ? <span className="text-[15px] font-semibold text-muted">{unit}</span> : null}
      </div>
      <div
        className="mt-3 flex items-center gap-2 border-t-2 pt-2"
        style={{ borderColor: color }}
      >
        <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: color }} />
        <span className="min-w-0 truncate font-serif-display text-[17px] font-semibold text-ink">
          {label}
        </span>
      </div>
      {sub ? <p className="mt-1 text-[11.5px] leading-5 text-muted">{sub}</p> : null}
    </>
  );
  if (!href) return <div>{body}</div>;
  return (
    <Link href={href} className="block transition hover:opacity-90">
      {body}
    </Link>
  );
}

/**
 * One line of a list inside a tile: a label, an optional magnitude bar, and a
 * right-aligned value. Deliberately three columns on a fixed grid so several
 * micro rows stacked in different tiles line up with each other.
 */
export function MicroRow({
  label,
  value,
  color,
  href,
  bar,
  title,
}: {
  label: string;
  value?: string;
  color?: string;
  href?: string;
  /** 0–1 — drawn as a thin bar under the label. Omit for a value-only row. */
  bar?: number;
  title?: string;
}) {
  const inner = (
    <>
      <span className="min-w-0">
        <span className="flex items-baseline gap-2">
          {color ? (
            <span
              className="mt-[5px] h-2 w-2 shrink-0 self-start rounded-sm"
              style={{ background: color }}
            />
          ) : null}
          <span className="min-w-0 truncate text-[12.5px] font-medium text-ink" title={title ?? label}>
            {label}
          </span>
        </span>
        {bar !== undefined ? (
          <span className="mt-1.5 flex h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
            <span
              className="block h-full rounded-full"
              style={{
                width: `${Math.max(2, Math.min(100, bar * 100))}%`,
                background: color ?? "var(--indigo)",
              }}
            />
          </span>
        ) : null}
      </span>
      {value ? (
        <span className="tnum shrink-0 self-start pt-px text-[12px] font-semibold text-ink-soft">
          {value}
        </span>
      ) : null}
    </>
  );

  const className =
    "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 py-1.5 transition";
  if (!href) return <div className={className}>{inner}</div>;
  return (
    <Link href={href} className={`${className} group hover:opacity-80`}>
      {inner}
    </Link>
  );
}

/** The hairline rule that separates micro rows without boxing each one. */
export function MicroList({ children, count }: { children: ReactNode; count?: number }) {
  return (
    <ul className="divide-y divide-rule border-t border-rule">
      {children}
      {count === 0 ? <li className="py-2 text-[12px] text-muted">Nothing to show yet.</li> : null}
    </ul>
  );
}
