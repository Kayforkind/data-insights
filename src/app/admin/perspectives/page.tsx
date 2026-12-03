import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { PerspectivesAdmin } from "@/components/perspectives/PerspectivesAdmin";
import { isAdminSession } from "@/lib/adminAuth";
import { AdminGate } from "@/components/admin/AdminGate";
import { effectiveWatchlist } from "@/lib/watchlistStore";
import { quotaSnapshot } from "@/lib/youtubeQuota";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Perspectives Admin — Navigators Insights",
  description: "Manage the channel watchlist and perspectives engine runs.",
  robots: { index: false, follow: false },
};

export default async function PerspectivesAdminPage() {
  if (!(await isAdminSession())) return <AdminGate />;
  const [channels, quota] = await Promise.all([effectiveWatchlist(), quotaSnapshot()]);

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <header className="border-b border-rule bg-surface">
        <div className="mx-auto max-w-5xl px-5 pb-10 pt-12 sm:px-8">
          <div className="text-[11px] uppercase tracking-[0.3em] text-gold">
            Perspectives engine
          </div>
          <h1 className="mt-2 font-serif-display text-4xl font-semibold text-ink">
            Perspectives Admin
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            The watchlist is checked before every search — named channels, regional explainers,
            and practitioners feed each story&apos;s &quot;What the world is saying&quot; room.
          </p>
          <a href="/agents" className="mt-3 inline-flex text-[12.5px] font-semibold text-gold hover:text-gold-soft">
            The Engine Room — agent roster &amp; output stats →
          </a>
          <p className="mt-3 font-mono text-[11.5px] text-muted">
            YouTube API today: {quota.used} / {quota.budget} units · mode: {quota.mode}
          </p>
        </div>
      </header>
      <PerspectivesAdmin initialChannels={channels} />
    </main>
  );
}
