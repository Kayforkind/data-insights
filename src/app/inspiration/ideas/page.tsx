import Link from "next/link";
import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { InspirationHero } from "@/components/inspiration/InspirationHero";
import { CommunityIdeas, type AnchorOption } from "@/components/inspiration/CommunityIdeas";
import { readPeople } from "@/lib/inspiration/store";
import { normalizeDossier } from "@/lib/inspiration/synthesize";
import { getWing } from "@/lib/inspiration/wing";
import { readAllForecastTracking, matchTrackedForecast, STATUS_LABELS, STATUS_ORDER, type ForecastTrackRecord } from "@/lib/inspiration/forecastTracking";
import { readCommunityIdeas } from "@/lib/inspiration/communityIdeas";
import type { InspirationPerson, InspiredIdea, LearningForecast } from "@/lib/inspiration/types";
import type { StudioIdea } from "@/lib/inspiration/wing";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Ideas from Learnings — Navigators Insights",
  description:
    "Buildable ideas, tracked forecasts, and visitor builds derived from studying leaders across the Hall of Fame — inspired by their patterns, never endorsed by them.",
  alternates: { canonical: "/inspiration/ideas" },
};

type LeaderIdea = {
  leaderName: string;
  leaderSlug: string;
  idea: InspiredIdea | StudioIdea;
  isCurated: boolean;
};

type LeaderForecast = {
  leaderName: string;
  leaderSlug: string;
  forecast: LearningForecast;
};

const MARKET_STYLES: Record<string, string> = {
  "similar-exists": "border-gold/60 bg-gold/10 text-gold",
  "partially-served": "border-indigo/50 bg-indigo/10 text-indigo",
  "white-space": "border-emerald-500/50 bg-emerald-600/10 text-emerald-600 dark:text-emerald-400",
  unverified: "border-dashed border-rule text-muted",
};

const TRACK_STYLES: Record<string, string> = {
  open: "border-rule bg-surface-2 text-muted",
  "signal-hit": "border-indigo/50 bg-indigo/10 text-indigo",
  supported: "border-emerald-500/50 bg-emerald-600/10 text-emerald-600 dark:text-emerald-400",
  weakened: "border-gold/60 bg-gold/10 text-gold",
  contradicted: "border-red-500/50 bg-red-500/10 text-red-600 dark:text-red-400",
  retired: "border-dashed border-rule text-muted",
};

