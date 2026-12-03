import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { InspirationHero } from "@/components/inspiration/InspirationHero";
import { Reveal } from "@/components/inspiration/Reveal";
import { StudyRing } from "@/components/inspiration/StudyRing";
import { LeaderPortrait } from "@/components/inspiration/LeaderPortrait";
import { HallOfFame } from "@/components/inspiration/HallOfFame";
import { readPerson, readPeople } from "@/lib/inspiration/store";
import { ensurePersonResearched } from "@/lib/inspiration/pipeline";
import { normalizeDossier, wingStudioChecks } from "@/lib/inspiration/synthesize";
import { getWing } from "@/lib/inspiration/wing";
import type { StudioIdeaChecked } from "@/components/inspiration/HallOfFame";
import type { InspirationPerson, PersonFinding } from "@/lib/inspiration/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const person = await readPerson(slug);
  if (!person) return { title: "Not found — Navigators Insights" };
  const wing = getWing(slug);
  const description = (
    wing?.induction.citation ?? person.dossier?.whyInspiring ?? person.tagline ?? `A long-form study of ${person.name}.`
  ).slice(0, 300);
  return {
    title: `${person.name} — ${wing ? "Hall of Fame wing" : "Inspiration of the Day"} — Navigators Insights`,
    description,
    alternates: { canonical: `/inspiration/${slug}` },
    openGraph: {
      title: person.name,
      description,
      type: "profile",
      url: `/inspiration/${slug}`,
      siteName: "Navigators Insights",
      images: [{ url: `/api/inspiration/portrait/${slug}` }],
    },
    twitter: {
      card: "summary_large_image",
      title: person.name,
      description,
      images: [`/api/inspiration/portrait/${slug}`],
    },
  };
}

const SOURCE_LABELS: Record<string, string> = {
  wikipedia: "Wikipedia",
  web: "Web discovery",
  news: "News discovery",
  "google-news": "Google News",
  "bing-news": "Bing News",
  hackernews: "Hacker News",
  reddit: "Reddit",
  github: "GitHub work",
  "github-profile": "GitHub profile",
  arxiv: "arXiv",
  youtube: "YouTube video",
  "youtube-channel": "YouTube channel",
  "youtube-transcript": "YouTube captions",
  "youtube-commentary": "YouTube audience",
};

const LINK_META: Record<string, { icon: string; eyebrow: string }> = {
  site: { icon: "↗", eyebrow: "Own site" },
  youtube: { icon: "▶", eyebrow: "Channel" },
  twitter: { icon: "𝕏", eyebrow: "Public voice" },
  linkedin: { icon: "in", eyebrow: "Professional" },
  github: { icon: "⌘", eyebrow: "Open work" },
  substack: { icon: "✎", eyebrow: "Writing" },
  other: { icon: "↗", eyebrow: "Link" },
};

const CHAPTERS = [
  ["brief", "Brief"],
  ["story", "Story"],
  ["evidence", "Evidence"],
  ["forecast", "Forecast"],
  ["ideas", "Ideas"],
] as const;

