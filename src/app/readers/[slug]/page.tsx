import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { PostedDate } from "@/components/PostedDate";
import { commentsByAuthorSlug } from "@/lib/comments";
import { categoryColor, primaryCategory } from "@/lib/categories";
import { isAuthorSlug } from "@/lib/identity";
import { getPublicProfileByHandle } from "@/lib/readerProfiles";
import { readArchiveStories, readStory } from "@/lib/storyArchive";
import { SOURCES, type ReportEvent } from "@/lib/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = { params: Promise<{ slug: string }> };

function displayNameFromSlug(slug: string, author: string | undefined): string {
  if (author) return author;
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return (name[0] ?? "?").toUpperCase();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!isAuthorSlug(slug)) return { title: "Reader not found — Navigators Insights" };
  const [publicProfile, comments] = await Promise.all([
    getPublicProfileByHandle(slug),
    commentsByAuthorSlug(slug),
  ]);
  const name = publicProfile?.name ?? displayNameFromSlug(slug, comments[0]?.author);
  return {
    title: `${name} — Reader Profile — Navigators Insights`,
    description:
      publicProfile?.bio ||
      `Curated reading list and public comments by ${name} on Navigators Insights.`,
  };
}

export default async function ReaderProfilePage({ params }: Props) {
  const { slug } = await params;
  if (!isAuthorSlug(slug)) notFound();

  const [publicProfile, comments, stories] = await Promise.all([
    getPublicProfileByHandle(slug),
    commentsByAuthorSlug(slug),
    readArchiveStories(),
  ]);
  const name = publicProfile?.name ?? displayNameFromSlug(slug, comments[0]?.author);
  const storyMap = new Map<string, ReportEvent>(stories.map((s) => [s.id, s]));

  // Resolve any bookmarked stories that rolled into cold vault shards.
  const bookmarkRows: { storyId: string; savedAt: number; note?: string; story: ReportEvent | null }[] = [];
  if (publicProfile?.bookmarks.length) {
    const missing = publicProfile.bookmarks
      .filter((b) => !storyMap.has(b.storyId))
      .slice(0, 30);
    if (missing.length > 0) {
      const cold = await Promise.all(missing.map((b) => readStory(b.storyId)));
      for (const s of cold) {
        if (s) storyMap.set(s.id, s);
      }
    }
    for (const b of publicProfile.bookmarks.slice(0, 50)) {
      bookmarkRows.push({
        ...b,
        story: storyMap.get(b.storyId) ?? null,
      });
    }
  }

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <header className="hero-grid text-white">
        <div className="mx-auto max-w-4xl px-5 py-14 sm:px-8">
          <div className="flex items-center justify-between gap-3">
            <Link href="/" className="text-sm text-white/70 transition hover:text-gold-soft">
              ← Home
            </Link>
            <Link
              href="/profile"
              className="rounded-sm border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-gold hover:text-gold-soft"
            >
              Manage your profile →
            </Link>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <span
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-white/25 text-lg font-bold text-white"
              style={{ backgroundColor: publicProfile?.avatarColor ?? "rgba(255,255,255,0.15)" }}
            >
              {initialsOf(name)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] uppercase tracking-[0.28em] text-gold-soft">
                Reader · @{slug}
              </div>
              <h1 className="mt-1 font-serif-display text-4xl font-semibold tracking-tight">
                {name}
              </h1>
              {publicProfile?.bio ? (
                <p className="mt-2 max-w-2xl text-sm leading-6 text-white/85">
                  {publicProfile.bio}
                </p>
              ) : null}
              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/70">
                {publicProfile?.location ? <span>{publicProfile.location} ·</span> : null}
                <span>
                  {bookmarkRows.length} curated {bookmarkRows.length === 1 ? "bookmark" : "bookmarks"}
                </span>
                <span>·</span>
                <span>
                  {comments.length} public {comments.length === 1 ? "comment" : "comments"}
                </span>
                {publicProfile && publicProfile.sharedCount > 0 ? (
                  <>
                    <span>·</span>
                    <span>{publicProfile.sharedCount} stories shared</span>
                  </>
                ) : null}
              </p>
              {publicProfile?.tags.length ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {publicProfile.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-gold/40 bg-gold/10 px-2.5 py-0.5 text-[10.5px] font-medium text-gold-soft"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      {bookmarkRows.length > 0 ? (
        <section className="mx-auto max-w-4xl px-5 pt-10 sm:px-8">
          <h2 className="font-serif-display text-2xl font-semibold text-ink">
            Curated Reading List
          </h2>
          <p className="mt-1 text-sm text-muted">
            Signals bookmarked by {name}, newest first.
          </p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {bookmarkRows.map(({ storyId, note, story }) => {
              const desk = story ? primaryCategory(story.categories) : null;
              return (
                <li key={storyId} className="paper-card flex flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center gap-2 text-[10.5px] uppercase tracking-[0.12em]">
                      <span
                        className="rounded-sm px-1.5 py-0.5 font-semibold text-white"
                        style={{ backgroundColor: desk ? categoryColor(desk) : "#394f7d" }}
                      >
                        {desk ?? "Signal"}
                      </span>
                      {story ? (
                        <span className="text-muted">
                          {SOURCES[story.source]?.label ?? story.source}
                        </span>
                      ) : null}
                    </div>
                    <h3 className="mt-2 font-serif-display text-base font-semibold leading-snug text-ink">
                      <Link href={`/story/${storyId}`} className="hover:text-indigo">
                        {story?.title ?? `Story ${storyId}`}
                      </Link>
                    </h3>
                    {note ? (
                      <p className="mt-2 border-l-2 border-gold/60 pl-2.5 text-xs italic leading-5 text-ink-soft">
                        “{note}”
                      </p>
                    ) : null}
                  </div>
                  <div className="mt-3 pt-2 text-[11px]">
                    <Link
                      href={`/story/${storyId}`}
                      className="font-semibold text-indigo hover:text-gold"
                    >
                      Read dossier →
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
        <h2 className="font-serif-display text-2xl font-semibold text-ink">Submissions</h2>
        <p className="mt-1 text-sm text-muted">
          Every visible comment this reader has posted, newest first.
        </p>
        {comments.length === 0 ? (
          <p className="mt-5 rounded-sm border border-dashed border-rule p-6 text-sm text-muted">
            No public comments under this name yet.
          </p>
        ) : (
          <ul className="mt-5 space-y-3">
            {comments.map((comment) => (
              <li key={comment.id} className="paper-card p-4">
                <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-muted">
                  <PostedDate at={comment.createdAt} withTime />
                  <span aria-hidden>·</span>
                  <Link
                    href={`/story/${comment.storyId}#comments`}
                    className="text-indigo hover:text-gold"
                  >
                    {storyMap.get(comment.storyId)?.title ?? "a story"}
                  </Link>
                  {comment.status === "pending" ? (
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-amber-700">
                      awaiting review
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-[14px] leading-6 text-ink">{comment.text}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
