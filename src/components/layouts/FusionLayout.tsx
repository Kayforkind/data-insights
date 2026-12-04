import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { AlsoOn, CategoryChip } from "@/components/layouts/LayoutBits";
import { SmartImage } from "@/components/SmartImage";
import { PostedDate } from "@/components/PostedDate";
import { StorySlider } from "@/components/layouts/StorySlider";
import type { LayoutExampleData } from "@/lib/layoutExamples";
import type { PortalCardData } from "@/lib/rights";
import { absUrl } from "@/lib/siteUrl";
import { storyPath } from "@/lib/storySlug";
import { categorySlug } from "@/lib/themes";
import { SOURCES, type NewsCategory } from "@/lib/types";

function sourceLabel(id: PortalCardData["source"]): string {
  return SOURCES[id]?.label ?? id;
}

/**
 * The Fusion (Gallery × BroadSheet) homepage.
 *
 * Every visual band — StorySlider, The Lead, Secondary, The Brief, Desk rooms,
 * and Picture Wall — renders a strictly disjoint slice of ranked stories so a
 * reader never encounters the same headline twice on the front page.
 */
export function FusionLayout({ data }: { data: LayoutExampleData }) {
  const {
    sliderStories,
    lead,
    secondary,
    wall,
    sections,
    briefing,
    totals,
  } = data;
  const visibleSections = sections.filter((s) => s.stories.length > 0);
  const featuredStories = [
    ...(lead ? [lead] : []),
    ...secondary.slice(0, 6),
    ...sliderStories.slice(0, 5),
  ];
  const seenUrls = new Set<string>();
  const uniqueFeatured = featuredStories.filter((s) => {
    if (seenUrls.has(s.id)) return false;
    seenUrls.add(s.id);
    return true;
  });
  const homeLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Navigators Insights — Today's Front Page",
    url: absUrl("/"),
    description:
      "Live front page combining global news, markets, crypto, government policy, fraud safety, insurance, cosmos discoveries, and world culture with dissected opportunities.",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: uniqueFeatured.length,
      itemListElement: uniqueFeatured.slice(0, 12).map((item, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: item.title,
        url: absUrl(storyPath(item)),
      })),
    },
  };

  return (
    <main className="min-h-full bg-background">
      <JsonLd data={homeLd} />
      <SiteNav />

      {/* Masthead — BroadSheet print discipline with crisp top CTAs */}
      <header className="border-b-2 border-ink/80">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-3 px-5 pb-4 pt-5 sm:px-8">
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <p className="text-[10px] uppercase tracking-[0.28em] text-muted">
              {briefing.date} · Multiple global, financial, government &amp; research sources ·{" "}
              {totals.stories.toLocaleString("en-US")} archived stories
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/report"
                className="gold-gradient inline-flex items-center gap-1.5 rounded-sm px-3.5 py-1.5 text-[11.5px] font-semibold text-navy-deep shadow-sm transition hover:-translate-y-0.5"
              >
                Today&apos;s Report →
              </Link>
              <Link
                href="/analytics"
                className="inline-flex items-center gap-1 rounded-sm border border-gold/45 bg-gold/10 px-3 py-1.5 text-[11px] font-semibold text-gold-ink transition hover:bg-gold/20"
              >
                Analytics &amp; Flows
              </Link>
              <Link
                href="/creators"
                className="inline-flex items-center gap-1 rounded-sm border border-rule bg-surface px-3 py-1.5 text-[11px] font-semibold text-ink-soft transition hover:border-gold hover:text-gold-ink"
              >
                Creator Studio
              </Link>
              <Link
                href="/categories"
                className="inline-flex items-center gap-1 rounded-sm border border-rule bg-surface px-3 py-1.5 text-[11px] font-semibold text-ink-soft transition hover:border-gold hover:text-gold-ink"
              >
                All Categories
              </Link>
              <Link
                href="/sources"
                className="inline-flex items-center gap-1 rounded-sm border border-rule bg-surface px-3 py-1.5 text-[11px] font-semibold text-ink-soft transition hover:border-gold hover:text-gold-ink"
              >
                Sources
              </Link>
            </div>
          </div>

          <h1 className="font-serif-display text-4xl font-semibold tracking-tight text-ink sm:text-6xl">
            Navigators<span className="text-gold">.</span>Insights
          </h1>
        </div>

        <div className="mx-auto max-w-7xl border-t border-rule px-5 sm:px-8">
          <nav
            aria-label="Homepage sections"
            className="rail-strip items-center gap-x-5 py-2"
          >
            <a href="#fs-lead" className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-soft transition hover:text-gold-ink">
              The Lead
            </a>
            <Link href="/categories" className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-ink transition hover:text-ink">
              All Categories
            </Link>
            {visibleSections.map((s) => (
              <a
                key={s.id}
                href={`#fs-${s.id}`}
                className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-soft transition hover:text-gold-ink"
              >
                {s.label}
              </a>
            ))}
            {wall.length > 0 ? (
              <a href="#fs-wall" className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-soft transition hover:text-gold-ink">
                Picture Wall
              </a>
            ) : null}
          </nav>
        </div>
      </header>

      {/* The story slider — 6 distinct top stories carrying the front-page brief */}
      {sliderStories.length > 0 ? <StorySlider stories={sliderStories} /> : null}

      {/* Editor's Lead & Top Signals — clean 2-column broadsheet band (no repeated Brief aside) */}
      {lead ? (
        <section
          id="fs-lead"
          className="mx-auto grid max-w-7xl gap-0 px-5 sm:px-8 lg:grid-cols-[1.15fr_1fr] lg:divide-x lg:divide-rule"
        >
          <article className="border-b border-rule py-7 lg:border-b-0 lg:pr-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-gold">The Lead</p>
              {lead.impactScore != null ? (
                <span className="rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-gold tnum">
                  Impact {lead.impactScore}/100
                </span>
              ) : null}
            </div>
            <Link href={storyPath(lead)} className="group mt-2.5 block">
              <h2 className="font-serif-display text-2xl font-semibold leading-tight text-ink transition group-hover:text-gold-ink sm:text-3xl">
                {lead.title}
              </h2>
              <p className="mt-2.5 line-clamp-3 text-[14.5px] leading-6 text-ink-soft">{lead.dek}</p>
              {lead.insight ? (
                <p className="mt-3 border-l-2 border-gold/70 pl-3 text-[13px] leading-5 text-ink">
                  <span className="mr-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-gold">
                    ◆ Why it matters
                  </span>
                  {lead.insight}
                </p>
              ) : null}
              <p className="mt-3 text-[11px] uppercase tracking-[0.18em] text-muted">
                {sourceLabel(lead.source)} · <PostedDate at={lead.publishedAt} />
              </p>
              <AlsoOn card={lead} className="mt-1 block" />
            </Link>
          </article>

          {secondary.length > 0 ? (
            <div className="grid gap-x-6 gap-y-5 py-7 sm:grid-cols-2 lg:pl-8">
              {secondary.map((card) => (
                <Link key={card.id} href={storyPath(card)} className="group flex flex-col">
                  <div className="flex items-center justify-between gap-2">
                    <CategoryChip card={card} />
                    {card.impactScore != null ? (
                      <span className="text-[10px] font-semibold text-gold tnum">
                        Impact {card.impactScore}
                      </span>
                    ) : null}
                  </div>
                  <h3 className="mt-1.5 font-serif-display text-[16px] font-semibold leading-snug text-ink transition group-hover:text-gold-ink">
                    {card.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-muted">{card.dek}</p>
                  {card.insight ? (
                    <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-4 text-ink-soft">
                      <span className="font-semibold text-gold">◆ </span>
                      {card.insight}
                    </p>
                  ) : null}
                  <span className="mt-auto pt-2 text-[10px] uppercase tracking-wider text-muted">
                    {sourceLabel(card.source)} · <PostedDate at={card.publishedAt} />
                  </span>
                </Link>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Desk rooms: disjoint stories per section with honest full desk counts */}
      <section className="border-t-2 border-ink/80 bg-surface/30">
        <div className="mx-auto max-w-7xl space-y-10 px-5 py-10 sm:px-8">
          {visibleSections.map((section) => (
            <section key={section.id} id={`fs-${section.id}`}>
              <div className="flex items-baseline justify-between border-b border-rule pb-1.5">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.22em]" style={{ color: section.color }}>
                  {section.label}
                </h2>
                <Link
                  href={`/category/${categorySlug(section.id as NewsCategory)}`}
                  className="text-[10px] uppercase tracking-[0.18em] text-muted transition hover:text-gold-ink"
                >
                  All {section.totalCount} in {section.label} →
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

      {/* The picture wall — strictly unseen photo-backed stories */}
      {wall.length > 0 ? (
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
      ) : null}

      {/* Briefings CTA band (section, not duplicate <footer>, since SiteFooter is in RootLayout) */}
      <section aria-label="Explore briefings" className="ink-gradient text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-5 py-10 sm:flex-row sm:items-center sm:px-8">
          <div>
            <div className="font-serif-display text-2xl">Your next good question is waiting.</div>
            <p className="mt-1 text-sm text-white/55">
              {totals.stories.toLocaleString("en-US")} archived stories · {totals.desks} desks · {totals.sources} live sources
            </p>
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
      </section>
    </main>
  );
}

function DeskTile({ card, color }: { card: PortalCardData; color: string }) {
  const src = sourceLabel(card.source);
  const href = storyPath(card);
  return (
    <article className="group border border-rule bg-surface transition hover:border-gold/60 hover:shadow-md">
      <Link href={href} className="block aspect-[4/3] overflow-hidden">
        {card.imageUrl ? (
          <SmartImage
            src={card.imageUrl}
            alt={card.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
            fallbackLabel={src}
          />
        ) : (
          <span
            className="flex h-full w-full flex-col justify-between p-4"
            style={{ background: `linear-gradient(150deg, ${color}2e, #131f3a)` }}
          >
            <span className="text-[9px] font-semibold uppercase tracking-[0.2em]" style={{ color }}>
              {src}
            </span>
            <span className="font-serif-display text-[14px] font-semibold leading-snug text-white/90 line-clamp-4">
              {card.title}
            </span>
          </span>
        )}
      </Link>
      <div className="p-3">
        <Link href={href}>
          <h3 className="line-clamp-3 font-serif-display text-[13.5px] font-semibold leading-snug text-ink transition group-hover:text-gold-ink">
            {card.title}
          </h3>
        </Link>
        {card.insight ? (
          <p className="mt-1.5 line-clamp-2 text-[11px] leading-4 text-ink-soft">
            <span className="font-semibold text-gold">◆ </span>
            {card.insight}
          </p>
        ) : null}
        <p className="mt-1.5 text-[9px] uppercase tracking-wider text-muted">
          {src} · <PostedDate at={card.publishedAt} />
          {card.impactScore != null ? ` · ${card.impactScore}` : ""}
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
  const src = sourceLabel(card.source);
  const href = storyPath(card);
  return (
    <article className="group break-inside-avoid border border-rule bg-surface transition hover:border-gold/60 hover:shadow-lg">
      <Link href={href} className="block aspect-[4/3] overflow-hidden">
        {card.imageUrl ? (
          <SmartImage
            src={card.imageUrl}
            alt={card.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
            fallbackLabel={src}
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
            <span className="text-[10px] uppercase tracking-wider text-white/40">{src}</span>
          </span>
        )}
      </Link>
      <div className="p-3.5">
        <CategoryChip card={card} />
        <Link href={href}>
          <h3 className="mt-1 font-serif-display text-[15px] font-semibold leading-snug text-ink transition group-hover:text-gold-ink">
            {card.title}
          </h3>
        </Link>
        <p className="mt-1 text-[10px] uppercase tracking-wider text-muted">
          {src} · <PostedDate at={card.publishedAt} />
        </p>
        <AlsoOn card={card} className="mt-0.5 block" />
      </div>
    </article>
  );
}
