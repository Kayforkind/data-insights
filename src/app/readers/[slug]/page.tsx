import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { PostedDate } from "@/components/PostedDate";
import { commentsByAuthorSlug } from "@/lib/comments";
import { isAuthorSlug } from "@/lib/identity";
import { readArchiveStories } from "@/lib/storyArchive";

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
  const comments = await commentsByAuthorSlug(slug);
  const name = displayNameFromSlug(slug, comments[0]?.author);
  return {
    title: `${name} — Reader — Navigators Insights`,
    description: `Public comments posted by ${name}.`,
  };
}

export default async function ReaderProfilePage({ params }: Props) {
  const { slug } = await params;
  if (!isAuthorSlug(slug)) notFound();

  const [comments, stories] = await Promise.all([commentsByAuthorSlug(slug), readArchiveStories()]);
  const name = displayNameFromSlug(slug, comments[0]?.author);
  const storyTitle = new Map(stories.map((s) => [s.id, s.title]));

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <header className="hero-grid text-white">
        <div className="mx-auto max-w-4xl px-5 py-14 sm:px-8">
          <Link href="/" className="text-sm text-white/70 transition hover:text-gold-soft">
            ← Home
          </Link>
          <div className="mt-6 flex items-center gap-4">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/15 text-lg font-bold">
              {initialsOf(name)}
            </span>
            <div>
              <div className="text-[11px] uppercase tracking-[0.28em] text-white/65">Reader</div>
              <h1 className="mt-1 font-serif-display text-4xl font-semibold tracking-tight">{name}</h1>
              <p className="mt-1 text-sm text-white/70">
                {comments.length} public {comments.length === 1 ? "comment" : "comments"}
              </p>
            </div>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
        <h2 className="font-serif-display text-2xl font-semibold text-ink">Submissions</h2>
        <p className="mt-1 text-sm text-muted">Every visible comment this name has posted, newest first.</p>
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
                  <Link href={`/story/${comment.storyId}#comments`} className="text-indigo hover:text-gold">
                    {storyTitle.get(comment.storyId) ?? "a story"}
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
