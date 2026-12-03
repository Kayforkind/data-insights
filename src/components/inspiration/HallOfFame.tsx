import Link from "next/link";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { InspirationHero } from "./InspirationHero";
import { PortraitLamp } from "./PortraitLamp";
import { Reveal } from "./Reveal";
import { SmartImage } from "@/components/SmartImage";
import { StudioDeepDive } from "./StudioDeepDive";
import type { LeaderWing, StudioIdea } from "@/lib/inspiration/wing";
import type { InspirationPerson, PersonDossier, PersonFinding, LearningForecast } from "@/lib/inspiration/types";
import {
  matchTrackedForecast,
  readForecastTrackingForLeader,
  STATUS_LABELS,
  type ForecastTrackRecord,
} from "@/lib/inspiration/forecastTracking";

/**
 * The Living Hall of Fame — one complete wing per inductee.
 *
 * Room order is a walk, not a dump: enter through the induction hall, test
 * the credits, walk the career, read the mind, check the ledger, see the
 * current show, work in the studio, take something home — and only then meet
 * the person, at the bottom, where the human record belongs after the work.
 * The research pipeline lives underneath as the archive.
 */

const ROOMS = [
  ["claims", "Why they belong"],
  ["work", "The work"],
  ["mind", "The mind"],
  ["ledger", "The ledger"],
  ["now30", "Last 30 days"],
  ["future", "Future"],
  ["exhibit", "Living exhibit"],
  ["studio", "The studio"],
  ["exit", "Take with you"],
  ["life", "Portrait & life"],
  ["archive", "The archive"],
] as const;

export type StudioIdeaChecked = StudioIdea & {
  marketCheck?: {
    status: "unverified" | "similar-exists" | "partially-served" | "white-space";
    summary: string;
    searchedAt: number;
    sources: { title: string; url: string; snippet?: string }[];
  };
};

