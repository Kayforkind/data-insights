import Link from "next/link";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { PostedDate } from "@/components/PostedDate";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { PortalCard } from "@/components/portal/PortalCard";
import { storiesFiledOnDesk } from "@/lib/archiveQuery";
import { NEWS_CATEGORIES } from "@/lib/categories";
import { readLikes } from "@/lib/likes";
import { isRealAssessment } from "@/lib/rights";
import { absUrl } from "@/lib/siteUrl";
import { buildPageMetadata } from "@/lib/seoMeta";
import { readAllSearchableStories } from "@/lib/storyArchive";
import { storyPath } from "@/lib/storySlug";
import { categoryFromSlug, categorySlug, themeFor } from "@/lib/themes";
import type { NewsCategory, ReportEvent } from "@/lib/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = buildPageMetadata({
  title: "All Categories & Full Story Directory — Navigators Insights",
  description:
    "Browse every intelligence desk — AI, Markets, Crypto, Gov, Fraud Safety, Insurance, Cosmos, Religions, Jobs & Science — plus all archived stories.",
  path: "/categories",
});

const PAGE_SIZE = 48;
const ALL_DESKS = NEWS_CATEGORIES.filter((c) => c.id !== "Top News");
const ALL_DESK_IDS: NewsCategory[] = ALL_DESKS.map((c) => c.id);

type Props = {
  searchParams: Promise<{
    cat?: string | string[];
    q?: string | string[];
    page?: string | string[];
  }>;
};

function firstParam(val?: string | string[]): string {
  if (Array.isArray(val)) return (val[0] ?? "").trim();
  return (val ?? "").trim();
}

function buildCategoriesHref(params: { cat?: string; q?: string; page?: number }): string {
  const sp = new URLSearchParams();
  if (params.cat) sp.set("cat", params.cat);
  if (params.q) sp.set("q", params.q);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/categories?${qs}#all-stories` : "/categories#all-stories";
}

function matchesQuery(story: ReportEvent, queryLower: string): boolean {
  if (!queryLower) return true;
  const hay = [
    story.title,
    story.excerpt ?? "",
    story.enrichment?.summary ?? "",
    (story.categories ?? []).join(" "),
    (story.topics ?? []).join(" "),
    story.source,
  ]
    .join(" ")
    .toLowerCase();
  return hay.includes(queryLower);
}

