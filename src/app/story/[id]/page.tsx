import Link from "next/link";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { SmartImage } from "@/components/SmartImage";
import { CommentSection } from "@/components/comments/CommentSection";
import { readCommentsForStory } from "@/lib/comments";
import { patchStoryImages, readStory, readArchiveStories } from "@/lib/storyArchive";
import { hydrateImagelessEvents } from "@/lib/feedImage";
import { buildStorySlug, storyPath } from "@/lib/storySlug";
import { isWeakStoryImage } from "@/lib/storyImageQuality";
import { ensureEnriched, isRealAssessment } from "@/lib/enrich";
import { distillStoryBrief } from "@/lib/storyBrief";
import {
  basisLabel,
  storyMetaDescription,
  storyMetaTitle,
} from "@/lib/metaCopy";
import { readIdeasForStory } from "@/lib/ideaStore";
import { ideaPath } from "@/lib/ideaSlug";
import { readReactionsFor } from "@/lib/reactions";
import {
  classifySsrViewer,
  readStoryViewsFor,
  recordStoryView,
} from "@/lib/storyViews";
import { relatedStories } from "@/lib/related";
import { readPerspective } from "@/lib/perspectives";
import { reviewedEdgesForStory } from "@/lib/edgeConfirm";
import { trendsForStory } from "@/lib/trendCrossLinks";
import { WorldReactions } from "@/components/perspectives/WorldReactions";
import { primaryCategory, categoryColor } from "@/lib/categories";
import { SOURCES } from "@/lib/types";
import type { ReportEvent, Topic } from "@/lib/types";
import { topicColor } from "@/components/report/TopicBadge";
import { PostedDate } from "@/components/PostedDate";
import { contributorForCategories } from "@/lib/contributors";
import { JsonLd } from "@/components/JsonLd";
import { absUrl } from "@/lib/siteUrl";
import { clampMetaText, DEFAULT_OG_IMAGE } from "@/lib/seoMeta";
import { categorySlug } from "@/lib/themes";
import { StoryPostView, type StoryViewMode } from "@/components/story/StoryPostView";
import { GoogleAdSlot } from "@/components/ads/GoogleAdSlot";
import { readAdSenseConfig } from "@/lib/adsense";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string | string[]; ref?: string | string[] }>;
};

