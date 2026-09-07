import Link from "next/link";
import { TrendCountdown } from "./Countdown";
import { categoryColor } from "@/lib/categories";
import { readTrendBoard, readTrendHistory, trendPerspectiveId, type TrendBoard, type TrendItem } from "@/lib/trendPulseStore";
import type { TrendGeo } from "@/lib/trendGeos";
import { readPerspectivesFor } from "@/lib/perspectives";
import { trendPerspectiveState } from "@/lib/trendPerspectives";

/**
 * "Trending now" — the client-facing board at the top of /trends
 * (Obsidian: Trends/00 plan §6).
 *
 * Server component reading the persisted board; every label is honest:
 * provenance line (board #, age, model or "deterministic"), per-source
 * mention counts from the real collectors, deltas computed from real history,
 * and the "compiling" state when the first board has not been written yet.
 */

const MOMENTUM_STYLE: Record<TrendItem["momentum"], string> = {
  breaking: "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400",
  surging: "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  rising: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
};

function MentionChips({ item }: { item: TrendItem }) {
  const chips: { label: string; n: string }[] = [];
  const m = item.mentions;
  if (m.google) chips.push({ label: "Google", n: m.google.toLocaleString() });
  if (m.wikipedia) chips.push({ label: "Wikipedia", n: m.wikipedia.toLocaleString() });
  if (m.gnews) chips.push({ label: "News", n: m.gnews.toLocaleString() });
  if (m.hackernews) chips.push({ label: "HN", n: m.hackernews.toLocaleString() });
  if (m.reddit) chips.push({ label: "Reddit", n: m.reddit.toLocaleString() });
  if (m.youtube) chips.push({ label: "YouTube", n: m.youtube.toLocaleString() });
  if (m.archive) chips.push({ label: "Our desk", n: m.archive.toLocaleString() });
  if (m.newsnow) chips.push({ label: "PH/GitHub/Steam", n: m.newsnow.toLocaleString() });
  if (chips.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {chips.map((c) => (
        <span
          key={c.label}
          className="tnum rounded-sm bg-surface-2 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.08em] text-muted"
          title={`${c.label} mentions`}
        >
          {c.label} · {c.n}
        </span>
      ))}
    </div>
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

function TrendCard({ item, recordState, geo }: { item: TrendItem; recordState: "none" | "captured-only" | "clustered" | undefined; geo: string }) {
  const color = categoryColor(item.category as Parameters<typeof categoryColor>[0]);
  const searchHref = `/search?q=${encodeURIComponent(item.title)}`;
  return (
    <article className="paper-card flex gap-4 p-5">
      <div className="tnum font-serif-display text-3xl font-semibold leading-none text-gold/80">
        {item.rank}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={searchHref} className="font-serif-display text-lg font-semibold text-ink transition hover:text-indigo">
            {item.title}
          </Link>
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-white"
            style={{ background: color }}
          >
            {item.category}
          </span>
          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${MOMENTUM_STYLE[item.momentum]}`}>
            {item.momentum}
          </span>
          <DeltaBadge item={item} />
        </div>
        <p className="mt-1.5 text-[13.5px] leading-6 text-ink">{item.summary}</p>
        {item.whyNow ? (
          <p className="mt-1.5 text-[12.5px] leading-5 text-muted">
            <span className="font-semibold uppercase tracking-[0.1em] text-gold">Why now: </span>
            {item.whyNow}
          </p>
        ) : null}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <MentionChips item={item} />
          <div className="flex flex-wrap items-center gap-x-3">
            {item.storyIds.map((id) => (
              <Link
                key={id}
                href={`/story/${id}`}
                className="text-[12px] text-indigo underline decoration-gold/40 underline-offset-4 transition hover:text-gold"
              >
                our coverage →
              </Link>
            ))}
            <DeepReadLink item={item} state={recordState} geo={geo} />
          </div>
        </div>
      </div>
    </article>
  );
}

/** Deep-read room link + honest state label (plan §10). Renders nothing pre-connection. */
function DeepReadLink({ item, state, geo }: { item: TrendItem; state: "none" | "captured-only" | "clustered" | undefined; geo: string }) {
  const href = `/trends/${encodeURIComponent(item.key)}?geo=${encodeURIComponent(geo)}`;
  if (state === undefined) return null;
  const label =
    state === "clustered"
      ? "world reading →"
      : state === "captured-only"
        ? "capturing reactions →"
        : "deep read →";
  return (
    <Link
      href={href}
      className="text-[12px] text-gold underline decoration-gold/40 underline-offset-4 transition hover:text-indigo"
    >
      {label}
    </Link>
  );
}

function ageHours(ms: number): string {
  const h = (Date.now() - ms) / 3_600_000;
  if (h < 1) return `${Math.max(1, Math.round(h * 60))}m ago`;
  if (h < 24) return `${h.toFixed(1)}h ago`;
  return `${(h / 24).toFixed(1)}d ago`;
}

/** The full board section for one edition. Renders the honest empty state pre-first-run. */
export async function TrendingNow({
  geo = "global",
  geoMeta,
}: {
  geo?: string;
  geoMeta?: TrendGeo;
}) {
  const board = await readTrendBoard(geo);
  const history = await readTrendHistory(geo, 6);

  // Deep-read states for the whole board in one store read (plan §10).
  const recordIds = board ? board.items.map((i) => trendPerspectiveId(i.key, geo)) : [];
  const records = recordIds.length > 0 ? await readPerspectivesFor(recordIds) : [];
  const stateByKey = new Map(
    board ? board.items.map((i, idx) => [i.key, trendPerspectiveState(records[idx])]) : [],
  );

  if (!board) {
    return (
      <section className="rounded-md border border-dashed border-rule bg-surface p-8 text-center">
        <h2 className="font-serif-display text-2xl font-semibold text-ink">Trending now</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-muted">
          The first board compiles on the next scheduler tick (every 5 minutes checks, 4-hour
          cadence). The operator can also run it immediately.
        </p>
        <form action="/api/trends/run" method="post" className="mt-4">
          <button
            type="submit"
            className="rounded-sm border border-gold/60 bg-gold/10 px-4 py-2 text-[13px] font-semibold text-gold transition hover:bg-gold/20"
          >
            Compile the first board now
          </button>
        </form>
      </section>
    );
  }

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.24em] text-gold">
            <span className="h-px w-8 bg-gold" />
            The Wire · {geoMeta ? `${geoMeta.flag} ${geoMeta.label} edition` : "what the world is watching"}
          </div>
          <h2 className="mt-2 font-serif-display text-3xl font-semibold tracking-tight text-ink">
            Trending now
            {geoMeta && geoMeta.id !== "global" ? (
              <span className="ml-3 align-middle text-base font-normal text-muted">in {geoMeta.label}</span>
            ) : null}
          </h2>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <TrendCountdown nextRunAt={board.nextRunAt} />
          <p className="text-[11px] text-muted">
            board #{board.boardNumber} · generated {ageHours(board.generatedAt)} ·{" "}
            {board.model ? `synthesized via ${board.model}` : "deterministic fallback"}
            {board.degraded ? " · degraded (external sources unreachable)" : ""}
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4">
        {board.items.map((item) => (
          <TrendCard key={item.key} item={item} recordState={stateByKey.get(item.key)} geo={geo} />
        ))}
      </div>

      {history.length > 0 ? (
        <div className="mt-8">
          <h3 className="font-serif-display text-xl font-semibold text-ink">Trend history</h3>
          <p className="mt-1 text-xs text-muted">
            Every past board is archived. Rank movement is computed from the real snapshots.
          </p>
          <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {history.map((h) => (
              <HistoryCard key={h.generatedAt} board={h} />
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function HistoryCard({ board }: { board: TrendBoard }) {
  const d = new Date(board.generatedAt);
  const top = board.items.slice(0, 3);
  return (
    <article className="paper-card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="tnum text-[11px] uppercase tracking-[0.12em] text-muted">
          board #{board.boardNumber} · {d.toLocaleDateString()} {d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </span>
        {board.model ? null : (
          <span className="rounded-sm bg-surface-2 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.08em] text-muted">
            fallback
          </span>
        )}
      </div>
      <ol className="mt-2 space-y-1">
        {top.map((i) => (
          <li key={i.key} className="flex gap-2 text-[13px] text-ink-soft">
            <span className="tnum text-muted">{i.rank}.</span>
            <span className="truncate" title={i.title}>{i.title}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-[11px] text-muted">
        {board.items.length} items · {board.sources.length} sources
      </p>
    </article>
  );
}
