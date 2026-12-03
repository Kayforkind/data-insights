import { TrendCountdown } from "./Countdown";
import { WireFront, type LeadFounderAction, type WireReadState } from "./WireFront";
import { readTrendBoard, readTrendHistory, trendPerspectiveId, type TrendBoard } from "@/lib/trendPulseStore";
import type { TrendGeo } from "@/lib/trendGeos";
import { readPerspectivesFor } from "@/lib/perspectives";
import { trendPerspectiveState } from "@/lib/trendPerspectives";
import { readArchiveStories } from "@/lib/storyArchive";
import { distillStoryBrief } from "@/lib/storyBrief";
import { isOffTopicTrend } from "@/lib/trendHygiene";
import { isDisallowedTrend } from "@/lib/trendPulseCollect";

/**
 * "Trending now" — the wire, front page (Obsidian: Trends/00 plan §6).
 *
 * Server component reading the persisted board. It owns the section's
 * provenance — board number, age, model or "deterministic", the countdown to
 * the next compile — and hands the items to `WireFront`, which sets them with
 * a lead, a rail and a tail instead of one column of identical cards.
 *
 * Every label is honest: mention counts come from the real collectors, deltas
 * from real history, and a missing board renders the compile-it-now state
 * rather than an empty shell.
 */

const MOMENTUM_DOT: Record<string, string> = {
  breaking: "bg-red-500",
  surging: "bg-gold",
  rising: "bg-emerald-500",
};

function ageHours(ms: number): string {
  const h = (Date.now() - ms) / 3_600_000;
  if (h < 1) return `${Math.max(1, Math.round(h * 60))}m ago`;
  if (h < 24) return `${h.toFixed(1)}h ago`;
  return `${(h / 24).toFixed(1)}d ago`;
}

/** The full board for one edition. Renders the honest empty state pre-first-run. */
export async function TrendingNow({
  geo = "global",
  geoMeta,
}: {
  geo?: string;
  geoMeta?: TrendGeo;
}) {
  const [board, history, stories] = await Promise.all([
    readTrendBoard(geo),
    readTrendHistory(geo, 6),
    readArchiveStories(),
  ]);
  const storyTitleById = new Map(stories.map((s) => [s.id, s.title]));
  const storyById = new Map(stories.map((s) => [s.id, s]));

  const leadItem = board?.items[0];
  let leadAction: LeadFounderAction | null = null;
  if (leadItem) {
    const matchedStory = leadItem.storyIds.map((id) => storyById.get(id)).find(Boolean);
    if (matchedStory) {
      const brief = distillStoryBrief(matchedStory);
      leadAction = {
        risk: brief.riskSummary,
        upside: brief.opportunitySummary,
        move: brief.builderMove,
      };
    }
  }

  // Deep-read states for the whole board in one store read (plan §10).
  const recordIds = board ? board.items.map((i) => trendPerspectiveId(i.key, geo)) : [];
  const records = recordIds.length > 0 ? await readPerspectivesFor(recordIds) : [];
  const stateByKey = new Map<string, WireReadState>(
    board
      ? board.items.map((i, idx) => [i.key, trendPerspectiveState(records[idx]) as WireReadState])
      : [],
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
            The Wire ·{" "}
            {geoMeta ? `${geoMeta.flag} ${geoMeta.label} edition` : "what the world is watching"}
          </div>
          <h2 className="mt-2 font-serif-display text-3xl font-semibold tracking-tight text-ink">
            Trending now
            {geoMeta && geoMeta.id !== "global" ? (
              <span className="ml-3 align-middle text-base font-normal text-muted">
                in {geoMeta.label}
              </span>
            ) : null}
          </h2>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <TrendCountdown nextRunAt={board.nextRunAt} />
          <p className="text-[11px] text-muted">
            board #{board.boardNumber} · generated {ageHours(board.generatedAt)} ·{" "}
            {board.model && board.model !== "deterministic"
              ? "AI editorial synthesis"
              : "desk ranker"}
            {board.degraded ? " · degraded (external sources unreachable)" : ""}
          </p>
        </div>
      </div>

      <div className="mt-6">
        <WireFront
          items={board.items}
          stateOf={(key) => stateByKey.get(key)}
          geo={geo}
          storyTitleById={storyTitleById}
          leadAction={leadAction}
        />
      </div>

      {history.length > 0 ? (
        <div className="mt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-2">
            <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold">
              Every board, archived
            </h3>
            <p className="text-[11px] text-muted">
              Rank movement everywhere on this page is computed from these snapshots.
            </p>
          </div>
          <ol className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {history.map((h) => (
              <HistoryCard key={h.generatedAt} board={h} />
            ))}
          </ol>
        </div>
      ) : null}
    </section>
  );
}

/**
 * One archived board as a small tape: its top three ranks with a proportional
 * bar, so a stack of them can be skimmed as a shape rather than read as text.
 */
function HistoryCard({ board }: { board: TrendBoard }) {
  const d = new Date(board.generatedAt);
  const safeItems = board.items.filter((i) => !isDisallowedTrend(i.title));
  const cleanItems = safeItems.filter((i) => !isOffTopicTrend(i.title));
  const top = (cleanItems.length > 0 ? cleanItems : safeItems).slice(0, 3);
  return (
    <li className="paper-card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="tnum text-[11px] uppercase tracking-[0.12em] text-muted" suppressHydrationWarning>
          board #{board.boardNumber} · {d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}{" "}
          {d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
        </span>
        {board.model ? null : (
          <span className="whitespace-nowrap rounded-sm bg-surface-2 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.08em] text-muted">
            fallback
          </span>
        )}
      </div>
      <ol className="mt-2.5 space-y-1.5">
        {top.map((i) => (
          <li key={i.key} className="grid grid-cols-[0.9rem_minmax(0,1fr)] items-baseline gap-2">
            <span className="tnum text-[12px] text-gold/70">{i.rank}</span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] text-ink-soft" title={i.title}>
                {i.title}
              </span>
              <span className="mt-1 flex h-1 w-full overflow-hidden rounded-full bg-surface-3">
                <span
                  className={`block h-full rounded-full ${MOMENTUM_DOT[i.momentum] ?? "bg-gold"}`}
                  style={{ width: `${Math.max(8, 100 - (i.rank / Math.max(1, board.items.length)) * 100)}%` }}
                />
              </span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-2.5 text-[11px] text-muted">
        {board.items.length} items · {board.sources.length} sources
      </p>
    </li>
  );
}
