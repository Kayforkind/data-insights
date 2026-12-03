import Link from "next/link";
import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { InspirationHero } from "@/components/inspiration/InspirationHero";
import { readPeople, readTodayPerson, readLatestReady, readSettings } from "@/lib/inspiration/store";
import { ensureTodayFeature } from "@/lib/inspiration/pipeline";
import type { InspirationPerson } from "@/lib/inspiration/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Inspiration of the Day — Navigators Insights",
  description:
    "One person, every day — researched across the open web and distilled into an inspiring dossier of achievements, quotes, predictions, and lessons.",
  alternates: { canonical: "/inspiration" },
};

export default async function InspirationPage() {
  // Ensure today's feature exists (idempotent; researches in auto mode).
  let today: InspirationPerson | null = null;
  try {
    today = await ensureTodayFeature();
  } catch {
    // scheduling is best-effort — the page still renders
  }
  if (!today) today = await readTodayPerson();
  const latest = today ?? (await readLatestReady());
  const [people, settings] = await Promise.all([readPeople(), readSettings()]);

  const past = people
    .filter((p) => p.status === "ready" && p.id !== latest?.id)
    .sort((a, b) => (b.researchedAt ?? 0) - (a.researchedAt ?? 0));

  // Navigators Inspiration of the Week: the strongest dossier featured in
  // the last 7 days, ranked by momentum — a real promotion computed from
  // stored data, never a separate manual pick.
  const weekAgo = Date.now() - 7 * 86_400_000;
  const weekCandidates = people.filter(
    (p) => p.status === "ready" && p.dossier && (p.featuredOn ? new Date(`${p.featuredOn}T12:00:00Z`).getTime() : p.addedAt) >= weekAgo,
  );
  const weekBest = [...weekCandidates].sort(
    (a, b) => (b.dossier?.momentumScore ?? 0) - (a.dossier?.momentumScore ?? 0),
  )[0];

  return (
    <main className="min-h-full bg-background">
      <SiteNav />

      {/* WebGL hero */}
      <header className="relative overflow-hidden text-white">
        <InspirationHero />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/85 via-transparent to-navy-deep/40" />
        <div className="relative mx-auto max-w-7xl px-5 pb-16 pt-16 sm:px-8">
          <div className="text-[11px] uppercase tracking-[0.3em] text-gold-soft">
            {today ? `Featured · ${today.featuredOn ?? "today"}` : "The daily series"}
          </div>
          <h1 className="mt-3 max-w-3xl font-serif-display text-4xl font-semibold leading-tight text-balance sm:text-6xl">
            Inspiration of the Day
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-white/75 sm:text-base">
            Navigators Inspiration — one person every day, and the strongest of the week,
            researched across the open web (Wikipedia, news, forums, talks, code) and
            distilled into a dossier of achievements, quotes, predictions, and lessons.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3 text-[11px] uppercase tracking-[0.14em] text-white/55">
            <span className="rounded-sm border border-white/20 px-2.5 py-1">
              {people.length} people in the pipeline
            </span>
            <span className="rounded-sm border border-white/20 px-2.5 py-1">
              mode: {settings.mode === "auto" ? "auto-popularity" : "editor-picked"}
            </span>
            <Link
              href="/inspiration/ideas"
              className="rounded-sm border border-white/20 px-2.5 py-1 text-white/70 transition hover:border-gold hover:text-gold"
            >
              Ideas from learnings →
            </Link>
            <Link
              href="/admin/inspiration"
              className="rounded-sm border border-gold/50 px-2.5 py-1 text-gold transition hover:bg-gold hover:text-navy-deep"
            >
              Admin panel →
            </Link>
          </div>
        </div>
      </header>

      {/* Today's featured person */}
      {latest ? (
        <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
          <Link
            href={`/inspiration/${latest.id}`}
            className="paper-card paper-card-hover group block overflow-hidden"
          >
            <div className="grid gap-0 md:grid-cols-[1fr_2fr]">
              {/* Left: name plate */}
              <div className="ink-gradient flex flex-col justify-between p-8 text-white">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.24em] text-gold-soft">
                    {latest.addedBy === "auto" ? "Auto-selected by popularity" : "Editor's pick"}
                  </div>
                  <h2 className="mt-3 font-serif-display text-3xl font-semibold leading-tight sm:text-4xl">
                    {latest.name}
                  </h2>
                  {latest.dossier?.tagline ? (
                    <p className="mt-2 text-sm text-white/70">{latest.dossier.tagline}</p>
                  ) : null}
                </div>
                <div className="mt-8">
                  {latest.dossier ? (
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase tracking-[0.14em] text-white/50">
                        Momentum
                      </span>
                      <span className="h-1.5 w-24 overflow-hidden rounded-full bg-white/15">
                        <span
                          className="block h-full rounded-full bg-gradient-to-r from-indigo to-gold"
                          style={{ width: `${latest.dossier.momentumScore}%` }}
                        />
                      </span>
                      <span className="tnum text-sm font-semibold text-gold">
                        {latest.dossier.momentumScore}
                      </span>
                    </div>
                  ) : null}
                  <span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-gold">
                    Open the dossier
                    <span aria-hidden className="transition group-hover:translate-x-1">→</span>
                  </span>
                </div>
              </div>
              {/* Right: why inspiring */}
              <div className="p-8">
                {latest.dossier ? (
                  <>
                    <div className="text-[10px] uppercase tracking-[0.2em] text-muted">
                      Why they inspire today
                    </div>
                    <p className="mt-3 font-serif-display text-lg leading-8 text-ink">
                      {latest.dossier.whyInspiring}
                    </p>
                    {latest.dossier.quotes[0] ? (
                      <blockquote className="mt-5 border-l-4 border-gold bg-surface-2 p-4 font-serif-display text-base leading-7 text-ink">
                        “{latest.dossier.quotes[0].text}”
                        {latest.dossier.quotes[0].context ? (
                          <footer className="mt-1.5 text-[11px] uppercase tracking-[0.12em] text-muted">
                            — {latest.dossier.quotes[0].context}
                          </footer>
                        ) : null}
                      </blockquote>
                    ) : null}
                    <div className="mt-5 flex flex-wrap gap-1.5">
                      {latest.sourcesQueried.slice(0, 8).map((s) => (
                        <span
                          key={s}
                          className="rounded-full border border-rule bg-background px-2.5 py-1 text-[10px] uppercase tracking-[0.1em] text-muted"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-muted">
                    Research in progress — the dossier will appear shortly.
                  </p>
                )}
              </div>
            </div>
          </Link>
        </section>
      ) : (
        <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
          <div className="paper-card p-8 text-center">
            <p className="font-serif-display text-xl text-ink">No one featured yet</p>
            <p className="mt-2 text-sm text-muted">
              The Hall opens once the first dossiers clear research. The engine reads a
              leader&apos;s public record, then a human checks it before anything is published here.
            </p>
            <Link
              href="/ideas"
              className="gold-gradient mt-4 inline-flex rounded-sm px-5 py-2.5 text-sm font-semibold text-navy-deep"
            >
              Read the idea engine meanwhile →
            </Link>
          </div>
        </section>
      )}

      {/* Navigators Inspiration of the Week */}
      {weekBest ? (
        <section className="mx-auto max-w-7xl px-5 pb-4 sm:px-8">
          <div className="overflow-hidden rounded-md border border-gold/45 bg-gradient-to-br from-[#1d2c4d] via-[#16243f] to-[#0c172b] text-white">
            <div className="grid gap-0 md:grid-cols-[auto_1fr]">
              <div className="flex items-center gap-4 border-b border-white/10 p-7 md:border-b-0 md:border-r md:p-9">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-gold/60 bg-gold/10 font-serif-display text-3xl text-gold">
                  ✦
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.26em] text-gold-soft">
                    Navigators Inspiration of the Week
                  </div>
                  <div className="mt-1 text-[11px] uppercase tracking-[0.14em] text-white/45">
                    momentum {weekBest.dossier?.momentumScore ?? 0}/100 · featured {weekBest.featuredOn ?? "this week"}
                  </div>
                </div>
              </div>
              <Link href={`/inspiration/${weekBest.id}`} className="group block p-7 transition hover:bg-white/[0.03] md:p-9">
                <h2 className="font-serif-display text-3xl font-semibold leading-tight text-white group-hover:text-gold-soft">
                  {weekBest.name}
                </h2>
                <p className="mt-2 max-w-3xl font-serif-display text-[15px] leading-7 text-white/70">
                  {weekBest.dossier?.whyInspiring?.slice(0, 260) ?? weekBest.dossier?.tagline ?? "Open the week's strongest dossier."}
                </p>
                <span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-gold">
                  Read the week's study
                  <span aria-hidden className="transition group-hover:translate-x-1">→</span>
                </span>
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      {/* Past inspirations */}
      {past.length > 0 ? (
        <section className="mx-auto max-w-7xl px-5 pb-14 sm:px-8">
          <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.24em] text-gold">
            <span className="h-px w-8 bg-gold" />
            The inspiration archive — {past.length}
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {past.slice(0, 12).map((p) => (
              <Link
                key={p.id}
                href={`/inspiration/${p.id}`}
                className="paper-card paper-card-hover group flex flex-col p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-muted">
                    {p.featuredOn ?? new Date(p.researchedAt ?? p.addedAt).toISOString().slice(0, 10)}
                  </span>
                  <span className="text-[10px] uppercase tracking-[0.1em] text-gold">
                    {p.addedBy === "auto" ? "auto" : "editor"}
                  </span>
                </div>
                <h3 className="mt-2 font-serif-display text-xl font-semibold text-ink group-hover:text-gold">
                  {p.name}
                </h3>
                <p className="mt-1.5 line-clamp-3 text-[12.5px] leading-5 text-muted">
                  {p.dossier?.whyInspiring ?? p.tagline ?? "Dossier pending research."}
                </p>
                {p.dossier ? (
                  <div className="mt-auto pt-4">
                    <div className="flex items-center gap-2">
                      <span className="text-[9px] uppercase tracking-[0.12em] text-muted">
                        Momentum
                      </span>
                      <span className="h-1 w-16 overflow-hidden rounded-full bg-surface-3">
                        <span
                          className="block h-full rounded-full bg-gradient-to-r from-indigo to-gold"
                          style={{ width: `${p.dossier.momentumScore}%` }}
                        />
                      </span>
                    </div>
                  </div>
                ) : null}
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
