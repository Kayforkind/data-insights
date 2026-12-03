import Link from "next/link";
import { SmartImage } from "@/components/SmartImage";
import { formatPostedAt } from "@/lib/dates";
import { SOURCES, type ReportEvent } from "@/lib/types";
import { boardStories, type BoardStory, type StoryFact } from "@/lib/storyBoard";
import { distillStoryBrief } from "@/lib/storyBrief";
import type { TrendBoard } from "@/lib/trendPulseStore";
import type { TrendEntry } from "@/lib/trends";

/**
 * The day, story by story — the trends desk's opening section.
 *
 * The board used to be five charts about topics, which told a reader what was
 * accelerating and never what had happened. This is the same archive read,
 * arranged the other way round: real stories with their pictures, each one
 * carrying its own facts, and the measured numbers sitting inside the story
 * they describe rather than floating in an instrument above it.
 *
 * A card's knowledge block has exactly two states, and it says which it is in:
 *
 *   ASSESSED      we read the article and wrote its summary, key points and
 *                 why-it-matters — labelled with the model and its confidence
 *   NOT YET       we hold the headline, our own classification and the
 *                 publisher's teaser, and the card reports only those. It
 *                 never dresses the deterministic fallback up as a finding.
 *
 * Underneath, every card carries the measured reasons it is here: its fastest
 * topic's momentum, how many of the five channel families carry that topic,
 * which other sources are running the story, and its place on the live wire
 * board. Those numbers come from `computeTrends` and the stored snapshot, so
 * nothing on the page is estimated.
 */