export default async function IdeasPage() {
  const people = await readPeople();
  const readyPeople = people.filter((p) => p.status === "ready");

  const allIdeas: LeaderIdea[] = [];
  const allForecasts: LeaderForecast[] = [];
  const anchors: AnchorOption[] = [];
  const leaderNames = new Map<string, string>();

  for (const person of readyPeople) {
    const dossier = normalizeDossier(person.dossier, person);
    const wing = getWing(person.id);
    leaderNames.set(person.id, person.name);

    const anchorIdeas: string[] = [];
    if (wing?.studio) {
      for (const idea of wing.studio.ideas) {
        allIdeas.push({ leaderName: person.name, leaderSlug: person.id, idea, isCurated: true });
        anchorIdeas.push(idea.name);
      }
    }
    for (const idea of dossier.ideas) {
      allIdeas.push({ leaderName: person.name, leaderSlug: person.id, idea, isCurated: false });
      anchorIdeas.push(idea.title);
    }
    for (const forecast of dossier.learningForecasts) {
      allForecasts.push({ leaderName: person.name, leaderSlug: person.id, forecast });
    }
    anchors.push({ leaderId: person.id, leaderName: person.name, ideas: anchorIdeas });
  }

  // Forecast ledger + community submissions.
  const [tracking, communityIdeas] = await Promise.all([
    readAllForecastTracking().catch(() => [] as ForecastTrackRecord[]),
    readCommunityIdeas().catch(() => []),
  ]);

  const liveForecasts = allForecasts
    .map((entry) => ({ entry, track: matchTrackedForecast(tracking, entry.forecast.title) }))
    .sort((a, b) => {
      const rankA = a.track ? STATUS_ORDER.indexOf(a.track.status) : STATUS_ORDER.length;
      const rankB = b.track ? STATUS_ORDER.indexOf(b.track.status) : STATUS_ORDER.length;
      return rankA - rankB;
    });

  const statusCounts = STATUS_ORDER.map((status) => ({
    status,
    count: tracking.filter((record) => record.status === status).length,
  })).filter((entry) => entry.count > 0);

  return (
    <main className="min-h-full bg-background">
      <SiteNav />

      <header className="relative overflow-hidden text-white">
        <InspirationHero intensity={0.75} />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/90 via-navy-deep/40 to-navy-deep/60" />
        <div className="relative mx-auto max-w-7xl px-5 pb-14 pt-14 sm:px-8">
          <div className="text-[11px] uppercase tracking-[0.3em] text-gold-soft">
            From the Hall of Fame research
          </div>
          <h1 className="mt-3 max-w-4xl font-serif-display text-4xl font-semibold leading-tight text-balance sm:text-6xl">
            Ideas from Learnings
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-white/75 sm:text-base">
            Buildable ideas, tracked forecasts, and visitor builds derived from studying leaders across the
            Hall of Fame. Each idea translates a documented pattern into an experiment — inspired by the
            leader, never endorsed by them.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3 text-[11px] uppercase tracking-[0.14em] text-white/55">
            <span className="rounded-sm border border-white/20 px-2.5 py-1">
              {allIdeas.length} ideas
            </span>
            <span className="rounded-sm border border-white/20 px-2.5 py-1">
              {allForecasts.length} forecasts
            </span>
            <span className="rounded-sm border border-white/20 px-2.5 py-1">
              {tracking.filter((r) => r.status !== "retired").length} tracked
            </span>
            <Link
              href="/inspiration/patterns"
              className="rounded-sm border border-white/20 px-2.5 py-1 text-white/70 transition hover:border-gold hover:text-gold"
            >
              Pattern map →
            </Link>
            <Link
              href="/inspiration"
              className="rounded-sm border border-gold/50 px-2.5 py-1 text-gold transition hover:bg-gold hover:text-navy-deep"
            >
              ← Back to Inspiration
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
        {/* ================================================================= */}
        {/* FORECAST BOARD — the tracked learning, sorted by ledger status     */}
        {/* ================================================================= */}
        <section id="forecast-board">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-indigo">From the learning, over time</div>
              <h2 className="mt-1 font-serif-display text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">The forecast board</h2>
            </div>
            <span className="text-[11px] text-muted">
              {tracking.filter((r) => r.status !== "retired").length} live forecasts tracked across {new Set(tracking.filter((r) => r.status !== "retired").map((r) => r.leaderId)).size} leaders
            </span>
          </div>
          <p className="mt-3 max-w-3xl text-[13px] leading-6 text-muted">
            Every forecast the engine generates is registered in a ledger and evaluated on each research pass: fresh evidence is checked against the forecast&apos;s watch signals. A signal hit is evidence of the signal — never proof the forecast came true. Only the admin desk can mark a forecast supported or contradicted against real-world outcomes.
          </p>

          {statusCounts.length > 0 ? (
            <div className="mt-5 flex flex-wrap gap-2">
              {statusCounts.map(({ status, count }) => (
                <span key={status} className={`rounded-full border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${TRACK_STYLES[status]}`}>
                  {STATUS_LABELS[status]} · {count}
                </span>
              ))}
            </div>
          ) : null}

          {liveForecasts.length > 0 ? (
            <div className="mt-7 grid gap-5 md:grid-cols-2">
              {liveForecasts.map(({ entry, track }, index) => {
                const forecast = entry.forecast;
                const latest = track?.evaluations[track.evaluations.length - 1];
                return (
                  <Link
                    key={`${entry.leaderSlug}-${index}`}
                    href={`/inspiration/${entry.leaderSlug}#future`}
                    className="paper-card paper-card-hover group p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <h3 className="font-serif-display text-lg font-semibold leading-7 text-ink group-hover:text-gold">{forecast.title}</h3>
                      <span className="tnum shrink-0 rounded-sm bg-indigo/10 px-2 py-1 text-[11px] font-semibold text-indigo">{forecast.confidence}%</span>
                    </div>
                    <p className="mt-2 text-[13px] leading-6 text-ink-soft">{forecast.forecast}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className={`rounded-full border px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] ${track ? TRACK_STYLES[track.status] : TRACK_STYLES.open}`}>
                        {track ? STATUS_LABELS[track.status] : "untracked — next pass registers it"}
                      </span>
                      <span className="rounded-full bg-indigo/10 px-2 py-0.5 text-[10px] text-indigo">{forecast.horizon}</span>
                      <span className="text-[10px] uppercase tracking-[0.1em] text-muted">{entry.leaderName}</span>
                    </div>
                    {track ? (
                      <div className="mt-3 border-t border-rule pt-3 text-[11.5px] leading-5 text-muted">
                        <span className="font-semibold text-ink-soft">Ledger: </span>
                        {latest?.note.slice(0, 160) ?? "registered; first evaluation on the next research pass"}
                        <span className="ml-1 text-[9.5px] uppercase tracking-[0.08em] text-muted/70">
                          · {track.evaluations.length} entries · last {new Date(track.lastEvaluatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                        </span>
                      </div>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="mt-7 rounded-md border border-dashed border-rule bg-surface p-7 text-[13px] leading-6 text-muted">
              No forecasts registered yet — the ledger fills on the next research pass.
            </div>
          )}
        </section>

        {/* ================================================================= */}
        {/* IDEAS                                                              */}
        {/* ================================================================= */}
        {allIdeas.length > 0 ? (
          <section className="mt-16">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">Ideas worth exploring</div>
                <h2 className="mt-1 font-serif-display text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">The idea board</h2>
              </div>
              <span className="text-[11px] text-muted">{allIdeas.length} concepts across {new Set(allIdeas.map((i) => i.leaderSlug)).size} leaders</span>
            </div>

            <div className="mt-7 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {allIdeas.map((item, index) => {
                const idea = item.idea;
                const isInspiredIdea = "description" in idea;
                return (
                  <Link
                    key={`${item.leaderSlug}-${index}`}
                    href={`/inspiration/${item.leaderSlug}#studio`}
                    className="paper-card paper-card-hover group flex flex-col p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] ${item.isCurated ? "border-gold/60 bg-gold/10 text-gold" : "border-dashed border-rule text-muted"}`}>
                        {item.isCurated ? "curated" : "engine"}
                      </span>
                      <span className="text-[9px] uppercase tracking-[0.1em] text-muted">{item.leaderName}</span>
                    </div>
                    <h3 className="mt-4 font-serif-display text-xl font-semibold leading-7 text-ink group-hover:text-gold">
                      {isInspiredIdea ? (idea as InspiredIdea).title : (idea as StudioIdea).name}
                    </h3>
                    <div className="mt-3 border-l-2 border-gold/50 pl-3">
                      <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-gold">The problem</div>
                      <p className="mt-1 text-[12px] leading-5 text-ink-soft">
                        {isInspiredIdea ? (idea as InspiredIdea).problem : (idea as StudioIdea).problem}
                      </p>
                    </div>
                    <p className="mt-4 flex-1 text-[12px] leading-5 text-muted">
                      {isInspiredIdea ? (idea as InspiredIdea).description : (idea as StudioIdea).build}
                    </p>
                    {isInspiredIdea && (idea as InspiredIdea).marketCheck ? (
                      <div className="mt-4 border-t border-rule pt-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Market check</div>
                          <span className={`rounded-full border px-2 py-0.5 text-[9px] uppercase tracking-[0.08em] ${MARKET_STYLES[(idea as InspiredIdea).marketCheck!.status] ?? "border-rule text-muted"}`}>
                            {(idea as InspiredIdea).marketCheck!.status.replace("-", " ")}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-5 text-muted">{(idea as InspiredIdea).marketCheck!.summary}</p>
                      </div>
                    ) : null}
                    <div className="mt-4 border-t border-rule pt-3 text-[10px] uppercase tracking-[0.1em] text-gold">
                      Open the wing →
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ) : (
          <section className="paper-card mt-16 p-8 text-center">
            <p className="font-serif-display text-xl text-ink">No ideas generated yet</p>
            <p className="mt-2 text-sm text-muted">
              Ideas appear here once the engine has researched leaders from the Hall of Fame. The
              story-driven idea board is already live.
            </p>
            <Link href="/ideas" className="gold-gradient mt-4 inline-flex rounded-sm px-5 py-2.5 text-sm font-semibold text-navy-deep">
              Open the idea engine →
            </Link>
          </section>
        )}

        {/* ================================================================= */}
        {/* THE OPEN STUDIO — visitor builds + pressure-test voting            */}
        {/* ================================================================= */}
        <section id="open-studio" className="mt-16 border-t border-rule pt-10">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">Your builds</div>
              <h2 className="mt-1 font-serif-display text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">The open studio</h2>
            </div>
            <span className="text-[11px] text-muted">
              {communityIdeas.filter((idea) => idea.status === "published").length} published builds · {communityIdeas.reduce((sum, idea) => sum + idea.pressureVotes, 0)} pressure-test votes
            </span>
          </div>
          <p className="mt-3 max-w-3xl text-[13px] leading-6 text-muted">
            The hall&apos;s workshop is open. Anchor your own build to one of the ideas above, describe the problem it removes, and cast pressure-test votes on the builds others submitted — the vote says which idea you would test first, not which one you like.
          </p>
          <CommunityIdeas anchors={anchors} initialIdeas={communityIdeas} />
        </section>
      </div>
    </main>
  );
}