const UNLICENSED_NOTICE =
  "We keep the publisher's headline, an optional feed thumbnail and short teaser, and link directly to the original article — our synthesis and insights are written in our own words and we never store or republish publisher full text.";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const story = await readStory(id);
  if (!story) return { title: "Story not found — Navigators Insights" };
  const hasAssessment = isRealAssessment(story.enrichment);
  const primaryDesk = primaryCategory(story.categories);
  const pageTitle = storyMetaTitle(story.title, { desk: primaryDesk, hasAssessment });
  const description = clampMetaText(
    storyMetaDescription({
      title: story.title,
      sourceLabel: SOURCES[story.source]?.label ?? story.source,
      publishedAt: story.publishedAt,
      excerpt: story.excerpt,
      assessmentSummary: story.enrichment?.summary,
      hasAssessment,
    }),
    160,
  );
  const previewImage = isWeakStoryImage(story.imageUrl) ? undefined : story.imageUrl;
  const ogImageUrl = previewImage
    ? `/api/img?u=${encodeURIComponent(previewImage)}`
    : DEFAULT_OG_IMAGE;
  const canonicalPath = storyPath(story);
  return {
    title: pageTitle,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      title: pageTitle,
      description,
      type: "article",
      url: canonicalPath,
      publishedTime: new Date(story.publishedAt).toISOString(),
      siteName: "Navigators Insights",
      images: [{ url: ogImageUrl, width: 1200, height: 630, alt: story.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function StoryPage({ params, searchParams }: Props) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const story = await readStory(id);
  if (!story) notFound();

  const expectedSlug = buildStorySlug(story);
  if (id !== expectedSlug) {
    const qs = new URLSearchParams();
    const rawViewParam = Array.isArray(sp?.view) ? sp.view[0] : sp?.view;
    const rawRefParam = Array.isArray(sp?.ref) ? sp.ref[0] : sp?.ref;
    if (rawViewParam) qs.set("view", rawViewParam);
    if (rawRefParam) qs.set("ref", rawRefParam);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    permanentRedirect(`/story/${expectedSlug}${suffix}`);
  }

  const rawView = Array.isArray(sp?.view) ? sp.view[0] : sp?.view;
  // 6D (Causal Ripple Flow) is strictly the default; 6F (Paper Dossier) opens via toggle or ?view=paper.
  const initialMode: StoryViewMode = rawView === "paper" || rawView === "6f" ? "6f" : "6d";

  const meta = SOURCES[story.source] ?? { label: story.source, accent: "#394f7d" };
  const contributor = contributorForCategories(story.categories);
  const all = await readArchiveStories();
  let heroImage =
    all.find((s) => s.id === story.id)?.imageUrl ??
    (isWeakStoryImage(story.imageUrl) ? undefined : story.imageUrl);

  // If a story (such as a Digg cluster or text-only RSS item) lacks a photo,
  // hydrate it on demand with a bounded 4.5s timeout and persist to the archive.
  if (!heroImage) {
    try {
      const resolved = await Promise.race([
        hydrateImagelessEvents([
          { id: story.id, url: story.url, source: story.source, title: story.title },
        ]),
        new Promise<{ id: string; imageUrl: string }[]>((r) => setTimeout(() => r([]), 4_500)),
      ]);
      const foundUrl = resolved[0]?.imageUrl;
      if (foundUrl && !isWeakStoryImage(foundUrl)) {
        heroImage = foundUrl;
        await patchStoryImages([{ id: story.id, imageUrl: foundUrl }]).catch(() => undefined);
      }
    } catch {
      // non-fatal — editorial desk plate remains as fallback
    }
  }

  const primaryDesk = primaryCategory(story.categories);
  const storyCanonical = absUrl(storyPath(story));
  const storyDesc = storyMetaDescription({
    title: story.title,
    sourceLabel: meta.label,
    publishedAt: story.publishedAt,
    excerpt: story.excerpt,
    assessmentSummary: story.enrichment?.summary,
    hasAssessment: isRealAssessment(story.enrichment),
  });

  const seoHeadline = storyMetaTitle(story.title, {
    desk: primaryDesk,
    hasAssessment: isRealAssessment(story.enrichment),
  });
  const articleLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: seoHeadline,
    description: storyDesc,
    datePublished: new Date(story.publishedAt).toISOString(),
    dateModified: new Date(story.updatedAt || story.enrichment?.generatedAt || story.publishedAt).toISOString(),
    mainEntityOfPage: { "@type": "WebPage", "@id": storyCanonical },
    url: storyCanonical,
    articleSection: primaryDesk,
    keywords: story.topics.join(", "),
    isBasedOn: story.url,
    author: { "@type": "Person", name: contributor.name },
    publisher: {
      "@type": "Organization",
      name: "Navigators Insights",
      url: absUrl("/"),
    },
    image: [
      heroImage
        ? absUrl(`/api/img?u=${encodeURIComponent(heroImage)}`)
        : absUrl(DEFAULT_OG_IMAGE),
    ],
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
      { "@type": "ListItem", position: 2, name: "Categories", item: absUrl("/categories") },
      {
        "@type": "ListItem",
        position: 3,
        name: primaryDesk,
        item: absUrl(`/category/${categorySlug(primaryDesk)}`),
      },
      { "@type": "ListItem", position: 4, name: story.title, item: storyCanonical },
    ],
  };

  return (
    <main className="min-h-full bg-background">
      <JsonLd data={[articleLd, breadcrumbLd]} />
      <SiteNav />
      <Suspense fallback={<StorySkeleton title={story.title} contributorName={contributor.name} />}>
        <StoryResolvedShell
          story={story}
          all={all}
          heroImage={heroImage}
          initialMode={initialMode}
        />
      </Suspense>
    </main>
  );
}

