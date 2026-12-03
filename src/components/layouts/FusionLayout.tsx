import Link from "next/link";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { AlsoOn, CategoryChip } from "@/components/layouts/LayoutBits";
import { SmartImage } from "@/components/SmartImage";
import { PostedDate } from "@/components/PostedDate";
import { StorySlider } from "@/components/layouts/StorySlider";
import type { LayoutExampleData } from "@/lib/layoutExamples";
import type { PortalCardData } from "@/lib/rights";

/**
 * Example 10 — "The Fusion" (Gallery × BroadSheet).
 *
 * The BroadSheet's printed skeleton — centered masthead, ruled section nav,
 * drop-cap lead package, numbered brief aside — sits above a Gallery wall:
 * every desk below the fold becomes an image-led tile run with typographic
 * plates for imageless stories. Print discipline up top, photo-desk energy
 * below; hairline rules keep the two halves in the same building.
 */
export function FusionLayout({ data }: { data: LayoutExampleData }) {
  const { lead, secondary, top, sections, briefing, totals } = data;
  const sliderStories = top.slice(0, 6);
  const briefItems = top.slice(6, 12);
  const wall = top.slice(12, 20);
  const visibleSections = sections.filter((s) => s.stories.length > 0).slice(0, 6);

  return (
    <main className="min-h-full bg-background">
      <SiteNav />

      {/* Masthead — BroadSheet print discipline */}
      <header className="border-b-2 border-ink/80">
        <div className="mx-auto max-w-7xl px-5 pt-6 text-center sm:px-8">
          <p className="text-[10px] uppercase tracking-[0.4em] text-muted">
            {briefing.date} · {briefing.sourceCount} sources · {briefing.storyCount} signals
          </p>
          <h1 className="mt-1 font-serif-display text-5xl font-semibold tracking-tight text-ink sm:text-7xl">
            Navigators<span className="text-gold">.</span>Insights
          </h1>
        </div>
        <div className="mx-auto mt-4 max-w-7xl border-y border-rule px-5 sm:px-8">
          {/* On a phone this rail is wider than the screen: it scrolls
              sideways and snaps instead of wrapping into four ragged rows. */}
          <nav className="rail-strip justify-center gap-x-5 gap-y-1 py-2 sm:flex-wrap sm:justify-center">
            <a href="#fs-lead" className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-soft transition hover:text-gold-ink">
              The Lead
            </a>
            {visibleSections.map((s) => (
              <a
                key={s.id}
                href={`#fs-${s.id}`}
                className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-soft transition hover:text-gold-ink"
              >
                {s.label}
              </a>
            ))}
            <a href="#fs-wall" className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-soft transition hover:text-gold-ink">
              Picture Wall
            </a>
          </nav>
        </div>
      </header>

      {/* Above the fold, the artifact: the brief, what it is for, and where to
          read it. The page used to sell a layout before it sold a product. */}
      <section className="border-b border-rule bg-surface-2">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-6 sm:px-8 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-gold">
              Today&apos;s scout report · {briefing.date}
            </p>
            <p className="mt-1.5 max-w-3xl font-serif-display text-[17px] leading-6 text-ink sm:text-[19px]">
              {firstSentence(briefing.executiveSummary)}
            </p>
            <p className="mt-1.5 text-[12px] text-muted">
              {briefing.storyCount} signals from {briefing.sourceCount} sources — ranked for builders,
              with what we skipped written down.
            </p>
          </div>
          <Link
            href="/report"
            className="gold-gradient shrink-0 self-start rounded-sm px-5 py-3 text-sm font-semibold text-navy-deep transition hover:-translate-y-0.5 md:self-auto"
          >
            Open today&apos;s report →
          </Link>
        </div>
      </section>

      {/* The story slider — modern hero over the day's top stories */}
      <StorySlider stories={sliderStories} />

      {/* Lead package with the brief — print rules + one photo */}
      <section id="fs-lead" className="mx-auto grid max-w-7xl gap-0 px-5 sm:px-8 lg:grid-cols-[2fr_1fr] lg:divide-x lg:divide-rule">
        <article className="border-b border-rule py-6 lg:border-b-0 lg:pr-8">
          <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-gold">The Lead</p>
          <Link href={`/story/${lead.id}`} className="group mt-2 block">
            <h2 className="font-serif-display text-2xl font-semibold leading-tight text-ink transition group-hover:text-gold-ink sm:text-3xl">
              {lead.title}
            </h2>
            <p className="mt-2 line-clamp-3 text-[14px] leading-6 text-ink-soft">{lead.dek}</p>
            <p className="mt-2 text-[11px] uppercase tracking-[0.18em] text-muted">
              {lead.source} · <PostedDate at={lead.publishedAt} />
            </p>
            <AlsoOn card={lead} className="mt-1 block" />
          </Link>
          <div className="mt-5 grid gap-x-6 gap-y-4 border-t border-rule pt-4 sm:grid-cols-2">
            {secondary.map((card) => (
              <Link key={card.id} href={`/story/${card.id}`} className="group">
                <CategoryChip card={card} />
                <h3 className="mt-1 font-serif-display text-[16px] font-semibold leading-snug text-ink transition group-hover:text-gold-ink">
                  {card.title}
                </h3>
                <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-muted">{card.dek}</p>
              </Link>
            ))}
          </div>
        </article>

        <aside className="py-6 lg:pl-8">
          <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-gold">The Brief</p>
          <ul className="mt-3 space-y-3">
            {briefItems.map((card, i) => (
              <li key={card.id} className="border-b border-rule/70 pb-3">
                <Link href={`/story/${card.id}`} className="group flex gap-2.5">
                  <span className="shrink-0 whitespace-nowrap font-serif-display text-sm text-gold tnum">{String(i + 1).padStart(2, "0")}</span>
                  <span className="min-w-0">
                    <span className="block font-serif-display text-[14px] font-semibold leading-snug text-ink transition group-hover:text-gold-ink">
                      {card.title}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-muted">{card.source}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-4 border border-rule bg-surface p-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">Questions</p>
            {briefing.keyQuestions.slice(0, 2).map((q, i) => (
              <p key={i} className="mt-2 text-[12px] leading-5 text-ink-soft">
                — {q}
              </p>
            ))}
          </div>
        </aside>
      </section>

      {/* Desk rooms: print headings, gallery tiles — the fusion heart */}
      <section className="border-t-2 border-ink/80 bg-surface/30">
        <div className="mx-auto max-w-7xl space-y-10 px-5 py-10 sm:px-8">
          {visibleSections.map((section) => (
            <section key={section.id} id={`fs-${section.id}`}>
              <div className="flex items-baseline justify-between border-b border-rule pb-1.5">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.22em]" style={{ color: section.color }}>
                  {section.label}
                </h2>
                <Link
                  href={`/category/${section.id.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                  className="text-[10px] uppercase tracking-[0.18em] text-muted transition hover:text-gold-ink"
                >
                  All {section.stories.length} →
                </Link>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
                {section.stories.slice(0, 5).map((card) => (
                  <DeskTile key={card.id} card={card} color={section.color} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>

      {/* The picture wall — pure Gallery below the desk rooms */}
      <section id="fs-wall" className="border-t-2 border-ink/80">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
          <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.24em] text-gold">
            <span className="h-px w-8 bg-gold" />
            The picture wall
          </div>
          <div className="mt-5 columns-2 gap-4 sm:columns-3 xl:columns-4 [&>*]:mb-4">
            {wall.map((card) => (
              <WallTile key={card.id} card={card} sections={sections} />
            ))}
          </div>
        </div>
      </section>

      <footer className="ink-gradient text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-5 py-10 sm:flex-row sm:items-center sm:px-8">
          <div>
            <div className="font-serif-display text-2xl">Your next good question is waiting.</div>
            <p className="mt-1 text-sm text-white/55">{totals.stories} stories · {totals.desks} desks</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/report" className="gold-gradient rounded-sm px-5 py-3 text-sm font-semibold text-navy-deep transition hover:-translate-y-0.5">
              Open the daily report →
            </Link>
            <Link href="/weekly" className="border border-white/20 px-5 py-3 text-sm text-white transition hover:border-gold hover:text-gold">
              Open weekly →
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}

/** The lead sentence only: the banner is a doorway, not the room. */
function firstSentence(text: string): string {
  const match = text.match(/^[\s\S]*?[.!?](?=\s|$)/);
  return match ? match[0].trim() : text;
}

function DeskTile({ card, color }: { card: PortalCardData; color: string }) {
  return (
    <article className="group border border-rule bg-surface transition hover:border-gold/60 hover:shadow-md">
      {/* The whole visual area is one link — image or typographic plate. */}
      <Link href={`/story/${card.id}`} className="block aspect-[4/3] overflow-hidden">
        {card.imageUrl ? (
          <SmartImage
            src={card.imageUrl}
            alt={card.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
            fallbackLabel={card.source}
          />
        ) : (
          <span
            className="flex h-full w-full flex-col justify-between p-4"
            style={{ background: `linear-gradient(150deg, ${color}2e, #131f3a)` }}
          >
            <span className="text-[9px] font-semibold uppercase tracking-[0.2em]" style={{ color }}>
              {card.source}
            </span>
            <span className="font-serif-display text-[14px] font-semibold leading-snug text-white/90 line-clamp-4">
              {card.title}
            </span>
          </span>
        )}
      </Link>
      <div className="p-3">
        <Link href={`/story/${card.id}`}>
          <h3 className="line-clamp-3 font-serif-display text-[13.5px] font-semibold leading-snug text-ink transition group-hover:text-gold-ink">
            {card.title}
          </h3>
        </Link>
        <p className="mt-1 text-[9px] uppercase tracking-wider text-muted">
          {card.source} · <PostedDate at={card.publishedAt} />
        </p>
        <AlsoOn card={card} className="mt-0.5 block" />
      </div>
    </article>
  );
}

function WallTile({
  card,
  sections,
}: {
  card: PortalCardData;
  sections: LayoutExampleData["sections"];
}) {
  const cat = card.categories?.[0];
  const accent = sections.find((s) => s.id === cat)?.color ?? "#b88b3d";
  return (
    <article className="group break-inside-avoid border border-rule bg-surface transition hover:border-gold/60 hover:shadow-lg">
      <Link href={`/story/${card.id}`} className="block aspect-[4/3] overflow-hidden">
        {card.imageUrl ? (
          <SmartImage
            src={card.imageUrl}
            alt={card.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
            fallbackLabel={card.source}
          />
        ) : (
          <span
            className="flex h-full w-full flex-col justify-between p-5"
            style={{ background: `linear-gradient(150deg, ${accent}2e, #131f3a)` }}
          >
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em]" style={{ color: accent }}>
              {card.categories?.[0] ?? "News"}
            </span>
            <span className="font-serif-display text-lg font-semibold leading-snug text-white/90 line-clamp-4">
              {card.title}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-white/40">{card.source}</span>
          </span>
        )}
      </Link>
      <div className="p-3.5">
        <CategoryChip card={card} />
        <Link href={`/story/${card.id}`}>
          <h3 className="mt-1 font-serif-display text-[15px] font-semibold leading-snug text-ink transition group-hover:text-gold-ink">
            {card.title}
          </h3>
        </Link>
        <p className="mt-1 text-[10px] uppercase tracking-wider text-muted">
          {card.source} · <PostedDate at={card.publishedAt} />
        </p>
        <AlsoOn card={card} className="mt-0.5 block" />
      </div>
    </article>
  );
}
