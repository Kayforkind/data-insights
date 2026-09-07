import type { Metadata } from "next";
import Link from "next/link";
import { SiteNav } from "@/components/SiteNav";
import { PostedDate } from "@/components/PostedDate";
import { Dial } from "@/components/observatory/Dial";
import { InstrumentFrame } from "@/components/observatory/InstrumentFrame";
import { ObservatoryToggle } from "@/components/observatory/ObservatoryToggle";
import { TrendingNow } from "@/components/trends/TrendingNow";
import { GeoSwitcher } from "@/components/trends/GeoSwitcher";
import { geoById } from "@/lib/trendGeos";
import { readArchiveStories } from "@/lib/storyArchive";
import { ensureStories } from "@/lib/report-server";
import { computeTrends, type TrendEntry } from "@/lib/trends";
import { readThemes } from "@/lib/themeStore";
import { topicColor } from "@/components/report/TopicBadge";
import { categoryColor } from "@/lib/categories";
import type { NewsCategory, Topic } from "@/lib/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Trends — Navigators Insights",
  description: "Which topics are accelerating right now, and what the stories mean together.",
};

function MomentumBar({ momentum }: { momentum: number }) {
  const pct = Math.min(100, Math.round((momentum / 5) * 100));
  const hot = momentum >= 3;
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-3">
        <span
          className={`block h-full rounded-full ${hot ? "bg-gradient-to-r from-amber-500 to-red-500" : "bg-gradient-to-r from-indigo to-gold"}`}
          style={{ width: `${Math.max(6, pct)}%` }}
        />
      </span>
      <span className={`tnum text-xs font-semibold ${hot ? "text-red-600" : "text-ink-soft"}`}>
        {momentum.toFixed(1)}×
      </span>
    </span>
  );
}

function TrendRow({ entry, kind }: { entry: TrendEntry; kind: "topic" | "category" }) {
  const color = kind === "topic" ? topicColor(entry.topic as Topic) : categoryColor(entry.topic as NewsCategory);
  const searchHref = `/search?q=${encodeURIComponent(entry.topic)}`;
  return (
    <article className="paper-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={kind === "topic" ? `/topics/${entry.topic.toLowerCase().replace(/[^a-z0-9]+/g, "-")}` : searchHref}
          className="inline-flex items-center gap-2 font-serif-display text-lg font-semibold text-ink transition hover:text-indigo"
        >
          <span className="h-2 w-2 rounded-full" style={{ background: color }} />
          {entry.topic}
        </Link>
        <MomentumBar momentum={entry.momentum} />
      </div>
      <p className="mt-1.5 text-[12px] text-muted">
        <span className="tnum font-semibold text-ink-soft">{entry.recent}</span> stories in the last
        24h vs a baseline of{" "}
        <span className="tnum">{entry.baseline.toFixed(1)}</span>/day —{" "}
        {entry.momentum >= 3
          ? "running hot"
          : entry.momentum >= 1.5
            ? "accelerating"
            : "steady"}
      </p>
      <div className="mt-2.5 space-y-1">
        {entry.topStories.map((s) => (
          <Link
            key={s.id}
            href={`/story/${s.id}`}
            className="block truncate text-[13px] text-ink-soft transition hover:text-indigo"
            title={s.title}
          >
            ▸ {s.title}{" "}
            <span className="text-muted">
              · <PostedDate at={s.publishedAt} />
            </span>
          </Link>
        ))}
      </div>
    </article>
  );
}

type Props = { searchParams: Promise<{ geo?: string }> };

