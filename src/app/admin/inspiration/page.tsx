import type { Metadata } from "next";
import Link from "next/link";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { InspirationHero } from "@/components/inspiration/InspirationHero";
import { InspirationAdmin } from "@/components/inspiration/InspirationAdmin";
import { BackfillCard } from "@/components/admin/BackfillCard";
import { readPeople, readSettings } from "@/lib/inspiration/store";
import { isAdminSession } from "@/lib/adminAuth";
import { AdminGate } from "@/components/admin/AdminGate";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Inspiration Admin — Navigators Insights",
  description: "Manage the Inspiration of the Day pipeline.",
  robots: { index: false, follow: false },
};

export default async function InspirationAdminPage() {
  if (!(await isAdminSession())) return <AdminGate />;
  const [people, settings] = await Promise.all([readPeople(), readSettings()]);

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <header className="relative overflow-hidden text-white">
        <InspirationHero intensity={0.7} />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/90 via-navy-deep/55 to-transparent" />
        <div className="relative mx-auto max-w-7xl px-5 pb-12 pt-14 sm:px-8">
          <div className="text-[11px] uppercase tracking-[0.3em] text-gold-soft">
            Pipeline control
          </div>
          <h1 className="mt-2 font-serif-display text-4xl font-semibold sm:text-5xl">
            Inspiration Admin
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-white/75">
            Add a person, the engine researches them across the open web — Wikipedia, news,
            forums, talks, code — and builds their daily dossier. Switch to auto mode to let
            popularity decide who&apos;s next.
          </p>
          <Link href="/agents" className="mt-3 inline-flex text-[12.5px] font-semibold text-gold-soft hover:text-gold">
            The Engine Room — agent roster &amp; output stats →
          </Link>
          <Link href="/admin/story-images" className="mt-3 ml-4 inline-flex text-[12.5px] font-semibold text-gold-soft hover:text-gold">
            Story image desk — paint the picture backlog →
          </Link>
        </div>
      </header>
      <InspirationAdmin
        initialPeople={people}
        initialSettings={settings}
      />

      <div className="mx-auto max-w-5xl px-5 pb-16 sm:px-8">
        <BackfillCard />
      </div>
    </main>
  );
}
