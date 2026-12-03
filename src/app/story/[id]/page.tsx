import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { SmartImage } from "@/components/SmartImage";
import { ReactionsBar } from "@/components/ReactionsBar";
import { CommentSection } from "@/components/comments/CommentSection";
import { readCommentsForStory } from "@/lib/comments";
import { readStory, readArchiveStories } from "@/lib/storyArchive";
import { isWeakStoryImage } from "@/lib/storyImageQuality";
import { ensureEnriched, isRealAssessment } from "@/lib/enrich";
import { distillStoryBrief } from "@/lib/storyBrief";
import {
  basisLabel,
  storyMetaDescription,
  storyMetaTitle,
} from "@/lib/metaCopy";
import { readIdeasForStory } from "@/lib/ideaStore";
import { readReactionsFor } from "@/lib/reactions";
import { relatedStories } from "@/lib/related";
import { readPerspective } from "@/lib/perspectives";
import { reviewedEdgesForStory } from "@/lib/edgeConfirm";
import { trendsForStory } from "@/lib/trendCrossLinks";
import { WorldReactions } from "@/components/perspectives/WorldReactions";
import { primaryCategory, categoryColor } from "@/lib/categories";
import { SOURCES } from "@/lib/types";
import type { Topic } from "@/lib/types";
import { topicColor } from "@/components/report/TopicBadge";
import { ContributorByline, ContributorProfile } from "@/components/ContributorByline";
import { PostedDate } from "@/components/PostedDate";
import { contributorForCategories } from "@/lib/contributors";
import { JsonLd } from "@/components/JsonLd";
import { absUrl } from "@/lib/siteUrl";
import { categorySlug } from "@/lib/themes";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const story = await readStory(id);
  if (!story) return { title: "Story not found — Navigators Insights" };
  // The description is built from our assessment only when we truly have one,
  // and otherwise from the publisher's teaser or a neutral dateline — never
  // from the classifier's dek, which could read
  // "Our take: … Headline only; not an article body." and turned every social
  // card into an advertisement for the article we did not have.
  const description = storyMetaDescription({
    title: story.title,
    sourceLabel: SOURCES[story.source]?.label ?? story.source,
    publishedAt: story.publishedAt,
    excerpt: story.excerpt,
    assessmentSummary: story.enrichment?.summary,
    hasAssessment: isRealAssessment(story.enrichment),
  });
  // Social previews skip the same publisher chrome the cards reject.
  const previewImage = isWeakStoryImage(story.imageUrl) ? undefined : story.imageUrl;
  return {
    title: storyMetaTitle(story.title),
    description,
    alternates: { canonical: `/story/${story.id}` },
    openGraph: {
      title: story.title,
      description,
      type: "article",
      url: `/story/${story.id}`,
      publishedTime: new Date(story.publishedAt).toISOString(),
      siteName: "Navigators Insights",
      ...(previewImage ? { images: [{ url: `/api/img?u=${encodeURIComponent(previewImage)}` }] } : {}),
    },
    twitter: {
      card: previewImage ? "summary_large_image" : "summary",
      title: story.title,
      description,
      ...(previewImage ? { images: [`/api/img?u=${encodeURIComponent(previewImage)}`] } : {}),
    },
  };
}

