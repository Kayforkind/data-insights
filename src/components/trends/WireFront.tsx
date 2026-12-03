import Link from "next/link";
import { InlineMix } from "@/components/viz/ShareBar";
import { itemChannels } from "@/lib/signalViz";
import { categoryColor } from "@/lib/categories";
import type { TrendItem } from "@/lib/trendPulseStore";

/**
 * The wire, set like a front page rather than a list.
 *
 * A board of twelve items rendered as twelve equal cards makes a reader weigh
 * all twelve at once, which is the one thing a front page must not do. So the
 * wire is composed: a lead item at full size (its summary, its sources, its
 * movement), a rail of the items chasing it in dense rows, and a closing strip
 * for the rest of the board. The hierarchy is editorial — rank 1 gets the
 * space rank 9 does not — and the ranks, mentions and deltas are the real
 * stored ones, never re-derived for presentation.
 */

export type WireReadState = "none" | "captured-only" | "clustered";

const MOMENTUM_STYLE: Record<TrendItem["momentum"], string> = {
  breaking: "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400",
  surging: "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  rising: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
};

/** The rank numeral as a typographic anchor, not a bullet. */
function RankMark({ rank, className = "" }: { rank: number; className?: string }) {
  return (
    <span
      className={`tnum font-serif-display font-semibold leading-none text-gold/80 ${className}`}
    >
      {rank}
    </span>
  );
}

