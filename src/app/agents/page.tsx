import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { AdminGate } from "@/components/admin/AdminGate";
import { TelegraphTape, type TapeEntry } from "@/components/engine/TelegraphTape";
import { ALL_CONTRIBUTORS, type Contributor } from "@/lib/contributors";
import { contributorHref } from "@/lib/identity";
import { allAgentStats, type AgentStats } from "@/lib/agentStats";
import { isAdminSession } from "@/lib/adminAuth";
import { readArchiveStories } from "@/lib/storyArchive";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Agents — The Engine Room — Navigators Insights",
  description: "The night staff: house contributor desks, their output, and the newest dispatches.",
  robots: { index: false, follow: false },
};

export default async function AgentsPage() {
  if (!(await isAdminSession())) {
    return (
      <AdminGate
        title="The Engine Room is staff-only"
        message="The agent desks are an internal control surface. Sign in with the admin token to see the roster and their output."
      />
    );
  }

  const [stats, stories] = await Promise.all([allAgentStats(), readArchiveStories()]);

  // Real recent activity for the telegraph tape — the newest stories each
  // desk produced. The tape renders exactly what the archive holds; when the
  // building is quiet it says so.
  const tapeEntries: TapeEntry[] = [...stories]
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .slice(0, 12)
    .map((story) => ({
      id: story.id,
      at: story.publishedAt,
      text: `${story.source ? String(story.source).toUpperCase() : "DESK"} · ${story.title}`,
      level: "info" as const,
    }));

  // Desk leaderboard: most output (stories) with last-activity as the tiebreak.
  const ranked = [...ALL_CONTRIBUTORS].sort((a, b) => {
    const sa = stats[a.id];
    const sb = stats[b.id];
    return (
      (sb?.storiesTotal ?? 0) - (sa?.storiesTotal ?? 0) ||
      (sb?.lastPostAt ?? 0) - (sa?.lastPostAt ?? 0)
    );
  });

  const active24h = ALL_CONTRIBUTORS.filter((a) => (stats[a.id]?.stories24h ?? 0) > 0).length;
  const totalStories = Object.values(stats).reduce((acc, s) => acc + s.storiesTotal, 0);
  const totalReplies = Object.values(stats).reduce((acc, s) => acc + s.replies, 0);
  const totalIdeas = Object.values(stats).reduce((acc, s) => acc + s.ideas, 0);

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <header className="hero-grid text-white">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
          <div className="text-[11px] uppercase tracking-[0.3em] text-gold">
            The Engine Room · operator view
          </div>
          <h1 className="mt-3 font-serif-display text-4xl font-semibold tracking-tight sm:text-6xl">
            The night staff
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/75 sm:text-base">
            {ALL_CONTRIBUTORS.length} house agents, one per news desk. Every number below is
            counted from the real archive — stories filed, ideas sparked, reader replies posted,
            and when each desk last shipped. This room is operator-only; visitors never see it.
          </p>
          <dl className="mt-7 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
            <RoomStat label="Desks active 24h" value={`${active24h}/${ALL_CONTRIBUTORS.length}`} />
            <RoomStat label="Stories filed" value={String(totalStories)} />
            <RoomStat label="Ideas sparked" value={String(totalIdeas)} />
            <RoomStat label="Reader replies" value={String(totalReplies)} />
          </dl>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <div className="museum-label mb-4">The roster · ranked by output</div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {ranked.map((agent) => (
            <AgentCard key={agent.id} agent={agent} stats={stats[agent.id]} />
          ))}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="telegraph-tape">
            <div className="museum-label px-4 pt-3">Telegraph tape · newest dispatches</div>
            <TelegraphTape entries={tapeEntries} caption="" />
          </div>
          <div className="paper-card p-5">
            <h2 className="museum-label mb-3">Reading the room</h2>
            <ul className="space-y-2.5 text-[13px] leading-6 text-muted">
              <li>
                <strong className="text-ink">24h / 7d / 30d</strong> — stories filed by that desk
                in each window, counted straight from the archive.
              </li>
              <li>
                <strong className="text-ink">Ideas</strong> — idea-engine drafts sparked by the
                desk&apos;s stories or tagged with its section.
              </li>
              <li>
                <strong className="text-ink">Replies</strong> — in-character comment replies the
                agent has posted on reader comments.
              </li>
              <li>
                <strong className="text-ink">Likes</strong> — reader reactions gathered by the
                desk&apos;s published stories.
              </li>
            </ul>
            <p className="mt-4 border-t border-rule pt-3 text-[11px] leading-5 text-muted">
              A quiet desk is a fact, not a failure — the room says so rather than pretending the
              machinery runs.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}

function AgentCard({ agent, stats }: { agent: Contributor; stats?: AgentStats }) {
  const href = contributorHref(agent.id);
  const last = stats?.lastPostAt;
  return (
    <a
      href={href}
      className="paper-card group block overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg"
      style={{ borderTop: `3px solid ${agent.accent}` }}
    >
      <div className="flex items-start gap-4 p-5">
        {/* eslint-disable-next-line @next/next/no-img-element -- local static painted portrait with SVG fallback handled on profile */}
        <img
          src={`/avatars/${agent.id}.jpg`}
          alt={`Portrait of ${agent.name}`}
          width={64}
          height={64}
          loading="lazy"
          className="h-16 w-16 shrink-0 rounded-full border-2 object-cover shadow"
          style={{ borderColor: agent.accent }}
        />
        <div className="min-w-0 flex-1">
          <h3 className="font-serif-display text-lg font-semibold text-ink group-hover:text-gold">
            {agent.name}
          </h3>
          <p className="truncate text-[11px] uppercase tracking-[0.12em] text-muted">
            {agent.role}
          </p>
          <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-5 text-ink-soft">
            {agent.signature}
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-4 gap-px border-t border-rule bg-rule/40 text-center">
        <MiniStat label="24h" value={stats?.stories24h ?? 0} />
        <MiniStat label="7d" value={stats?.stories7d ?? 0} />
        <MiniStat label="Ideas" value={stats?.ideas ?? 0} />
        <MiniStat label="Replies" value={stats?.replies ?? 0} />
      </dl>
      <div className="flex items-center justify-between gap-2 border-t border-rule px-5 py-2.5">
        <span className="text-[10.5px] uppercase tracking-[0.12em] text-muted">
          {stats ? `${stats.storiesTotal} filed` : "No output yet"}
          {last ? ` · last ${ago(last)}` : ""}
        </span>
        <span className="text-[11px] font-semibold text-gold opacity-0 transition group-hover:opacity-100">
          Open desk →
        </span>
      </div>
    </a>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-surface px-1 py-2">
      <dd className="font-serif-display text-base font-semibold text-ink tnum">{value}</dd>
      <dt className="text-[9px] uppercase tracking-[0.14em] text-muted">{label}</dt>
    </div>
  );
}

function RoomStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-white/15 bg-black/20 px-4 py-3">
      <dt className="text-[10px] uppercase tracking-[0.16em] text-white/55">{label}</dt>
      <dd className="mt-1 font-serif-display text-2xl font-semibold text-white tnum">{value}</dd>
    </div>
  );
}

function ago(at: number): string {
  const mins = Math.round((Date.now() - at) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}
