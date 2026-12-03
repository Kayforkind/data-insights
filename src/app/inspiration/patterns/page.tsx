import Link from "next/link";
import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { InspirationHero } from "@/components/inspiration/InspirationHero";
import { readPeople } from "@/lib/inspiration/store";
import {
  buildLeaderProfile,
  pairOverlaps,
  sharedSignals,
  themeMap,
  type LeaderPatternProfile,
} from "@/lib/inspiration/patterns";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Pattern Map — Navigators Insights",
  description:
    "The cross-leader pattern map: which watch signals, themes, and repeating moves overlap across the leaders studied in the Hall of Fame — computed from the stored record, never invented.",
  alternates: { canonical: "/inspiration/patterns" },
};

export default async function PatternMapPage() {
  const people = await readPeople();
  const profiles: LeaderPatternProfile[] = people
    .filter((p) => p.status === "ready" && p.dossier)
    .map((p) => buildLeaderProfile(p));

  const commons = sharedSignals(profiles);
  const themes = themeMap(profiles);
  const pairs = pairOverlaps(profiles);
  const withMoves = profiles.filter((p) => p.repeatingMove);

  return (
    <main className="min-h-full bg-background">
      <SiteNav />

      <header className="relative overflow-hidden text-white">
        <InspirationHero intensity={0.7} />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/90 via-navy-deep/40 to-navy-deep/60" />
        <div className="relative mx-auto max-w-7xl px-5 pb-14 pt-14 sm:px-8">
          <div className="text-[11px] uppercase tracking-[0.3em] text-gold-soft">
            Cross-leader analysis
          </div>
          <h1 className="mt-3 max-w-4xl font-serif-display text-4xl font-semibold leading-tight text-balance sm:text-6xl">
            The pattern map
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-white/75 sm:text-base">
            What the leaders&apos; records share — and where they disagree. Every overlap on this page is
            computed from the stored dossier and wing text: watch signals, extracted patterns, beliefs,
            and lessons. Nothing here is invented to make the map look richer.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3 text-[11px] uppercase tracking-[0.14em] text-white/55">
            <span className="rounded-sm border border-white/20 px-2.5 py-1">
              {profiles.length} leaders mapped
            </span>
            <span className="rounded-sm border border-white/20 px-2.5 py-1">
              {commons.length} shared watch signals
            </span>
            <span className="rounded-sm border border-white/20 px-2.5 py-1">
              {themes.length} recurring themes
            </span>
            <Link
              href="/inspiration/ideas"
              className="rounded-sm border border-white/20 px-2.5 py-1 text-white/70 transition hover:border-gold hover:text-gold"
            >
              Ideas & forecasts →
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
        {profiles.length === 0 ? (
          <section className="paper-card p-8 text-center">
            <p className="font-serif-display text-xl text-ink">No leaders to map yet</p>
            <p className="mt-2 text-sm text-muted">
              The map fills as leaders complete research and receive dossiers. There is nothing to
              charter until there is someone to chart.
            </p>
            <Link href="/inspiration" className="gold-gradient mt-4 inline-flex rounded-sm px-5 py-2.5 text-sm font-semibold text-navy-deep">
              Back to the Hall →
            </Link>
          </section>
        ) : (
          <>
            {/* ============================================================= */}
            {/* SIGNAL COMMONS — watch signals tracked by multiple leaders     */}
            {/* ============================================================= */}
            <section>
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">Where they watch the same thing</div>
                  <h2 className="mt-1 font-serif-display text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">Signal commons</h2>
                </div>
                <span className="text-[11px] text-muted">{commons.length} shared signals</span>
              </div>
              {commons.length > 0 ? (
                <div className="mt-7 grid gap-4 md:grid-cols-2">
                  {commons.map(({ signal, leaders }) => (
                    <article key={signal} className="paper-card p-5">
                      <h3 className="font-serif-display text-lg font-semibold leading-7 text-ink">{signal}</h3>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {leaders.map((leader) => (
                          <Link
                            key={leader.id}
                            href={`/inspiration/${leader.id}#future`}
                            className="rounded-full border border-indigo/40 bg-indigo/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-indigo transition hover:bg-indigo/20"
                          >
                            {leader.name} ↗
                          </Link>
                        ))}
                      </div>
                      <p className="mt-3 text-[11px] leading-5 text-muted">
                        Both forecast ledgers watch this signal — read what each leader&apos;s forecast says it means before treating the overlap as agreement.
                      </p>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="mt-7 rounded-md border border-dashed border-rule bg-surface p-7">
                  <p className="text-[13px] leading-6 text-muted">
                    No shared watch signals yet — the leaders&apos; forecast ledgers currently point at different
                    parts of the map. That is a real finding, not an empty state.
                  </p>
                </div>
              )}
            </section>

            {/* ============================================================= */}
            {/* THEME MAP — recurring themes across all records                */}
            {/* ============================================================= */}
            <section className="mt-16">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">Recurring themes in the records</div>
                  <h2 className="mt-1 font-serif-display text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">The theme map</h2>
                </div>
                <span className="text-[11px] text-muted">{themes.length} themes found · computed by text match</span>
              </div>
              <p className="mt-3 max-w-3xl text-[13px] leading-6 text-muted">
                Each theme is detected by matching the leaders&apos; stored pattern text (wing patterns, beliefs, lessons, forecast reasoning). One representative sentence per leader, quoted from the record.
              </p>
              <div className="mt-7 space-y-5">
                {themes.map(({ theme, leaders }) => (
                  <article key={theme.id} className="paper-card p-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-rule pb-3">
                      <h3 className="font-serif-display text-2xl font-semibold text-ink">{theme.label}</h3>
                      <span className="tnum text-[10px] uppercase tracking-[0.1em] text-muted">
                        {leaders.length} of {profiles.length} leaders&apos; records
                      </span>
                    </div>
                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                      {leaders.map(({ profile, snippet }) => (
                        <div key={profile.id} className="rounded-md border border-rule bg-surface p-4">
                          <div className="flex items-center justify-between gap-2">
                            <Link href={`/inspiration/${profile.id}`} className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gold hover:underline">
                              {profile.name}
                            </Link>
                            <span className="text-[9px] uppercase tracking-[0.08em] text-muted/70">
                              {profile.hasWing ? "wing + dossier" : "dossier only"}
                            </span>
                          </div>
                          <blockquote className="mt-2.5 border-l-2 border-gold/60 pl-3 text-[12.5px] leading-5 text-ink-soft">
                            “{snippet}”
                          </blockquote>
                        </div>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </section>

            {/* ============================================================= */}
            {/* OVERLAP GRID — per pair                                        */}
            {/* ============================================================= */}
            <section className="mt-16">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">Leader pairs</div>
                  <h2 className="mt-1 font-serif-display text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">The overlap grid</h2>
                </div>
                <span className="text-[11px] text-muted">{pairs.length} pairs</span>
              </div>
              <div className="mt-7 grid gap-4 md:grid-cols-2">
                {pairs.map(({ a, b, sharedSignals: signals, sharedThemes: themeLabels }) => (
                  <article key={`${a.id}-${b.id}`} className="paper-card p-6">
                    <div className="flex flex-wrap items-baseline gap-2 text-[13px] font-semibold text-ink">
                      <Link href={`/inspiration/${a.id}`} className="hover:text-gold">{a.name}</Link>
                      <span className="text-muted">×</span>
                      <Link href={`/inspiration/${b.id}`} className="hover:text-gold">{b.name}</Link>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <div className="rounded-sm border border-indigo/30 bg-indigo/[0.06] p-3">
                        <div className="tnum font-serif-display text-2xl text-indigo">{signals.length}</div>
                        <div className="mt-1 text-[9px] uppercase tracking-[0.1em] text-muted">shared watch signals</div>
                      </div>
                      <div className="rounded-sm border border-gold/40 bg-gold/[0.07] p-3">
                        <div className="tnum font-serif-display text-2xl text-gold">{themeLabels.length}</div>
                        <div className="mt-1 text-[9px] uppercase tracking-[0.1em] text-muted">shared themes</div>
                      </div>
                    </div>
                    {signals.length > 0 ? (
                      <div className="mt-4">
                        <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Shared signals</div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {signals.map((signal) => (
                            <span key={signal} className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] text-ink-soft">{signal}</span>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    {themeLabels.length > 0 ? (
                      <div className="mt-3">
                        <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Shared themes</div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {themeLabels.map((label) => (
                            <span key={label} className="rounded-full bg-gold/10 px-2 py-0.5 text-[10px] text-gold">{label}</span>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    {signals.length === 0 && themeLabels.length === 0 ? (
                      <p className="mt-4 text-[12px] leading-5 text-muted">
                        No computed overlap between these two records yet — different watch signals, different themes. The map reports absence honestly.
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            </section>

            {/* ============================================================= */}
            {/* REPEATING MOVES — side by side                                 */}
            {/* ============================================================= */}
            {withMoves.length > 0 ? (
              <section className="mt-16">
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">One column, side by side</div>
                    <h2 className="mt-1 font-serif-display text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">Repeating moves</h2>
                  </div>
                  <span className="text-[11px] text-muted">the career-level pattern each record documents</span>
                </div>
                <div className="mt-7 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {withMoves.map((profile) => (
                    <article key={profile.id} className="paper-card p-5">
                      <div className="flex items-center justify-between gap-2">
                        <Link href={`/inspiration/${profile.id}`} className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gold hover:underline">
                          {profile.name}
                        </Link>
                        <span className="rounded-full border border-rule bg-surface-2 px-2 py-0.5 text-[8.5px] uppercase tracking-[0.08em] text-muted">
                          {profile.repeatingMoveSource === "wing" ? "wing citation" : "derived from dossier"}
                        </span>
                      </div>
                      <p className="mt-3 font-serif-display text-[16px] leading-6 text-ink">{profile.repeatingMove}</p>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>
    </main>
  );
}