export default async function StoryPage({ params }: Props) {
  const { id } = await params;
  const story = await readStory(id);
  if (!story) notFound();

  const meta = SOURCES[story.source] ?? { label: story.source, accent: "#394f7d" };
  const contributor = contributorForCategories(story.categories);
  const all = await readArchiveStories();
  // Cards drop brand marks and repeated images; the hero follows the same rule.
  const heroImage = all.find((s) => s.id === story.id)?.imageUrl;
  const perspective = await readPerspective(story.id);
  const rawEdges = await reviewedEdgesForStory(story, all, 5);
  const edges = rawEdges.filter((e) => e.to !== story.id);
  const edgeIds = new Set(edges.map((e) => e.to));
  const related = relatedStories(story, all, 8).filter((r) => !edgeIds.has(r.story.id)).slice(0, 4);
  const others =
    related.length > 0
      ? related.map((r) => r.story)
      : all.filter((s) => s.id !== story.id && !edgeIds.has(s.id)).slice(0, 4);
  const rawWire = await trendsForStory(story, "global");
  const seenWire = new Set<string>();
  const wire = rawWire.filter((t) => {
    const k = `${t.rank}|${t.title.toLowerCase()}`;
    if (seenWire.has(k)) return false;
    seenWire.add(k);
    return true;
  });

  const primaryDesk = primaryCategory(story.categories);
  const storyCanonical = absUrl(`/story/${story.id}`);
  const storyDesc = storyMetaDescription({
    title: story.title,
    sourceLabel: meta.label,
    publishedAt: story.publishedAt,
    excerpt: story.excerpt,
    assessmentSummary: story.enrichment?.summary,
    hasAssessment: isRealAssessment(story.enrichment),
  });
  const articleLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: story.title,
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
    ...(heroImage ? { image: [absUrl(`/api/img?u=${encodeURIComponent(heroImage)}`)] } : {}),
  };
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
      {
        "@type": "ListItem",
        position: 2,
        name: primaryDesk,
        item: absUrl(`/category/${categorySlug(primaryDesk)}`),
      },
      { "@type": "ListItem", position: 3, name: story.title, item: storyCanonical },
    ],
  };

  return (
    <main className="min-h-full bg-background">
      <JsonLd data={[articleLd, breadcrumbLd]} />
      <SiteNav />

      {/* Story hero */}
      <header className="relative overflow-hidden bg-navy-deep text-white">
        <div className="absolute inset-0 opacity-45">
          <SmartImage
            src={heroImage}
            alt=""
            className="h-full w-full object-cover"
            fallbackLabel={primaryCategory(story.categories)}
            fallbackAccent={categoryColor(primaryCategory(story.categories))}
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-navy-deep via-navy-deep/80 to-navy-deep/30" />
        <div className="relative mx-auto max-w-4xl px-5 pb-12 pt-14 sm:px-8">
          <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.16em]">
            <span
              className="inline-flex items-center rounded-sm px-2 py-1 font-semibold text-white"
              style={{ background: categoryColor(primaryCategory(story.categories)) }}
            >
              {primaryCategory(story.categories)}
            </span>
            <span className="text-white/60">
              <PostedDate at={story.publishedAt} withTime className="text-white/60" />
            </span>
            {(story.revisions?.length ?? 0) > 0 ? (
              <span
                className="inline-flex items-center gap-1.5 rounded-sm bg-amber-400/20 px-2 py-1 font-semibold text-amber-300"
                title={`The source rewrote this story ${story.revisions!.length} time(s) after we archived it — see the correction log below.`}
              >
                ⟳ Updated
              </span>
            ) : null}
            {story.score != null && story.score > 0 ? (
              <span className="text-white/60">▲ {story.score.toLocaleString("en-US")}</span>
            ) : null}
          </div>
          <h1 className="mt-4 font-serif-display text-3xl font-semibold leading-tight text-balance sm:text-5xl">
            {story.title}
          </h1>
          {story.topics.length > 0 ? (
            <div className="mt-5 flex flex-wrap gap-1.5">
              {story.topics.map((t) => (
                <Link
                  key={t}
                  href={`/topics/${t.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                  className="rounded-full border border-white/20 px-2.5 py-1 text-[10px] font-medium transition hover:border-gold hover:text-gold"
                  style={{ color: topicColor(t as Topic) }}
                >
                  {t}
                </Link>
              ))}
            </div>
          ) : null}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <ContributorByline contributor={contributor} compact onDark postedAt={story.publishedAt} />
            <a
              href={story.url}
              target="_blank"
              rel="noopener noreferrer"
              className="gold-gradient inline-flex items-center gap-2 rounded-sm px-5 py-3 text-sm font-semibold text-navy-deep shadow-lg transition hover:-translate-y-0.5"
            >
              Read the original at {meta.label} ↗
            </a>
            <ReactionsBar
              storyId={story.id}
              initialCounts={await readReactionsFor(story.id)}
            />
            <Link
              href="/#river"
              className="inline-flex items-center gap-2 rounded-sm border border-white/20 px-5 py-3 text-sm text-white/80 transition hover:border-gold hover:text-gold"
            >
              ← Back to the river
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8">
        {/* Fast 25-second Executive Story + Navigators Insights brief (above the fold) */}
        <Suspense fallback={<AnalysisSkeleton contributor={contributor} />}>
          <AssessmentPanel storyId={story.id} contributor={contributor} />
        </Suspense>

        {/* Ideas the engine has already sparked from this story — the full,
            filterable board lives on /ideas#board. */}
        <Suspense fallback={null}>
          <StoryIdeas storyId={story.id} storyTitle={story.title} />
        </Suspense>

        <ContributorProfile contributor={contributor} />

        {/* Correction log — transparency when a source rewrites its story */}
        {(story.revisions?.length ?? 0) > 0 ? (
          <section className="mt-8 rounded-md border border-amber-500/40 bg-amber-500/[0.05] p-5">
            <h2 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-700">
              <span aria-hidden>⟳</span> Correction log — the source updated this story
            </h2>
            <ol className="mt-3 space-y-2.5">
              {[...story.revisions!].reverse().map((rev, i) => (
                <li key={i} className="text-[13px] leading-6 text-ink">
                  <span className="tnum mr-2 text-[11px] uppercase tracking-[0.12em] text-muted">
                    {new Date(rev.notedAt).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <span className="text-muted line-through">{rev.previousTitle}</span>
                  <span aria-hidden className="mx-2 text-amber-700">→</span>
                  <span className="font-medium">{rev.newTitle}</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-[11px] text-muted">
              We never edit source headlines; when a publisher rewrites one, the previous version
              is preserved here so the record stays honest.
            </p>
          </section>
        ) : null}

        {story.socialPulse ? (
          <section className="mt-8 rounded-md border border-gold/40 bg-gold/[0.06] p-5">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
              Winning on {story.socialPulse.platform}
              {story.socialPulse.score != null ? ` · ${story.socialPulse.score.toLocaleString("en-US")}` : ""}
            </h2>
            <p className="mt-1 text-[12px] text-muted">
              Audience context for ideas — a few top reactions, not a comment dump.
            </p>
            {story.socialPulse.reactions.length > 0 ? (
              <ul className="mt-3 space-y-2.5">
                {story.socialPulse.reactions.map((reaction, i) => (
                  <li key={`${reaction.author}-${i}`} className="text-[13.5px] leading-6 text-ink">
                    <span className="font-semibold text-ink-soft">{reaction.author}</span>
                    <span className="text-muted"> — </span>
                    {reaction.text}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[13px] text-muted">
                This is already winning on {story.socialPulse.platform}. Top reactions attach when we generate ideas.
              </p>
            )}
          </section>
        ) : null}

        {/* What the world is saying — perspectives room (capture + synthesis + typed edges) */}
        <WorldReactions
          record={perspective}
          edges={edges}
          edgeStories={new Map(all.map((s) => [s.id, { id: s.id, title: s.title, url: s.url, publishedAt: s.publishedAt }]))}
        />

        {/* On the Wire — this story's live trending board presence (Trends plan §11).
            Matched by real token overlap; chips carry the matched-on label. */}
        {wire.length > 0 ? (
          <section className="mt-10 rounded-md border border-gold/40 bg-gold/[0.05] p-5">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-red-500" />
              On the Wire
            </div>
            <p className="mt-2 text-[12.5px] leading-5 text-ink-soft">
              This story touches what the world is watching right now —
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {wire.slice(0, 4).map((t) => (
                <Link
                  key={t.key}
                  href={t.href}
                  title={`Matched on: ${t.matchedOn.join(", ")} · #${t.rank} on the ${t.geo.toUpperCase()} board`}
                  className="group inline-flex max-w-full items-center gap-2 rounded-full border border-gold/50 bg-background px-3 py-1.5 transition hover:bg-gold/10"
                >
                  <span className="tnum text-[11px] font-semibold text-gold">#{t.rank}</span>
                  <span className="truncate text-[12.5px] font-medium text-ink group-hover:text-indigo">{t.title}</span>
                  <span className="shrink-0 text-[10px] uppercase tracking-[0.1em] text-muted">{t.momentum}</span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {/* Comments — moderated, with the house contributor replying in character */}
        <CommentSection
          storyId={story.id}
          storyTitle={story.title}
          initialComments={await readCommentsForStory(story.id)}
          contributor={contributor}
        />

        {/* Related stories — scored by shared topics/categories/tokens/syndication */}
        {others.length > 0 ? (
          <section className="mt-10 border-t border-rule pt-6">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">
              {related.length > 0 ? "Related stories" : "More stories"}
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {others.map((other) => {
                const desk = primaryCategory(other.categories);
                const accent = categoryColor(desk);
                return (
                  <Link
                    key={other.id}
                    href={`/story/${other.id}`}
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
          </section>
        ) : null}

        {/* Subtle rights & provenance note at bottom (never blocks story comprehension) */}
        <p className="mt-10 border-t border-rule pt-4 text-[11.5px] leading-5 text-muted">
          <strong className="text-ink-soft">Provenance &amp; rights:</strong> {UNLICENSED_NOTICE}
        </p>
      </div>
    </main>
  );
}

const UNLICENSED_NOTICE =
  "We keep the publisher's headline, an optional feed thumbnail and short teaser, and link directly to the original article — our synthesis and insights are written in our own words and we never store or republish publisher full text.";

async function AssessmentPanel({
  storyId,
  contributor,
}: {
  storyId: string;
  contributor: ReturnType<typeof contributorForCategories>;
}) {
  const fresh = await readStory(storyId);
  if (!fresh) return null;
  const enrichment = await ensureEnriched(fresh);
  const brief = distillStoryBrief({ ...fresh, enrichment });
  const sourceLabel = SOURCES[fresh.source]?.label ?? fresh.source;
  const alsoOnLabels = (fresh.alsoOn ?? []).map((id) => SOURCES[id]?.label ?? id);
  void contributor;

  return (
    <div className="space-y-5">
      {/* Part 1: Complete story in ~25 seconds */}
      <section className="rounded-md border border-rule bg-surface p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-ink">
            <span className="text-gold tnum">01</span> The full story
          </h2>
          <span className="rounded-full border border-rule bg-surface-2 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
            {brief.scanTimeLabel} · {basisLabel(fresh.contentBasis)}
          </span>
        </div>

        <p className="mt-4 font-serif-display text-lg leading-8 text-ink">
          {brief.storySummary}
        </p>

        {brief.keyFacts.length > 0 ? (
          <div className="mt-5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
              Key facts
            </div>
            <ul className="mt-2 space-y-2">
              {brief.keyFacts.map((point, i) => (
                <li key={i} className="flex gap-2.5 text-[13.5px] leading-6 text-ink">
                  <span className="mt-0.5 shrink-0 whitespace-nowrap text-xs font-semibold text-gold tnum">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {brief.publisherExcerpt ? (
          <blockquote className="mt-5 border-l-2 border-gold/60 bg-surface-2/60 px-4 py-3 text-[13px] leading-6 text-ink-soft">
            “{brief.publisherExcerpt}”
            <span className="mt-1 block text-[10px] uppercase tracking-[0.12em] text-muted">
              Publisher feed teaser · {sourceLabel}
            </span>
          </blockquote>
        ) : null}

        {/* Zero-duplication signal provenance strip */}
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-rule pt-4 text-[11.5px] text-muted">
          <span>
            Source:{" "}
            <a
              href={fresh.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-indigo underline decoration-gold/50 underline-offset-4 hover:text-gold"
            >
              {sourceLabel} ↗
            </a>
          </span>
          {alsoOnLabels.length > 0 ? (
            <span>Also covered by: {alsoOnLabels.join(", ")}</span>
          ) : null}
          {fresh.impacts.length > 0 ? (
            <span className="flex flex-wrap items-center gap-1.5">
              Impact:
              {fresh.impacts.map((d) => (
                <span
                  key={d}
                  className="rounded-sm border border-rule bg-background px-2 py-0.5 text-[10.5px] text-ink-soft"
                >
                  {d}
                </span>
              ))}
            </span>
          ) : null}
        </div>

        {brief.entities.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {brief.entities.map((entity) => (
              <span
                key={entity}
                className="rounded-full border border-rule bg-background px-2.5 py-0.5 text-[11px] text-ink-soft"
              >
                {entity}
              </span>
            ))}
          </div>
        ) : null}
      </section>

      {/* Part 2: Navigators Insights — high-leverage founder & builder playbook */}
      <section className="rounded-md border border-gold/40 bg-gradient-to-br from-surface to-surface-2 p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
            <span className="tnum">02</span> Navigators insights · founder playbook
          </h2>
          <span
            className={`rounded-full px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.1em] ${
              brief.hasAI
                ? "bg-emerald-600/15 text-emerald-400"
                : "bg-surface-3 text-muted"
            }`}
          >
            {brief.hasAI
              ? "AI editorial synthesis"
              : "Desk signal framework · AI read queued"}
          </span>
        </div>

        {brief.hasAI ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {brief.sentiment ? <SentimentChip sentiment={brief.sentiment} /> : null}
            {brief.impactScore != null ? (
              <span className="inline-flex items-center gap-2 rounded-sm border border-rule bg-background px-2.5 py-1">
                <span className="text-[10px] uppercase tracking-[0.12em] text-muted">Impact</span>
                <span className="h-1.5 w-16 overflow-hidden rounded-full bg-surface-3">
                  <span
                    className="block h-full rounded-full bg-gradient-to-r from-indigo to-gold"
                    style={{ width: `${brief.impactScore}%` }}
                  />
                </span>
                <span className="text-xs font-semibold text-ink tnum">{brief.impactScore}</span>
              </span>
            ) : null}
            {brief.confidence ? (
              <span className="rounded-sm border border-rule bg-background px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-muted">
                Confidence: {brief.confidence}
              </span>
            ) : null}
          </div>
        ) : null}

        <div className="mt-4 rounded-sm border-l-4 border-indigo bg-indigo/[0.06] p-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-indigo">
            Why it matters (90-day impact)
          </div>
          <p className="mt-1.5 text-[14px] leading-6 text-ink">{brief.whyItMatters}</p>
        </div>

        <div className="mt-3.5 rounded-sm border-l-4 border-gold bg-gold/[0.07] p-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold">
            Builder move — concrete next step
          </div>
          <p className="mt-1.5 text-[13.5px] leading-6 text-ink">{brief.builderMove}</p>
        </div>

        {brief.watchSignals.length > 0 ? (
          <div className="mt-4 rounded-sm border border-dashed border-gold/40 bg-background/50 p-4">
            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
              What to watch next
            </div>
            <ul className="mt-2 space-y-1.5">
              {brief.watchSignals.map((watch, i) => (
                <li key={i} className="flex gap-2 text-[13px] leading-6 text-ink">
                  <span aria-hidden className="text-gold">▸</span>
                  <span>{watch}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <p className="mt-4 border-t border-rule pt-3 text-[10px] uppercase tracking-[0.14em] text-muted">
          {brief.hasAI && brief.generatedAt
            ? `Synthesized ${new Date(brief.generatedAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })} · written in our own words from ${basisLabel(fresh.contentBasis).toLowerCase()}`
            : `Rapid desk guidance based on ${basisLabel(fresh.contentBasis).toLowerCase()} · deeper AI synthesis updates automatically on schedule`}
        </p>
      </section>
    </div>
  );
}

/**
 * Ideas the engine distilled from this story, presented like the /ideas board:
 * title, problem lead, what it is, who it's for, why now — with the spark
 * link to the full idea engine for the rest.
 */
async function StoryIdeas({ storyId, storyTitle }: { storyId: string; storyTitle: string }) {
  const ideas = await readIdeasForStory(storyId);
  if (ideas.length === 0) return null;

  return (
    <section className="mt-6 rounded-md border border-indigo/40 bg-gradient-to-br from-surface to-surface-2 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo">
          <span aria-hidden>💡</span> Ideas sparked by this story
          <span className="tnum text-muted">({ideas.length})</span>
        </h2>
        <Link
          href="/ideas#ideas"
          className="gold-gradient rounded-sm px-3.5 py-2 text-[12px] font-semibold text-navy-deep transition hover:-translate-y-0.5"
        >
          Open the idea engine ({ideas.length} sparked so far) →
        </Link>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {ideas.slice(0, 4).map((idea) => (
          <article key={idea.id} className="paper-card paper-card-hover flex flex-col p-4">
            <h3 className="font-serif-display text-[16px] font-semibold leading-snug text-ink">{idea.title}</h3>
            <p className="mt-2 text-[13px] font-medium leading-6 text-ink">
              <span className="font-semibold uppercase tracking-[0.08em] text-gold">Problem · </span>
              {idea.problem}
            </p>
            <p className="mt-2 line-clamp-3 text-[12.5px] leading-5 text-ink-soft">{idea.description}</p>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {idea.audience ? (
                <span className="rounded-full border border-rule bg-background px-2 py-0.5 text-[10.5px] text-ink-soft">For: {idea.audience}</span>
              ) : null}
              {typeof idea.novelty === "number" ? (
                <span className="tnum rounded-full border border-rule bg-background px-2 py-0.5 text-[10.5px] text-ink-soft">Novelty {idea.novelty}</span>
              ) : null}
              {typeof idea.feasibility === "number" ? (
                <span className="tnum rounded-full border border-rule bg-background px-2 py-0.5 text-[10.5px] text-ink-soft">Build {idea.feasibility}</span>
              ) : null}
            </div>
          </article>
        ))}
      </div>
      {ideas.length > 4 ? (
        <p className="mt-3 text-[12px] text-muted">
          Showing 4 of {ideas.length} — <Link href="/ideas#ideas" className="underline decoration-gold/60 underline-offset-4 hover:text-gold">see every idea this story sparked</Link>.
        </p>
      ) : null}
    </section>
  );
}

function SentimentChip({ sentiment }: { sentiment: "positive" | "neutral" | "negative" }) {
  const map = {
    positive: { bg: "bg-emerald-600/10", text: "text-emerald-700", icon: "▲" },
    neutral: { bg: "bg-surface-3", text: "text-muted", icon: "■" },
    negative: { bg: "bg-red-600/10", text: "text-red-700", icon: "▼" },
  } as const;
  const s = map[sentiment];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${s.bg} ${s.text}`}>
      <span aria-hidden>{s.icon}</span> {sentiment}
    </span>
  );
}

function AnalysisSkeleton({ contributor }: { contributor: ReturnType<typeof contributorForCategories> }) {
  return (
    <section className="mt-6 rounded-md border border-gold/40 bg-surface p-6">
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
        <span className="inline-block h-3 w-3 animate-pulse rounded-full bg-gold" aria-hidden />
        {contributor.name} is reading the article…
      </div>
      <div className="mt-4 space-y-2.5">
        <div className="h-4 w-full animate-pulse rounded bg-surface-3" />
        <div className="h-4 w-11/12 animate-pulse rounded bg-surface-3" />
        <div className="h-4 w-9/12 animate-pulse rounded bg-surface-3" />
      </div>
      <p className="mt-4 text-[11px] text-muted">
        The first assessment takes a few seconds; it is then cached for this story.
      </p>
    </section>
  );
}
