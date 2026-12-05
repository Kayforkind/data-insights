import type { Metadata } from "next";
import Link from "next/link";
import { isAdminSession } from "@/lib/adminAuth";
import { AdminGate } from "@/components/admin/AdminGate";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { readSubscribers } from "@/lib/subscribers";
import { readAllLaunchesAdmin } from "@/lib/productLaunches";
import { readContactMessages } from "@/lib/contactMessages";
import { archiveCount, archivedCountsBySource } from "@/lib/storyArchive";
import { readIndexLedger } from "@/lib/instantIndex";
import { formatAdsTxt, readAdSenseConfig } from "@/lib/adsense";
import { readIngestionRuns } from "@/lib/rawLog";
import { summarizeSourceAudit } from "@/lib/adminProcessAudit";
import { InstantIndexPanel } from "@/components/admin/InstantIndexPanel";
import { AdSensePanel } from "@/components/admin/AdSensePanel";
import { AdminProcessFlow } from "@/components/admin/AdminProcessFlow";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Operator Desk — Navigators Insights",
  description: "Central operator hub for subscribers, launches, contact inbox, trends, and pipeline controls.",
  robots: { index: false, follow: false },
};

export default async function AdminHubPage() {
  if (!(await isAdminSession())) return <AdminGate nextPath="/admin" />;

  const [
    subscribers,
    launches,
    contacts,
    storiesTotal,
    indexLedger,
    adSenseConfig,
    ingestionRuns,
    archivedBySource,
  ] = await Promise.all([
    readSubscribers(),
    readAllLaunchesAdmin(),
    readContactMessages(),
    archiveCount(),
    readIndexLedger(),
    readAdSenseConfig(),
    readIngestionRuns(),
    archivedCountsBySource(),
  ]);
  const sourceAudit = summarizeSourceAudit(ingestionRuns, archivedBySource);

  const rooms = [
    {
      href: "/admin/kits",
      kicker: "Monetization Prototype · v3",
      title: "Execution Operating Kits Lab",
      stat: "6 Live Kits (Flagship #1 + Batch #1) + Master Plan",
      desc: "Review all 6 live Execution Kits (Pakistan Drama, VP Eng, US Clinic, Cross-Border Tariffs, B2B AI SaaS, Dubai/UAE Tax), test interactive simulators, download 7-folder ZIPs, and inspect the v3 Master Plan.",
    },
    {
      href: "/admin/subscribers",
      kicker: "Audience & Inbox",
      title: "Subscribers, Launches & Contact",
      stat: `${subscribers.length} leads · ${launches.length} launches · ${contacts.length} notes`,
      desc: "Inspect leads from navigatorslab.com and insights, export CSV, review founder product launches, and read contact desk notes.",
    },
    {
      href: "/admin/trends",
      kicker: "The Wire",
      title: "Trends Admin",
      stat: "11 regional editions",
      desc: "Inspect board cadence, collector health, deep-read coverage, and trigger manual trend or perspective cycles.",
    },
    {
      href: "/admin/perspectives",
      kicker: "World Reactions",
      title: "Perspectives Moderation",
      stat: "Stance & quote review",
      desc: "Review captured cross-language reactions, approve quotes, and inspect story-graph edges.",
    },
    {
      href: "/admin/story-images",
      kicker: "Visual Desk",
      title: "Story Image Curation",
      stat: `${storiesTotal.toLocaleString()} archived stories`,
      desc: "Audit and override fallback thumbnails or weak feed artwork on top stories.",
    },
    {
      href: "/admin/inspiration",
      kicker: "Hall of Fame",
      title: "Inspiration Dossiers",
      stat: "Curated playbooks",
      desc: "Manage deep product inspiration dossiers and publish them to the public room.",
    },
    {
      href: "/command-center",
      kicker: "Operations",
      title: "Command Center & Agents",
      stat: "Pipeline freshness",
      desc: "Live source freshness, topic distribution, and the overnight staff roster at /agents.",
    },
  ];

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <header className="border-b border-rule bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
          <div className="text-[11px] uppercase tracking-[0.26em] text-gold">
            Operator Desk · Signed In
          </div>
          <h1 className="mt-2 font-serif-display text-4xl font-semibold tracking-tight text-ink">
            Navigators Insights Admin
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            One hub for audience growth, product launches, contact inbox, Wire trend operations, and archive curation.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            <Link
              href="/admin/kits"
              className="gold-gradient rounded-sm px-3.5 py-2 font-semibold text-navy-deep transition hover:brightness-105"
            >
              Execution Kits Prototype (v3) →
            </Link>
            <Link
              href="/admin/manager"
              className="rounded-sm border border-gold/45 bg-gold/10 px-3.5 py-2 font-semibold text-gold transition hover:bg-gold/20"
            >
              Site Manager Insights →
            </Link>
            <a
              href="#process-flow"
              className="rounded-sm border border-rule px-3.5 py-2 font-medium text-ink-soft transition hover:border-gold hover:text-gold"
            >
              Process Flow, {sourceAudit.totalConfigured} Sources &amp; Roadmap ↓
            </a>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <div className="paper-card mb-6 flex flex-wrap items-center justify-between gap-4 border-l-4 border-l-gold bg-surface p-6">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
              <span>New Prototype · Ready for Review</span>
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                Admin Only · Private
              </span>
            </div>
            <h2 className="mt-1.5 font-serif-display text-2xl font-semibold text-ink sm:text-3xl">
              6 Live Execution Operating Kits Ready for Review (Flagship #1 + Batch #1 of 5)
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-6 text-ink-soft">
              Pakistan Drama &amp; OTT · VP Engineering Turnaround · US Specialty Clinic ·
              Cross-Border Tariffs · B2B AI Agent SaaS · Dubai/UAE Free-Zone Tax — 122 HTTP-verified
              entities · 42 contract redlines · 96 clean-room <code className="text-xs">.jsonl</code>{" "}
              evals · live formula <code className="text-xs">.xlsx</code> &amp; stress-testers.
              Batch #2 is paused awaiting your go-ahead.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/admin/kits"
              className="gold-gradient rounded-sm px-4 py-2 text-xs font-semibold text-navy-deep shadow transition hover:brightness-105"
            >
              Review All 6 Kits in Lab →
            </Link>
            <Link
              href="/admin/kits/vp-engineering-90-day-ai-turnaround"
              className="rounded-sm border border-rule px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-gold hover:text-gold"
            >
              Open Batch #1 Kit #2
            </Link>
          </div>
        </div>

        <Link
          href="/admin/manager"
          className="paper-card paper-card-hover group mb-6 flex flex-wrap items-center justify-between gap-4 border-gold/45 p-6"
        >
          <div className="max-w-3xl">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
              Featured Desk · Site Manager
            </div>
            <h2 className="mt-1.5 font-serif-display text-2xl font-semibold text-ink transition group-hover:text-gold sm:text-3xl">
              Site Manager &amp; Executive Insights
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-6 text-ink-soft">
              Live traffic by room, 60-second gate conversion funnel, Google AdSense &amp; $25/mo
              Pro readiness, subscriber trends, top-performing stories &amp; startup ideas, and
              pipeline watchdog alerts in one view.
            </p>
          </div>
          <span className="gold-gradient shrink-0 rounded-sm px-4 py-2.5 text-xs font-semibold text-navy-deep transition group-hover:brightness-105">
            Open Manager Insights →
          </span>
        </Link>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => (
            <Link
              key={room.href}
              href={room.href}
              className="paper-card paper-card-hover group flex flex-col p-6"
            >
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
                {room.kicker}
              </div>
              <h2 className="mt-2 font-serif-display text-2xl font-semibold text-ink transition group-hover:text-gold">
                {room.title}
              </h2>
              <p className="mt-2 flex-1 text-[13px] leading-6 text-ink-soft">{room.desc}</p>
              <div className="mt-4 flex items-center justify-between border-t border-rule pt-3 text-[11.5px]">
                <span className="tnum text-muted">{room.stat}</span>
                <span className="font-semibold text-gold transition group-hover:translate-x-0.5">
                  Open →
                </span>
              </div>
            </Link>
          ))}
        </div>
        <InstantIndexPanel initial={indexLedger} />
        <AdSensePanel initial={adSenseConfig} initialAdsTxt={formatAdsTxt(adSenseConfig)} />
        <AdminProcessFlow audit={sourceAudit} />
        <div className="mt-8 flex flex-wrap gap-3 text-xs text-muted">
          <Link href="/agents" className="underline decoration-gold/50 underline-offset-4 hover:text-gold">
            The Engine Room (/agents) →
          </Link>
          <span>·</span>
          <a
            href="/api/admin/subscribers?format=csv"
            className="underline decoration-gold/50 underline-offset-4 hover:text-gold"
          >
            Download Subscribers CSV ({subscribers.length}) ↗
          </a>
        </div>
      </div>
    </main>
  );
}
