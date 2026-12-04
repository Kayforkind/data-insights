import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { ContributorAvatar } from "@/components/ContributorAvatar";
import { AdminGate } from "@/components/admin/AdminGate";
import { LaidOutStories } from "@/components/news/LaidOutStories";
import { IdeaCard } from "@/components/ideas/IdeaCard";
import { PostedDate } from "@/components/PostedDate";
import { contributorById } from "@/lib/contributors";
import { readerHref } from "@/lib/identity";
import { categorySlug } from "@/lib/themes";
import { categoryColor } from "@/lib/categories";
import { readArchiveStories } from "@/lib/storyArchive";
import { readAllIdeas } from "@/lib/ideaStore";
import { storyPath } from "@/lib/storySlug";
import { readLikes } from "@/lib/likes";
import { repliesByContributor } from "@/lib/comments";
import { ideasForContributor, storiesForContributor } from "@/lib/submissions";
import { computeAgentStats } from "@/lib/agentStats";
import { layoutFromSearchParam } from "@/lib/prefs";
import { isAdminSession } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ layout?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const agent = contributorById(id);
  if (!agent) return { title: "Agent not found — Navigators Insights" };
  return {
    title: `${agent.name} — ${agent.role} — Navigators Insights`,
    description: agent.bio,
    robots: { index: false, follow: false },
  };
}

export default async function AgentProfilePage({ params, searchParams }: Props) {
  if (!(await isAdminSession())) {
    return (
      <AdminGate
        title="The Engine Room is staff-only"
        message="Agent desks are an internal control surface. Sign in with the admin token to see this agent's output."
      />
    );
  }

  const { id } = await params;
  const initialLayout = layoutFromSearchParam((await searchParams).layout);
  const agent = contributorById(id);
  if (!agent) notFound();

  const [stories, ideas, likes, replies] = await Promise.all([
    readArchiveStories(),
    readAllIdeas(),
    readLikes(),
    repliesByContributor(agent.id),
  ]);
  const deskStories = storiesForContributor(stories, agent);
  const deskIdeas = ideasForContributor(ideas, stories, agent);
  const stats = computeAgentStats(deskStories, deskIdeas, likes, replies.length);
  const storyById = new Map(stories.map((s) => [s.id, s]));
  const storyTitle = new Map(stories.map((s) => [s.id, s.title]));

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <header
        className="relative overflow-hidden text-white"
        style={{ background: `linear-gradient(135deg, ${agent.secondary} 0%, ${agent.accent} 160%)` }}
      >
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
          <Link href="/agents" className="text-sm text-white/70 transition hover:text-gold-soft">
            ← All agents
          </Link>
          <div className="mt-6 flex flex-wrap items-start gap-5">
            <ContributorAvatar contributor={agent} size={112} />
            <div className="min-w-0 max-w-3xl">
              <div className="text-[11px] uppercase tracking-[0.28em] text-white/65">
                House agent · operator view
              </div>
              <h1 className="mt-2 font-serif-display text-4xl font-semibold tracking-tight sm:text-5xl">
                {agent.name}
              </h1>
              <p className="mt-1 text-sm text-white/80">{agent.role}</p>
              <p className="mt-4 font-serif-display text-xl italic text-white/90">“{agent.signature}”</p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-[10px] uppercase tracking-[0.16em] text-white/55">Specialty</span>
                <Link
                  href={`/category/${categorySlug(agent.category)}`}
                  className="rounded-sm px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white"
                  style={{ background: categoryColor(agent.category) }}
                >
                  {agent.category}
                </Link>
              </div>
            </div>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-white/55">Point of view</div>
              <p className="mt-1.5 text-sm leading-6 text-white/85">{agent.bio}</p>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-white/55">Editorial style</div>
              <p className="mt-1.5 text-sm leading-6 text-white/85">{agent.voice}.</p>
            </div>
          </div>
          <dl className="mt-8 grid grid-cols-3 gap-3 text-center sm:grid-cols-6">
            <Stat label="Stories" value={stats.storiesTotal} />
            <Stat label="24h" value={stats.stories24h} />
            <Stat label="7d" value={stats.stories7d} />
            <Stat label="Ideas" value={stats.ideas} />
            <Stat label="Replies" value={stats.replies} />
            <Stat label="Likes" value={stats.likes} />
          </dl>
          {stats.topStory ? (
            <p className="mt-4 text-[12.5px] text-white/70">
              Most-liked story:{" "}
              <Link
                href={
                  storyById.get(stats.topStory.id)
                    ? storyPath(storyById.get(stats.topStory.id)!)
                    : `/story/${stats.topStory.id}`
                }
                className="font-semibold text-white underline decoration-white/40 hover:text-gold-soft"
              >
                {stats.topStory.title}
              </Link>{" "}
              ({stats.topStory.likes} likes)
            </p>
          ) : null}
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-12 px-5 py-10 sm:px-8">
        <section>
          <LaidOutStories
            events={deskStories.slice(0, 24)}
            likes={likes}
            quiet
            initialLayout={initialLayout}
            heading={
              <div>
                <h2 className="font-serif-display text-2xl font-semibold text-ink">Desk submissions</h2>
                <p className="mt-1 text-sm text-muted">
                  Stories this desk covers, newest first. Permalinks stay even after later ingests.
                </p>
              </div>
            }
            empty={
              <p className="rounded-sm border border-dashed border-rule p-6 text-sm text-muted">
                No stories on this desk yet — the next ingest will fill it in.
              </p>
            }
          />
        </section>

        {deskIdeas.length > 0 ? (
          <section>
            <h2 className="font-serif-display text-2xl font-semibold text-ink">Ideas from this desk</h2>
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              {deskIdeas.slice(0, 12).map((idea) => (
                <IdeaCard key={idea.id} idea={idea} />
              ))}
            </div>
          </section>
        ) : null}

        <section>
          <h2 className="font-serif-display text-2xl font-semibold text-ink">Comment replies</h2>
          <p className="mt-1 text-sm text-muted">In-character replies {agent.name} has posted on reader comments.</p>
          {replies.length === 0 ? (
            <p className="mt-4 rounded-sm border border-dashed border-rule p-6 text-sm text-muted">
              No public replies yet.
            </p>
          ) : (
            <ul className="mt-5 space-y-3">
              {replies.map(({ comment, reply }) => (
                <li key={reply.id} className="paper-card p-4">
                  <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-muted">
                    <PostedDate at={reply.createdAt} withTime />
                    <span aria-hidden>·</span>
                    <Link href={readerHref(comment.author)} className="font-semibold text-ink hover:text-indigo">
                      {comment.author}
                    </Link>
                    <span>on</span>
                    <Link
                      href={`${
                        storyById.get(comment.storyId)
                          ? storyPath(storyById.get(comment.storyId)!)
                          : `/story/${comment.storyId}`
                      }#comments`}
                      className="text-indigo hover:text-gold"
                    >
                      {storyTitle.get(comment.storyId) ?? "a story"}
                    </Link>
                  </div>
                  <p className="mt-2 text-[13.5px] leading-6 text-ink">{reply.text}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-white/20 bg-black/20 px-3 py-3">
      <dt className="text-[10px] uppercase tracking-[0.16em] text-white/55">{label}</dt>
      <dd className="mt-1 font-serif-display text-2xl font-semibold tnum">{value}</dd>
    </div>
  );
}