export default async function PersonPage({ params }: Props) {
  const { slug } = await params;
  let person = await readPerson(slug);
  if (!person) notFound();

  if (person.status !== "ready") {
    try {
      await ensurePersonResearched(person.id);
      person = (await readPerson(slug)) ?? person;
    } catch {
      // The page can still show the current evidence if a provider is down.
    }
  }

  const dossier = normalizeDossier(person.dossier, person);

  // A curated hall-of-fame wing takes precedence when one exists for this
  // slug; the research-backed dossier presentation remains the fallback for
  // leaders not yet inducted.
  const wing = getWing(slug);
  if (wing) {
    // The curated studio gets the same live, shallow market checks the engine
    // runs on its own ideas — cached in process memory between requests.
    let studioIdeas: StudioIdeaChecked[] | undefined;
    if (wing.studio) {
      const checks = await wingStudioChecks(wing.slug, wing.studio.ideas, person).catch(() => ({}) as Record<string, never>);
      studioIdeas = wing.studio.ideas.map((idea) => ({
        ...idea,
        marketCheck: checks[idea.name] ?? undefined,
      }));
    }
    return <HallOfFame person={person} dossier={dossier} wing={wing} studioIdeas={studioIdeas} />;
  }

  const all = await readPeople();
  const others = all.filter((candidate) => candidate.id !== person.id && candidate.status === "ready").slice(0, 4);
  const recentFindings = person.findings
    .filter((finding) => finding.publishedAt > dossier.researchWindow.from && finding.publishedAt <= dossier.researchWindow.to)
    .sort((a, b) => b.publishedAt - a.publishedAt);
  const findingsBySource = groupFindings(person.findings);
  const studyCompleteness = Math.min(
    100,
    Math.round(
      Math.min(45, dossier.recentFindingCount * 3) +
        Math.min(30, dossier.videoStudy.videosFound * 3) +
        Math.min(25, findingsBySource.size * 2),
    ),
  );

  return (
    <main className="min-h-full bg-background">
      <SiteNav />

      <header className="relative isolate overflow-hidden bg-navy-deep text-white">
        <InspirationHero intensity={Math.max(0.55, dossier.momentumScore / 100)} />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_30%,rgba(214,177,106,.28),transparent_26%),linear-gradient(105deg,rgba(12,23,43,.96),rgba(12,23,43,.62),rgba(12,23,43,.9))]" />
        <div className="relative mx-auto max-w-7xl px-5 pb-12 pt-12 sm:px-8 sm:pb-16 sm:pt-16">
          <div className="flex items-start justify-between gap-8">
            <div className="min-w-0 max-w-4xl">
              <Link
                href="/inspiration"
                className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-gold-soft transition hover:text-white"
              >
                <span>←</span> Inspiration of the Day
              </Link>
              <div className="mt-10 flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/60">
                <span className="border border-gold/50 bg-gold/10 px-2.5 py-1 text-gold">Leader study</span>
                <span className="border border-white/20 px-2.5 py-1">{person.addedBy === "auto" ? "Popularity selected" : "Curated by editor"}</span>
                {person.featuredOn ? <span className="border border-white/20 px-2.5 py-1">Featured {person.featuredOn}</span> : null}
              </div>
              <div className="flex flex-col gap-8 lg:flex-row lg:items-end">
              <div className="min-w-0 flex-1">
              <h1 className="mt-4 max-w-4xl font-serif-display text-5xl font-semibold leading-[0.94] tracking-[-0.04em] text-balance sm:text-7xl lg:text-8xl">
                {person.name}
              </h1>
              <p className="mt-5 max-w-2xl font-serif-display text-xl leading-8 text-white/75 sm:text-2xl">
                {dossier.tagline}
              </p>
              <div className="mt-8 grid max-w-3xl grid-cols-2 gap-px overflow-hidden border border-white/15 bg-white/15 sm:grid-cols-4">
                <HeroStat value={String(dossier.recentFindingCount)} label={`signals · ${dossier.windowDays}d`} />
                <HeroStat value={String(dossier.videoStudy.videosFound)} label="videos returned" />
                <HeroStat value={String(dossier.videoStudy.commentsRead)} label="audience voices" />
                <HeroStat value={`${dossier.momentumScore}`} label="momentum / 100" />
              </div>
              <div className="hidden w-40 shrink-0 lg:block"><LeaderPortrait name={person.name} src={`/api/inspiration/portrait/${person.id}`} credit="Portrait — original illustration by the Navigators studio, not a photograph" /></div>
              </div>
              </div>
            </div>
            <div className="hidden shrink-0 pt-12 lg:block">
              <StudyRing
                value={studyCompleteness}
                label="study"
                detail={`${dossier.recentFindingCount} recent signals, ${dossier.videoStudy.videosFound} videos returned, ${dossier.videoStudy.captionsRead} caption records, and ${dossier.videoStudy.commentsRead} audience comments.`}
              />
            </div>
          </div>
        </div>
      </header>

      <nav className="sticky top-[73px] z-30 border-b border-rule bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-5 py-2.5 no-scrollbar sm:px-8">
          <span className="mr-3 shrink-0 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">Sam Altman / field study</span>
          {CHAPTERS.map(([id, label], index) => (
            <a key={id} href={`#${id}`} className="shrink-0 rounded-full border border-rule bg-surface px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted transition hover:border-gold hover:text-gold">
              <span className="mr-1.5 text-gold">0{index + 1}</span>{label}
            </a>
          ))}
        </div>
      </nav>

      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
        <Reveal>
          <section id="brief" className="scroll-mt-36 grid gap-6 lg:grid-cols-[1.15fr_.85fr]">
            <div id="story" className="scroll-mt-36 rounded-md bg-navy-deep p-7 text-white sm:p-10">
              <Chapter number="01" eyebrow="The through-line" title="The story" dark />
              <p className="mt-8 max-w-3xl font-serif-display text-2xl leading-10 text-white/90 sm:text-3xl">
                {dossier.whyInspiring}
              </p>
              <div className="mt-8 grid gap-5 border-t border-white/15 pt-7">
                {dossier.story.map((paragraph, index) => (
                  <p key={index} className="max-w-3xl text-[14px] leading-7 text-white/70">
                    {paragraph}
                  </p>
                ))}
              </div>
              <div className="mt-9 flex flex-wrap items-center gap-2 border-t border-white/15 pt-5 text-[10px] uppercase tracking-[0.13em] text-white/45">
                <span className="text-gold">Evidence first</span>
                <span>·</span>
                <span>Written from a bounded public-web study</span>
              </div>
            </div>
            <div className="grid gap-6">
              <div className="paper-card p-6">
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">Editor’s brief</div>
                <p className="mt-3 text-[13px] leading-6 text-ink">A founder study, not a fan page. We separate what Altman built, what he predicts, what critics contest, and what a builder can actually learn.</p>
                <div className="mt-5 grid grid-cols-2 gap-3 border-t border-rule pt-4">
                  <MiniMetric value={String(person.findings.length)} label="evidence items" />
                  <MiniMetric value={String(findingsBySource.size)} label="source families" />
                </div>
              </div>
              <div className="paper-card p-6">
                <Chapter number="01A" eyebrow="The record" title="Milestones" />
                <ol className="mt-6 space-y-4">
                  {dossier.achievements.map((achievement, index) => (
                    <li key={index} className="flex gap-3 border-b border-rule pb-4 last:border-0 last:pb-0">
                      <span className="tnum font-mono text-[11px] text-gold">{String(index + 1).padStart(2, "0")}</span>
                      <span className="text-[13px] leading-6 text-ink">{achievement}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="rounded-md border border-gold/40 bg-gold/[0.08] p-6">
                <div className="text-[10px] font-semibold uppercase tracking-[0.17em] text-gold">Study window</div>
                <div className="mt-2 font-serif-display text-3xl text-ink">Last {dossier.windowDays} days</div>
                <p className="mt-2 text-[12px] leading-5 text-muted">
                  Current signals are counted from {formatDate(dossier.researchWindow.from)} through {formatDate(dossier.researchWindow.to)}. Older background evidence remains visible below but is not called “latest.”
                </p>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-gold/15">
                  <div className="h-full rounded-full bg-gold" style={{ width: `${Math.min(100, dossier.recentFindingCount * 5)}%` }} />
                </div>
              </div>
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section id="evidence" className="scroll-mt-36 mt-20">
            <Chapter number="02" eyebrow="What the record says" title="Evidence, not aura" />
            <div className="mt-7 grid gap-4 md:grid-cols-3">
              <EvidenceCard label="Built" title="Loopt → YC → OpenAI" body="A progression from startup operator, to accelerator leader, to the executive at the center of the generative-AI transition." />
              <EvidenceCard label="Tested" title="November 2023" body="The public firing and rapid reinstatement are a leadership stress test — evidence of influence, but also unresolved governance questions." />
              <EvidenceCard label="Unresolved" title="Capability vs. control" body="His public thesis is expansive; the hard question is whether governance, safety, and broad benefit keep pace with deployment." />
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section id="words" className="scroll-mt-36 mt-20">              <Chapter number="03" eyebrow="Primary sources" title="In their words" />
            <div className="mt-7 grid gap-5 md:grid-cols-2">
              {dossier.quotes.map((quote, index) => (
                <blockquote
                  key={index}
                  className={`relative overflow-hidden p-7 sm:p-9 ${index === 0 ? "bg-gold text-navy-deep md:col-span-2" : "paper-card border-l-4 border-l-gold"}`}
                >
                  <span aria-hidden className={`absolute -right-2 -top-10 font-serif-display text-[170px] leading-none ${index === 0 ? "text-navy-deep/10" : "text-gold/10"}`}>“</span>
                  <p className={`relative max-w-4xl font-serif-display leading-[1.22] ${index === 0 ? "text-3xl sm:text-5xl" : "text-xl sm:text-2xl"}`}>
                    “{quote.text}”
                  </p>
                  <footer className={`relative mt-6 text-[10px] font-semibold uppercase tracking-[0.15em] ${index === 0 ? "text-navy-deep/65" : "text-muted"}`}>
                    {quote.context ?? "Attributed public statement"}
                    {quote.sourceUrl ? (
                      <a href={quote.sourceUrl} target="_blank" rel="noopener noreferrer" className="ml-2 underline underline-offset-4">source ↗</a>
                    ) : null}
                  </footer>
                </blockquote>
              ))}
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section id="screen" className="scroll-mt-36 mt-20 rounded-md bg-[#101d34] p-6 text-white sm:p-9">
            <div className="flex flex-wrap items-end justify-between gap-5">
              <Chapter number="04" eyebrow="Multimedia study" title="Watch the argument" dark />
              <div className="text-right text-[10px] uppercase tracking-[0.13em] text-white/45">
                <div className="text-gold">{dossier.videoStudy.videosFound} videos returned · {dossier.videoStudy.metadataOnlyVideos} metadata only</div>
                <div>{dossier.videoStudy.captionsRead} caption records · {dossier.videoStudy.commentsRead} comments</div>
                <div className="mt-1 normal-case tracking-normal text-white/35">method: {dossier.videoStudy.methods.map(methodLabel).join(" · ") || "none recorded"}</div>
              </div>
            </div>
            <p className="mt-5 max-w-3xl text-[13px] leading-6 text-white/60">
              This is the part of the study that goes beyond a biography. We search recent interviews, talks, and channel material; when a public caption track is available we read a capped transcript excerpt, and we collect top audience responses separately. A missing caption or comment endpoint is shown as missing — never silently treated as watched. “Videos returned” means metadata was collected; only caption records count as transcript evidence.
            </p>
            {dossier.videos.length > 0 ? (
              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {dossier.videos.map((video) => (
                  <a
                    key={video.videoId}
                    href={video.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group overflow-hidden border border-white/10 bg-white/[0.06] transition hover:-translate-y-1 hover:border-gold/70"
                  >
                    <div className="relative aspect-video overflow-hidden bg-navy">
                      {/* YouTube thumbnail is a public image URL, not article content. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={video.thumbnailUrl ?? `https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`}
                        alt=""
                        className="h-full w-full object-cover opacity-75 transition duration-500 group-hover:scale-105 group-hover:opacity-100"
                        loading="lazy"
                      />
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gold text-lg text-navy-deep shadow-xl transition group-hover:scale-110">▶</span>
                      </span>
                      <span className="absolute bottom-2 left-2 rounded-sm bg-navy-deep/85 px-2 py-1 text-[9px] uppercase tracking-[0.12em] text-white/75">
                        {video.publishedAt ? formatDate(video.publishedAt) : "video study"}
                      </span>
                    </div>
                    <div className="p-4">
                      <h3 className="line-clamp-3 font-serif-display text-lg leading-6 text-white group-hover:text-gold">{video.title}</h3>
                      <div className="mt-3 flex items-center justify-between text-[10px] uppercase tracking-[0.1em] text-white/45">
                        <span>{video.channel ?? "YouTube"}</span>
                        {video.views != null ? <span className="tnum">{formatCount(video.views)} views</span> : null}
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            ) : (
              <EmptyMedia message="No reliable public video endpoint returned a study set for this leader yet." />
            )}
          </section>
        </Reveal>

        <Reveal>
          <section id="crowd" className="scroll-mt-36 mt-20">              <Chapter number="05" eyebrow="Audience response" title="The crowd says" />
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-muted">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {dossier.videoStudy.commentsRead > 0 ? `Top comments collected from ${dossier.videoStudy.commentsRead} public responses` : "Commentary endpoint unavailable in this run"}
              {dossier.sourceCoverage.youtube.methods.length > 0 ? ` · ${dossier.sourceCoverage.youtube.methods.map(methodLabel).join(" + ")}` : ""}
            </div>
            {dossier.commentary.length > 0 ? (
              <div className="mt-7 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {dossier.commentary.slice(0, 18).map((comment, index) => (
                  <div key={`${comment.author}-${index}`} className="paper-card flex flex-col p-5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-gold">{comment.author}</span>
                      {comment.score != null ? <span className="tnum text-[10px] text-muted">♥ {comment.score}</span> : null}
                    </div>
                    <p className="mt-3 flex-1 text-[13px] leading-6 text-ink">{comment.text}</p>
                    {comment.videoTitle ? <p className="mt-4 border-t border-rule pt-3 text-[10px] uppercase tracking-[0.08em] text-muted">Under: {comment.videoTitle}</p> : null}
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-7 border border-dashed border-rule p-7 text-sm text-muted">
                No audience comments were returned by the public provider during this run. The system keeps this separate from the leader’s own words and will retry it automatically on the next refresh.
              </div>
            )}
          </section>
        </Reveal>

        <Reveal>
          <section id="calls" className="scroll-mt-36 mt-20 grid gap-6 lg:grid-cols-[.9fr_1.1fr]">
            <div>
              <Chapter number="06" eyebrow="Forecasts and bets" title="Calls worth tracking" />
              <p className="mt-4 max-w-md text-[13px] leading-6 text-muted">Predictions are presented as claims to investigate, not as proof of foresight. Outcomes stay attached only when the evidence supports them.</p>
            </div>
            <div className="space-y-3">
              {dossier.predictions.length > 0 ? dossier.predictions.map((prediction, index) => (
                <div key={index} className="paper-card flex gap-4 p-5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo/10 font-serif-display text-lg text-indigo">{index + 1}</span>
                  <p className="text-[13.5px] leading-6 text-ink">{prediction}</p>
                </div>
              )) : <div className="border border-dashed border-rule p-6 text-sm text-muted">No sufficiently sourced prediction was returned in this study.</div>}
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section id="internet" className="scroll-mt-36 mt-20">              <Chapter number="07" eyebrow="Open-web destinations" title="His internet" />
            <p className="mt-3 max-w-2xl text-[13px] leading-6 text-muted">Follow the person’s own sites and public channels directly. These links come from source discovery, not guessed URLs.</p>
            {dossier.links.length > 0 ? (
              <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {dossier.links.map((link) => {
                  const meta = LINK_META[link.kind] ?? LINK_META.other;
                  return (
                    <a key={`${link.kind}-${link.url}`} href={link.url} target="_blank" rel="noopener noreferrer" className="paper-card paper-card-hover group p-5">
                      <div className="flex items-center justify-between">
                        <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-navy text-sm font-semibold text-gold">{meta.icon}</span>
                        <span className="text-[9px] uppercase tracking-[0.14em] text-muted">{meta.eyebrow}</span>
                      </div>
                      <h3 className="mt-5 font-serif-display text-xl font-semibold text-ink group-hover:text-gold">{link.label}</h3>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-muted">{host(link.url)}</p>
                      <div className="mt-5 text-[11px] font-semibold uppercase tracking-[0.12em] text-gold">Open destination ↗</div>
                    </a>
                  );
                })}
              </div>
            ) : <div className="mt-7 border border-dashed border-rule p-6 text-sm text-muted">No verified first-party destination was returned yet.</div>}
          </section>
        </Reveal>

        <Reveal>
          <section id="forecast" className="scroll-mt-36 mt-20">
            <div className="grid gap-6 lg:grid-cols-[.75fr_1.25fr]">
              <div>
                <Chapter number="07" eyebrow="Our inference layer" title="What we predict from the learning" />
                <p className="mt-4 max-w-md text-[13px] leading-6 text-muted">These are not Sam Altman’s predictions. They are independent forecasts generated from the patterns, decisions, public arguments, and tensions documented above.</p>
                <div className="mt-6 rounded-md border border-indigo/20 bg-indigo/[0.06] p-5">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-indigo">Method</div>
                  <p className="mt-2 text-[12px] leading-5 text-muted">Pattern → current signal → forecast → confidence. The goal is to turn admiration into a falsifiable point of view.</p>
                </div>
              </div>
              <div className="space-y-4">
                {dossier.learningForecasts.map((forecast, index) => (
                  <article key={`${forecast.title}-${index}`} className="paper-card overflow-hidden p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-gold">Forecast 0{index + 1} · {forecast.horizon}</span>
                      <span className="tnum text-sm font-semibold text-indigo">{forecast.confidence}% confidence</span>
                    </div>
                    <h3 className="mt-3 font-serif-display text-2xl font-semibold text-ink">{forecast.title}</h3>
                    <p className="mt-3 text-[15px] leading-7 text-ink">{forecast.forecast}</p>
                    <div className="mt-5 grid gap-4 border-t border-rule pt-4 sm:grid-cols-2">
                      <div><div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-gold">Learned from</div><p className="mt-1 text-[12px] leading-5 text-muted">{forecast.learnedFrom}</p></div>
                      <div><div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-gold">Watch signals</div><div className="mt-1 flex flex-wrap gap-1.5">{forecast.signals.map((signal) => <span key={signal} className="rounded-full bg-surface-2 px-2 py-1 text-[10px] text-muted">{signal}</span>)}</div></div>
                    </div>
                    <div className="mt-4 h-1 overflow-hidden rounded-full bg-indigo/10"><div className="h-full rounded-full bg-indigo" style={{ width: `${forecast.confidence}%` }} /></div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section id="ideas" className="scroll-mt-36 mt-20 overflow-hidden rounded-md border border-gold/40 bg-gradient-to-br from-[#1e2e50] via-[#172542] to-[#0c172b] p-6 text-white sm:p-10">
            <div className="flex flex-wrap items-end justify-between gap-5">
              <Chapter number="08" eyebrow="A separate idea board" title={`Ideas inspired by ${person.name}`} dark />
              <span className="border border-gold/45 bg-gold/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.13em] text-gold">{dossier.ideas.length} concepts</span>
            </div>
            <p className="mt-5 max-w-3xl text-[13px] leading-6 text-white/65">This is deliberately separate from the biography. Each concept translates a documented work, principle, prediction, video, or audience tension into a buildable possibility — it is inspired by the leader, not endorsed by them.</p>
            <div className="mt-8 grid gap-4 lg:grid-cols-3">
              {dossier.ideas.map((idea, index) => (
                <article key={`${idea.title}-${index}`} className="flex flex-col border border-white/15 bg-white/[0.07] p-5 transition hover:border-gold/70 hover:bg-white/[0.1]">
                  <div className="flex items-center justify-between gap-3 text-[10px] uppercase tracking-[0.13em] text-gold">
                    <span>Concept {String(index + 1).padStart(2, "0")}</span>
                    {idea.format ? <span className="text-white/45">{idea.format}</span> : null}
                  </div>
                  <h3 className="mt-4 font-serif-display text-2xl leading-7 text-white">{idea.title}</h3>
                  <div className="mt-5 border-l-2 border-gold/70 pl-3">
                    <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-gold">Problem</div>
                    <p className="mt-1 text-[12.5px] leading-5 text-white/75">{idea.problem}</p>
                  </div>
                  <p className="mt-4 flex-1 text-[12.5px] leading-5 text-white/60">{idea.description}</p>
                  {idea.marketCheck ? <div className="mt-5 border-t border-white/10 pt-4"><div className="flex items-center justify-between gap-2"><div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-gold">Brief market check</div><span className="rounded-full border border-white/15 px-2 py-0.5 text-[9px] uppercase tracking-[0.08em] text-white/55">{marketLabel(idea.marketCheck.status)}</span></div><p className="mt-1 text-[11.5px] leading-5 text-white/60">{idea.marketCheck.summary}</p>{idea.marketCheck.sources.length > 0 ? <div className="mt-2 space-y-1">{idea.marketCheck.sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" className="block truncate text-[10px] text-gold-soft underline underline-offset-2">{source.title} ↗</a>)}</div> : null}</div> : null}
                  <div className="mt-5 border-t border-white/10 pt-4">
                    <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-gold">Inspired by</div>
                    <p className="mt-1 line-clamp-3 text-[11.5px] leading-5 text-white/50">{idea.inspiredBy}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section id="signals" className="scroll-mt-36 mt-20">
            <div className="flex flex-wrap items-end justify-between gap-5">
              <Chapter number="09" eyebrow="Freshness ledger" title="The last 60 days" />
              <div className="text-right text-[10px] uppercase tracking-[0.13em] text-muted">
                <div className="tnum text-2xl font-semibold text-ink">{recentFindings.length}</div>
                <div>dated findings in window</div>
              </div>
            </div>
            <div className="mt-7 overflow-hidden border border-rule bg-surface">
              {recentFindings.length > 0 ? recentFindings.slice(0, 32).map((finding, index) => (
                <SignalRow key={`${finding.url}-${index}`} finding={finding} />
              )) : (
                <div className="p-7 text-sm text-muted">No dated finding landed inside the last-60-day window. Background evidence is retained in the source ledger below.</div>
              )}
            </div>
            <p className="mt-4 text-[11px] leading-5 text-muted">The date window is a reporting boundary, not a claim that every post or video from the leader was available to public providers. The automatic researcher retries failed/limited sources on its next scheduled run.</p>
          </section>
        </Reveal>

        <Reveal>
          <section className="mt-20 border-t border-rule pt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">Evidence ledger</div>
                <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">Everything the study returned</h2>
              </div>
              <span className="text-[11px] text-muted">{person.findings.length} findings · {findingsBySource.size} source families</span>
            </div>
            <div className="mt-6 grid gap-5 lg:grid-cols-2">
              {[...findingsBySource.entries()].map(([source, findings]) => (
                <div key={source} className="paper-card p-5">
                  <div className="flex items-center justify-between border-b border-rule pb-3">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-gold">{SOURCE_LABELS[source] ?? source}</span>
                    <span className="tnum text-[10px] text-muted">{findings.length} items</span>
                  </div>
                  <div className="mt-3 space-y-2">
                    {findings.slice(0, 5).map((finding, index) => (
                      <a key={`${finding.url}-${index}`} href={finding.url} target="_blank" rel="noopener noreferrer" className="group block border-b border-rule/70 pb-2 last:border-0 last:pb-0">
                        <div className="flex items-start justify-between gap-3">
                          <span className="line-clamp-2 text-[12px] leading-5 text-ink group-hover:text-gold">{finding.title}</span>
                          {finding.score != null ? <span className="tnum shrink-0 text-[10px] text-muted">{formatCount(finding.score)}</span> : null}
                        </div>
                        {finding.snippet ? <span className="mt-0.5 line-clamp-1 block text-[10.5px] leading-4 text-muted">{finding.snippet}</span> : null}
                      </a>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-5 text-[11px] leading-5 text-muted">We keep headlines, links, engagement, and capped snippets only. Captions/comments are bounded study notes; the page never stores a full article or full video transcript.</p>
          </section>
        </Reveal>

        {others.length > 0 ? (
          <section className="mt-20 border-t border-rule pt-8">
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">Continue the series</div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {others.map((other) => (
                <Link key={other.id} href={`/inspiration/${other.id}`} className="paper-card paper-card-hover group p-4">
                  <div className="text-[10px] uppercase tracking-[0.12em] text-muted">{other.featuredOn ?? "in the archive"}</div>
                  <h3 className="mt-2 font-serif-display text-lg font-semibold text-ink group-hover:text-gold">{other.name}</h3>
                  <p className="mt-1 line-clamp-2 text-[11.5px] leading-5 text-muted">{other.dossier?.tagline ?? "Open the leader study"}</p>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}

function Chapter({ number, eyebrow, title, dark = false }: { number: string; eyebrow: string; title: string; dark?: boolean }) {
  return (
    <div>
      <div className={`flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.22em] ${dark ? "text-gold-soft" : "text-gold"}`}>
        <span className={`font-mono text-[11px] ${dark ? "text-white/40" : "text-muted"}`}>{number}</span>
        <span className={`h-px w-8 ${dark ? "bg-gold/70" : "bg-gold"}`} />
        <span>{eyebrow}</span>
      </div>
      <h2 className={`mt-2 font-serif-display text-3xl font-semibold tracking-[-0.02em] sm:text-4xl ${dark ? "text-white" : "text-ink"}`}>{title}</h2>
    </div>
  );
}

function MiniMetric({ value, label }: { value: string; label: string }) {
  return <div><div className="tnum font-serif-display text-2xl text-ink">{value}</div><div className="mt-1 text-[9px] uppercase tracking-[0.12em] text-muted">{label}</div></div>;
}

function EvidenceCard({ label, title, body }: { label: string; title: string; body: string }) {
  return <article className="paper-card p-5"><div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold">{label}</div><h3 className="mt-3 font-serif-display text-xl font-semibold text-ink">{title}</h3><p className="mt-2 text-[13px] leading-6 text-muted">{body}</p></article>;
}

function HeroStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="bg-navy-deep/60 px-4 py-3 sm:px-5">
      <div className="tnum font-serif-display text-2xl text-white">{value}</div>
      <div className="mt-1 text-[9px] uppercase tracking-[0.11em] text-white/45">{label}</div>
    </div>
  );
}

function SignalRow({ finding }: { finding: PersonFinding }) {
  return (
    <a href={finding.url} target="_blank" rel="noopener noreferrer" className="group grid gap-2 border-b border-rule p-4 transition last:border-b-0 hover:bg-surface-2 sm:grid-cols-[110px_1fr_auto] sm:items-start sm:gap-5">
      <div className="text-[10px] uppercase tracking-[0.12em] text-muted">
        {finding.publishedAt ? formatDate(finding.publishedAt) : "undated"}
      </div>
      <div>
        <h3 className="text-[13px] font-semibold leading-5 text-ink group-hover:text-gold">{finding.title}</h3>
        {finding.snippet ? <p className="mt-1 line-clamp-2 text-[11.5px] leading-5 text-muted">{finding.snippet}</p> : null}
      </div>
      <div className="text-[10px] uppercase tracking-[0.1em] text-gold">{SOURCE_LABELS[finding.source] ?? finding.source} ↗</div>
    </a>
  );
}

function EmptyMedia({ message }: { message: string }) {
  return <div className="mt-8 border border-dashed border-white/20 p-7 text-sm text-white/55">{message}</div>;
}

function groupFindings(findings: PersonFinding[]): Map<string, PersonFinding[]> {
  const grouped = new Map<string, PersonFinding[]>();
  for (const finding of findings) {
    const list = grouped.get(finding.source) ?? [];
    list.push(finding);
    grouped.set(finding.source, list);
  }
  return grouped;
}

function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function methodLabel(method: string): string {
  return method === "official-api" ? "official API" : method === "opencli-browser" ? "browser" : method === "yt-dlp" ? "yt-dlp" : method === "piped" ? "public mirror" : method === "keyless" ? "public JSON" : method;
}

function marketLabel(status: string): string {
  return status === "white-space" ? "No clear match" : status === "similar-exists" ? "Similar exists" : status === "partially-served" ? "Partly served" : "Unverified";
}

function formatDate(at: number): string {
  if (!at) return "Date unknown";
  return new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function formatCount(value: number): string {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toLocaleString("en-US");
}