export async function HallOfFame({
  person,
  dossier,
  wing,
  studioIdeas,
}: {
  person: InspirationPerson;
  dossier: PersonDossier;
  wing: LeaderWing;
  studioIdeas?: StudioIdeaChecked[];
}) {
  // Forecast tracking is read per render so the Future room always shows the
  // latest ledger state (evaluations are written by the research pipeline).
  const tracking = await readForecastTrackingForLeader(person.id).catch(() => [] as ForecastTrackRecord[]);
  const depth = dossierDepth(person.findings.length);
  const refreshed = person.researchedAt
    ? new Date(person.researchedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : "unknown";
  const curatedStudio: StudioIdeaChecked[] =
    studioIdeas ?? (wing.studio?.ideas ?? []).map((idea) => idea as StudioIdeaChecked);

  return (
    <main className="min-h-full bg-background">
      {/* The room nav sticks below the site nav — the hall is part of the site,
          not a standalone page, so the sticky offset must have its anchor. */}
      <SiteNav />
      <RoomNav name={person.name} />

      {/* THE INDUCTION HALL — the cover                                    */}

      <header className="relative isolate overflow-hidden bg-navy-deep text-white">
        <InspirationHero intensity={0.9} />
        <div className="absolute inset-0 bg-[linear-gradient(100deg,rgba(12,23,43,.97)_20%,rgba(12,23,43,.66)_58%,rgba(12,23,43,.94))]" />
        <div className="relative mx-auto max-w-7xl px-5 pb-16 pt-10 sm:px-8 sm:pb-20 sm:pt-14">
          {/* Brass plate */}
          <div className="flex items-center gap-3">
            <span className="rounded-sm border border-gold/70 bg-gold/10 px-3 py-1.5 font-mono text-[11px] tracking-[0.2em] text-gold">
              WING {String(wing.wingNumber).padStart(2, "0")}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.32em] text-gold-soft">The Living Hall of Fame</span>
            <span className="hidden h-px flex-1 bg-gradient-to-r from-gold/50 to-transparent sm:block" />
            <Link href="/inspiration" className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/50 transition hover:text-gold">← All wings</Link>
          </div>

          <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_300px]">
            <div className="min-w-0">
              <h1 className="font-serif-display text-6xl font-semibold leading-[0.9] tracking-[-0.03em] text-balance sm:text-8xl lg:text-9xl">
                {person.name}
              </h1>

              {/* The citation — read aloud, not a bio blurb. It fades in last
                  during the induction moment (CSS in globals.css). */}
              <div className="wing-citation mt-8 max-w-3xl border-l-2 border-gold pl-5 sm:pl-6">
                <p className="font-serif-display text-[1.55rem] leading-[1.4] text-white/90 sm:text-[1.8rem]">
                  {wing.induction.citation}
                </p>
              </div>

              {/* Plaque */}
              <div className="mt-8 flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em]">
                <span className="border border-gold/60 bg-gold/15 px-3 py-1.5 text-gold">{wing.plaque.role}</span>
                <span className="border border-white/25 px-3 py-1.5 text-white/70">{wing.plaque.era}</span>
                <span className="border border-white/25 px-3 py-1.5 text-white/70">Live tension · {wing.plaque.tension}</span>
              </div>
              <p className="mt-3 text-[11px] tracking-wide text-white/40">
                {wing.plaque.disclaimer} · research refreshed {refreshed} · depth {depth} · {new Set(person.findings.map((f) => f.source)).size} source families
              </p>

              {/* The door — one object that earns the induction */}
              <a
                href={wing.heroObject.url}
                target="_blank"
                rel="noopener noreferrer"
                className="film-screen group relative mt-10 block max-w-2xl border border-white/15 bg-white/[0.055] p-6 pl-7 transition hover:border-gold/70 hover:bg-white/[0.09]"
              >
                <span className="absolute left-0 top-0 h-full w-1 bg-gold/80" />
                <div className="flex items-center justify-between gap-3 text-[10px] font-semibold uppercase tracking-[0.16em]">
                  <span className="text-gold">Open with — the door to this wing</span>
                  <span className="text-white/35">{wing.heroObject.studyState}</span>
                </div>
                <h3 className="mt-3 font-serif-display text-2xl leading-7 text-white group-hover:text-gold-soft">
                  {wing.heroObject.title}
                </h3>
                <p className="mt-2 text-[13px] leading-6 text-white/60">{wing.heroObject.why}</p>
                <p className="mt-3 border-t border-white/10 pt-3 text-[12px] leading-5 text-white/50">
                  Watch for: {wing.heroObject.watchFor}
                </p>
              </a>
            </div>

            {/* Induction portrait — framed like a museum piece */}
            <aside className="mx-auto w-72 shrink-0 sm:w-80 lg:mx-0 lg:w-full">
              <div className="relative rounded-md border border-gold/50 bg-gold/10 p-1.5">
                <PortraitLamp />
                <SmartImage
                  src={wing.life.images[0]?.src}
                  alt={`${person.name} — induction portrait`}
                  fallbackLabel={person.name}
                  fallbackAccent="#d6b16a"
                  className="aspect-[4/5] w-full overflow-hidden rounded-sm"
                />
              </div>
              <div className="mt-3 border-t border-white/15 pt-3">
                <p className="text-[10.5px] leading-4 text-white/50">{wing.life.images[0]?.caption}</p>
                <p className="mt-1 text-[9px] uppercase tracking-[0.14em] text-white/30">{wing.life.images[0]?.source}</p>
              </div>
            </aside>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 pb-24 sm:px-8">

        <Room id="claims" number="01" eyebrow="The claims wall" title="Why they belong">
          <p className="-mt-3 max-w-2xl text-[13.5px] leading-6 text-muted">
            The credits are on the wall — each with its best counter attached. A hall that only collects praise is a merch wall.
          </p>
          <div className="mt-9 grid gap-5 md:grid-cols-2">
            {wing.claims.map((item, index) => (
              <article key={item.claim} className="paper-card relative p-6 sm:p-7">
                <span className="absolute -top-3 left-6 rounded-sm bg-navy-deep px-2 py-0.5 font-mono text-[10px] text-gold">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="font-serif-display text-[1.35rem] leading-8 text-ink">“{item.claim}”</h3>
                <div className="mt-4 space-y-2.5 text-[12.5px] leading-5">
                  <p className="text-muted"><span className="font-semibold uppercase tracking-[0.1em] text-ink-soft">Who says it </span> {item.who}</p>
                  <p className="text-ink"><span className="font-semibold uppercase tracking-[0.1em] text-gold">Evidence </span> {item.evidence}</p>
                  <p className="border-t border-rule pt-2.5 text-muted"><span className="font-semibold uppercase tracking-[0.1em] text-ink-soft">Best counter </span> {item.counter}</p>
                </div>
                <div className="mt-4 flex justify-end"><StatusChip status={item.status} /></div>
              </article>
            ))}
          </div>
        </Room>

        <Room id="work" number="02" eyebrow="Walk the career" title="The work">
          <div className="space-y-6">
            {wing.workRooms.map((room, index) => (
              <article key={room.id} className="paper-card overflow-hidden">
                {/* Era rail */}
                <div className="relative border-l-4 border-gold p-6 sm:p-9">
                  <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    <span className="font-mono text-[11px] text-gold">{String(index + 1).padStart(2, "0")}</span>
                    <h3 className="font-serif-display text-3xl font-semibold text-ink sm:text-4xl">{room.role}</h3>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{room.org} · {room.era}</span>
                  </div>
                  <p className="mt-5 max-w-3xl text-[15px] leading-[1.75] text-ink-soft">{room.story}</p>

                  {/* Artifacts strip */}
                  <div className="mt-7 grid gap-3 sm:grid-cols-2">
                    {room.artifacts.map((artifact) => (
                      <ArtifactCard key={artifact.title} artifact={artifact} />
                    ))}
                  </div>

                  {/* Pattern + judgment footer */}
                  <div className="mt-7 grid gap-px overflow-hidden rounded-md border border-rule bg-rule sm:grid-cols-2">
                    <div className="bg-surface-2 p-5">
                      <div className="text-[9px] font-semibold uppercase tracking-[0.15em] text-gold">The pattern</div>
                      <p className="mt-2 font-serif-display text-[16px] leading-6 text-ink">{room.pattern}</p>
                    </div>
                    <div className="bg-surface-2 p-5">
                      <div className="text-[9px] font-semibold uppercase tracking-[0.15em] text-ink-soft">Test of judgment</div>
                      <p className="mt-2 text-[12.5px] leading-5 text-muted">{room.judgmentTest}</p>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* The vault */}
          <div className="mt-12 overflow-hidden rounded-md bg-navy-deep text-white">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/15 p-6 sm:p-8">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-soft">The vault — under the floorboards</div>
                <h3 className="mt-2 font-serif-display text-3xl font-semibold">How the hall stays honest</h3>
              </div>
              <p className="max-w-sm text-[12px] leading-5 text-white/45">The rooms above are how the wing stays memorable. This is how it stays honest.</p>
            </div>
            <div className="grid gap-px bg-white/10 md:grid-cols-2">
              <div className="bg-navy-deep p-6 sm:p-8">
                <div className="text-[10px] font-semibold uppercase tracking-[0.15em] text-gold-soft">Load-bearing timeline</div>
                <ol className="mt-4 space-y-2.5">
                  {wing.vault.timeline.map((item) => (
                    <li key={item.year} className="flex gap-4 text-[12.5px] leading-5 text-white/70">
                      <span className="tnum w-12 shrink-0 font-mono text-[11px] text-gold">{item.year}</span>
                      <span>{item.event}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="bg-navy-deep p-6 sm:p-8">
                <div className="text-[10px] font-semibold uppercase tracking-[0.15em] text-gold-soft">What they built — by control</div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {[
                    ["Founded", wing.vault.built.founded],
                    ["Led", wing.vault.built.led],
                    ["Funded", wing.vault.built.funded],
                    ["Convened", wing.vault.built.convened],
                  ].map(([label, items]) => (
                    <div key={label as string} className="rounded-sm border border-white/10 bg-white/[0.04] p-3.5">
                      <div className="text-[9px] font-semibold uppercase tracking-[0.13em] text-white/40">{label}</div>
                      <ul className="mt-1.5 space-y-1">
                        {(items as string[]).map((item) => <li key={item} className="text-[12px] leading-5 text-white/70">{item}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
              <div className="bg-navy-deep p-6 sm:p-8">
                <div className="text-[10px] font-semibold uppercase tracking-[0.15em] text-gold-soft">What was tested</div>
                <ul className="mt-4 space-y-2.5">
                  {wing.vault.tested.map((item) => (
                    <li key={item} className="flex gap-3 text-[12.5px] leading-5 text-white/70"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold/70" />{item}</li>
                  ))}
                </ul>
              </div>
              <div className="bg-navy-deep p-6 sm:p-8">
                <div className="text-[10px] font-semibold uppercase tracking-[0.15em] text-gold-soft">What remains unresolved</div>
                <ul className="mt-4 space-y-2.5">
                  {wing.vault.unresolved.map((item) => (
                    <li key={item} className="flex gap-3 text-[12.5px] leading-5 text-white/70"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full border border-gold/60" />{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </Room>

        <Room id="mind" number="03" eyebrow="Ideas, voice, contradictions" title="The mind">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr]">
            {/* Beliefs */}
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">Core beliefs — each tied to something built or refused</div>
              <ol className="mt-5 space-y-4">
                {wing.mind.beliefs.map((item, index) => (
                  <li key={index} className="paper-card flex gap-5 p-5">
                    <span className="shrink-0 font-serif-display text-3xl leading-none text-gold/80 tnum">{String(index + 1).padStart(2, "0")}</span>
                    <div>
                      <p className="font-serif-display text-[17px] leading-7 text-ink">{item.belief}</p>
                      <p className="mt-2 border-l-2 border-gold/50 pl-3 text-[11.5px] leading-5 text-muted">Tied to: {item.tiedTo}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            {/* Voice */}
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">Voice — quoted with venue and date</div>
              <div className="mt-5 space-y-4">
                {wing.mind.quotes.map((quote, index) => (
                  <blockquote key={index} className={`relative overflow-hidden p-6 sm:p-7 ${index === 0 ? "bg-gold text-navy-deep" : "paper-card border-l-4 border-l-gold"}`}>
                    <span aria-hidden className={`pointer-events-none absolute -right-1 -top-8 font-serif-display text-[130px] leading-none ${index === 0 ? "text-navy-deep/10" : "text-gold/10"}`}>”</span>
                    <p className={`relative font-serif-display leading-snug ${index === 0 ? "text-2xl sm:text-3xl" : "text-lg"}`}>“{quote.text}”</p>
                    <footer className={`relative mt-3 text-[10px] font-semibold uppercase tracking-[0.12em] ${index === 0 ? "text-navy-deep/70" : "text-muted"}`}>
                      {quote.venue} · {quote.date}
                      {quote.url ? <> · <a href={quote.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">source ↗</a></> : null}
                    </footer>
                    {quote.note ? <p className={`relative mt-2 text-[11.5px] leading-5 ${index === 0 ? "text-navy-deep/70" : "text-muted"}`}>{quote.note}</p> : null}
                  </blockquote>
                ))}
              </div>
            </div>
          </div>

          {/* Contradiction exhibits */}
          <div className="mt-12">
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">Contradiction exhibits</div>
            <div className="mt-5 grid gap-5 md:grid-cols-2">
              {wing.mind.contradictions.map((caseItem) => (
                <article key={caseItem.title} className="paper-card overflow-hidden">
                  <h4 className="border-b border-rule bg-surface-2 px-6 py-4 font-serif-display text-xl text-ink">{caseItem.title}</h4>
                  <div className="relative grid sm:grid-cols-2">
                    <div className="p-6"><div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-indigo">Side A</div><p className="mt-2 text-[12.5px] leading-5 text-ink-soft">{caseItem.sideA}</p></div>
                    <div className="border-t border-rule p-6 sm:border-l sm:border-t-0"><div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-gold">Side B</div><p className="mt-2 text-[12.5px] leading-5 text-ink-soft">{caseItem.sideB}</p></div>
                  </div>
                  <p className="border-t border-rule bg-surface-2 px-6 py-3 text-[11.5px] leading-5 text-muted">State: {caseItem.state}</p>
                </article>
              ))}
            </div>
          </div>

          {/* Conditional lessons */}
          <div className="mt-12">
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">Lessons for builders — written as conditionals</div>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {wing.mind.lessons.map((lesson, index) => (
                <article key={index} className="paper-card p-5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-gold">L{index + 1}</span>
                  </div>
                  <p className="mt-3 text-[13px] leading-6 text-ink">
                    <span className="mr-1.5 inline-block rounded-sm bg-emerald-600/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-emerald-700 dark:text-emerald-400">Copy when</span>
                    {lesson.copyWhen}
                  </p>
                  <p className="mt-3 border-t border-rule pt-3 text-[13px] leading-6 text-ink">
                    <span className="mr-1.5 inline-block rounded-sm bg-red-600/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-red-700 dark:text-red-400">Skip when</span>
                    {lesson.doNotCopyWhen}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </Room>

        <Room id="ledger" number="04" eyebrow="Two boards, never mixed" title="The ledger">
          <div className="mt-[-4px] grid gap-6 lg:grid-cols-2">
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b-2 border-gold/60 pb-3">
                <h3 className="font-serif-display text-2xl font-semibold text-ink">Their claims about the future</h3>
                <span className="text-[9px] uppercase tracking-[0.12em] text-muted">{wing.ledger.theirClaims.length} studied</span>
              </div>
              <div className="mt-5 space-y-3.5">
                {wing.ledger.theirClaims.map((entry, index) => (
                  <div key={index} className="paper-card p-5">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-[13.5px] leading-6 text-ink">{entry.claim}</p>
                      <LedgerChip status={entry.status} />
                    </div>
                    <p className="mt-2.5 text-[10.5px] uppercase tracking-[0.08em] text-muted">
                      {entry.date} · hit = {entry.hit}{entry.url ? <> · <a href={entry.url} target="_blank" rel="noopener noreferrer" className="normal-case text-gold underline underline-offset-2">source ↗</a></> : null}
                    </p>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b-2 border-indigo/60 pb-3">
                <h3 className="font-serif-display text-2xl font-semibold text-ink">This hall's forecasts</h3>
                <span className="text-[9px] uppercase tracking-[0.12em] text-muted">ours — from the learning</span>
              </div>
              <div className="mt-5 space-y-3.5">
                {dossier.learningForecasts.map((forecast, index) => (
                  <div key={index} className="paper-card p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h4 className="font-serif-display text-lg leading-6 text-ink">{forecast.title}</h4>
                      <span className="tnum shrink-0 rounded-sm bg-indigo/10 px-2 py-1 text-[11px] font-semibold text-indigo">{forecast.confidence}%</span>
                    </div>
                    <p className="mt-2 text-[12.5px] leading-5 text-ink-soft">{forecast.forecast}</p>
                    <p className="mt-2 text-[11.5px] leading-5 text-muted"><span className="font-semibold text-ink-soft">Learned from:</span> {forecast.learnedFrom}</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {forecast.signals.map((signal) => <span key={signal} className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] text-muted">{signal}</span>)}
                      <span className="rounded-full bg-indigo/10 px-2 py-0.5 text-[10px] text-indigo">{forecast.horizon}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-8 flex justify-center">
            <span className="rounded-sm border border-gold/40 bg-gold/[0.07] px-5 py-2.5 font-mono text-[11.5px] tracking-wide text-gold">
              {wing.ledger.bronzeStrip}
            </span>
          </div>
        </Room>

        <Room id="now30" number="05" eyebrow="What is happening now" title="The last 30 days">
          <p className="-mt-3 max-w-3xl text-[13.5px] leading-6 text-muted">
            A tighter window than the living exhibit below — this is the current month only, grouped by theme. If the record is quiet, the room says so rather than filling with old material.
          </p>
          <LastThirtyDays person={person} dossier={dossier} />
        </Room>

        <Room id="future" number="06" eyebrow="From the learning" title="The future">
          <p className="-mt-3 max-w-3xl text-[13.5px] leading-6 text-muted">
            All identified learning forecasts, organized by time horizon. These are not the leader's own predictions — they are this hall's independent forecasts derived from studying their patterns. As new patterns are identified, they appear here automatically.
          </p>
          <FutureRoom forecasts={dossier.learningForecasts} theirClaims={wing.ledger.theirClaims} tracking={tracking} />
        </Room>

        <LivingExhibit person={person} dossier={dossier} />

        <Room id="studio" number="08" eyebrow="Ideas worth exploring" title="The studio">
          <p className="-mt-3 max-w-3xl text-[13.5px] leading-6 text-muted">
            {wing.studio?.intro ?? "A workshop off the main hall: each idea translates a documented pattern into an experiment — inspired by the leader, never endorsed by them."}
          </p>

          <div className="mt-9 space-y-6">
            {curatedStudio.map((idea, index) => (
              <StudioDeepDive key={idea.name} idea={idea} index={index} />
            ))}
          </div>

          {/* Engine notes — the automatic layer, kept visibly separate */}
          {dossier.ideas.length > 0 ? (
            <div className="mt-10 border-t border-rule pt-6">
              <div className="flex items-baseline justify-between">
                <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Engine notes — auto-generated translations</div>
                <span className="text-[9.5px] uppercase tracking-[0.1em] text-muted/70">{dossier.ideas.length} · second pass by the research engine</span>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                {dossier.ideas.map((idea, index) => (
                  <div key={`${idea.title}-${index}`} className="rounded-md border border-dashed border-rule bg-surface p-4">
                    <h4 className="font-serif-display text-[15px] leading-6 text-ink">{idea.title}</h4>
                    <p className="mt-1.5 line-clamp-3 text-[11.5px] leading-5 text-muted">{idea.description}</p>
                    {idea.marketCheck ? <p className="mt-2 text-[10px] uppercase tracking-[0.08em] text-muted/70">check: {idea.marketCheck.status.replace("-", " ")}</p> : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </Room>

        {/* TAKE WITH YOU — the gift tray                                     */}

        <section id="exit" className="mt-16 scroll-mt-32 overflow-hidden rounded-md bg-navy-deep text-white">
          <div className="border-b border-white/10 p-6 sm:p-9">
            <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-soft">Room 09 · before you leave</div>
            <h2 className="mt-2 font-serif-display text-3xl font-semibold sm:text-4xl">Take with you</h2>
            <p className="mt-2 max-w-xl text-[13px] leading-6 text-white/55">The hall's gift shop — except every object is useful. Five things to carry out the door.</p>
          </div>
          <div className="grid gap-px bg-white/10 md:grid-cols-2 lg:grid-cols-5">
            {[
              ["01", "The pattern", wing.takeWithYou.pattern],
              ["02", "One film to watch", wing.takeWithYou.film],
              ["03", "One claim to track", wing.takeWithYou.claimToTrack],
              ["04", "One idea to pressure-test", wing.takeWithYou.ideaToTest],
              ["05", "One open question", wing.takeWithYou.openQuestion],
            ].map(([num, label, text]) => (
              <div key={label} className="bg-navy-deep p-5 sm:p-6">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-[11px] text-gold">{num}</span>
                  <span className="text-[9px] font-semibold uppercase tracking-[0.15em] text-white/45">{label}</span>
                </div>
                <p className="mt-3 text-[12.5px] leading-5 text-white/85">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <Room id="life" number="10" eyebrow="The human record — after the work" title="Portrait and life">
          <p className="-mt-3 max-w-2xl text-[13.5px] leading-6 text-muted">{wing.life.intro}</p>

          <div className="mt-9 grid gap-8 lg:grid-cols-[1.05fr_1fr]">
            {/* Cabinet */}
            <div className="space-y-0 overflow-hidden rounded-md border border-rule bg-surface">
              <div className="border-b border-rule bg-surface-2 px-5 py-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">The cabinet — sourced, proportionate</div>
              {wing.life.cabinet.map((item) => (
                <a key={item.label} href={item.url} target="_blank" rel="noopener noreferrer" className="group block border-b border-rule p-5 transition last:border-b-0 hover:bg-surface-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold">{item.label}</span>
                    <span className="shrink-0 text-[9px] uppercase tracking-[0.1em] text-muted">{item.source} ↗</span>
                  </div>
                  <p className="mt-2 text-[13px] leading-6 text-ink">{item.text}</p>
                </a>
              ))}
            </div>

            {/* Portrait wall */}
            <div className="grid grid-cols-2 gap-3 self-start sm:grid-cols-3">
              {wing.life.images.map((image, index) => (
                <figure key={index} className={index === 0 ? "col-span-2 sm:col-span-3" : ""}>
                  <SmartImage
                    src={image.src}
                    alt={image.caption}
                    fallbackLabel={person.name}
                    fallbackAccent="#394f7d"
                    className={`overflow-hidden rounded-md border border-rule bg-surface ${index === 0 ? "aspect-[21/9]" : "aspect-[4/3]"}`}
                  />
                  <figcaption className="mt-2 text-[10px] leading-4 text-muted">
                    <span className="font-semibold text-ink-soft">{image.year} ·</span> {image.caption} <span className="text-gold-soft">{image.source}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>

          {/* Taste objects */}
          <div className="mt-10">
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">What they enjoy — as character evidence, not a Pinterest board</div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {wing.life.tasteObjects.map((taste) => (
                <article key={taste.thing} className="paper-card p-5">
                  <h4 className="font-serif-display text-[17px] leading-6 text-ink">{taste.thing}</h4>
                  <dl className="mt-3 space-y-2 text-[12px] leading-5">
                    <div><dt className="inline font-semibold uppercase tracking-[0.08em] text-ink-soft">Learned it </dt><dd className="mt-0.5 text-muted">{taste.where}</dd></div>
                    <div><dt className="inline font-semibold uppercase tracking-[0.08em] text-gold">Suggests </dt><dd className="mt-0.5 text-ink-soft">{taste.suggests}</dd></div>
                    <div className="border-t border-rule pt-2"><dt className="inline font-semibold uppercase tracking-[0.08em] text-muted">Does not prove </dt><dd className="mt-0.5 text-muted/90">{taste.doesNotProve}</dd></div>
                  </dl>
                </article>
              ))}
            </div>
            <p className="mt-5 border-l-2 border-rule pl-3 text-[11px] leading-5 text-muted">{wing.life.houseRules}</p>
          </div>
        </Room>

        <section id="archive" className="mt-16 scroll-mt-32 border-t border-rule pt-10">
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="font-mono text-[11px] text-muted">11</span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">The archive — under the floorboards</span>
          </div>
          <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_1fr]">
            <div>
              <p className="rounded-md bg-navy-deep p-5 font-mono text-[12px] leading-6 text-gold-soft">{wing.archive.grade}</p>
              <p className="mt-3 text-[12px] leading-6 text-muted">
                {person.findings.length} findings across {new Set(person.findings.map((f) => f.source)).size} source families ·
                window {new Date(dossier.researchWindow.from).toLocaleDateString("en-US", { month: "short", day: "numeric" })} – {new Date(dossier.researchWindow.to).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} ·
                synthesis {dossier.model}
              </p>
              <div className="mt-5 rounded-md border border-white/10 bg-white/[0.04] p-4 text-white">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-soft">Provider coverage · latest run</div>
                  <span className="text-[10px] uppercase tracking-[0.1em] text-white/35">{dossier.sourceCoverage.browserUsed ? "browser worker used" : "no browser worker"}</span>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  <CoverageCard
                    label="YouTube"
                    status={dossier.sourceCoverage.youtube.status}
                    detail={`${dossier.sourceCoverage.youtube.videos} videos · ${dossier.sourceCoverage.youtube.captions} captions · ${dossier.sourceCoverage.youtube.comments} comments`}
                    methods={dossier.sourceCoverage.youtube.methods}
                    configured={dossier.sourceCoverage.youtube.configured}
                    note={dossier.sourceCoverage.youtube.metadataOnlyVideos > 0 ? `${dossier.sourceCoverage.youtube.metadataOnlyVideos} metadata-only` : dossier.sourceCoverage.youtube.captions > 0 ? "caption evidence returned" : "no caption evidence returned"}
                  />
                  <CoverageCard
                    label="Reddit"
                    status={dossier.sourceCoverage.reddit.status}
                    detail={`${dossier.sourceCoverage.reddit.findings} posts/comments returned`}
                    methods={dossier.sourceCoverage.reddit.methods}
                    configured={dossier.sourceCoverage.reddit.configured}
                    note="public discussion, not a representative sample"
                  />
                  <CoverageCard
                    label="X / Twitter"
                    status={dossier.sourceCoverage.x.status}
                    detail={`${dossier.sourceCoverage.x.findings} posts returned`}
                    methods={dossier.sourceCoverage.x.methods}
                    configured={dossier.sourceCoverage.x.configured}
                    note="direct posts only when API/browser path is available"
                  />
                </div>
              </div>
            </div>
            <div className="paper-card p-5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.15em] text-muted">Known gaps</div>
              <ul className="mt-3 space-y-2.5">
                {wing.archive.gaps.map((gap) => (
                  <li key={gap} className="flex gap-2.5 text-[12px] leading-5 text-ink-soft"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold/60" />{gap}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

/* --------------------------------------------------------------------------- */
/* Room frame                                                                  */
/* --------------------------------------------------------------------------- */

function Room({
  id,
  number,
  eyebrow,
  title,
  children,
}: {
  id: string;
  number: string;
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Reveal>
      <section id={id} className="mt-20 scroll-mt-32">
        <div className="flex items-center gap-3 border-b border-rule pb-4">
          <span className="font-mono text-[11px] text-gold">{number}</span>
          <span className="h-px w-10 bg-gold" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">{eyebrow}</span>
        </div>
        <h2 className="mt-4 font-serif-display text-4xl font-semibold tracking-[-0.02em] text-ink sm:text-5xl">{title}</h2>
        <div className="mt-8">{children}</div>
      </section>
    </Reveal>
  );
}

function RoomNav({ name }: { name: string }) {
  return (
    <nav className="sticky top-[73px] z-30 border-b border-rule bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-5 py-2.5 no-scrollbar sm:px-8">
        <span className="mr-3 shrink-0 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">{name} · the wing</span>
        {ROOMS.map(([id, label], index) => (
          <a key={id} href={`#${id}`} className="shrink-0 rounded-full border border-rule bg-surface px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted transition hover:border-gold hover:text-gold">
            <span className="mr-1.5 text-gold">{String(index + 1).padStart(2, "0")}</span>{label}
          </a>
        ))}
      </div>
    </nav>
  );
}

/* --------------------------------------------------------------------------- */
/* Chips                                                                       */
/* --------------------------------------------------------------------------- */

const CLAIM_STYLES: Record<string, string> = {
  accepted: "border-emerald-500/50 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300",
  contested: "border-gold/60 bg-gold/10 text-gold",
  emerging: "border-indigo/50 bg-indigo/10 text-indigo",
  overstated: "border-red-500/50 bg-red-500/10 text-red-700 dark:text-red-300",
};

function StatusChip({ status }: { status: string }) {
  return <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] ${CLAIM_STYLES[status] ?? "border-rule text-muted"}`}>{status}</span>;
}

const LEDGER_STYLES: Record<string, string> = {
  supported: "border-emerald-500/50 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300",
  emerging: "border-indigo/50 bg-indigo/10 text-indigo",
  open: "border-rule bg-surface-2 text-muted",
  mixed: "border-gold/60 bg-gold/10 text-gold",
  missed: "border-red-500/50 bg-red-500/10 text-red-700 dark:text-red-300",
  "too vague": "border-dashed border-rule text-muted",
};

function LedgerChip({ status }: { status: string }) {
  return <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] ${LEDGER_STYLES[status] ?? "border-rule text-muted"}`}>{status}</span>;
}

const MARKET_STYLES: Record<string, string> = {
  "similar-exists": "border-gold/60 bg-gold/10 text-gold",
  "partially-served": "border-indigo/50 bg-indigo/10 text-indigo",
  "white-space": "border-emerald-500/50 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300",
  unverified: "border-dashed border-rule text-muted",
};

function MarketChip({ status }: { status: string }) {
  return <span className={`rounded-full border px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.08em] ${MARKET_STYLES[status] ?? "border-rule text-muted"}`}>{status.replace("-", " ")}</span>;
}

function ArtifactCard({ artifact }: { artifact: LeaderWing["workRooms"][number]["artifacts"][number] }) {
  // Film cards get the film-room treatment: a sprocket-hole edge and the
  // faint screen glow on hover. The honesty labels stay exactly as honest.
  const isFilm = /film|video/i.test(artifact.kind);
  const shell = `block rounded-md border border-rule bg-surface-2 p-3.5 pt-4 transition hover:border-gold/70 hover:bg-gold/[0.06] ${isFilm ? "film-strip film-screen relative overflow-hidden" : ""}`;
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="museum-label-gold flex items-center gap-1.5">
          <span aria-hidden className="brass-pin" />
          {artifact.kind}
        </span>
        {artifact.studyState ? <span className="museum-label">{artifact.studyState}</span> : null}
      </div>
      <h4 className="mt-1.5 line-clamp-2 text-[12.5px] font-semibold leading-5 text-ink">{artifact.title}</h4>
      <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-muted">{artifact.caption}</p>
      {artifact.url ? <span className="mt-2 inline-block text-[9px] font-semibold uppercase tracking-[0.12em] text-gold">Open ↗</span> : null}
    </>
  );
  return artifact.url ? (
    <a href={artifact.url} target="_blank" rel="noopener noreferrer" className={shell}>
      {body}
    </a>
  ) : (
    <div className={shell}>{body}</div>
  );
}

/* --------------------------------------------------------------------------- */
/* Living exhibit                                                              */
/* --------------------------------------------------------------------------- */

type ExhibitTheme = "product" | "capital" | "conflict" | "safety" | "culture";

function themeOf(finding: PersonFinding): ExhibitTheme {
  const hay = `${finding.title} ${finding.snippet ?? ""}`.toLowerCase();
  if (/sora|gpt|launch|model|app|agent|product/.test(hay)) return "product";
  if (/lawsuit|musk|sue|fired|trust|trusted/.test(hay)) return "conflict";
  if (/stargate|funding|restructur|invest|capital|billion|money/.test(hay)) return "capital";
  if (/safety|defend|cyber|security|attack/.test(hay)) return "safety";
  return "culture";
}

const THEME_LABELS: Record<ExhibitTheme, string> = {
  product: "Product",
  capital: "Capital",
  conflict: "Conflict",
  safety: "Safety & trust",
  culture: "Culture & profile",
};

function LivingExhibit({ person, dossier }: { person: InspirationPerson; dossier: PersonDossier }) {
  const recent = person.findings
    .filter((f) => f.publishedAt > dossier.researchWindow.from && f.publishedAt <= dossier.researchWindow.to)
    .sort((a, b) => b.publishedAt - a.publishedAt);

  const groups = new Map<ExhibitTheme, PersonFinding[]>();
  for (const finding of recent) {
    const theme = themeOf(finding);
    const list = groups.get(theme) ?? [];
    list.push(finding);
    groups.set(theme, list);
  }

  return (
    <Reveal>
      <section id="exhibit" className="mt-20 scroll-mt-32">
        <div className="flex items-center gap-3 border-b border-rule pb-4">
          <span className="font-mono text-[11px] text-gold">07</span>
          <span className="h-px w-10 bg-gold" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">The current show</span>
        </div>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-serif-display text-4xl font-semibold text-ink sm:text-5xl">The living exhibit — last {dossier.windowDays} days</h2>
          <span className="text-[11px] text-muted">{recent.length} dated objects in window</span>
        </div>

        {recent.length === 0 ? (
          <div className="mt-7 rounded-md border border-dashed border-rule bg-surface p-7">
            <p className="font-serif-display text-lg text-ink">No new exhibit this period.</p>
            <p className="mt-1.5 text-[12.5px] leading-5 text-muted">
              The hall does not fill quiet weeks with stale material. The last load-bearing object is recorded in the work rooms above; the automatic researcher retries limited sources on its next scheduled pass.
            </p>
          </div>
        ) : (
          <div className="mt-7 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {[...groups.entries()].map(([theme, items]) => (
              <div key={theme} className="paper-card p-5">
                <div className="flex items-center justify-between border-b border-rule pb-2.5">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-gold">{THEME_LABELS[theme]}</span>
                  <span className="tnum text-[10px] text-muted">{items.length}</span>
                </div>
                <div className="mt-3 space-y-2.5">
                  {items.slice(0, 4).map((finding, index) => (
                    <a key={`${finding.url}-${index}`} href={finding.url} target="_blank" rel="noopener noreferrer" className="group flex gap-3 border-b border-rule/70 pb-2.5 last:border-0 last:pb-0">
                      <span className="mt-0.5 w-2 shrink-0 self-stretch border-l border-rule" />
                      <span className="min-w-0">
                        <span className="line-clamp-2 block text-[12.5px] leading-5 text-ink group-hover:text-gold">{finding.title}</span>
                        <span className="mt-0.5 block text-[9px] uppercase tracking-[0.08em] text-muted">{finding.publishedAt ? new Date(finding.publishedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "dated n/a"} · {finding.sourceLabel}</span>
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </Reveal>
  );
}

/* --------------------------------------------------------------------------- */
/* Last 30 days — a tighter window than the living exhibit                     */
/* --------------------------------------------------------------------------- */

function LastThirtyDays({ person, dossier }: { person: InspirationPerson; dossier: PersonDossier }) {
  const now = Date.now();
  const thirtyDaysAgo = now - 30 * 86_400_000;
  const recent = person.findings
    .filter((f) => f.publishedAt > thirtyDaysAgo && f.publishedAt <= now)
    .sort((a, b) => b.publishedAt - a.publishedAt);

  const groups = new Map<ExhibitTheme, PersonFinding[]>();
  for (const finding of recent) {
    const theme = themeOf(finding);
    const list = groups.get(theme) ?? [];
    list.push(finding);
    groups.set(theme, list);
  }

  if (recent.length === 0) {
    return (
      <div className="mt-7 rounded-md border border-dashed border-rule bg-surface p-7">
        <p className="font-serif-display text-lg text-ink">No new exhibit this month.</p>
        <p className="mt-1.5 text-[12.5px] leading-5 text-muted">
          The hall does not fill a quiet month with stale material. The last load-bearing object is recorded in the work rooms above; the automatic researcher retries limited sources on its next scheduled pass.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <span className="text-[11px] text-muted">{recent.length} dated objects in the last 30 days</span>
        <span className="text-[10px] uppercase tracking-[0.1em] text-muted/70">window: {new Date(thirtyDaysAgo).toLocaleDateString("en-US", { month: "short", day: "numeric" })} – {new Date(now).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[...groups.entries()].map(([theme, items]) => (
          <div key={theme} className="paper-card p-5">
            <div className="flex items-center justify-between border-b border-rule pb-2.5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-gold">{THEME_LABELS[theme]}</span>
              <span className="tnum text-[10px] text-muted">{items.length}</span>
            </div>
            <div className="mt-3 space-y-2.5">
              {items.slice(0, 5).map((finding, index) => (
                <a key={`${finding.url}-${index}`} href={finding.url} target="_blank" rel="noopener noreferrer" className="group flex gap-3 border-b border-rule/70 pb-2.5 last:border-0 last:pb-0">
                  <span className="mt-0.5 w-2 shrink-0 self-stretch border-l border-rule" />
                  <span className="min-w-0">
                    <span className="line-clamp-2 block text-[12.5px] leading-5 text-ink group-hover:text-gold">{finding.title}</span>
                    <span className="mt-0.5 block text-[9px] uppercase tracking-[0.08em] text-muted">{finding.publishedAt ? new Date(finding.publishedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "dated n/a"} · {finding.sourceLabel}</span>
                  </span>
                </a>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------- */
/* Future room — Immediate / Short-term / Long-term                            */
/* --------------------------------------------------------------------------- */

type Horizon = "immediate" | "short-term" | "long-term";

const HORIZON_META: Record<Horizon, { label: string; detail: string; accent: string }> = {
  immediate: { label: "Immediate", detail: "0–6 months · what to watch right now", accent: "text-gold border-gold/60 bg-gold/10" },
  "short-term": { label: "Short-term", detail: "6–24 months · the near-term trajectory", accent: "text-indigo border-indigo/50 bg-indigo/10" },
  "long-term": { label: "Long-term", detail: "2–5+ years · the structural bet", accent: "text-emerald-600 dark:text-emerald-400 border-emerald-500/50 bg-emerald-600/10" },
};

function classifyHorizon(forecast: LearningForecast): Horizon {
  const horizon = forecast.horizon.toLowerCase();
  if (/24.*60|2.*5.*year|long|structural|decade|five.year|5.year/i.test(horizon)) return "long-term";
  if (/12.*24|6.*24|year|near|short/i.test(horizon)) return "short-term";
  return "immediate";
}

function FutureRoom({
  forecasts,
  theirClaims,
  tracking,
}: {
  forecasts: LearningForecast[];
  theirClaims: LeaderWing["ledger"]["theirClaims"];
  tracking: ForecastTrackRecord[];
}) {
  const grouped = new Map<Horizon, LearningForecast[]>();
  for (const forecast of forecasts) {
    const horizon = classifyHorizon(forecast);
    const list = grouped.get(horizon) ?? [];
    list.push(forecast);
    grouped.set(horizon, list);
  }

  // Also surface the leader's own open/emerging claims as "immediate" watch items
  const theirOpen = theirClaims.filter((claim) => claim.status === "open" || claim.status === "emerging");

  return (
    <div className="mt-7 space-y-8">
      <p className="max-w-2xl text-[12px] leading-5 text-muted">
        The learning engine identifies patterns from the leader's documented decisions, public arguments, and tensions. Each pattern becomes a forecast with a time horizon, confidence score, and watch signals. As new patterns are identified in future research passes, they appear here automatically.
      </p>

      {/* The leader's own open claims as immediate watch items */}
      {theirOpen.length > 0 && (
        <div className="rounded-md border border-gold/30 bg-gold/[0.05] p-5">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-gold">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" />
            Their open claims — tracking now
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {theirOpen.map((claim, index) => (
              <div key={index} className="rounded-sm border border-rule bg-surface p-3">
                <p className="text-[12px] leading-5 text-ink">{claim.claim}</p>
                <p className="mt-1.5 text-[9.5px] uppercase tracking-[0.08em] text-muted">{claim.date} · status: {claim.status}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Our forecasts by horizon — each carries its live tracking status */}
      <p className="max-w-2xl text-[12px] leading-5 text-muted">
        Every forecast below is tracked in a ledger: fresh evidence is checked against its watch signals on each research pass. A "signal hit" means the watched words appeared in new evidence — it is evidence of the signal, never proof the forecast came true. Only the admin ledger can mark a forecast supported or contradicted.
      </p>

      {/* Our forecasts by horizon */}
      {(["immediate", "short-term", "long-term"] as Horizon[]).map((horizon) => {
        const items = grouped.get(horizon) ?? [];
        if (items.length === 0) return null;
        const meta = HORIZON_META[horizon];
        return (
          <div key={horizon}>
            <div className="flex flex-wrap items-baseline gap-3 border-b border-rule pb-3">
              <span className={`rounded-full border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${meta.accent}`}>{meta.label}</span>
              <span className="text-[10px] uppercase tracking-[0.08em] text-muted">{meta.detail}</span>
              <span className="ml-auto tnum text-[10px] text-muted">{items.length} forecast{items.length === 1 ? "" : "s"}</span>
            </div>
            <div className="mt-4 space-y-4">
              {items.map((forecast, index) => {
                const track = matchTrackedForecast(tracking, forecast.title);
                return (
                <article key={`${forecast.title}-${index}`} className="paper-card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h3 className="font-serif-display text-xl font-semibold leading-7 text-ink">{forecast.title}</h3>
                    <span className="tnum shrink-0 rounded-sm bg-indigo/10 px-2 py-1 text-[11px] font-semibold text-indigo">{forecast.confidence}% confidence</span>
                  </div>
                  <p className="mt-2.5 text-[13px] leading-6 text-ink-soft">{forecast.forecast}</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-gold">Learned from</div>
                      <p className="mt-1 text-[11.5px] leading-5 text-muted">{forecast.learnedFrom}</p>
                    </div>
                    <div>
                      <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-gold">Watch signals</div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {forecast.signals.map((signal) => (
                          <span key={signal} className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] text-muted">{signal}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 h-1 overflow-hidden rounded-full bg-indigo/10">
                    <div className="h-full rounded-full bg-indigo" style={{ width: `${forecast.confidence}%` }} />
                  </div>
                  {track ? <ForecastTrackChip record={track} /> : null}
                </article>
                );
              })}
            </div>
          </div>
        );
      })}

      {forecasts.length === 0 && (
        <div className="rounded-md border border-dashed border-rule bg-surface p-7">
          <p className="text-[13px] leading-6 text-muted">No learning forecasts have been identified yet. The engine generates them on the next research pass when sufficient evidence is available.</p>
        </div>
      )}
    </div>
  );
}

/* --------------------------------------------------------------------------- */
/* Forecast tracking chip — the ledger's live state for one forecast           */
/* --------------------------------------------------------------------------- */

const TRACK_STYLES: Record<string, string> = {
  open: "border-rule bg-surface-2 text-muted",
  "signal-hit": "border-indigo/50 bg-indigo/10 text-indigo",
  supported: "border-emerald-500/50 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300",
  weakened: "border-gold/60 bg-gold/10 text-gold",
  contradicted: "border-red-500/50 bg-red-500/10 text-red-700 dark:text-red-300",
  retired: "border-dashed border-rule text-muted",
};

function ForecastTrackChip({ record }: { record: ForecastTrackRecord }) {
  const latest = record.evaluations[record.evaluations.length - 1];
  const evaluated = new Date(record.lastEvaluatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return (
    <div className="mt-4 rounded-md border border-rule bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`rounded-full border px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] ${TRACK_STYLES[record.status] ?? "border-rule text-muted"}`}>
            {STATUS_LABELS[record.status]}
          </span>
          <span className="text-[9.5px] uppercase tracking-[0.1em] text-muted/70">
            tracked since {new Date(record.firstTrackedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · last evaluated {evaluated}
          </span>
        </div>
        <span className="tnum text-[9.5px] uppercase tracking-[0.08em] text-muted/70">{record.evaluations.length} ledger entries</span>
      </div>
      {latest ? (
        <p className="mt-2 text-[11.5px] leading-5 text-muted">
          <span className="font-semibold uppercase tracking-[0.08em] text-ink-soft">Latest: </span>
          {latest.note.slice(0, 220)}
        </p>
      ) : null}
      {latest && latest.evidence.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {latest.evidence.map((item) => (
            <a key={item.url} href={item.url} target="_blank" rel="noopener noreferrer" className="max-w-[280px] truncate rounded-full bg-surface-2 px-2 py-0.5 text-[10px] text-gold underline underline-offset-2">
              {item.title} ↗
            </a>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function CoverageCard({
  label,
  status,
  detail,
  methods,
  configured,
  note,
}: {
  label: string;
  status: string;
  detail: string;
  methods: string[];
  configured: string[];
  note: string;
}) {
  const statusLabel = status === "returned" ? "returned" : status === "no-result" ? "no result" : "not configured";
  const statusClass = status === "returned" ? "text-emerald-300" : status === "no-result" ? "text-gold" : "text-white/45";
  return (
    <div className="rounded-sm border border-white/10 bg-white/[0.035] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/70">{label}</span>
        <span className={`text-[9px] font-semibold uppercase tracking-[0.1em] ${statusClass}`}>{statusLabel}</span>
      </div>
      <p className="mt-2 text-[11px] leading-4 text-white/75">{detail}</p>
      <p className="mt-1 text-[9.5px] leading-4 text-white/40">{note}</p>
      <div className="mt-2 flex flex-wrap gap-1">
        {methods.length > 0 ? methods.map((method) => <span key={method} className="rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[8.5px] uppercase tracking-[0.06em] text-white/45">{methodLabel(method)}</span>) : <span className="text-[9px] text-white/30">no evidence method</span>}
      </div>
      <p className="mt-2 text-[9px] leading-4 text-white/30">Paths enabled: {configured.map(methodLabel).join(" · ") || "none"}</p>
    </div>
  );
}

function methodLabel(method: string): string {
  return method === "official-api" ? "official API" : method === "opencli-browser" ? "browser" : method === "yt-dlp" ? "yt-dlp" : method === "piped" ? "public mirror" : method === "keyless" ? "public JSON" : method;
}

function dossierDepth(count: number): string {
  if (count < 10) return "Thin";
  if (count < 20) return "Partial";
  if (count < 40) return "Substantial";
  return "Dense";
}
