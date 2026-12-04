import { cookies } from "next/headers";
import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import {
  ProfileWorkspace,
  type ProfileStoryCardData,
} from "@/components/profile/ProfileWorkspace";
import { categoryColor, primaryCategory } from "@/lib/categories";
import {
  PROFILE_COOKIE,
  getProfileByToken,
  toClientProfile,
} from "@/lib/readerProfiles";
import { readArchiveStories, readStory } from "@/lib/storyArchive";
import { readStoryViewTotals } from "@/lib/storyViews";
import { SOURCES, type ReportEvent } from "@/lib/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Your Reader Profile & Saved Bookmarks — Navigators Insights",
  description:
    "Manage your cloud-synced reader profile, bookmarked dispatches, personal notes, and multi-channel story sharing on Navigators Insights.",
  robots: { index: false, follow: false },
};

function toCardData(story: ReportEvent, views: number): ProfileStoryCardData {
  const desk = primaryCategory(story.categories);
  return {
    id: story.id,
    title: story.title,
    url: story.url,
    sourceLabel: SOURCES[story.source]?.label ?? story.source,
    desk,
    deskColor: categoryColor(desk),
    publishedAt: story.publishedAt,
    summary: story.enrichment?.summary || story.excerpt || story.summary || "",
    views,
  };
}

export default async function ProfilePage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(PROFILE_COOKIE)?.value ?? null;

  const [profile, archive, viewTotals] = await Promise.all([
    getProfileByToken(token),
    readArchiveStories(),
    readStoryViewTotals(),
  ]);

  const storiesById: Record<string, ProfileStoryCardData> = {};
  // Seed recent archive pool (up to 400 recent stories) so guest localStorage-only
  // bookmarks resolve immediately on first visit without extra network roundtrips.
  for (const s of archive.slice(0, 400)) {
    storiesById[s.id] = toCardData(s, viewTotals[s.id] ?? 0);
  }

  // Ensure every server-saved bookmark (including older cold-vault stories) resolves.
  if (profile?.bookmarks.length) {
    const missingIds = profile.bookmarks
      .map((b) => b.storyId)
      .filter((id) => !storiesById[id])
      .slice(0, 60);
    if (missingIds.length > 0) {
      const resolved = await Promise.all(missingIds.map((id) => readStory(id)));
      for (const s of resolved) {
        if (s) {
          storiesById[s.id] = toCardData(s, viewTotals[s.id] ?? 0);
        }
      }
    }
  }

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <ProfileWorkspace
        initialProfile={profile ? toClientProfile(profile) : null}
        storiesById={storiesById}
      />
    </main>
  );
}
