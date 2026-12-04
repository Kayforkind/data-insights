import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isAdminSession } from "@/lib/adminAuth";
import { AdminGate } from "@/components/admin/AdminGate";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { ExecutionKitWorkspace } from "@/components/kits/ExecutionKitWorkspace";
import { compileAgentSkillMarkdown } from "@/lib/kits/compileArtifacts";
import { getExecutionKit } from "@/lib/kits/registry";
import { isSafePublicRecord } from "@/lib/contentSafety";
import { readArchiveStories } from "@/lib/storyArchive";
import { storyPath } from "@/lib/storySlug";
import { SOURCES } from "@/lib/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const kit = getExecutionKit(slug);
  if (!kit) {
    return {
      title: "Execution Kit Not Found (Admin Review) — Navigators Insights",
      robots: { index: false, follow: false },
    };
  }
  return {
    title: `${kit.title} (Admin Review) — Navigators Insights`,
    description: kit.subtitle,
    robots: { index: false, follow: false },
  };
}

export default async function AdminExecutionKitDetailPage({ params }: Props) {
  const { slug } = await params;
  if (!(await isAdminSession())) {
    return (
      <AdminGate
        nextPath={`/admin/kits/${encodeURIComponent(slug)}`}
        title="Execution Kit Prototype Review"
        message="Sign in with your admin token to inspect, simulate, download, and stress-test this Execution Operating Kit."
      />
    );
  }

  const kit = getExecutionKit(slug);
  if (!kit) notFound();

  const stories = await readArchiveStories().catch(() => []);
  const keywords = kit.newsDeltaKeywords.map((k) => k.toLowerCase());
  const liveDeltaStories = stories
    .filter((s) => isSafePublicRecord(s.title, s.summary, s.url))
    .map((s) => {
      const hay = `${s.title} ${s.summary} ${(s.topics ?? []).join(" ")} ${(s.categories ?? []).join(" ")}`.toLowerCase();
      const hits = keywords.reduce((acc, kw) => (hay.includes(kw) ? acc + 1 : acc), 0);
      return { story: s, hits };
    })
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits || b.story.publishedAt - a.story.publishedAt)
    .slice(0, 6)
    .map(({ story }) => ({
      id: story.id,
      title: story.title,
      path: storyPath(story),
      sourceLabel: SOURCES[story.source]?.label ?? story.source,
      publishedIso: new Date(story.publishedAt).toISOString().slice(0, 10),
      impactScore: story.enrichment?.impactScore ?? 60,
    }));

  const skillMarkdown = compileAgentSkillMarkdown(kit);

  return (
    <main className="min-h-screen bg-background">
      <SiteNav />

      <header className="hero-grid border-b border-white/10 text-white">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-white/70">
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/admin" className="text-gold-soft hover:underline">
                ← Operator Desk
              </Link>
              <span aria-hidden>/</span>
              <Link href="/admin/kits" className="text-gold-soft hover:underline">
                Execution Kits Lab
              </Link>
              <span aria-hidden>/</span>
              <span>{kit.sector}</span>
              <span aria-hidden>·</span>
              <span>{kit.jurisdiction}</span>
            </div>
            <span className="rounded border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-200">
              Admin Review Mode · Private
            </span>
          </div>

          <h1 className="mt-4 max-w-5xl font-serif-display text-3xl font-semibold tracking-tight sm:text-5xl">
            {kit.title}
          </h1>
          <p className="mt-4 max-w-4xl text-[15px] leading-7 text-white/80">{kit.heroThesis}</p>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <ExecutionKitWorkspace
          kit={kit}
          liveDeltaStories={liveDeltaStories}
          skillMarkdown={skillMarkdown}
          defaultUnlocked={true}
        />
      </div>
    </main>
  );
}