async function StoryResolvedShell({
  story,
  all,
  heroImage,
  initialMode,
}: {
  story: ReportEvent;
  all: ReportEvent[];
  heroImage?: string;
  initialMode: StoryViewMode;
}) {
  const meta = SOURCES[story.source] ?? { label: story.source, accent: "#394f7d" };
  const contributor = contributorForCategories(story.categories);
  const primaryDesk = primaryCategory(story.categories);
  const deskColor = categoryColor(primaryDesk);

  // Record non-human crawler/AI-agent/CLI views server-side on SSR (prefetches
  // are ignored, and human browsers record once on client mount via
  // POST /api/stories/[id]/view so there is zero double-counting).
  const reqHeaders = await headers();
  const ssrViewer = classifySsrViewer(reqHeaders);

  // Bounded enrichment (0ms when already cached; capped at 10s when unassessed).
  const [enrichment, ideas, reactionCounts, initialViews, initialComments, perspective, rawEdges, rawWire, adSense] =
    await Promise.all([
      ensureEnriched(story, 10_000),
      readIdeasForStory(story.id),
      readReactionsFor(story.id),
      ssrViewer === "nonHuman"
        ? recordStoryView(story.id, "nonHuman")
        : readStoryViewsFor(story.id),
      readCommentsForStory(story.id),
      readPerspective(story.id),
      reviewedEdgesForStory(story, all, 5),
      trendsForStory(story, "global"),
      readAdSenseConfig(),
    ]);

  const brief = distillStoryBrief({ ...story, enrichment });
  const edges = rawEdges.filter((e) => e.to !== story.id);
  const edgeIds = new Set(edges.map((e) => e.to));
  const related = relatedStories(story, all, 8).filter((r) => !edgeIds.has(r.story.id)).slice(0, 4);
  const others =
    related.length > 0
      ? related.map((r) => r.story)
      : all.filter((s) => s.id !== story.id && !edgeIds.has(s.id)).slice(0, 4);

  const seenWire = new Set<string>();
  const wire = rawWire.filter((t) => {
    const k = `${t.rank}|${t.title.toLowerCase()}`;
    if (seenWire.has(k)) return false;
    seenWire.add(k);
    return true;
  });

  const hasSecondaryPulse =
    (story.revisions?.length ?? 0) > 0 ||
    Boolean(story.socialPulse) ||
    Boolean(perspective) ||
    edges.length > 0 ||
    wire.length > 0;

  const ideasNode =
    ideas.length > 0 ? (
      <div className="pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12.5px] opacity-80">
            Startup &amp; product angles distilled from this dispatch.
          </p>
          <Link
            href="/ideas#ideas"
            className="gold-gradient rounded-sm px-3 py-1.5 text-[11.5px] font-semibold text-navy-deep transition hover:-translate-y-0.5"
          >
            Open full idea engine →
          </Link>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {ideas.slice(0, 4).map((idea) => (
            <article key={idea.id} className="paper-card flex flex-col p-4">
              <h3 className="font-serif-display text-[16px] font-semibold leading-snug text-ink">
                <Link href={ideaPath(idea)} className="transition hover:text-gold-ink hover:underline">
                  {idea.title}
                </Link>
              </h3>
              <p className="mt-2 text-[13px] font-medium leading-6 text-ink">
                <span className="font-semibold uppercase tracking-[0.08em] text-gold">Problem · </span>
                {idea.problem}
              </p>
              <p className="mt-2 line-clamp-3 text-[12.5px] leading-5 text-ink-soft">
                {idea.description}
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {idea.audience ? (
                    <span className="rounded-full border border-rule bg-background px-2 py-0.5 text-[10.5px] text-ink-soft">
                      For: {idea.audience}
                    </span>
                  ) : null}
                  {typeof idea.novelty === "number" ? (
                    <span className="tnum rounded-full border border-rule bg-background px-2 py-0.5 text-[10.5px] text-ink-soft">
                      Novelty {idea.novelty}
                    </span>
                  ) : null}
                  {typeof idea.feasibility === "number" ? (
                    <span className="tnum rounded-full border border-rule bg-background px-2 py-0.5 text-[10.5px] text-ink-soft">
                      Build {idea.feasibility}
                    </span>
                  ) : null}
                </div>
                <Link
                  href={ideaPath(idea)}
                  className="text-[11.5px] font-semibold text-gold-ink hover:underline"
                >
                  Open Blueprint →
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    ) : null;

  const pulseNode = hasSecondaryPulse ? (
    <div className="space-y-5 pt-2">
      {(story.revisions?.length ?? 0) > 0 ? (
        <section className="rounded-md border border-amber-500/40 bg-amber-500/[0.06] p-4">
          <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-500">
            <span aria-hidden>⟳</span> Correction log — the source updated this story
          </h3>
          <ol className="mt-2.5 space-y-2">
            {[...story.revisions!].reverse().map((rev, i) => (
              <li key={i} className="text-[13px] leading-6">
                <span className="tnum mr-2 text-[11px] uppercase tracking-[0.12em] opacity-70">
                  {new Date(rev.notedAt).toLocaleString("en-US", {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
                <span className="line-through opacity-60">{rev.previousTitle}</span>
                <span aria-hidden className="mx-2 text-amber-500">→</span>
                <span className="font-medium">{rev.newTitle}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {story.socialPulse ? (
        <section className="rounded-md border border-gold/40 bg-gold/[0.06] p-4">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
            Winning on {story.socialPulse.platform}
            {story.socialPulse.score != null ? ` · ${story.socialPulse.score.toLocaleString("en-US")}` : ""}
          </h3>
          {story.socialPulse.reactions.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {story.socialPulse.reactions.map((reaction, i) => (
                <li key={`${reaction.author}-${i}`} className="text-[13px] leading-6">
                  <span className="font-semibold">{reaction.author}</span>
                  <span className="opacity-60"> — </span>
                  {reaction.text}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      <WorldReactions
        record={perspective}
        edges={edges}
        edgeStories={
          new Map(all.map((s) => [s.id, { id: s.id, title: s.title, url: s.url, publishedAt: s.publishedAt }]))
        }
      />

      {wire.length > 0 ? (
        <section className="rounded-md border border-gold/40 bg-gold/[0.05] p-4">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
            <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-red-500" />
            On the Wire
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {wire.slice(0, 4).map((t) => (
              <Link
                key={t.key}
                href={t.href}
                title={`Matched on: ${t.matchedOn.join(", ")} · #${t.rank} on the ${t.geo.toUpperCase()} board`}
                className="group inline-flex max-w-full items-center gap-2 rounded-full border border-gold/50 bg-background px-3 py-1.5 transition hover:bg-gold/10"
              >
                <span className="tnum text-[11px] font-semibold text-gold">#{t.rank}</span>
                <span className="truncate text-[12.5px] font-medium text-ink group-hover:text-indigo">
                  {t.title}
                </span>
                <span className="shrink-0 text-[10px] uppercase tracking-[0.1em] text-muted">
                  {t.momentum}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  ) : null;

  const commentsNode = (
    <CommentSection
      storyId={story.id}
      storyTitle={story.title}
      initialComments={initialComments}
      contributor={contributor}
    />
  );

  const storyAdSlot =
    adSense.enabled && adSense.clientId && adSense.slots.articleFooter ? (
      <GoogleAdSlot
        clientId={adSense.clientId}
        slotId={adSense.slots.articleFooter}
        format="auto"
      />
    ) : null;

  const relatedNode =
    others.length > 0 || storyAdSlot ? (
      <section className="pt-2">
        {storyAdSlot}
        {others.length > 0 ? (
          <>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] opacity-70">
              {related.length > 0 ? "Related signals" : "More stories"}
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {others.map((other) => {
                const desk = primaryCategory(other.categories);
                const accent = categoryColor(desk);
                return (
                  <Link
                    key={other.id}
                    href={storyPath(other)}
                    className="paper-card paper-card-hover group flex gap-3 p-3"
                  >
                    <SmartImage
                      src={other.imageUrl}
                      alt=""
                      className="h-16 w-24 shrink-0 object-cover"
                      fallbackLabel={desk}
                      fallbackAccent={accent}
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-[0.14em]" style={{ color: accent }}>
                        {desk} · <PostedDate at={other.publishedAt} className="normal-case tracking-normal" />
                      </div>
                      <h3 className="mt-1 font-serif-display text-sm font-semibold leading-snug text-ink line-clamp-2">
                        {other.title}
                      </h3>
                    </div>
                  </Link>
                );
              })}
            </div>
          </>
        ) : null}
      </section>
    ) : null;

  return (
    <StoryPostView
      initialMode={initialMode}
      story={{
        id: story.id,
        title: story.title,
        url: story.url,
        publishedAt: story.publishedAt,
        score: story.score,
        contentBasisLabel: basisLabel(story.contentBasis),
        primaryDesk,
        deskColor,
        topics: story.topics.map((t) => ({
          name: t,
          slug: t.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          color: topicColor(t as Topic),
        })),
        impacts: story.impacts,
        sourceLabel: meta.label,
        alsoOnLabels: (story.alsoOn ?? []).map((sid) => SOURCES[sid]?.label ?? sid),
        heroImage,
        revisionCount: story.revisions?.length ?? 0,
      }}
      brief={brief}
      contributor={contributor}
      reactionCounts={reactionCounts}
      initialViews={{
        total: initialViews.total,
        human: initialViews.human,
        nonHuman: initialViews.nonHuman,
      }}
      ideasCount={ideas.length}
      commentCount={initialComments.length}
      hasSecondaryPulse={hasSecondaryPulse}
      ideasNode={ideasNode}
      pulseNode={pulseNode}
      commentsNode={commentsNode}
      relatedNode={relatedNode}
      provenanceNotice={UNLICENSED_NOTICE}
    />
  );
}

function StorySkeleton({ title, contributorName }: { title: string; contributorName: string }) {
  return (
    <div className="min-h-screen bg-[#0B1220] px-5 py-12 text-white sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E4C78A]">
          Preparing Causal Flow brief · {contributorName}
        </div>
        <div className="mt-3 font-serif-display text-3xl font-semibold text-white sm:text-4xl">
          {title}
        </div>
        <div className="mt-8 space-y-4">
          <div className="h-40 animate-pulse rounded-md border border-[#243450] bg-[#111B2E]" />
          <div className="grid gap-4 md:grid-cols-2">
            <div className="h-44 animate-pulse rounded-md border border-amber-500/20 bg-[#1B1722]" />
            <div className="h-44 animate-pulse rounded-md border border-emerald-500/20 bg-[#122026]" />
          </div>
          <div className="h-32 animate-pulse rounded-md border border-[#D6B16A]/30 bg-[#142034]" />
        </div>
      </div>
    </div>
  );
}
