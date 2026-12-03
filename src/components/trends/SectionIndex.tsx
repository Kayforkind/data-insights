import Link from "next/link";

/**
 * The contents rail — the trends page read as one document.
 *
 * The page is long by design (charts, the wire, the channels, the ledger), and
 * a reader landing in the middle of it needs to know where they are and what
 * else there is. So the page carries its own table of contents: numbered
 * sections that link to their anchors, and a small at-a-glance block whose
 * numbers come from the same read as everything else.
 *
 * It is a static rail rather than a scroll-spy: no client bundle, nothing to
 * hydrate, and the section heads already carry the same numerals, so the
 * correspondence is visible in both directions.
 */

export interface IndexItem {
  id: string;
  kicker: string;
  title: string;
}

export interface IndexStat {
  label: string;
  value: string;
  note?: string;
}

export function SectionIndex({
  items,
  stats,
}: {
  items: readonly IndexItem[];
  stats: readonly IndexStat[];
}) {
  return (
    <aside className="hidden xl:block">
      <div className="sticky top-24 space-y-8">
        <nav aria-label="Contents">
          <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">
            Contents
          </div>
          <ol className="mt-3 space-y-2.5 border-l border-rule">
            {items.map((item, index) => (
              <li key={item.id} className="pl-3">
                <Link href={`#${item.id}`} className="group flex items-baseline gap-2.5">
                  <span className="tnum shrink-0 whitespace-nowrap text-[10.5px] font-semibold text-gold/70">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[10px] uppercase tracking-[0.14em] text-muted">
                      {item.kicker}
                    </span>
                    <span className="block font-serif-display text-[14px] font-semibold leading-snug text-ink-soft transition group-hover:text-gold-ink">
                      {item.title}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </nav>

        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">
            At a glance
          </div>
          <dl className="mt-3 divide-y divide-rule border-y border-rule">
            {stats.map((stat) => (
              <div key={stat.label} className="flex items-baseline justify-between gap-3 py-2">
                <dt className="text-[10.5px] uppercase tracking-[0.1em] text-muted">
                  {stat.label}
                </dt>
                <dd className="tnum text-right text-[13px] font-semibold text-ink">
                  {stat.value}
                  {stat.note ? (
                    <span className="block text-[10px] font-normal text-muted">{stat.note}</span>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </aside>
  );
}
