import type { Metadata } from "next";
import Link from "next/link";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { AdminGate } from "@/components/admin/AdminGate";
import { StoryImageQueue } from "@/components/admin/StoryImageQueue";
import { storyImageDeskSnapshot } from "@/lib/storyImageDesk";
import { isAdminSession } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Story image desk — Navigators Insights",
  description:
    "Paint original illustrations for stories whose publisher image was a logo, a social card or a repeat.",
  robots: { index: false, follow: false },
};

export default async function StoryImagesAdminPage() {
  if (!(await isAdminSession())) return <AdminGate />;
  const snapshot = await storyImageDeskSnapshot();

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <header className="bg-navy-deep text-white">
        <div className="mx-auto max-w-7xl px-5 pb-12 pt-14 sm:px-8">
          <div className="text-[11px] uppercase tracking-[0.3em] text-gold-soft">Picture desk</div>
          <h1 className="mt-2 font-serif-display text-4xl font-semibold sm:text-5xl">
            Story image desk
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-white/75">
            Every card should carry a real, un-shared picture. Publisher chrome — logos, social
            tiles, OG defaults, 32px optimiser thumbnails — and photos already used on another
            story are rejected, and a rights-clean found photo is used before an illustration.
            New ingest runs through this queue automatically on the scheduled tick.
          </p>
          <Link
            href="/admin/inspiration"
            className="mt-3 inline-flex text-[12.5px] font-semibold text-gold-soft hover:text-gold"
          >
            Inspiration admin →
          </Link>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
        <StoryImageQueue initial={snapshot} />
      </div>
    </main>
  );
}