export default async function TrendsPage({ searchParams }: Props) {
  const { geo: geoParam } = await searchParams;
  const geoId = geoParam?.toLowerCase() ?? "global";
  const geo = geoById(geoId);
  const activeGeo = geo?.id ?? "global";
  await ensureStories();
  const [stories, themes] = await Promise.all([readArchiveStories(), readThemes()]);
  const { topics, categories } = computeTrends(stories);
  const hot = topics[0];

  // The constellation's data — computed here, honestly. Stars: the top
  // tracked topics with their real momentum. Edges: topic pairs that really
  // co-occur in the same archived stories (>=2 shared stories).
  const starTopics = topics.slice(0, 12).map((t) => ({
    topic: t.topic,
    momentum: t.momentum,
    color: topicColor(t.topic as Topic),
  }));
  const starIndex = new Map(starTopics.map((s, i) => [s.topic, i]));
  const coOccurrence = new Map<string, number>();
  for (const story of stories) {
    const present = (story.topics ?? []).filter((tp) => starIndex.has(tp));
    for (let a = 0; a < present.length; a++) {
      for (let b = a + 1; b < present.length; b++) {
        const key = `${present[a]}|${present[b]}`;
        coOccurrence.set(key, (coOccurrence.get(key) ?? 0) + 1);
      }
    }
  }
  const constellationEdges: [number, number][] = [...coOccurrence.entries()]
    .filter(([, n]) => n >= 2)
    .sort((x, y) => y[1] - x[1])
    .slice(0, 24)
    .map(([k]) => k.split("|").map((tp) => starIndex.get(tp)!) as [number, number]);

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        {/* The Wire — the client-facing trending board (4h cadence, FreeLLMAPI
            synthesis, country editions). Above the Observatory's internal
            instruments because a visitor asks "what's trending in the world"
            before "what's moving in our archive". */}
        <GeoSwitcher active={activeGeo} />
        <div className="mt-5">
          <TrendingNow geo={activeGeo} geoMeta={geo} />
        </div>

        <div className="mt-12 flex items-center gap-3 text-[11px] uppercase tracking-[0.24em] text-gold">
          <span className="h-px w-8 bg-gold" />
          The Observatory · signal detection
        </div>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="font-serif-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            What is accelerating
          </h1>
          <p className="text-xs text-muted">
            Momentum = last 24h ÷ the previous 6-day daily baseline. Computed fresh on every load.
          </p>
        </div>

        {hot ? (
          <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_auto]">
            <InstrumentFrame caption="Hottest signal right now" className="p-5">
              <div className="pt-3">
                <div className="text-[10px] uppercase tracking-[0.2em] text-gold">Hottest signal</div>
                <p className="mt-1.5 font-serif-display text-2xl text-ink">
                  {hot.topic} — {hot.recent} stories today, {hot.momentum.toFixed(1)}× its baseline
                </p>
              </div>
            </InstrumentFrame>

            {/* The instrument board: one dial per leading topic. The numeral is
                the real momentum; the needle is its real place on the 0–5×
                scale the whole page uses. A dial exists only where a real
                number backs it. */}
            {topics.length > 0 ? (
              <InstrumentFrame caption="The instrument board" className="p-3">
                <div className="grid grid-cols-2 divide-x divide-rule sm:grid-cols-4">
                  {topics.slice(0, 4).map((t) => (
                    <Dial
                      key={t.topic}
                      value={t.momentum}
                      max={5}
                      decimals={1}
                      suffix="×"
                      label={t.topic}
                      sub={`${t.recent} stories / 24h`}
                    />
                  ))}
                </div>
              </InstrumentFrame>
            ) : null}
          </div>
        ) : null}

        {/* Cross-story themes — the synthesis layer */}
        <section className="mt-10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif-display text-2xl font-semibold text-ink">
              Cross-story themes
            </h2>
            <p className="text-xs text-muted">
              When several live stories point at the same shift, one headline can&apos;t say it — a
              thesis can.
            </p>
          </div>
          {themes.length > 0 ? (
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              {themes.slice(0, 6).map((theme) => (
                <article key={theme.key} className="paper-card p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="inline-flex items-center gap-2 font-serif-display text-lg font-semibold text-ink">
                      <span className="h-2 w-2 rounded-full" style={{ background: topicColor(theme.topic as Topic) }} />
                      {theme.topic}
                    </h3>
                    <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-muted">
                      {theme.storyIds.length} stories · {theme.model === "deterministic" ? "assembled" : "synthesized"}
                    </span>
                  </div>
                  <p className="mt-2.5 text-[14px] leading-6 text-ink">{theme.thesis}</p>
                  {theme.implications.length > 0 ? (
                    <ul className="mt-3 space-y-1.5">
                      {theme.implications.map((imp, i) => (
                        <li key={i} className="flex gap-2 text-[13px] leading-5 text-ink-soft">
                          <span className="text-gold">◆</span>
                          <span>{imp}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {theme.watchScenario ? (
                    <p className="mt-3 rounded-sm border border-dashed border-gold/50 bg-gold/[0.06] p-3 text-[12.5px] leading-5 text-ink">
                      <span className="font-semibold uppercase tracking-[0.12em] text-gold">Watch: </span>
                      {theme.watchScenario}
                    </p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t border-rule pt-3">
                    {theme.storyIds.map((id) => (
                      <Link
                        key={id}
                        href={`/story/${id}`}
                        className="text-[12px] text-indigo underline decoration-gold/40 underline-offset-4 transition hover:text-gold"
                      >
                        source story →
                      </Link>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-md border border-dashed border-rule bg-surface p-6 text-sm text-muted">
              No themes synthesized yet — the engine writes one whenever 2+ recent stories share a
              primary section. It runs automatically after each ingest tick.
            </p>
          )}
        </section>

        {/* Topic + category momentum — instruments by default, the same data
            as the sky on toggle. */}
        <section className="mt-10">
          <h2 className="font-serif-display text-2xl font-semibold text-ink">Momentum, observed</h2>
          <div className="mt-4">
            <ObservatoryToggle
              stars={starTopics}
              edges={constellationEdges}
              list={
                <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                  <div>
                    <h3 className="font-serif-display text-2xl font-semibold text-ink">Topic momentum</h3>
                    {topics.length > 0 ? (
                      <div className="mt-4 space-y-3">
                        {topics.map((t) => (
                          <TrendRow key={t.topic} entry={t} kind="topic" />
                        ))}
                      </div>
                    ) : (
                      <p className="mt-4 rounded-md border border-dashed border-rule bg-surface p-6 text-sm text-muted">
                        Not enough history yet — trends need at least a few stories in the last 24 hours.
                        Press Refresh or wait for the next scheduler tick.
                      </p>
                    )}
                  </div>
                  <div>
                    <h3 className="font-serif-display text-2xl font-semibold text-ink">Section momentum</h3>
                    {categories.length > 0 ? (
                      <div className="mt-4 space-y-3">
                        {categories.map((c) => (
                          <TrendRow key={c.topic} entry={c} kind="category" />
                        ))}
                      </div>
                    ) : (
                      <p className="mt-4 rounded-md border border-dashed border-rule bg-surface p-6 text-sm text-muted">
                        No section data yet.
                      </p>
                    )}
                  </div>
                </div>
              }
            />
          </div>
        </section>
      </div>
    </main>
  );
}
