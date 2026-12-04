import Link from "next/link";
import { effectiveGeos } from "@/lib/trendGeos";

/**
 * The country switcher (Obsidian: Trends/00 plan — country switcher).
 *
 * Server-rendered pills; edition selection is a URL param so every board is
 * linkable and shareable (/trends?geo=IN). No client state, no layout shift:
 * the pills render from the same effective-geo list the pipeline uses.
 */
export function GeoSwitcher({
  active,
  hrefFor,
}: {
  active: string;
  /** Optional custom link builder (e.g. the trend detail page keeps its path). */
  hrefFor?: (id: string) => string;
}) {
  const geos = effectiveGeos();
  if (geos.length <= 1) return null;
  return (
    <nav aria-label="Trending editions" className="flex flex-wrap items-center gap-1.5">
      {geos.map((g) => {
        const isActive = g.id === active;
        const href = hrefFor ? hrefFor(g.id) : `/trends?geo=${g.id.toLowerCase()}`;
        return (
          <Link
            key={g.id}
            href={href}
            title={g.regionSummary ?? g.label}
            aria-current={isActive ? "true" : undefined}
            style={{ transitionDuration: "var(--dur-control)" }}
            className={[
              "rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition",
              isActive
                ? "border-gold/70 bg-gold/15 text-gold"
                : "border-rule bg-surface text-ink-soft hover:border-gold/40 hover:text-gold",
            ].join(" ")}
          >
            <span aria-hidden className="mr-1.5">{g.flag}</span>
            {g.label}
          </Link>
        );
      })}
    </nav>
  );
}