export function StoryBoard({
  stories,
  topics,
  board,
  limit = 7,
}: {
  stories: readonly ReportEvent[];
  topics: readonly TrendEntry[];
  board: TrendBoard | null;
  limit?: number;
}) {
  const rows = boardStories(stories, topics, board, { limit, perTopic: 2 });

  if (rows.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-rule bg-surface p-6 text-sm text-muted">
        No story in the last 24 hours has a tracked topic with any volume, so the board has nothing
        to rank. It fills as the desk ingests.
      </p>
    );
  }

  const [lead, ...rest] = rows;

  return (
    <div className="space-y-5">
      <LeadStory row={lead} />
      {rest.length > 0 ? (
        <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {rest.map((row) => (
            <li key={row.story.id} className="min-w-0">
              <StoryCard row={row} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// The lead
// ---------------------------------------------------------------------------

/**
 * The story the desk is leading with.
 *
 * The picture sits in its own column but in the crop the publisher actually
 * composed — feeds ship landscape, and forcing one into a tall portrait
 * column throws away most of the frame. So the photo holds a 16:10 band, the
 * facts take the wider column beside it, and the measurements sit underneath
 * the picture where the eye lands after reading. On a phone the same three
 * pieces stack in reading order: picture, story, measurements.
 */
function LeadStory({ row }: { row: BoardStory }) {
  return (
    <article className="paper-card overflow-hidden">
      <div className="grid lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]">
        <StoryPhoto
          story={row.story}
          className="aspect-[16/10] w-full lg:aspect-auto lg:h-full lg:min-h-[260px]"
          accent={row.section.color}
        />

        <div className="flex min-w-0 flex-col gap-4 p-5 sm:p-6 lg:border-l lg:border-rule">
          <CardKicker row={row} />

          <h3 className="font-serif-display text-2xl font-semibold leading-snug text-ink sm:text-[28px]">
            <Link href={`/story/${row.story.id}`} prefetch={false} className="transition hover:text-indigo">
              {row.story.title}
            </Link>
          </h3>

          {row.assessment ? (
            <>
              <FactGroup
                label="What happened"
                fact={row.what}
                className="text-[14.5px] leading-6 text-ink"
              />
              {row.facts.length > 0 ? <FactList facts={row.facts.slice(0, 5)} tone="lead" /> : null}
              {row.why ? (
                <div className="mt-auto rounded-sm border-l-4 border-indigo bg-indigo/[0.06] p-4">
                  <div className={FACT_LABEL}>Why it matters</div>
                  <p className="mt-1.5 text-[13.5px] leading-6 text-ink">{row.why.text}</p>
                </div>
              ) : null}
            </>
          ) : (
            <Unevaluated row={row} tone="lead" />
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-rule bg-surface-2/40 p-5 sm:px-6">
        <ProvenanceRail row={row} />
        <StoryActions row={row} />
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// A card in the mosaic
// ---------------------------------------------------------------------------

/** Picture on top, then the facts — sized so a key point fits without an ellipsis. */
function StoryCard({ row }: { row: BoardStory }) {
  return (
    <article className="paper-card paper-card-hover flex h-full flex-col overflow-hidden">
      <Link href={`/story/${row.story.id}`} prefetch={false} tabIndex={-1} aria-hidden className="block">
        <StoryPhoto
          story={row.story}
          className="aspect-[16/10] w-full"
          accent={row.section.color}
        />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-4">
        <CardKicker row={row} compact />

        <h3 className="font-serif-display text-[16px] font-semibold leading-snug text-ink">
          <Link href={`/story/${row.story.id}`} prefetch={false} className="line-clamp-3 transition hover:text-indigo">
            {row.story.title}
          </Link>
        </h3>

        {row.assessment ? (
          <>
            <FactGroup
              label="What happened"
              fact={row.what}
              className="text-[12.5px] leading-5 text-ink-soft"
              clamp
            />
            {row.facts.length > 0 ? (
              <FactList facts={row.facts.slice(0, 3)} tone="card" />
            ) : null}
          </>
        ) : (
          <Unevaluated row={row} tone="card" />
        )}

        <CardFacts row={row} className="mt-auto" />
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// The knowledge block
// ---------------------------------------------------------------------------

const FACT_LABEL = "text-[10px] uppercase tracking-[0.18em] text-muted";

/**
 * The honest state: we have not assessed this article, so the card prints the
 * publisher's own words, says so, and adds only what is genuinely ours — the
 * section, the topics and the impact dimension we classified it into.
 */
function Unevaluated({ row, tone }: { row: BoardStory; tone: "lead" | "card" }) {
  const lead = tone === "lead";
  const brief = distillStoryBrief(row.story);
  return (
    <div className="min-w-0">
      <div className={FACT_LABEL}>From the publisher</div>
      <p
        className={
          lead
            ? "mt-1.5 border-l-2 border-gold/50 pl-3 font-serif-display text-[15.5px] leading-7 text-ink"
            : "mt-1.5 border-l-2 border-gold/40 pl-2.5 text-[12.5px] leading-5 text-ink-soft line-clamp-3"
        }
      >
        “{row.what.text}”
      </p>
      <p className="mt-2 rounded-sm border-l-2 border-indigo/60 bg-indigo/[0.05] px-2.5 py-1.5 text-[12px] leading-5 text-ink-soft">
        <span className="mr-1.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-indigo">
          Desk lens
        </span>
        <span className={lead ? "" : "line-clamp-2"}>{brief.whyItMatters}</span>
      </p>
      <p className="mt-1.5 text-[10px] uppercase tracking-[0.12em] text-muted">
        {basisNote(row.basis)} · full AI assessment queued
      </p>

      <div className={`${lead ? "mt-3.5" : "mt-3"} flex flex-wrap items-center gap-1.5`}>
        <span className="text-[9.5px] uppercase tracking-[0.16em] text-muted">Filed as</span>
        {row.topic ? (
          <Chip color={row.topic.color} label={row.topic.name} />
        ) : null}
        <Chip color={row.section.color} label={row.section.label} />
        {row.story.impacts.slice(0, lead ? 2 : 1).map((impact) => (
          <Chip key={impact} label={impact} />
        ))}
      </div>
    </div>
  );
}

function Chip({ label, color }: { label: string; color?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-sm border border-rule bg-surface-2 px-1.5 py-0.5 text-[10.5px] text-ink-soft">
      {color ? <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} /> : null}
      {label}
    </span>
  );
}

/** What we are actually looking at: the article, a teaser, or just a headline. */
function basisNote(basis: ReportEvent["contentBasis"]): string {
  if (basis === "api-metadata") return "From the API metadata the source published";
  if (basis === "rss-excerpt") return "The publisher’s own feed teaser";
  return "Headline only — the feed published no summary";
}

/** One fact line with its label, and the provenance note when it needs one. */
function FactGroup({
  label,
  fact,
  className,
  clamp = false,
}: {
  label: string;
  fact: StoryFact;
  className: string;
  clamp?: boolean;
}) {
  return (
    <div className="min-w-0">
      <div className={FACT_LABEL}>{label}</div>
      <p className={`mt-1.5 ${clamp ? "line-clamp-3" : ""} ${className}`}>{fact.text}</p>
      <FactOriginNote origin={fact.origin} />
    </div>
  );
}

const FACT_ORIGIN_LABEL: Record<StoryFact["origin"], string> = {
  assessment: "our assessment",
  classification: "our classification — assessment still running",
  feed: "the publisher's own teaser",
};

function FactOriginNote({ origin }: { origin: StoryFact["origin"] }) {
  if (origin === "assessment") return null;
  return (
    <span className="mt-1 block text-[10px] uppercase tracking-[0.12em] text-muted">
      {FACT_ORIGIN_LABEL[origin]}
    </span>
  );
}

/** Concrete facts: the assessment's key points, numbered so they read as a list. */
function FactList({ facts, tone }: { facts: StoryFact[]; tone: "lead" | "card" }) {
  const size = tone === "lead" ? "text-[13.5px] leading-6" : "text-[12.5px] leading-5";
  return (
    <div className="min-w-0">
      <div className={FACT_LABEL}>{tone === "lead" ? "The facts" : "Facts"}</div>
      <ul className={`mt-2 space-y-1.5 ${tone === "card" ? "text-ink-soft" : "text-ink"}`}>
        {facts.map((fact, index) => (
          <li key={index} className={`flex gap-2 ${size}`}>
            <span className="tnum mt-px shrink-0 text-[10.5px] font-semibold text-gold">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span>{fact.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The picture, the kicker, the measured rail
// ---------------------------------------------------------------------------

/**
 * The picture, with the desk's honesty about where it came from: a found
 * photograph keeps its credit, and a story with no usable image gets the
 * designed plate rather than a hole.
 */
function StoryPhoto({
  story,
  className,
  accent,
}: {
  story: ReportEvent;
  className: string;
  accent: string;
}) {
  return (
    <div className="relative bg-surface-2">
      <SmartImage
        src={story.imageUrl}
        alt={story.title}
        className={className}
        fallbackLabel={SOURCES[story.source]?.label ?? story.source}
        fallbackAccent={SOURCES[story.source]?.accent ?? accent}
      />
      {story.imageCredit ? (
        <span className="absolute inset-x-0 bottom-0 bg-navy-deep/70 px-2 py-1 text-[9.5px] uppercase tracking-[0.1em] text-white/80">
          {story.imageCredit}
        </span>
      ) : null}
    </div>
  );
}

/**
 * The desk's clock, named so it is read once per render pass — the same
 * explicit-read pattern the tape and the channel desks use rather than burying
 * a clock call inside a component body.
 */
function boardNow(): number {
  return Date.now();
}

function ageHours(ms: number, now: number): string {
  const hours = (now - ms) / 3_600_000;
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m ago`;
  if (hours < 24) return `${hours.toFixed(1)}h ago`;
  return `${(hours / 24).toFixed(1)}d ago`;
}

/** Section, source, age, and the two badges worth interrupting for. */
function CardKicker({ row, compact = false }: { row: BoardStory; compact?: boolean }) {
  const source = SOURCES[row.story.source];
  const revisions = row.story.revisions?.length ?? 0;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] uppercase tracking-[0.14em]">
      <span
        className="rounded-sm px-2 py-0.5 font-semibold text-white"
        style={{ background: row.section.color }}
      >
        {row.section.label}
      </span>
      <span className="text-ink-soft">{source?.label ?? row.story.source}</span>
      {/* The board is a 24-hour surface, so it reports age rather than a date
          every card would repeat. Same wording as the tape. */}
      <span
        className="text-muted"
        title={formatPostedAt(row.story.publishedAt)}
        suppressHydrationWarning
      >
        {ageHours(row.story.publishedAt, boardNow())}
      </span>
      {row.wire ? (
        <span
          className="rounded-sm bg-gold/15 px-1.5 py-0.5 font-semibold text-gold"
          title={`Holds rank #${row.wire.rank} on the live wire board${row.wire.whyNow ? ` — ${row.wire.whyNow}` : ""}`}
        >
          wire #{row.wire.rank}
          {row.wire.delta === null
            ? " · new"
            : row.wire.delta > 0
              ? ` ▲${row.wire.delta}`
              : row.wire.delta < 0
                ? ` ▼${Math.abs(row.wire.delta)}`
                : " · held"}
        </span>
      ) : null}
      {revisions > 0 ? (
        <span
          className="rounded-sm bg-amber-500/10 px-1.5 py-0.5 font-semibold text-amber-700 dark:text-amber-400"
          title="The publisher rewrote this headline after we archived it — the story page keeps the correction log"
        >
          updated
        </span>
      ) : null}
      {!compact && row.story.score ? (
        <span className="tnum text-muted">▲ {row.story.score.toLocaleString("en-US")}</span>
      ) : null}
    </div>
  );
}

/**
 * The measured half of a card, on one or two lines: why it is rising, how many
 * independent channels carry it, and which other sources are running it.
 */
function CardFacts({ row, className = "" }: { row: BoardStory; className?: string }) {
  const topic = row.topic;
  return (
    <div className={`space-y-1 border-t border-rule pt-2.5 text-[11px] leading-4 ${className}`}>
      {topic ? (
        <div className="flex items-baseline gap-1.5">
          <span className="shrink-0 text-[9.5px] uppercase tracking-[0.14em] text-muted">Rising</span>
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: topic.color }} />
            <span className="truncate font-medium text-ink">{topic.name}</span>
          </span>
          <span className="tnum shrink-0 text-muted">{topic.momentum.toFixed(1)}×</span>
        </div>
      ) : null}
      <div className="flex items-baseline gap-1.5">
        <span className="shrink-0 text-[9.5px] uppercase tracking-[0.14em] text-muted">Carried</span>
        <ChannelDots row={row} />
        <span className="min-w-0 truncate text-muted">
          {row.corroboration}/5 channels
          {row.alsoOn.length > 0 ? ` · also ${row.alsoOn.map((s) => s.label).join(", ")}` : ""}
        </span>
      </div>
    </div>
  );
}

/**
 * The same read at full size on the lead, where there is room to say what each
 * number means and who wrote the assessment.
 */
function ProvenanceRail({
  row,
  stacked = false,
}: {
  row: BoardStory;
  /** One cell per row — used where the rail sits in a narrow column. */
  stacked?: boolean;
}) {
  const topic = row.topic;
  return (
    <div className={`grid gap-3 ${stacked ? "" : "border-t border-rule pt-3 sm:grid-cols-3"}`}>
      {topic ? (
        <RailCell label="Why it's rising">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: topic.color }} />
            <span className="font-medium text-ink">{topic.name}</span>
          </span>
          <span className="tnum mt-0.5 block text-muted">
            {`${topic.momentum.toFixed(1)}× its usual day · ${topic.recent} ${topic.recent === 1 ? "story" : "stories"} / 24h against ${topic.baseline.toFixed(1)}`}
          </span>
        </RailCell>
      ) : null}

      <RailCell label="Carried by">
        <ChannelDots row={row} />
        <span className="mt-0.5 block text-muted">
          {row.corroboration} of 5 channels
          {row.alsoOn.length > 0 ? ` · also on ${row.alsoOn.map((s) => s.label).join(", ")}` : ""}
        </span>
      </RailCell>

      <RailCell label="Facts from">
        {row.assessment ? (
          <>
            <span className="font-medium text-ink">
              {row.assessment.model === "deterministic" ? "Desk rules" : "AI editorial synthesis"}
            </span>
            <span className="tnum mt-0.5 block text-muted">
              {row.assessment.confidence} confidence · impact {row.assessment.impactScore}/100
            </span>
          </>
        ) : (
          <span className="text-muted">
            no assessment yet — this card carries only what we filed and what the publisher said
          </span>
        )}
      </RailCell>
    </div>
  );
}

function RailCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 text-[11.5px] leading-5">
      <div className="text-[9.5px] uppercase tracking-[0.16em] text-muted">{label}</div>
      <div className="mt-1">{children}</div>
    </div>
  );
}

/** The five families as dots: filled where they carry this topic. */
function ChannelDots({ row }: { row: BoardStory }) {
  const families = ["news", "products", "code", "social", "research"] as const;
  const counts = new Map(row.channels.map((channel) => [channel.id, channel]));
  return (
    <span className="flex shrink-0 flex-wrap items-center gap-1">
      {families.map((id) => {
        const channel = counts.get(id);
        return (
          <span
            key={id}
            title={channel ? `${channel.label}: ${channel.count} stories` : `${id}: nothing yet`}
            className="h-2.5 w-2.5 rounded-sm"
            style={{
              background: channel ? channel.color : "var(--surface-3)",
              boxShadow: channel ? "none" : "inset 0 0 0 1px var(--rule)",
            }}
          />
        );
      })}
    </span>
  );
}

function StoryActions({ row }: { row: BoardStory }) {
  const sourceLabel = SOURCES[row.story.source]?.label ?? row.story.source;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Link
        href={`/story/${row.story.id}`}
        prefetch={false}
        className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-gold underline decoration-gold/40 underline-offset-4 transition hover:text-indigo"
      >
        The full story and its facts →
      </Link>
      <a
        href={row.story.url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[11.5px] text-muted transition hover:text-ink"
      >
        {sourceLabel} ↗
      </a>
      {row.wire ? (
        <Link
          href={row.wire.href}
          prefetch={false}
          className="text-[11.5px] text-muted transition hover:text-ink"
          title={row.wire.whyNow}
        >
          why it&apos;s on the wire →
        </Link>
      ) : null}
    </div>
  );
}
