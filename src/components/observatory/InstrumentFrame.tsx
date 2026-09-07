import type { ReactNode } from "react";

/**
 * The instrument frame (visual plan Phase 5 — the Observatory; kit #3).
 *
 * A thin gold border with dial ticks along the top edge and an engraved
 * caption. Charts and dials sit inside it like instruments on a stand.
 * The ticks and caption are decoration with a name — the data inside is
 * expected to be real (the honesty rule lives with the data, not the frame).
 */
export function InstrumentFrame({
  caption,
  children,
  className = "",
}: {
  caption: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <figure className={`instrument-frame ${className}`}>
      <figcaption className="museum-label absolute left-4 top-2.5">{caption}</figcaption>
      {children}
    </figure>
  );
}