function MomentumBadge({ item }: { item: TrendItem }) {
  return (
    <span
      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${MOMENTUM_STYLE[item.momentum]}`}
    >
      {item.momentum}
    </span>
  );
}

function CategoryBadge({ category }: { category: string }) {
  return (
    <span
      className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-white"
      style={{ background: categoryColor(category as Parameters<typeof categoryColor>[0]) }}
    >
      {category}
    </span>
  );
}

function DeltaBadge({ item }: { item: TrendItem }) {
  if (item.prevRank === undefined) {
    return (
      <span className="rounded-sm bg-indigo/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-indigo">
        new
      </span>
    );
  }
  const move = item.prevRank - item.rank;
  if (move > 0) {
    return (
      <span className="tnum rounded-sm bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
        ▲{move}
      </span>
    );
  }
  if (move < 0) {
    return (
      <span className="tnum rounded-sm bg-red-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-red-600 dark:text-red-400">
        ▼{Math.abs(move)}
      </span>
    );
  }
  if (item.daysOn !== undefined && item.daysOn >= 1) {
    return (
      <span className="tnum rounded-sm bg-surface-2 px-1.5 py-0.5 text-[10px] text-muted">
        {item.daysOn.toFixed(0)}d on board
      </span>
    );
  }
  return null;
}

/**
 * One line of the rail: rank, title, movement, and the channel mix as a
 * hairline bar. Everything a reader needs to choose whether to read on.
 */
function RailRow({
  item,
  state,
  geo,
}: {
  item: TrendItem;
  state?: WireReadState;
  geo: string;
}) {
  return (
    <li className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 py-3">
      <RankMark rank={item.rank} className="text-xl" />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/trends/${encodeURIComponent(item.key)}?geo=${encodeURIComponent(geo)}`}
            prefetch={false}
            className="min-w-0 font-serif-display text-[15px] font-semibold leading-snug text-ink transition hover:text-indigo"
          >
            {item.title}
          </Link>
          <DeltaBadge item={item} />
        </div>
        {/* One line of "why now" per row: the rail's job is to be scannable, and
            five two-line reasons outrun the lead they sit beside. */}
        {item.whyNow ? (
          <p className="mt-1 line-clamp-1 text-[12px] leading-5 text-muted">{item.whyNow}</p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="text-[10px] uppercase tracking-[0.1em] text-gold-soft">
            {item.category}
          </span>
          <span className="min-w-[6rem] flex-1">
            <MentionMix item={item} height={4} />
          </span>
          <DeepReadLink item={item} state={state} geo={geo} />
        </div>
      </div>
    </li>
  );
}

/** The mention mix as a bar, with the channels named underneath. */
function MentionMix({ item, showChips = true, height = 6 }: { item: TrendItem; showChips?: boolean; height?: number }) {
  const channels = itemChannels(item);
  if (channels.length === 0) {
    return <span className="text-[10.5px] uppercase tracking-[0.1em] text-muted">no mentions stored</span>;
  }
  const total = channels.reduce((sum, channel) => sum + channel.count, 0);
  return (
    <span className="block min-w-0 space-y-1.5">
      <InlineMix
        height={height}
        segments={channels.map((channel) => ({
          id: channel.id,
          label: channel.label,
          color: channel.color,
          count: channel.count,
          share: channel.count / total,
        }))}
      />
      {showChips ? (
        <span className="flex flex-wrap gap-1.5">
          {channels.map((channel) => (
            <span
              key={channel.id}
              className="tnum inline-flex items-center gap-1.5 rounded-sm bg-surface-2 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.08em] text-muted"
              title={`${channel.label} mentions`}
            >
              <span className="h-2 w-2 rounded-sm" style={{ background: channel.color }} />
              {channel.label} · {channel.count.toLocaleString()}
            </span>
          ))}
        </span>
      ) : null}
    </span>
  );
}

/** Deep-read room link + honest state label. Renders nothing pre-connection. */
function DeepReadLink({
  item,
  state,
  geo,
}: {
  item: TrendItem;
  state?: WireReadState;
  geo: string;
}) {
  const href = `/trends/${encodeURIComponent(item.key)}?geo=${encodeURIComponent(geo)}`;
  const label =
    state === "clustered"
      ? "world reading →"
      : state === "captured-only"
        ? "capturing reactions →"
        : "deep read →";
  return (
    <Link
      href={href}
      prefetch={false}
      className="text-[11.5px] font-medium text-gold underline decoration-gold/40 underline-offset-4 transition hover:text-indigo"
    >
      {label}
    </Link>
  );
}

export interface LeadFounderAction {
  risk: string;
  upside: string;
  move: string;
}

export function WireFront({
  items,
  stateOf,
  geo,
  storyTitleById,
  leadAction,
}: {
  items: readonly TrendItem[];
  stateOf: (key: string) => WireReadState | undefined;
  geo: string;
  storyTitleById?: ReadonlyMap<string, string>;
  leadAction?: LeadFounderAction | null;
}) {
  const lead = items[0];
  if (!lead) return null;
  // Five in the rail keeps the chase readable without outrunning the lead: the
  // lead card is set at display size, and a rail twice its height leaves a hole
  // in the middle of the front page.
  const rail = items.slice(1, 6);
  const tail = items.slice(6);
  const leadColor = categoryColor(lead.category as Parameters<typeof categoryColor>[0]);
  const evidence = itemChannels(lead);
  const mentionTotal = evidence.reduce((sum, channel) => sum + channel.count, 0);

  return (
    <div className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-12">
        {/* The lead — the one item on the board that gets to argue its case. */}
        <article className="paper-card relative flex flex-col overflow-hidden p-6 xl:col-span-7">
          <span
            className="absolute inset-x-0 top-0 h-1"
            style={{ background: leadColor }}
            aria-hidden
          />
          <span
            className="pointer-events-none absolute -right-2 -top-6 select-none font-serif-display text-[7rem] font-semibold leading-none text-ink/[0.05]"
            aria-hidden
          >
            {lead.rank}
          </span>
          <div className="relative flex min-h-0 flex-1 flex-col">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">
                Leading the wire
              </span>
              <CategoryBadge category={lead.category} />
              <MomentumBadge item={lead} />
              <DeltaBadge item={lead} />
            </div>
            <h3 className="mt-3 max-w-[38ch] font-serif-display text-[30px] font-semibold leading-[1.12] tracking-tight text-ink">
              <Link
                href={`/trends/${encodeURIComponent(lead.key)}?geo=${encodeURIComponent(geo)}`}
                prefetch={false}
                className="transition hover:text-indigo"
              >
                {lead.title}
              </Link>
            </h3>
            <p className="mt-3 max-w-[58ch] text-[15.5px] leading-7 text-ink">{lead.summary}</p>
            {lead.whyNow ? (
              <p className="mt-3 max-w-[58ch] border-l-2 border-gold/60 pl-3 text-[13.5px] leading-6 text-ink-soft">
                <span className="font-semibold uppercase tracking-[0.1em] text-gold">
                  Why now:{" "}
                </span>
                {lead.whyNow}
              </p>
            ) : null}

            {leadAction ? (
              <div className="mt-4 grid gap-2.5 rounded-sm border border-gold/30 bg-surface-2/70 p-3.5 sm:grid-cols-2">
                <div>
                  <div className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-amber-600 dark:text-amber-300">
                    90-Day Exposure
                  </div>
                  <p className="mt-1 text-[12.5px] leading-5 text-ink-soft">{leadAction.risk}</p>
                </div>
                <div className="border-t border-rule pt-2.5 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
                  <div className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-emerald-600 dark:text-emerald-300">
                    Builder Wedge &amp; Next Move
                  </div>
                  <p className="mt-1 text-[12.5px] leading-5 text-ink-soft">{leadAction.move}</p>
                </div>
              </div>
            ) : null}

            {lead.storyIds.length > 0 ? (
              <div className="mt-4 rounded-sm border border-rule bg-surface-2/50 p-3.5">
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">
                  Related desk coverage
                </div>
                <ul className="mt-2 space-y-1.5">
                  {lead.storyIds.slice(0, 4).map((id) => {
                    const rawTitle = storyTitleById?.get(id);
                    const label = rawTitle
                      ? rawTitle.length > 74
                        ? `${rawTitle.slice(0, 73)}…`
                        : rawTitle
                      : "Read linked desk story";
                    return (
                      <li key={id} className="min-w-0">
                        <Link
                          href={`/story/${id}`}
                          prefetch={false}
                          title={rawTitle ?? id}
                          className="inline-flex max-w-full items-baseline gap-1.5 text-[12.5px] leading-5 text-ink-soft transition hover:text-gold"
                        >
                          <span className="shrink-0 text-gold">▸</span>
                          <span className="truncate underline decoration-gold/35 underline-offset-4">
                            {label}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            {/* The evidence block sits at the foot of the lead, whatever height
                the rail beside it runs to. */}
            <div className="mt-auto pt-5">
              <div className="border-t border-rule pt-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="museum-label-gold">Where it came from</span>
                  <span className="text-[10.5px] uppercase tracking-[0.12em] text-muted">
                    {`${mentionTotal.toLocaleString()} mentions across ${evidence.length} ${evidence.length === 1 ? "channel" : "channels"}`}
                  </span>
                </div>
                <div className="mt-2.5">
                  <MentionMix item={lead} height={9} />
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                <DeepReadLink item={lead} state={stateOf(lead.key)} geo={geo} />
              </div>
            </div>
          </div>
        </article>

        {/* The rail — dense rows, ranked, so the chase reads as a chase. */}
        <div className="xl:col-span-5">
          <div className="flex items-baseline justify-between border-b border-rule pb-2">
            <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold">
              Chasing it
            </h3>
            <span className="text-[10.5px] uppercase tracking-[0.12em] text-muted">
              ranks {rail.length > 0 ? `2–${rail.length + 1}` : "—"} of {items.length}
            </span>
          </div>
          {rail.length > 0 ? (
            <ul className="divide-y divide-rule">
              {rail.map((item) => (
                <RailRow key={item.key} item={item} state={stateOf(item.key)} geo={geo} />
              ))}
            </ul>
          ) : (
            <p className="py-6 text-[13px] text-muted">The board carries a single item today.</p>
          )}
        </div>
      </div>

      {/* The tail — the rest of the board, one line each, as a closing strip. */}
      {tail.length > 0 ? (
        <div className="border-y border-rule py-3">
          <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-muted">
            Also on the wire
          </h3>
          <ul className="mt-2 grid gap-x-6 gap-y-1.5 md:grid-cols-2 xl:grid-cols-3">
            {tail.map((item) => (
              <li key={item.key} className="flex min-w-0 items-baseline gap-2">
                <RankMark rank={item.rank} className="shrink-0 whitespace-nowrap text-[13px] text-gold/60" />
                <Link
                  href={`/trends/${encodeURIComponent(item.key)}?geo=${encodeURIComponent(geo)}`}
                  prefetch={false}
                  className="min-w-0 truncate text-[13px] text-ink-soft transition hover:text-indigo"
                  title={item.title}
                >
                  {item.title}
                </Link>
                <span className="shrink-0">
                  <DeltaBadge item={item} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