export default async function CategoriesDirectoryPage({ searchParams }: Props) {
  const sp = await searchParams;
  const rawCat = firstParam(sp.cat);
  const query = firstParam(sp.q);
  const requestedPage = Math.max(1, Number.parseInt(firstParam(sp.page) || "1", 10) || 1);

  const activeCategory = rawCat
    ? categoryFromSlug(rawCat.toLowerCase(), ALL_DESK_IDS)
    : undefined;
  const activeSlug = activeCategory ? categorySlug(activeCategory) : "";

  const [allStories, likeCounts] = await Promise.all([
    readAllSearchableStories(),
    readLikes(),
  ]);

  const directoryRows = ALL_DESKS.map((cat) => {
    const deskStories = storiesFiledOnDesk(allStories, cat.id);
    const assessedCount = deskStories.filter((s) => isRealAssessment(s.enrichment)).length;
    const theme = themeFor(cat.id);
    return {
      ...cat,
      slug: categorySlug(cat.id),
      icon: theme.icon,
      tagline: theme.tagline,
      count: deskStories.length,
      assessedCount,
      latest: deskStories[0],
    };
  });

  const baseStories = activeCategory
    ? storiesFiledOnDesk(allStories, activeCategory)
    : allStories;
  const queryLower = query.toLowerCase();
  const filteredStories = queryLower
    ? baseStories.filter((s) => matchesQuery(s, queryLower))
    : baseStories;

  const totalPages = Math.max(1, Math.ceil(filteredStories.length / PAGE_SIZE));
  const currentPage = Math.min(requestedPage, totalPages);
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const pageStories = filteredStories.slice(startIdx, startIdx + PAGE_SIZE);

  const populatedCount = directoryRows.filter((d) => d.count > 0).length;

  const pageLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "All Categories & Full Story Directory — Navigators Insights",
      description:
        "Complete directory of all Navigators Insights intelligence categories and every archived story.",
      url: absUrl("/categories"),
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: directoryRows.length,
        itemListElement: directoryRows.map((d, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: d.id,
          url: absUrl(`/category/${d.slug}`),
        })),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
        { "@type": "ListItem", position: 2, name: "Categories", item: absUrl("/categories") },
      ],
    },
  ];

  return (
    <main className="min-h-full bg-background">
      <JsonLd data={pageLd} />
      <SiteNav />

      {/* Header */}
      <header className="ink-gradient border-b border-gold/30 text-white">
        <div className="mx-auto max-w-7xl px-5 pb-12 pt-10 sm:px-8">
          <nav
            aria-label="Breadcrumb"
            className="mb-4 flex items-center gap-1.5 text-[11px] font-medium text-white/60"
          >
            <Link href="/" className="transition hover:text-gold-soft">
              Home
            </Link>
            <span aria-hidden>›</span>
            <span className="text-gold-soft">Categories</span>
          </nav>

          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-gold-soft">
                Complete Taxonomy · {directoryRows.length} Categories · {populatedCount} Active Desks
              </p>
              <h1 className="mt-2 font-serif-display text-4xl font-semibold tracking-tight sm:text-5xl">
                All Categories &amp; Every Story
              </h1>
              <p className="mt-3 text-sm leading-6 text-white/75 sm:text-base">
                Great ideas come from anywhere — AI infrastructure, policy shifts, biotech breakthroughs,
                space logistics, gaming ecosystems, climate grids, or global security. Explore every desk
                below or browse the complete searchable archive of{" "}
                <strong className="text-white tnum">{allStories.length.toLocaleString("en-US")}</strong>{" "}
                archived stories.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <a
                href="#all-stories"
                className="gold-gradient rounded-sm px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-navy-deep transition hover:-translate-y-0.5"
              >
                Jump to All Stories ↓
              </a>
              <Link
                href="/ideas"
                className="rounded-sm border border-white/25 bg-white/5 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:border-gold hover:text-gold-soft"
              >
                Cross-Category Ideas →
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Complete 18-Category Directory Grid */}
      <section aria-label="Category directory" className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        {/* Featured Free Encyclopedia Callout */}
        <div className="mb-8 flex flex-col justify-between gap-4 rounded-lg border border-gold/40 bg-gradient-to-r from-[#111e37] via-[#0e1a30] to-[#0b1324] p-5 text-white sm:flex-row sm:items-center sm:p-6">
          <div className="max-w-2xl">
            <div className="text-[10.5px] font-bold uppercase tracking-[0.22em] text-gold">
              New Free Public Encyclopedia · Body &amp; Mind
            </div>
            <h2 className="mt-1 font-serif-display text-xl font-semibold text-white sm:text-2xl">
              Health, Symptom &amp; Human Performance Atlas
            </h2>
            <p className="mt-1.5 text-xs leading-5 text-white/75">
              Enter symptoms, tick bites (Lone Star / Alpha-gal), viral YouTube Shorts claims, or
              confidence &amp; leadership challenges to see likelihood bands, critical audits, and
              CDC/NIH-backed protocols.
            </p>
          </div>
          <Link
            href="/health"
            className="gold-gradient shrink-0 rounded-sm px-4 py-2.5 text-center text-xs font-semibold uppercase tracking-[0.14em] text-navy-deep transition hover:brightness-105"
          >
            Open Health &amp; Mind Atlas →
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.24em] text-gold">
            <span className="h-px w-8 bg-gold" />
            All {directoryRows.length} Intelligence Desks
          </div>
          <span className="text-xs text-muted">
            Click a category to filter the archive below or open its dedicated desk page
          </span>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {directoryRows.map((desk) => {
            const isActive = activeCategory === desk.id;
            return (
              <article
                key={desk.id}
                className={`paper-card flex flex-col justify-between p-4 transition ${
                  isActive ? "ring-2 ring-gold" : "paper-card-hover"
                }`}
                style={{ borderTop: `3px solid ${desk.color}` }}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        aria-hidden
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-rule bg-surface-2 text-lg"
                      >
                        {desk.icon}
                      </span>
                      <div>
                        <h2 className="font-serif-display text-lg font-semibold leading-tight text-ink">
                          <Link
                            href={`/category/${desk.slug}`}
                            className="transition hover:text-gold-ink"
                          >
                            {desk.id}
                          </Link>
                        </h2>
                        <p className="text-[11.5px] text-muted">{desk.tagline}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-rule bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold text-ink tnum">
                      {desk.count.toLocaleString("en-US")}
                    </span>
                  </div>

                  {desk.latest ? (
                    <div className="mt-3.5 border-t border-rule pt-3">
                      <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-muted">
                        <span>Latest signal</span>
                        <PostedDate at={desk.latest.publishedAt} />
                      </div>
                      <Link
                        href={storyPath(desk.latest)}
                        className="mt-1 line-clamp-2 block font-serif-display text-[13.5px] font-medium leading-snug text-ink transition hover:text-gold-ink"
                      >
                        {desk.latest.title}
                      </Link>
                    </div>
                  ) : (
                    <p className="mt-3.5 border-t border-rule pt-3 text-xs text-muted">
                      Monitoring live feeds — new signals land automatically every 5 minutes.
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-rule pt-3 text-[11.5px]">
                  <span className="text-muted tnum">
                    {desk.assessedCount} assessed
                  </span>
                  <div className="flex items-center gap-3">
                    <Link
                      href={buildCategoriesHref({ cat: desk.slug, q: query || undefined })}
                      className="font-medium text-ink-soft transition hover:text-gold-ink"
                    >
                      Filter below
                    </Link>
                    <Link
                      href={`/category/${desk.slug}`}
                      className="font-semibold text-gold-ink transition hover:text-ink"
                    >
                      Open desk →
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Complete Paginated All-Stories Feed */}
      <section
        id="all-stories"
        aria-label="All archived stories"
        className="scroll-mt-20 border-t-2 border-ink/80 bg-surface/35 py-10"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.24em] text-gold">
                <span className="h-px w-8 bg-gold" />
                Complete Permanent Archive
              </div>
              <h2 className="mt-2 font-serif-display text-3xl font-semibold text-ink">
                {activeCategory ? `${activeCategory} Stories` : "All Stories Across Every Category"}
              </h2>
              <p className="mt-1 text-sm text-muted tnum">
                Showing {filteredStories.length === 0 ? 0 : startIdx + 1}–
                {Math.min(startIdx + PAGE_SIZE, filteredStories.length)} of{" "}
                {filteredStories.length.toLocaleString("en-US")} matching stories
                {query ? ` for “${query}”` : ""} · Page {currentPage} of {totalPages}
              </p>
            </div>

            <form
              action="/categories#all-stories"
              method="get"
              className="flex w-full max-w-md items-center gap-2"
            >
              {activeSlug ? <input type="hidden" name="cat" value={activeSlug} /> : null}
              <input
                type="search"
                name="q"
                defaultValue={query}
                placeholder="Filter all stories by keyword, company, or source…"
                className="w-full rounded-sm border border-rule bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-muted focus:border-gold focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 rounded-sm bg-navy px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-indigo"
              >
                Filter
              </button>
              {query || activeCategory ? (
                <Link
                  href="/categories#all-stories"
                  className="shrink-0 rounded-sm border border-rule bg-surface px-3 py-2 text-xs font-medium text-ink-soft transition hover:border-gold hover:text-gold-ink"
                >
                  Reset
                </Link>
              ) : null}
            </form>
          </div>

          {/* Active Category Pill Bar */}
          <div className="mt-5 flex flex-wrap gap-1.5 border-b border-rule pb-4">
            <Link
              href={buildCategoriesHref({ q: query || undefined })}
              className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition ${
                !activeCategory
                  ? "bg-navy text-white"
                  : "border border-rule bg-surface text-ink-soft hover:border-gold hover:text-gold-ink"
              }`}
            >
              All <span className="tnum opacity-75">{allStories.length}</span>
            </Link>
            {directoryRows.map((desk) => {
              const selected = activeCategory === desk.id;
              return (
                <Link
                  key={desk.id}
                  href={buildCategoriesHref({ cat: desk.slug, q: query || undefined })}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition ${
                    selected
                      ? "text-white"
                      : "border border-rule bg-surface text-ink-soft hover:border-gold hover:text-gold-ink"
                  }`}
                  style={selected ? { background: desk.color } : undefined}
                >
                  <span
                    aria-hidden
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: selected ? "#fff" : desk.color }}
                  />
                  {desk.id} <span className="tnum opacity-75">{desk.count}</span>
                </Link>
              );
            })}
          </div>

          {/* Story Grid */}
          {pageStories.length > 0 ? (
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {pageStories.map((story) => (
                <PortalCard
                  key={story.id}
                  event={story}
                  variant="tile"
                  likeCount={likeCounts[story.id] ?? 0}
                />
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-md border border-dashed border-rule bg-surface p-12 text-center">
              <p className="font-serif-display text-2xl text-ink">No matching stories found.</p>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted">
                Try clearing your keyword filter or switching to another intelligence category.
              </p>
              <Link
                href="/categories#all-stories"
                className="mt-4 inline-flex rounded-sm bg-navy px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-white"
              >
                Show all stories
              </Link>
            </div>
          )}

          {/* Pagination Controls */}
          {totalPages > 1 ? (
            <nav
              aria-label="Stories pagination"
              className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-rule pt-6"
            >
              <div>
                {currentPage > 1 ? (
                  <Link
                    href={buildCategoriesHref({
                      cat: activeSlug || undefined,
                      q: query || undefined,
                      page: currentPage - 1,
                    })}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-rule bg-surface px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-ink transition hover:border-gold hover:text-gold-ink"
                  >
                    ← Previous
                  </Link>
                ) : (
                  <span className="inline-flex items-center rounded-sm border border-rule/50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted/50">
                    ← Previous
                  </span>
                )}
              </div>

              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted tnum">
                Page {currentPage} of {totalPages}
              </span>

              <div>
                {currentPage < totalPages ? (
                  <Link
                    href={buildCategoriesHref({
                      cat: activeSlug || undefined,
                      q: query || undefined,
                      page: currentPage + 1,
                    })}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-rule bg-surface px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-ink transition hover:border-gold hover:text-gold-ink"
                  >
                    Next →
                  </Link>
                ) : (
                  <span className="inline-flex items-center rounded-sm border border-rule/50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted/50">
                    Next →
                  </span>
                )}
              </div>
            </nav>
          ) : null}
        </div>
      </section>
    </main>
  );
}
